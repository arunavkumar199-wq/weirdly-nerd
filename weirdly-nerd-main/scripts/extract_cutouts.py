#!/usr/bin/env python3
"""
Deterministic, lossless die-cut sticker cutout extractor for Mascot Paper Crumple.

Preserves original RGB pixels inside the sticker silhouette, removes the beige
background and external drop shadow using edge-aware local color matting, and
crops to the alpha bounding box with a symmetric transparent safety margin.
"""

from __future__ import annotations

import glob
import hashlib
import json
import os
import sys
from pathlib import Path

import cv2
import numpy as np


MARGIN_PX = 24
TARGET_CHARCOAL_RGB = np.array([20.0, 34.0, 59.0], dtype=np.float32)  # matches --ink-dark (#14223b)
SRC_DIR = Path("/Users/jay/Downloads/Portfolio/mascots")
OUT_DIR = Path("/Users/jay/Downloads/Portfolio/public/mascots")
MANIFEST_PATH = Path("/Users/jay/Downloads/Portfolio/src/mascots/manifest.json")


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def remap_blue_ink_to_charcoal(rgb_u8: np.ndarray, alpha_u8: np.ndarray) -> np.ndarray:
    """
    Remap cobalt-blue ink strokes and anti-aliased ink edges to site charcoal (#14223b),
    preserving white paper fills, subtle paper shading, and non-blue accents (e.g. red card hearts).
    """
    rgb_f = rgb_u8.astype(np.float32)
    r = rgb_f[:, :, 0]
    b = rgb_f[:, :, 2]

    # Measure how strongly a pixel leans blue relative to red
    is_blue = np.clip((b - r - 4.0) / 14.0, 0.0, 1.0)
    # Ink density derived from red-channel drop from white paper (252) toward solid blue ink (10)
    ink_t = np.clip((252.0 - r) / 242.0, 0.0, 1.0)
    blend = is_blue * ink_t
    mask = (alpha_u8 > 0) & (blend > 0.001)

    paper_white = np.array([253.0, 253.0, 253.0], dtype=np.float32)
    target = (1.0 - ink_t[:, :, None]) * paper_white + ink_t[:, :, None] * TARGET_CHARCOAL_RGB
    out = rgb_f.copy()
    out[mask] = (1.0 - is_blue[mask, None]) * rgb_f[mask] + is_blue[mask, None] * target[mask]
    return np.clip(np.round(out), 0, 255).astype(np.uint8)


def extract_sticker_cutout(src_path: Path, out_path: Path) -> dict:
    bgr = cv2.imread(str(src_path), cv2.IMREAD_UNCHANGED)
    if bgr is None or bgr.ndim != 3 or bgr.shape[2] < 3:
        raise ValueError(f"Expected RGB/RGBA image at {src_path}")

    h, w = bgr.shape[:2]
    rgb = bgr[:, :, :3][:, :, ::-1].astype(np.int16)
    R, G, B = rgb[:, :, 0], rgb[:, :, 1], rgb[:, :, 2]

    # Identify outer beige/shadow background:
    # Neither pure white sticker border (neutral bright) nor blue ink.
    is_white_border = (B >= 236) & ((R - B) < 7)
    is_blue_ink = (B - R) >= 12
    bg_cand = (~is_white_border & ~is_blue_ink).astype(np.uint8)

    # Flood-fill equivalence via connected components touching image corners/edges,
    # PLUS any enclosed die-cut holes (warm shadow/beige with median B < 215 and not red ink).
    num_labels, labels, stats, _ = cv2.connectedComponentsWithStats(bg_cand)
    edge_labels = set()
    edge_labels.update(labels[0, :].tolist())
    edge_labels.update(labels[-1, :].tolist())
    edge_labels.update(labels[:, 0].tolist())
    edge_labels.update(labels[:, -1].tolist())
    edge_labels.discard(0)

    for lbl in range(1, num_labels):
        if lbl in edge_labels or stats[lbl, cv2.CC_STAT_AREA] < 80:
            continue
        lbl_mask = labels == lbl
        med_r = float(np.median(R[lbl_mask]))
        med_b = float(np.median(B[lbl_mask]))
        # Drop-shadowed die-cut hole: warm gray/beige (not red ink, not light paper fill)
        if med_b < 215.0 and (med_r - med_b) < 25.0:
            edge_labels.add(lbl)

    bg_mask = np.isin(labels, list(edge_labels))
    fg_mask = ~bg_mask

    # Remove any detached tiny foreground specks (if any exist in background)
    fg_num, fg_labels, fg_stats, _ = cv2.connectedComponentsWithStats(fg_mask.astype(np.uint8))
    if fg_num > 2:
        # Keep only the largest foreground component (the die-cut sticker)
        largest = 1 + int(np.argmax(fg_stats[1:, cv2.CC_STAT_AREA]))
        fg_mask = fg_labels == largest
        bg_mask = ~fg_mask

    fg_u8 = fg_mask.astype(np.uint8)
    bg_u8 = bg_mask.astype(np.uint8)

    k3 = np.ones((3, 3), np.uint8)
    k5 = np.ones((5, 5), np.uint8)
    k7 = np.ones((7, 7), np.uint8)
    k15 = np.ones((15, 15), np.uint8)

    # Narrow 2px transition ribbon along the outer sticker contour
    dil_fg_5 = cv2.dilate(fg_u8, k5)
    dil_bg_3 = cv2.dilate(bg_u8, k3)
    ribbon = ((dil_fg_5 == 1) & bg_mask) | ((dil_bg_3 == 1) & fg_mask)

    # Reference background just outside the transition ribbon (4-8px out)
    outside_ref = ((cv2.dilate(fg_u8, k15) == 1) & (cv2.dilate(fg_u8, k7) == 0) & bg_mask).astype(
        np.float32
    )
    rgb_f = rgb.astype(np.float32)

    ref_count = cv2.boxFilter(outside_ref, -1, (15, 15), normalize=False)
    ref_sum = np.stack(
        [
            cv2.boxFilter(rgb_f[:, :, c] * outside_ref, -1, (15, 15), normalize=False)
            for c in range(3)
        ],
        axis=-1,
    )
    safe_count = np.maximum(ref_count[:, :, None], 1.0)
    bg_local = ref_sum / safe_count

    # Target sticker border color (pure neutral white)
    fg_white = np.array([254.0, 254.0, 254.0], dtype=np.float32)

    alpha = np.where(fg_mask, 255.0, 0.0).astype(np.float32)
    out_rgb = rgb.astype(np.uint8).copy()

    # Solve C_obs = alpha * C_fg + (1 - alpha) * C_bg_local along the ribbon
    ry, rx = np.where(ribbon)
    c_obs = rgb_f[ry, rx]
    c_bg = bg_local[ry, rx]
    valid = ref_count[ry, rx] > 0.5

    diff = fg_white - c_bg
    denom = np.sum(diff * diff, axis=1)
    numer = np.sum((c_obs - c_bg) * diff, axis=1)
    t = np.where(valid & (denom > 25.0), numer / np.maximum(denom, 1.0), 0.0)
    t = np.clip(t, 0.0, 1.0)

    # Keep interior fg edge pixels fully opaque if already neutral bright white
    is_fg_px = fg_mask[ry, rx]
    is_bright_white = (c_obs[:, 2] >= 246.0) & ((c_obs[:, 0] - c_obs[:, 2]) < 6.0)
    t = np.where(is_fg_px & is_bright_white, 1.0, t)

    # Clamp very tiny shadow noise (< 0.06) cleanly to 0
    t = np.where(t < 0.06, 0.0, t)
    new_a = np.round(t * 255.0).astype(np.uint8)

    alpha[ry, rx] = new_a
    # Decontaminate semi-transparent white sticker edge pixels so no beige/shadow halo remains
    semi = (new_a > 0) & (new_a < 255)
    out_rgb[ry[semi], rx[semi]] = np.array([254, 254, 254], dtype=np.uint8)

    alpha_u8 = np.clip(np.round(alpha), 0, 255).astype(np.uint8)

    # Remove any detached 1-2px alpha specks outside the main sticker silhouette
    a_num, a_labels, a_stats, _ = cv2.connectedComponentsWithStats((alpha_u8 > 0).astype(np.uint8))
    if a_num > 2:
        main_lbl = 1 + int(np.argmax(a_stats[1:, cv2.CC_STAT_AREA]))
        alpha_u8[a_labels != main_lbl] = 0

    out_rgb = remap_blue_ink_to_charcoal(out_rgb, alpha_u8)

    # Crop to non-transparent bounds + transparent safety margin
    ys, xs = np.where(alpha_u8 > 0)
    y0, y1 = int(ys.min()), int(ys.max()) + 1
    x0, x1 = int(xs.min()), int(xs.max()) + 1

    crop_rgb = out_rgb[y0:y1, x0:x1]
    crop_a = alpha_u8[y0:y1, x0:x1]

    ch, cw = crop_a.shape
    padded_rgba = np.zeros((ch + 2 * MARGIN_PX, cw + 2 * MARGIN_PX, 4), dtype=np.uint8)
    padded_rgba[MARGIN_PX : MARGIN_PX + ch, MARGIN_PX : MARGIN_PX + cw, :3] = crop_rgb
    padded_rgba[MARGIN_PX : MARGIN_PX + ch, MARGIN_PX : MARGIN_PX + cw, 3] = crop_a

    # Convert RGB -> BGR for OpenCV PNG write (lossless RGBA PNG)
    out_bgra = np.dstack([padded_rgba[:, :, 2], padded_rgba[:, :, 1], padded_rgba[:, :, 0], padded_rgba[:, :, 3]])
    out_path.parent.mkdir(parents=True, exist_ok=True)
    ok = cv2.imwrite(str(out_path), out_bgra, [cv2.IMWRITE_PNG_COMPRESSION, 9])
    if not ok:
        raise RuntimeError(f"Failed to write {out_path}")

    out_h, out_w = padded_rgba.shape[:2]
    return {
        "sourceFile": src_path.name,
        "sourceWidth": int(w),
        "sourceHeight": int(h),
        "sourceSha256": sha256_file(src_path),
        "cutoutFile": out_path.name,
        "cutoutWidth": int(out_w),
        "cutoutHeight": int(out_h),
        "cutoutSha256": sha256_file(out_path),
        "cropBox": {"x": x0, "y": y0, "width": x1 - x0, "height": y1 - y0},
        "marginPx": MARGIN_PX,
        "aspectRatio": round(out_w / out_h, 6),
    }


def main() -> int:
    sources = sorted(SRC_DIR.glob("*.png"))
    if not sources:
        print(f"No PNG files found in {SRC_DIR}", file=sys.stderr)
        return 1

    records = []
    for src in sources:
        slug = src.stem
        out = OUT_DIR / f"{slug}-cutout.png"
        info = extract_sticker_cutout(src, out)
        records.append(info)
        print(
            f"{info['sourceFile']} ({info['sourceWidth']}x{info['sourceHeight']}) -> "
            f"{info['cutoutFile']} ({info['cutoutWidth']}x{info['cutoutHeight']}), "
            f"src_sha={info['sourceSha256'][:12]}"
        )

    MANIFEST_PATH.parent.mkdir(parents=True, exist_ok=True)
    with open(MANIFEST_PATH, "w", encoding="utf-8") as f:
        json.dump(records, f, indent=2)
        f.write("\n")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())

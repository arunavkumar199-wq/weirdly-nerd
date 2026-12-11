/**
 * Extracted procedural torn-paper geometry, lighting color mixing, and grain
 * utilities for reuse across portfolio sections.
 */

export type Flap = {
  at: number;
  span: number;
  len: number;
  skew: number;
  dir: number;
  jag: number[];
};

export type Tear = {
  ys: number[];
  rim: number[];
  lag: number[];
  flaps: Flap[];
};

export type TornPaperPalette = {
  sheet: string;
  paper: string;
  sheetInk: string;
  paperInk: string;
};

export const TORN_PAPER_PALETTES = {
  electricBlue: {
    sheet: "#1a7ff0",
    paper: "#f3f3f1",
    sheetInk: "#ffffff",
    paperInk: "#1a7ff0",
  },
  vermilionStock: {
    sheet: "#ff4a1c",
    paper: "#f1ede4",
    sheetInk: "#ffffff",
    paperInk: "#1b1712",
  },
} as const satisfies Record<string, TornPaperPalette>;

export const RIDGE_N = 84;
/** Off-screen start: the ridge begins below the bottom edge, so the sheet is whole. */
export const START = 1.06;
export const FLAPS = 6;

export const clamp01 = (v: number): number =>
  Number.isFinite(v) ? (v < 0 ? 0 : v > 1 ? 1 : v) : 0;

/** mulberry32 — small, seedable PRNG producing identical tears for the same seed. */
export function rng(seed: number): () => number {
  let a = (Number.isFinite(seed) ? Math.floor(seed) : 0) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Shared x positions across all seeds so one torn edge can morph into another. */
export const XS: number[] = (() => {
  const r = rng(911);
  const out: number[] = [];
  for (let i = 0; i < RIDGE_N; i++) {
    const u = i / (RIDGE_N - 1);
    const j = i > 0 && i < RIDGE_N - 1 ? (r() - 0.5) * (0.8 / RIDGE_N) : 0;
    out.push(-0.02 + u * 1.04 + j);
  }
  return out;
})();

/** Minimum vertical position of the tear ridge so top-sheet content stays clear. */
export function ridgeFloor(x: number, floorOffset = 0): number {
  const d = Math.abs(x - 0.5);
  const base = d < 0.13 ? 0.39 : d < 0.25 ? 0.43 : 0.5;
  return Math.min(0.92, Math.max(0.15, base + floorOffset));
}

export function makeTear(
  seed: number,
  n = RIDGE_N,
  ridgeLevelOffset = 0,
  ridgeSlope = 0.3,
  ridgePower = 1.35
): Tear {
  const r = rng(seed);
  const ph = [r() * 6.283, r() * 6.283, r() * 6.283];
  const ys: number[] = [];
  const rim: number[] = [];
  const lag: number[] = [];

  for (let i = 0; i < n; i++) {
    const x = XS[Math.min(i, XS.length - 1)];
    const d = Math.min(1, Math.abs(x - 0.5) * 2);
    const base = 0.43 + ridgeLevelOffset + ridgeSlope * Math.pow(d, ridgePower);
    const wander =
      (0.022 * Math.sin(x * 7 + ph[0]) +
        0.016 * Math.sin(x * 13 + ph[1]) +
        0.01 * Math.sin(x * 29 + ph[2])) *
      (0.45 + 0.55 * d);
    const spike = r() < 0.16 ? 2.3 : 1;
    const jag = (r() - 0.5) * 0.022 * spike;
    ys.push(
      Math.min(0.88, Math.max(ridgeFloor(x, ridgeLevelOffset), base + wander + jag))
    );
    rim.push(1.2 + r() * 3.6);
    lag.push(
      Math.min(
        0.48,
        d * 0.4 + 0.04 + 0.03 * Math.sin(x * 23 + ph[1]) + r() * 0.012
      )
    );
  }

  const slots = [0.05, 0.19, 0.33, 0.67, 0.81, 0.95];
  const up = r() < 0.5 ? [2, 4] : [1, 3];
  const flaps: Flap[] = slots.map((slot, k) => {
    const x = slot + (r() - 0.5) * 0.05;
    const span = 3 + Math.floor(r() * 5);
    const at = Math.max(0, Math.min(n - 1 - span, Math.round(x * (n - 1))));
    const dir = up.includes(k) ? -1 : 1;
    const outer = k === 0 || k === slots.length - 1;
    const len =
      dir < 0
        ? 0.022 + r() * 0.022
        : outer
          ? 0.085 + r() * 0.04
          : 0.045 + r() * 0.05;
    return {
      at,
      span,
      len,
      skew: (r() - 0.5) * 1.1,
      dir,
      jag: [r() - 0.5, r() - 0.5, r() - 0.5, r() - 0.5],
    };
  });

  return { ys, rim, lag, flaps };
}

/** Ease out with a subtle overshoot so the paper rips slightly past rest and settles. */
export function easeTear(t: number): number {
  const x = clamp01(t);
  if (x === 0 || x === 1) return x;
  const c1 = 0.9;
  return 1 + (c1 + 1) * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

export const easeInOut = (t: number): number => {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
};

/** Ridge positions during the opening rip (`t` in 0..1). */
export function introYs(tear: Tear, t: number): number[] {
  return tear.ys.map(
    (y, i) => START + (y - START) * easeTear((t - tear.lag[i]) / 0.5)
  );
}

/** Ridge positions while morphing from one tear edge to the next (`t` in 0..1). */
export function morphYs(from: number[], to: Tear, t: number): number[] {
  return to.ys.map((y, i) => {
    const a = from[i] ?? y;
    return a + (y - a) * easeInOut((t - to.lag[i] * 0.6) / 0.6);
  });
}

/** Flap unfold factor during the opening rip. */
export function flapOpen(tear: Tear, f: Flap, t: number): number {
  return easeTear((t - tear.lag[f.at] - 0.18) / 0.32);
}

/** Builds the jagged polygon points for a curled paper flap. */
export function flapPoly(
  ys: number[],
  f: Flap,
  W: number,
  H: number,
  open: number
): number[][] {
  const b = Math.min(ys.length - 1, f.at + f.span);
  const top: number[][] = [];
  for (let k = f.at; k <= b; k++) {
    top.push([XS[k] * W, ys[k] * H]);
  }
  const A = top[0];
  const B = top[top.length - 1];
  const mx = (A[0] + B[0]) / 2;
  const my = (A[1] + B[1]) / 2;
  const L = f.len * H * Math.max(0, open);
  const tip = [mx + f.skew * L, my + f.dir * L];

  const side = (P: number[], Q: number[], j0: number, j1: number) => {
    const dx = Q[0] - P[0];
    const dy = Q[1] - P[1];
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    return [
      [
        P[0] + dx / 3 + nx * j0 * 0.22 * L,
        P[1] + dy / 3 + ny * j0 * 0.22 * L,
      ],
      [
        P[0] + (dx * 2) / 3 + nx * j1 * 0.22 * L,
        P[1] + (dy * 2) / 3 + ny * j1 * 0.22 * L,
      ],
    ];
  };

  return [
    ...top,
    ...side(B, tip, f.jag[0], f.jag[1]),
    tip,
    ...side(tip, A, f.jag[2], f.jag[3]),
  ];
}

const n1 = (v: number) => Math.round(v * 10) / 10;

export function polyD(pts: number[][]): string {
  return pts.length
    ? "M" + pts.map((p) => n1(p[0]) + " " + n1(p[1])).join("L") + "Z"
    : "";
}

/** Builds the sheet SVG path above the ridge, optionally lifted by `off` px (fibre rim). */
export function sheetD(
  ys: number[],
  W: number,
  H: number,
  off?: number[]
): string {
  let d = "M-20 -20L" + (W + 20) + " -20";
  for (let i = ys.length - 1; i >= 0; i--) {
    d +=
      "L" +
      n1(XS[i] * W) +
      " " +
      n1(ys[i] * H - (off ? off[i] : 0));
  }
  return d + "Z";
}

/** Mix two #rrggbb hex colors. */
export function mixHex(a: string, b: string, t: number): string {
  const parse = (h: string) => {
    const s = h.replace("#", "");
    const f =
      s.length === 3
        ? s
            .split("")
            .map((c) => c + c)
            .join("")
        : s.padEnd(6, "0").slice(0, 6);
    return [0, 2, 4].map((i) => parseInt(f.slice(i, i + 2), 16) || 0);
  };
  const x = parse(a);
  const y = parse(b);
  const k = clamp01(t);
  return (
    "#" +
    x
      .map((v, i) =>
        Math.round(v + (y[i] - v) * k)
          .toString(16)
          .padStart(2, "0")
      )
      .join("")
  );
}

const grainDataUrlCache = new Map<number, string>();

/** Deterministic 160x160 procedural paper grain canvas tile. */
export function createPaperGrainCanvas(seed = 42): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null;
  const c = document.createElement("canvas");
  c.width = 160;
  c.height = 160;
  const g = c.getContext("2d");
  if (!g) return null;
  const img = g.createImageData(160, 160);
  const r = rng(seed);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = r() < 0.5 ? 0 : 255;
    img.data[i] = v;
    img.data[i + 1] = v;
    img.data[i + 2] = v;
    img.data[i + 3] = Math.floor(r() * 46);
  }
  g.putImageData(img, 0, 0);
  return c;
}

/** Deterministic 160x160 procedural paper grain tile as a memoized PNG data URL. */
export function generatePaperGrainDataUrl(seed = 42): string {
  const cached = grainDataUrlCache.get(seed);
  if (cached) return cached;
  const c = createPaperGrainCanvas(seed);
  if (!c) return "";
  const url = c.toDataURL();
  if (url) grainDataUrlCache.set(seed, url);
  return url;
}

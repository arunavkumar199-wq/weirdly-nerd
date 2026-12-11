# Mascot Cutout & Paper Crumple Notes

## Asset Dimensions & Checksums

All 7 source illustrations in `mascots/` were kept completely unmodified and extracted at 1:1 native pixel resolution into lossless RGBA PNGs under `public/mascots/` (cropped to the alpha silhouette bounds plus a symmetric `24px` transparent margin).

| Mascot | Source File | Source Dimensions | Source SHA-256 (prefix) | Cutout File | Cutout Dimensions |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Chai Lover | `mascots/chai-lover.png` | `1086×1448` (RGB) | `4bedd1fc454b` | `public/mascots/chai-lover-cutout.png` | `810×1374` (RGBA) |
| Fast Learner | `mascots/fast-learner.png` | `1086×1448` (RGB) | `5f1d1f17f1ca` | `public/mascots/fast-learner-cutout.png` | `843×1372` (RGBA) |
| Jack of All Trades | `mascots/jake-of-all-trades.png` | `1086×1448` (RGB) | `8ccc63921d92` | `public/mascots/jake-of-all-trades-cutout.png` | `848×1372` (RGBA) |
| Portfolio | `mascots/portfolio.png` | `1086×1448` (RGB) | `c8435c1d71e4` | `public/mascots/portfolio-cutout.png` | `839×1341` (RGBA) |
| Problem Solver | `mascots/problem-solver.png` | `1086×1448` (RGB) | `ddd182a3bf04` | `public/mascots/problem-solver-cutout.png` | `850×1362` (RGBA) |
| Programmer | `mascots/programmer.png` | `1086×1448` (RGB) | `03578a1f2276` | `public/mascots/programmer-cutout.png` | `831×1348` (RGBA) |
| Thinker & Designer | `mascots/thinker-designer.png` | `1086×1448` (RGB) | `256f02c5d9cf` | `public/mascots/thinker-designer-cutout.png` | `849×1355` (RGBA) |

Full checksums and crop coordinates are stored in `src/mascots/manifest.json`.

## Alpha Extraction Method

Implemented in `scripts/extract_cutouts.py` using deterministic computer-vision segmentation (no generative models or resampling):

1. Separates the warm beige background and external drop shadow from the neutral-white die-cut sticker border and blue/red artwork ink via connected components from the image perimeter, plus enclosed shadow-filled die-cut holes (such as the arm-to-shoulder cutout in `thinker-designer.png`).
2. Computes edge-aware alpha along the 2-pixel sticker contour using local background color estimation (`C_obs = alpha * C_fg + (1 - alpha) * C_bg_local`) and color-decontaminates semi-transparent white sticker edge pixels so no beige or shadow halo appears over light or dark surfaces.
3. Leaves all interior RGB pixels untouched (`max_diff = 0`) and exports lossless RGBA PNGs (`IMWRITE_PNG_COMPRESSION = 9`).

## Runtime Paper Crumple Implementation

- **Engine**: `src/lib/paperCrumpleEngine.ts` (Three.js WebGL `PlaneGeometry` with custom vertex/fragment shaders).
- **Behavior**: Deforms the transparent cutout texture across deterministic seeded origami crease planes into a compact 3D paper ball and smoothly unfolds back to the exact flat cutout (`progress = 0`).
- **Accessibility & Fallback**: Renders a crisp static `<img>` underneath the transparent WebGL `<canvas>`, respects `prefers-reduced-motion`, pauses `requestAnimationFrame` when offscreen or idle, and caps `devicePixelRatio` at `2`.
- **Per-Mascot Components**:
  - `src/mascots/ChaiLoverMascot.tsx`
  - `src/mascots/FastLearnerMascot.tsx`
  - `src/mascots/JakeOfAllTradesMascot.tsx`
  - `src/mascots/PortfolioMascot.tsx`
  - `src/mascots/ProblemSolverMascot.tsx`
  - `src/mascots/ProgrammerMascot.tsx`
  - `src/mascots/ThinkerDesignerMascot.tsx`

## Replacing or Adding a Mascot Asset

1. Drop a new source PNG into `mascots/` and re-run `npm run extract:mascots` (or swap the `src` prop directly on `<MascotPaperCrumple src="/path/to/cutout.png" alt="..." />` or any individual `<*Mascot src="..." />` component).
2. No animation shader or mesh code needs to change; aspect ratio and texture framing adapt automatically to the loaded PNG dimensions.

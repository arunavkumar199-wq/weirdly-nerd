import { useEffect, useRef, useState } from "react";
import { BuyMeChaiNav } from "./buy-me-chai/BuyMeChaiNav";
import {
  MascotPaperCrumple,
  type MascotPaperCrumpleHandle,
} from "./MascotPaperCrumple";
import TornPaperSection from "./ui/torn-paper-section";
import { TORN_PAPER_PALETTES } from "../lib/paperTear";
import { MASCOT_BY_SLUG, MASCOTS } from "../mascots";

type GlyphMetric = {
  wF: number;
  hF: number;
  centerYF: number;
};

/** Measured glyph metrics in Causing Massive Demo (relative to fontSize F). */
const GLYPH_METRICS: Record<string, GlyphMetric> = {
  A: { wF: 0.85, hF: 1.005, centerYF: -0.0225 },
  C: { wF: 0.94, hF: 1.005, centerYF: -0.0225 },
  D: { wF: 0.73, hF: 1.005, centerYF: -0.0225 },
  F: { wF: 0.63, hF: 1.005, centerYF: -0.0225 },
  J: { wF: 0.8, hF: 1.005, centerYF: -0.0225 },
  L: { wF: 0.59, hF: 1.005, centerYF: -0.0225 },
  O: { wF: 0.84, hF: 1.005, centerYF: -0.0225 },
  P: { wF: 0.825, hF: 1.005, centerYF: -0.0225 },
  S: { wF: 0.82, hF: 1.005, centerYF: -0.0225 },
  T: { wF: 0.98, hF: 1.005, centerYF: -0.0225 },
  a: { wF: 0.71, hF: 0.755, centerYF: 0.1025 },
  b: { wF: 0.88, hF: 1.07, centerYF: -0.055 },
  c: { wF: 0.71, hF: 0.755, centerYF: 0.1025 },
  d: { wF: 0.68, hF: 1.07, centerYF: -0.055 },
  e: { wF: 0.71, hF: 0.755, centerYF: 0.1025 },
  f: { wF: 0.65, hF: 1.07, centerYF: -0.055 },
  g: { wF: 0.655, hF: 0.98, centerYF: 0.215 }, // full bbox keeps descenders strictly inside row box
  h: { wF: 0.82, hF: 1.07, centerYF: -0.055 },
  i: { wF: 0.33, hF: 1.07, centerYF: -0.055 },
  k: { wF: 0.84, hF: 1.07, centerYF: -0.055 },
  l: { wF: 0.39, hF: 1.07, centerYF: -0.055 },
  m: { wF: 1.17, hF: 0.755, centerYF: 0.1025 },
  n: { wF: 0.77, hF: 0.755, centerYF: 0.1025 },
  o: { wF: 0.795, hF: 0.755, centerYF: 0.1025 },
  p: { wF: 0.67, hF: 0.98, centerYF: 0.215 },
  r: { wF: 0.67, hF: 0.755, centerYF: 0.1025 },
  s: { wF: 0.64, hF: 0.755, centerYF: 0.1025 },
  t: { wF: 0.53, hF: 0.845, centerYF: 0.0575 },
  v: { wF: 0.86, hF: 0.755, centerYF: 0.1025 },
};

type ActLetter = {
  char: string;
  side: "left" | "right";
  row: 0 | 1 | 2 | "tall";
  scaleX?: number;
  /** True for Act 0's second 'o' that merges smoothly into the tall 'o' pillar */
  mergeIntoTall?: boolean;
  /** Act 0 scrambled opening properties */
  scrambledChar?: string;
  scrambledSlot?: number;
  jitterY?: number;
  jitterRot?: number;
};

type ActConfig = {
  slug: string;
  title: string;
  rowCount: 2 | 3;
  note: string;
  bottomItems: string[];
  seed: number;
  isAccentSheet: boolean;
  letters: ActLetter[];
};

/** Helper to expand compact segment specs into ActLetter entries. */
function seg(
  text: string,
  side: "left" | "right",
  row: 0 | 1 | 2 | "tall",
  scaleX = 1
): ActLetter[] {
  return Array.from(text).map((char) => ({ char, side, row, scaleX }));
}

const ACTS: ActConfig[] = [
  {
    // Act 0: Reference-poster homage (`Po / fo` with giant pillar `o` + `rt / lio`)
    // Exact 1-to-1 bijection from "ortliofop" (9 letters) -> "Portfolio" (9 letters)
    slug: "portfolio",
    title: "Portfolio",
    rowCount: 2,
    note: "crafted by hand",
    bottomItems: ["Thinker & Designer", "Problem Solver", "Programmer", "Chai Lover"],
    seed: 11,
    isAccentSheet: false,
    letters: [
      { char: "o", side: "left", row: "tall", scaleX: 1.12, scrambledChar: "o", scrambledSlot: -4, jitterY: -22, jitterRot: -11 },
      { char: "r", side: "right", row: 0, scaleX: 1.0, scrambledChar: "r", scrambledSlot: -3, jitterY: 26, jitterRot: 9 },
      { char: "t", side: "right", row: 0, scaleX: 1.0, scrambledChar: "t", scrambledSlot: -2, jitterY: -30, jitterRot: -8 },
      { char: "l", side: "right", row: 1, scaleX: 1.0, scrambledChar: "l", scrambledSlot: -1, jitterY: 18, jitterRot: 12 },
      { char: "i", side: "right", row: 1, scaleX: 1.15, scrambledChar: "i", scrambledSlot: 0, jitterY: -24, jitterRot: -9 },
      { char: "o", side: "left", row: "tall", scaleX: 1.12, mergeIntoTall: true, scrambledChar: "o", scrambledSlot: 1, jitterY: 24, jitterRot: 10 },
      { char: "f", side: "left", row: 1, scaleX: 1.02, scrambledChar: "f", scrambledSlot: 2, jitterY: -18, jitterRot: -12 },
      { char: "o", side: "right", row: 1, scaleX: 1.0, scrambledChar: "o", scrambledSlot: 3, jitterY: 28, jitterRot: 8 },
      { char: "P", side: "left", row: 0, scaleX: 1.0, scrambledChar: "p", scrambledSlot: 4, jitterY: -20, jitterRot: 11 },
    ],
  },
  {
    // Act 1: Programmer -> Top: Pro [Mascot] gr / Bottom: am [Mascot] mer
    slug: "programmer",
    title: "Programmer",
    rowCount: 2,
    note: "only cool stuff.",
    bottomItems: ["TypeScript", "React", "Three.js", "Only Cool Stuff"],
    seed: 23,
    isAccentSheet: true,
    letters: [
      ...seg("Pro", "left", 0, 1.0),
      ...seg("gr", "right", 0, 1.18),
      ...seg("am", "left", 1, 1.12),
      ...seg("mer", "right", 1, 0.92),
    ],
  },
  {
    // Act 2: Designer -> Top: De [Mascot] si / Bottom: gn [Mascot] er (2x2 poster symmetry)
    slug: "thinker-designer",
    title: "Designer",
    rowCount: 2,
    note: "thinking in systems.",
    bottomItems: ["Visual Identity", "Typography", "Art Direction", "Sketchbooks"],
    seed: 37,
    isAccentSheet: false,
    letters: [
      ...seg("De", "left", 0, 1.05),
      ...seg("si", "right", 0, 1.24),
      ...seg("gn", "left", 1, 1.02),
      ...seg("er", "right", 1, 1.05),
    ],
  },
  {
    // Act 3: Problem Solver -> Top: Prob [Mascot] lem / Bottom: Sol [Mascot] ver
    slug: "problem-solver",
    title: "Problem Solver",
    rowCount: 2,
    note: "every twist clicks.",
    bottomItems: ["Architecture", "Edge Cases", "Debugging", "Clean Systems"],
    seed: 51,
    isAccentSheet: true,
    letters: [
      ...seg("Prob", "left", 0, 0.92),
      ...seg("lem", "right", 0, 1.0),
      ...seg("Sol", "left", 1, 1.18),
      ...seg("ver", "right", 1, 1.08),
    ],
  },
  {
    // Act 4: Fast Learner -> Top: Fa [Mascot] st (bold wide) / Bottom: Lear [Mascot] ner
    slug: "fast-learner",
    title: "Fast Learner",
    rowCount: 2,
    note: "always mid-chapter.",
    bottomItems: ["New Stacks", "Graphics", "Shaders", "Always Reading"],
    seed: 67,
    isAccentSheet: false,
    letters: [
      ...seg("Fa", "left", 0, 1.48),
      ...seg("st", "right", 0, 1.42),
      ...seg("Lear", "left", 1, 0.92),
      ...seg("ner", "right", 1, 1.04),
    ],
  },
  {
    // Act 5: Chai Lover -> Top: Ch [Mascot] ai / Bottom: Lo [Mascot] ver
    slug: "chai-lover",
    title: "Chai Lover",
    rowCount: 2,
    note: "fueled by ginger chai.",
    bottomItems: ["Warm Cups", "Late Nights", "Pixel Polish", "Good Vibes"],
    seed: 83,
    isAccentSheet: true,
    letters: [
      ...seg("Ch", "left", 0, 1.18),
      ...seg("ai", "right", 0, 1.38),
      ...seg("Lo", "left", 1, 1.24),
      ...seg("ver", "right", 1, 0.96),
    ],
  },
  {
    // Act 6 (FINALE): Jack Of All Trades -> 3-row architectural lockup behind mascot:
    //   Row 0: Ja [Mascot] ck
    //   Row 1: Of [Mascot] All
    //   Row 2: Tra [Mascot] des
    slug: "jake-of-all-trades",
    title: "Jack Of All Trades",
    rowCount: 3,
    note: "every hat, one craft.",
    bottomItems: ["Design", "Engineering", "Motion", "Jack Of All Trades"],
    seed: 97,
    isAccentSheet: false,
    letters: [
      ...seg("Ja", "left", 0, 1.22),
      ...seg("ck", "right", 0, 1.16),
      ...seg("Of", "left", 1, 1.22),
      ...seg("All", "right", 1, 0.96),
      ...seg("Tra", "left", 2, 0.92),
      ...seg("des", "right", 2, 0.96),
    ],
  },
];

const MAX_LETTERS = 15;
const ACT_SEG = (1.0 - 0.22) / (ACTS.length - 1);

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smoothstep = (edge0: number, edge1: number, x: number) => {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

type ComputedLetterPose = {
  x: number;
  y: number;
  scaleX: number;
  scaleY: number;
};

function computeActLayout(
  act: ActConfig,
  vw: number,
  mascotW: number,
  mascotH: number
) {
  const halfMascot = mascotW * 0.5;
  // Consistent center clearance across every act so letters sit cleanly behind & flanking mascot
  const innerClearance = halfMascot * 0.66;

  // Shared fixed box dimensions across ALL 7 acts:
  // Every title holds the exact same outer width (2 * (innerClearance + colW)) and height (boxH)
  const boxH = mascotH * 0.72;
  const colW = Math.max(
    96,
    Math.min(vw * 0.45 - innerClearance, mascotH * 0.8)
  );

  const rowGap =
    act.rowCount === 3
      ? Math.max(4, Math.min(7, mascotH * 0.015))
      : Math.max(5, Math.min(8, mascotH * 0.018));
  const rowH = (boxH - (act.rowCount - 1) * rowGap) / act.rowCount;
  const F = rowH / 1.005;
  const gapPx = Math.max(3, Math.min(7, rowH * 0.042));

  const botBaseline = 0.33 * mascotH;
  const topEdgeY = botBaseline - boxH;
  const rowBaseline = (r: 0 | 1 | 2) =>
    botBaseline - (act.rowCount - 1 - r) * (rowH + rowGap);

  const poses: ComputedLetterPose[] = new Array(act.letters.length);

  // Measure tall pillar width (if any) on each side so row letters fill remaining column width
  const placeTallSide = (side: "left" | "right"): number => {
    const indices: number[] = [];
    act.letters.forEach((l, idx) => {
      if (l.side === side && l.row === "tall" && !l.mergeIntoTall) {
        indices.push(idx);
      }
    });
    if (!indices.length) return 0;

    const tallW = Math.min(colW * 0.44, rowH * 0.96);
    const totalRawW = indices.reduce(
      (sum, idx) => sum + GLYPH_METRICS[act.letters[idx].char].wF * F,
      0
    );
    const gapsW = Math.max(0, indices.length - 1) * gapPx;
    const fitX = (tallW - gapsW) / Math.max(1, totalRawW);

    let cursor = side === "left" ? -innerClearance : innerClearance;
    const ordered = side === "left" ? [...indices].reverse() : indices;
    for (const idx of ordered) {
      const m = GLYPH_METRICS[act.letters[idx].char];
      const w = m.wF * fitX * F;
      const sy = boxH / Math.max(1, m.hF * F);
      const y = botBaseline - (m.centerYF + m.hF * 0.5) * F * sy;
      poses[idx] = {
        x: side === "left" ? cursor - w * 0.5 : cursor + w * 0.5,
        y,
        scaleX: fitX,
        scaleY: sy,
      };
      cursor += side === "left" ? -(w + gapPx) : w + gapPx;
    }
    return tallW + gapPx;
  };

  const tallUsedLeft = placeTallSide("left");
  const tallUsedRight = placeTallSide("right");

  // Fit every row-side tightly into exact remaining colW with congested non-overlapping gapPx
  const placeRowSide = (side: "left" | "right", row: 0 | 1 | 2, availW: number) => {
    const indices: number[] = [];
    act.letters.forEach((l, idx) => {
      if (l.side === side && l.row === row && !l.mergeIntoTall) {
        indices.push(idx);
      }
    });
    if (!indices.length) return;

    const totalRawW = indices.reduce(
      (sum, idx) => sum + GLYPH_METRICS[act.letters[idx].char].wF * F,
      0
    );
    const gapsW = Math.max(0, indices.length - 1) * gapPx;
    const fitX = Math.max(0.2, (availW - gapsW) / Math.max(1, totalRawW));

    const startEdge =
      side === "left"
        ? -(innerClearance + tallUsedLeft)
        : innerClearance + tallUsedRight;
    let cursor = startEdge;
    const ordered = side === "left" ? [...indices].reverse() : indices;

    for (const idx of ordered) {
      const m = GLYPH_METRICS[act.letters[idx].char];
      const w = m.wF * fitX * F;
      const sy = rowH / Math.max(1, m.hF * F);
      const y = rowBaseline(row) - (m.centerYF + m.hF * 0.5) * F * sy;
      poses[idx] = {
        x: side === "left" ? cursor - w * 0.5 : cursor + w * 0.5,
        y,
        scaleX: fitX,
        scaleY: sy,
      };
      cursor += side === "left" ? -(w + gapPx) : w + gapPx;
    }
  };

  for (let r = 0 as 0 | 1 | 2; r < act.rowCount; r = (r + 1) as 0 | 1 | 2) {
    placeRowSide("left", r, Math.max(40, colW - tallUsedLeft));
    placeRowSide("right", r, Math.max(40, colW - tallUsedRight));
  }

  // Resolve any merged letter (Act 0's duplicate 'o') to exact tall pillar pose
  act.letters.forEach((l, idx) => {
    if (l.mergeIntoTall) {
      const tallIdx = act.letters.findIndex(
        (other) => other.row === "tall" && !other.mergeIntoTall
      );
      poses[idx] =
        tallIdx >= 0
          ? { ...poses[tallIdx] }
          : { x: -innerClearance, y: 0, scaleX: 1, scaleY: 1 };
    }
  });

  const leftOuterEdge = -(innerClearance + colW);
  return { F, topEdgeY, leftOuterEdge, poses };
}

export function PortfolioHeroSequence() {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const slotEvenRef = useRef<MascotPaperCrumpleHandle | null>(null);
  const slotOddRef = useRef<MascotPaperCrumpleHandle | null>(null);
  const slotEvenWrapRef = useRef<HTMLDivElement | null>(null);
  const slotOddWrapRef = useRef<HTMLDivElement | null>(null);
  const wordEvenRef = useRef<HTMLDivElement | null>(null);
  const wordOddRef = useRef<HTMLDivElement | null>(null);
  const letterEvenRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const letterOddRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const noteEvenRef = useRef<HTMLDivElement | null>(null);
  const noteOddRef = useRef<HTMLDivElement | null>(null);
  const dotRef = useRef<HTMLSpanElement | null>(null);
  const signatureRef = useRef<HTMLDivElement | null>(null);

  const [ripActive, setRipActive] = useState(false);
  const [activeActIdx, setActiveActIdx] = useState(0);
  const [evenActIdx, setEvenActIdx] = useState(0);
  const [oddActIdx, setOddActIdx] = useState(1);
  const [reducedMotion, setReducedMotion] = useState(false);

  const evenActIdxRef = useRef(0);
  const oddActIdxRef = useRef(1);

  useEffect(() => {
    if (typeof matchMedia === "undefined") return;
    const mq = matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReducedMotion(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  // Preload all 7 mascot cutouts into browser memory
  useEffect(() => {
    MASCOTS.forEach((m) => {
      const img = new Image();
      img.src = m.assetSrc;
    });
  }, []);

  // Sync WebGL textures when inactive ping-pong slot advances to its next act
  useEffect(() => {
    evenActIdxRef.current = evenActIdx;
    const act = ACTS[evenActIdx];
    const def = MASCOT_BY_SLUG[act.slug];
    slotEvenRef.current?.setAsset(def.assetSrc, def.alt, def.seed);
  }, [evenActIdx]);

  useEffect(() => {
    oddActIdxRef.current = oddActIdx;
    const act = ACTS[oddActIdx];
    const def = MASCOT_BY_SLUG[act.slug];
    slotOddRef.current?.setAsset(def.assetSrc, def.alt, def.seed);
  }, [oddActIdx]);

  useEffect(() => {
    let targetP = reducedMotion ? 1 : 0;
    let currentP = targetP;
    let rafId: number | null = null;
    let lastCrumpleEven = -1;
    let lastCrumpleOdd = -1;
    let ripped = reducedMotion;
    let curActiveAct = reducedMotion ? ACTS.length - 1 : 0;
    let curEven = reducedMotion ? 6 : 0;
    let curOdd = reducedMotion ? 5 : 1;

    const readScrollProgress = () => {
      const el = trackRef.current;
      if (!el) return 0;
      const rect = el.getBoundingClientRect();
      const scrollable = Math.max(1, el.offsetHeight - window.innerHeight);
      return clamp01(-rect.top / scrollable);
    };

    const getActWindow = (k: number, p: number) => {
      if (k === 0) {
        const exitT = smoothstep(0.2, 0.23, p);
        const appearMascot = smoothstep(0.11, 0.14, p);
        const unfold = smoothstep(0.12, 0.18, p);
        return {
          mascotAlpha: appearMascot * (1 - exitT),
          crumple: clamp01(1 - unfold + exitT * 0.85),
          exitOffset: exitT,
          noteAlpha: smoothstep(0.11, 0.16, p) * (1 - exitT),
        };
      }
      const s = 0.22 + (k - 1) * ACT_SEG;
      const isLast = k === ACTS.length - 1;
      const enterT = smoothstep(s + 0.005, s + 0.05, p);
      const exitT = isLast ? 0 : smoothstep(s + 0.115, s + 0.14, p);
      const appearMascot = smoothstep(s + 0.02, s + 0.045, p);
      const unfold = smoothstep(s + 0.03, s + 0.088, p);
      return {
        mascotAlpha: appearMascot * (1 - exitT),
        crumple: clamp01(1 - unfold + exitT * 0.85),
        enterT,
        exitOffset: exitT,
        noteAlpha: smoothstep(s + 0.045, s + 0.08, p) * (1 - exitT),
      };
    };

    const applyActSlot = (
      actIdx: number,
      p: number,
      vw: number,
      mascotW: number,
      mascotH: number,
      wordLayerEl: HTMLDivElement | null,
      letterEls: (HTMLSpanElement | null)[],
      noteEl: HTMLDivElement | null,
      mascotWrapEl: HTMLDivElement | null,
      mascotHandle: MascotPaperCrumpleHandle | null,
      lastCrumple: number
    ): number => {
      const act = ACTS[actIdx];
      const layout = computeActLayout(act, vw, mascotW, mascotH);
      const win = getActWindow(actIdx, p);

      if (wordLayerEl) {
        wordLayerEl.style.setProperty("--letter-f", `${layout.F.toFixed(1)}px`);
      }

      if (actIdx === 0) {
        const slotGapPx = Math.min(0.8 * layout.F, (vw * 0.88) / 9);
        const writePhase = smoothstep(0.006, 0.068, p);
        const rearrangePhase = smoothstep(0.068, 0.125, p);
        const dotFade = 1 - smoothstep(0.11, 0.135, p);

        if (dotRef.current) {
          const dotX =
            p < 0.006
              ? 0
              : lerp(-4.5 * slotGapPx, 4.5 * slotGapPx, writePhase) +
                rearrangePhase * 28;
          const dotScale = p < 0.006 ? 1 : lerp(1.15, 0.65, rearrangePhase);
          dotRef.current.style.transform = `translate3d(${dotX.toFixed(1)}px, 0, 0) scale(${dotScale.toFixed(3)})`;
          dotRef.current.style.opacity = String(
            (dotFade * (1 - win.exitOffset)).toFixed(3)
          );
        }

        for (let idx = 0; idx < MAX_LETTERS; idx++) {
          const el = letterEls[idx];
          if (!el) continue;
          const spec = act.letters[idx];
          if (!spec) {
            el.style.opacity = "0";
            continue;
          }

          const triggerAt = 0.008 + (idx / (act.letters.length - 1)) * 0.056;
          const appear = smoothstep(triggerAt, triggerAt + 0.016, p);
          const pose = layout.poses[idx];

          const sx = (spec.scrambledSlot ?? 0) * slotGapPx;
          const sy = spec.jitterY ?? 0;
          const sr = spec.jitterRot ?? 0;

          const arc =
            Math.sin(rearrangePhase * Math.PI) * (idx % 2 === 0 ? -24 : 20);
          const x = lerp(sx, pose.x, rearrangePhase);
          const y = lerp(sy, pose.y, rearrangePhase) + arc - win.exitOffset * 28;
          const rot = lerp(sr, 0, rearrangePhase);
          const baseScale = lerp(0.54, 0.72, appear);
          const sxFinal = lerp(baseScale, pose.scaleX, rearrangePhase);
          const syFinal = lerp(baseScale, pose.scaleY, rearrangePhase);

          const mergeFade = spec.mergeIntoTall
            ? 1 - smoothstep(0.085, 0.12, p)
            : 1;

          const nextGlyph =
            rearrangePhase > 0.38
              ? spec.char
              : (spec.scrambledChar ?? spec.char);
          if (el.textContent !== nextGlyph) {
            el.textContent = nextGlyph;
          }

          el.style.opacity = String(
            (appear * mergeFade * (1 - win.exitOffset)).toFixed(3)
          );
          el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${rot.toFixed(2)}deg) scale(${sxFinal.toFixed(3)}, ${syFinal.toFixed(3)})`;
        }
      } else {
        const enterT = win.enterT ?? 0;
        const s = 0.22 + (actIdx - 1) * ACT_SEG;

        for (let idx = 0; idx < MAX_LETTERS; idx++) {
          const el = letterEls[idx];
          if (!el) continue;
          const spec = act.letters[idx];
          if (!spec) {
            el.style.opacity = "0";
            continue;
          }
          if (el.textContent !== spec.char) {
            el.textContent = spec.char;
          }

          const stagger = (idx / Math.max(1, act.letters.length - 1)) * 0.032;
          const letterIn = smoothstep(s + 0.005 + stagger, s + 0.048 + stagger, p);
          const alpha = letterIn * (1 - win.exitOffset);
          const pose = layout.poses[idx];

          const ySlide = (1 - letterIn) * 38 - win.exitOffset * 26;
          const sxFinal = lerp(pose.scaleX * 0.82, pose.scaleX, enterT);
          const syFinal = lerp(pose.scaleY * 0.82, pose.scaleY, enterT);

          el.style.opacity = String(alpha.toFixed(3));
          el.style.transform = `translate3d(${pose.x.toFixed(1)}px, ${(pose.y + ySlide).toFixed(1)}px, 0) scale(${sxFinal.toFixed(3)}, ${syFinal.toFixed(3)})`;
        }
      }

      if (noteEl) {
        const noteW = noteEl.offsetWidth || 120;
        const noteX = layout.leftOuterEdge + noteW * 0.5;
        const noteY = layout.topEdgeY - 34;
        noteEl.style.opacity = String(win.noteAlpha.toFixed(3));
        noteEl.style.transform = `translate3d(${noteX.toFixed(1)}px, ${(noteY + (1 - win.noteAlpha) * 10 - win.exitOffset * 18).toFixed(1)}px, 0)`;
      }

      if (mascotWrapEl) {
        const settle = lerp(0.86, 1, clamp01(win.mascotAlpha + win.exitOffset));
        mascotWrapEl.style.opacity = String(win.mascotAlpha.toFixed(3));
        mascotWrapEl.style.transform = `translate3d(0, ${((1 - win.mascotAlpha) * 18 - win.exitOffset * 20).toFixed(1)}px, 0) scale(${settle.toFixed(3)})`;
      }

      if (Math.abs(win.crumple - lastCrumple) > 0.002) {
        mascotHandle?.setProgress(reducedMotion ? 0 : win.crumple);
        return win.crumple;
      }
      return lastCrumple;
    };

    const applyFrame = (p: number) => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const mascotW =
        slotEvenWrapRef.current?.offsetWidth ||
        Math.max(160, Math.min(310, Math.min(vw * 0.26, vh * 0.3)));
      const mascotH =
        slotEvenWrapRef.current?.offsetHeight || mascotW / 0.625652;

      const nextEven = p < 0.3 ? 0 : p < 0.56 ? 2 : p < 0.82 ? 4 : 6;
      const nextOdd = p < 0.43 ? 1 : p < 0.69 ? 3 : 5;

      if (nextEven !== curEven) {
        curEven = nextEven;
        setEvenActIdx(nextEven);
      }
      if (nextOdd !== curOdd) {
        curOdd = nextOdd;
        setOddActIdx(nextOdd);
      }

      let nextActive = 0;
      if (p >= 0.22) {
        nextActive = Math.min(
          ACTS.length - 1,
          1 + Math.floor((p - 0.22) / ACT_SEG)
        );
      }
      if (nextActive !== curActiveAct) {
        curActiveAct = nextActive;
        setActiveActIdx(nextActive);
      }

      const shouldRip = p >= 0.14;
      if (shouldRip !== ripped) {
        ripped = shouldRip;
        setRipActive(shouldRip);
      }

      const sigOpacity = smoothstep(0.11, 0.17, p);
      if (signatureRef.current) {
        signatureRef.current.style.opacity = String(sigOpacity.toFixed(3));
        signatureRef.current.style.pointerEvents =
          sigOpacity > 0.2 ? "auto" : "none";
        signatureRef.current.style.transform = `translate3d(0, ${((1 - sigOpacity) * -12).toFixed(1)}px, 0)`;
      }

      lastCrumpleEven = applyActSlot(
        evenActIdxRef.current,
        p,
        vw,
        mascotW,
        mascotH,
        wordEvenRef.current,
        letterEvenRefs.current,
        noteEvenRef.current,
        slotEvenWrapRef.current,
        slotEvenRef.current,
        lastCrumpleEven
      );

      lastCrumpleOdd = applyActSlot(
        oddActIdxRef.current,
        p,
        vw,
        mascotW,
        mascotH,
        wordOddRef.current,
        letterOddRefs.current,
        noteOddRef.current,
        slotOddWrapRef.current,
        slotOddRef.current,
        lastCrumpleOdd
      );
    };

    const tick = () => {
      const diff = targetP - currentP;
      if (Math.abs(diff) < 0.0008) {
        currentP = targetP;
        applyFrame(currentP);
        rafId = null;
        return;
      }
      currentP += diff * 0.14;
      applyFrame(currentP);
      rafId = requestAnimationFrame(tick);
    };

    const onScroll = () => {
      if (reducedMotion) return;
      targetP = readScrollProgress();
      if (rafId === null) {
        rafId = requestAnimationFrame(tick);
      }
    };

    targetP = reducedMotion ? 1 : readScrollProgress();
    currentP = targetP;
    applyFrame(currentP);

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, [reducedMotion]);

  const activeAct = ACTS[activeActIdx];
  const evenAct = ACTS[evenActIdx];
  const oddAct = ACTS[oddActIdx];
  const initialEvenMascot = MASCOT_BY_SLUG[ACTS[0].slug];
  const initialOddMascot = MASCOT_BY_SLUG[ACTS[1].slug];

  return (
    <div ref={trackRef} className="hero-scroll-track">
      <div className="hero-sticky-viewport">
        <TornPaperSection
          sheet={
            activeAct.isAccentSheet
              ? TORN_PAPER_PALETTES.vermilionStock.sheet
              : TORN_PAPER_PALETTES.vermilionStock.paper
          }
          paper={
            activeAct.isAccentSheet
              ? TORN_PAPER_PALETTES.vermilionStock.paper
              : TORN_PAPER_PALETTES.vermilionStock.sheet
          }
          sheetInk={activeAct.isAccentSheet ? "#ffffff" : "#14223b"}
          paperInk={activeAct.isAccentSheet ? "#14223b" : "#ffffff"}
          flapColor="#f7f5f0"
          seed={activeAct.seed}
          ridgeOffset={0.235}
          ridgeSlope={0.21}
          ridgePower={0.85}
          ripActive={ripActive}
          minHeight="100svh"
          className={`hero-torn-stage ${activeAct.isAccentSheet ? "is-act2" : ""}`}
          paperChildren={
            <div className="hero-role-strip font-zeyada">
              <svg viewBox="0 0 24 24" className="hero-sparkle" aria-hidden="true">
                <path
                  fill="currentColor"
                  d="M12 2L14.6 9.4L22 12L14.6 14.6L12 22L9.4 14.6L2 12L9.4 9.4L12 2Z"
                />
              </svg>
              <div className="hero-role-items">
                {activeAct.bottomItems.map((item, i) => (
                  <span key={item} className="hero-role-entry">
                    {i > 0 && (
                      <span className="hero-sep" aria-hidden="true">
                        |
                      </span>
                    )}
                    <span>{item}</span>
                  </span>
                ))}
              </div>
              <svg viewBox="0 0 24 24" className="hero-sparkle" aria-hidden="true">
                <path
                  fill="currentColor"
                  d="M12 2L14.6 9.4L22 12L14.6 14.6L12 22L9.4 14.6L2 12L9.4 9.4L12 2Z"
                />
              </svg>
            </div>
          }
        >
          <div className="hero-paper-grid" aria-hidden="true" />

          {/* Top bar: Buy Me a Chai + Signature + 2026 pill badge (Hero sequence only) */}
          <header ref={signatureRef} className="hero-top-bar">
            <BuyMeChaiNav />
            <div className="hero-signature-wrap">
              <span className="hero-rule" aria-hidden="true" />
              <span className="font-zeyada hero-signature">Jay Suryawanshi</span>
              <span className="hero-rule" aria-hidden="true" />
            </div>
            <div className="hero-year-pill font-zeyada">
              <svg viewBox="0 0 24 24" className="hero-sparkle" aria-hidden="true">
                <path
                  fill="currentColor"
                  d="M12 2L14.6 9.4L22 12L14.6 14.6L12 22L9.4 14.6L2 12L9.4 9.4L12 2Z"
                />
              </svg>
              <span>2026</span>
            </div>
          </header>

          <div className="hero-center-stage">
            {/* Even & Odd handwritten Zeyada captions */}
            <div ref={noteEvenRef} className="hero-crafted-label font-zeyada">
              {evenAct.note}
            </div>
            <div ref={noteOddRef} className="hero-crafted-label font-zeyada">
              {oddAct.note}
            </div>

            {/* Centered landing dot `.` */}
            <span ref={dotRef} className="hero-writing-dot" aria-hidden="true" />

            {/* Even word layer (acts 0, 2, 4, 6 — warm paper sheet, electric blue type) */}
            <div
              ref={wordEvenRef}
              className="hero-word-layer"
              aria-label={evenAct.title}
            >
              {Array.from({ length: MAX_LETTERS }, (_, idx) => (
                <span
                  key={idx}
                  ref={(el) => {
                    letterEvenRefs.current[idx] = el;
                  }}
                  className="hero-letter font-causing-massive"
                  aria-hidden="true"
                />
              ))}
            </div>

            {/* Odd word layer (acts 1, 3, 5 — electric blue sheet, crisp white type) */}
            <div
              ref={wordOddRef}
              className="hero-word-layer hero-word-layer-act2"
              aria-label={oddAct.title}
            >
              {Array.from({ length: MAX_LETTERS }, (_, idx) => (
                <span
                  key={idx}
                  ref={(el) => {
                    letterOddRefs.current[idx] = el;
                  }}
                  className="hero-letter hero-letter-act2 font-causing-massive"
                  aria-hidden="true"
                />
              ))}
            </div>

            {/* Ping-pong WebGL Slot Even */}
            <div ref={slotEvenWrapRef} className="hero-mascot-center">
              <MascotPaperCrumple
                ref={slotEvenRef}
                src={initialEvenMascot.assetSrc}
                alt={initialEvenMascot.alt}
                aspectRatio={initialEvenMascot.aspectRatio}
                seed={initialEvenMascot.seed}
                trigger="manual"
                initialProgress={reducedMotion ? 0 : 1}
                intensity={1.1}
              />
            </div>

            {/* Ping-pong WebGL Slot Odd */}
            <div ref={slotOddWrapRef} className="hero-mascot-center">
              <MascotPaperCrumple
                ref={slotOddRef}
                src={initialOddMascot.assetSrc}
                alt={initialOddMascot.alt}
                aspectRatio={initialOddMascot.aspectRatio}
                seed={initialOddMascot.seed}
                trigger="manual"
                initialProgress={reducedMotion ? 0 : 1}
                intensity={1.1}
              />
            </div>
          </div>
        </TornPaperSection>
      </div>
    </div>
  );
}

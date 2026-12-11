"use client";

import * as React from "react";
import {
  FLAPS,
  START,
  TORN_PAPER_PALETTES,
  XS,
  clamp01,
  easeInOut,
  easeTear,
  flapOpen,
  flapPoly,
  generatePaperGrainDataUrl,
  introYs,
  makeTear,
  mixHex,
  morphYs,
  polyD,
  sheetD,
  type Flap,
  type Tear,
} from "../../lib/paperTear";

export type TornPaperSectionHandle = {
  /** Morphs the torn ridge and curled flaps into a fresh seed edge. */
  rerip: (nextSeed?: number) => void;
};

export type TornPaperSectionProps = {
  /** Content placed on the upper colored sheet layer. */
  children?: React.ReactNode;
  /** Optional content placed on the exposed lower paper layer beneath the tear. */
  paperChildren?: React.ReactNode;
  /** Top colored sheet hex color. Defaults to electric blue (#1a7ff0). */
  sheet?: string;
  /** Exposed paper hex color beneath the tear. Defaults to #f3f3f1. */
  paper?: string;
  /** Ink color for content on the colored sheet. Defaults to #ffffff. */
  sheetInk?: string;
  /** Ink color for content on the exposed paper. Defaults to `sheet`. */
  paperInk?: string;
  /** Deterministic tear pattern seed. Changing this morphs to the new edge. */
  seed?: number;
  /** Shifts tear height vertically (-0.25 to +0.25) to fit your section proportions. */
  ridgeOffset?: number;
  /** Controls how steeply the tear slopes from center peak toward the edges. Defaults to 0.3. */
  ridgeSlope?: number;
  /** Controls the curve exponent of the tear slope from center to edges. Defaults to 1.35. */
  ridgePower?: number;
  /** Trigger the opening rip immediately on mount instead of waiting for scroll. */
  ripOnMount?: boolean;
  /** Optional explicit boolean controlling when the opening rip fires. */
  ripActive?: boolean;
  /** Optional override color for the curled back-of-sheet flaps. */
  flapColor?: string;
  /** Optional minimal pushpin control to let visitors pull & re-rip the edge. */
  showPin?: boolean;
  /** Section height or minHeight CSS value. Defaults to "100svh". */
  minHeight?: number | string;
  /** Callback invoked after re-ripping with the new seed. */
  onRerip?: (seed: number) => void;
  className?: string;
  style?: React.CSSProperties;
};

function useReducedMotion(): boolean {
  const [reduced, setReduced] = React.useState(false);
  React.useEffect(() => {
    if (typeof matchMedia === "undefined") return;
    const mq = matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  return reduced;
}

/** Optional glossy pushpin shaded dynamically from the sheet color. */
function PushpinGraphic({ base, id }: { base: string; id: string }) {
  const hi = mixHex(base, "#ffffff", 0.62);
  const mid = base;
  const lo = mixHex(base, "#000000", 0.42);
  const deep = mixHex(base, "#000000", 0.66);
  const transition = { transition: "stop-color .7s ease" };

  const sideGradient = (gid: string) => (
    <linearGradient id={gid} x1="0" x2="1" y1="0" y2="0">
      <stop offset="0" style={{ ...transition, stopColor: lo }} />
      <stop offset=".24" style={{ ...transition, stopColor: mid }} />
      <stop offset=".4" style={{ ...transition, stopColor: hi }} />
      <stop offset=".58" style={{ ...transition, stopColor: mid }} />
      <stop offset="1" style={{ ...transition, stopColor: deep }} />
    </linearGradient>
  );

  return (
    <svg viewBox="0 0 100 200" className="tpb-pin-svg" aria-hidden="true">
      <defs>
        {sideGradient(id + "s")}
        <radialGradient id={id + "t"} cx=".38" cy=".3" r=".8">
          <stop offset="0" style={{ ...transition, stopColor: hi }} />
          <stop offset=".55" style={{ ...transition, stopColor: mid }} />
          <stop offset="1" style={{ ...transition, stopColor: lo }} />
        </radialGradient>
        <linearGradient id={id + "n"} x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#5b616b" />
          <stop offset=".4" stopColor="#f4f5f7" />
          <stop offset=".7" stopColor="#a3a9b2" />
          <stop offset="1" stopColor="#4a4f57" />
        </linearGradient>
        <filter id={id + "b"} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="1.4" />
        </filter>
      </defs>
      <path d="M48.3 112h3.4l-.7 76-1 4-1-4z" fill={`url(#${id}n)`} />
      <ellipse cx="50" cy="191.5" rx="3.2" ry="1.1" fill="#0b1a33" opacity=".35" />
      <path d="M28 103v6.5a22 7 0 0 0 44 0V103z" fill={`url(#${id}s)`} />
      <ellipse cx="50" cy="103" rx="22" ry="7" fill={`url(#${id}t)`} />
      <path
        d="M41.5 38c1.6 16 4.6 26 3 36-1.8 10-13 19-14.6 29h40.2c-1.6-10-12.8-19-14.6-29-1.6-10 1.4-20 3-36z"
        fill={`url(#${id}s)`}
      />
      <path d="M16 22v14a34 13 0 0 0 68 0V22z" fill={`url(#${id}s)`} />
      <ellipse cx="50" cy="22" rx="34" ry="13" fill={`url(#${id}t)`} />
      <ellipse cx="50" cy="22" rx="33" ry="12.3" fill="none" stroke="#fff" strokeOpacity=".28" strokeWidth=".8" />
      <ellipse cx="37" cy="17.5" rx="12" ry="4" fill="#fff" opacity=".7" filter={`url(#${id}b)`} />
      <path
        d="M22 38c4 4.5 9.5 6.4 15 7"
        stroke="#fff"
        strokeOpacity=".35"
        strokeWidth="2"
        fill="none"
        strokeLinecap="round"
        filter={`url(#${id}b)`}
      />
      <path
        d="M45 50c.8 8 1.6 14 .8 22"
        stroke="#fff"
        strokeOpacity=".45"
        strokeWidth="1.6"
        fill="none"
        strokeLinecap="round"
      />
    </svg>
  );
}

const BACKDROP_CSS = `
.tpb{position:relative;display:flex;flex-direction:column;overflow:hidden;container-type:inline-size;background:var(--tpb-sheet);color:var(--tpb-on-sheet);isolation:isolate;transition:background-color .55s var(--ease),color .55s var(--ease);--ease:cubic-bezier(.22,1,.36,1)}
.tpb-stage{position:absolute;left:0;top:0;width:100%;height:100%;max-width:none;display:block;pointer-events:none;z-index:0}
.tpb.is-hit .tpb-sheet-g{animation:tpb-hit .32s cubic-bezier(.3,.7,.4,1)}
.tpb-sheet{fill:var(--tpb-sheet);transition:fill .55s var(--ease)}
.tpb-paper{fill:var(--tpb-paper);transition:fill .55s var(--ease)}
.tpb-rim{fill:var(--tpb-rim);transition:fill .55s var(--ease)}
.tpb-sheet-layer{position:relative;z-index:2;flex:1;color:var(--tpb-on-sheet)}
.tpb-paper-layer{position:relative;z-index:4;margin-top:auto;color:var(--tpb-on-paper);transition:opacity .45s ease .25s}
.tpb:not(.s3) .tpb-paper-layer{opacity:0;pointer-events:none;transition-delay:0s}
.tpb-pin{position:absolute;z-index:3;left:50%;top:64%;width:max(46px,9cqmin);height:max(92px,18cqmin);transform:translate(-50%,-100%);cursor:pointer;background:none;border:0;padding:0;margin:0;-webkit-tap-highlight-color:transparent;touch-action:manipulation}
.tpb-tilt{position:absolute;inset:0;transform-origin:50% 100%;transform:rotate(calc(5deg + var(--tilt,0deg)));transition:transform .7s var(--ease)}
.tpb-drop,.tpb-body{position:absolute;inset:0;transform-origin:50% 100%}
.tpb-body{transition:transform .32s var(--ease)}
.tpb-pin-svg{position:absolute;inset:0;width:100%;height:100%;max-width:none;display:block;overflow:visible}
.tpb-shadow{position:absolute;right:50%;bottom:-.5%;width:150%;height:24%;transform-origin:100% 50%;transform:rotate(16deg);transition:transform .45s var(--ease),opacity .45s}
.tpb-shadow::before,.tpb-shadow::after{content:'';position:absolute;top:50%;border-radius:50%;transform:translateY(-50%)}
.tpb-shadow::before{right:0;width:100%;height:24%;background:linear-gradient(90deg,transparent,rgba(9,22,48,.26) 60%,rgba(9,22,48,.42));filter:blur(2px)}
.tpb-shadow::after{left:-6%;width:60%;height:100%;background:radial-gradient(closest-side,rgba(9,22,48,.22),transparent);filter:blur(3px)}
.tpb:not(.s2) .tpb-pin{opacity:0;pointer-events:none}
.tpb.s2 .tpb-drop{animation:tpb-drop .62s cubic-bezier(.5,0,.75,0) both}
.tpb.s2 .tpb-shadow{animation:tpb-shade .62s cubic-bezier(.5,0,.75,0) both}
.tpb-pin:hover .tpb-body{transform:translateY(-3%)}
.tpb-pin:hover .tpb-shadow{transform:rotate(16deg) translateX(-5%) scaleX(1.06)}
.tpb-pin[data-pin=lift] .tpb-body{transform:translateY(-22%) rotate(-10deg);transition-duration:.3s}
.tpb-pin[data-pin=lift] .tpb-shadow{transform:rotate(16deg) translateX(-26%) scale(1.25);opacity:.55}
.tpb-pin[data-pin=stab] .tpb-body{animation:tpb-stab .42s cubic-bezier(.55,0,.8,.2) both}
@keyframes tpb-hit{0%{transform:translateY(0)}30%{transform:translateY(2px)}60%{transform:translateY(-.5px)}100%{transform:translateY(0)}}
@keyframes tpb-drop{0%{transform:translateY(-62cqh) rotate(-28deg) scale(1.5);opacity:0}25%{opacity:1}80%{transform:translateY(0) rotate(3deg) scale(1)}90%{transform:scale(1.04,.95)}100%{transform:none;opacity:1}}
@keyframes tpb-shade{0%{transform:rotate(16deg) translateX(-60%) scale(2.4);opacity:0}80%{transform:rotate(16deg);opacity:1}100%{transform:rotate(16deg);opacity:1}}
@keyframes tpb-stab{0%{transform:translateY(-22%) rotate(-10deg)}70%{transform:translateY(1.5%) rotate(1deg)}100%{transform:none}}
@media (prefers-reduced-motion: reduce){.tpb *,.tpb *::before,.tpb *::after{animation:none!important;transition-duration:.01s!important;transition-delay:0s!important}}
`;

/**
 * Reusable torn-paper section backdrop with electric-blue sheet & paper colors,
 * procedural canvas grain, jagged white-fibre tear ridge, and pointer-reactive curled flaps.
 */
export const TornPaperSection = React.forwardRef<
  TornPaperSectionHandle,
  TornPaperSectionProps
>(function TornPaperSection(
  {
    children,
    paperChildren,
    sheet = TORN_PAPER_PALETTES.electricBlue.sheet,
    paper = TORN_PAPER_PALETTES.electricBlue.paper,
    sheetInk = TORN_PAPER_PALETTES.electricBlue.sheetInk,
    paperInk,
    seed = 7,
    ridgeOffset = 0,
    ridgeSlope = 0.3,
    ridgePower = 1.35,
    ripOnMount = false,
    ripActive,
    flapColor,
    showPin = false,
    minHeight = "100svh",
    onRerip,
    className = "",
    style,
  },
  ref
) {
  const uid = React.useId().replace(/[^a-zA-Z0-9]/g, "");
  const rootRef = React.useRef<HTMLElement>(null);
  const svgRef = React.useRef<SVGSVGElement>(null);
  const sheetRef = React.useRef<SVGPathElement>(null);
  const rimRef = React.useRef<SVGPathElement>(null);
  const flapRefs = React.useRef<(SVGPathElement | null)[]>([]);
  const gradRefs = React.useRef<(SVGLinearGradientElement | null)[]>([]);
  const pinRef = React.useRef<HTMLButtonElement>(null);
  const timers = React.useRef<number[]>([]);

  const still = useReducedMotion();
  const [stage, setStage] = React.useState(0);
  const [hit, setHit] = React.useState(false);
  const [visible, setVisible] = React.useState(
    ripActive !== undefined ? ripActive : ripOnMount
  );
  const [pinState, setPinState] = React.useState<"idle" | "lift" | "stab">("idle");
  const [grain, setGrain] = React.useState("");

  const stateRef = React.useRef({
    W: 0,
    H: 0,
    tear: makeTear(seed, undefined, ridgeOffset, ridgeSlope, ridgePower),
    prev: null as Tear | null,
    from: [] as number[],
    ys: [] as number[],
    mode: "wait" as "wait" | "intro" | "morph" | "rest",
    t0: 0,
    dur: 1,
    raf: 0,
    px: -1e4,
    py: -1e4,
    lift: new Array(FLAPS).fill(0) as number[],
    still: false,
    busy: false,
    seed,
    ridgeOffset,
    ridgeSlope,
    ridgePower,
  });
  const s = stateRef.current;
  s.still = still;
  s.ridgeOffset = ridgeOffset;
  s.ridgeSlope = ridgeSlope;
  s.ridgePower = ridgePower;

  const later = React.useCallback((fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms));
  }, []);

  const frame = React.useCallback(
    (now: number) => {
      s.raf = 0;
      const { W, H, tear } = s;
      if (!W || !H) return;

      let busy = false;
      let ys: number[];
      const open = new Array(FLAPS).fill(1);
      const openOld = new Array(FLAPS).fill(0);

      if (s.mode === "wait") {
        ys = tear.ys.map(() => START);
        open.fill(0);
      } else if (s.mode === "intro") {
        const p = (now - s.t0) / s.dur;
        ys = introYs(tear, Math.min(1, p));
        tear.flaps.forEach((f, k) => {
          open[k] = flapOpen(tear, f, Math.min(1, p));
        });
        if (p >= 1) s.mode = "rest";
        else busy = true;
      } else if (s.mode === "morph") {
        const p = (now - s.t0) / s.dur;
        ys = morphYs(s.from, tear, Math.min(1, p));
        open.fill(easeTear((p - 0.5) / 0.5));
        openOld.fill(1 - easeInOut(p / 0.35));
        if (p >= 1) s.mode = "rest";
        else busy = true;
      } else {
        ys = tear.ys;
      }
      s.ys = ys;

      // Curled flaps subtly lift toward a nearby pointer
      tear.flaps.forEach((f, k) => {
        const b = Math.min(ys.length - 1, f.at + f.span);
        const mx = ((XS[f.at] + XS[b]) / 2) * W;
        const my = ((ys[f.at] + ys[b]) / 2) * H;
        const target = s.still
          ? 0
          : clamp01(
              1 - Math.hypot(s.px - mx, s.py - my) / (0.2 * Math.max(W, 520))
            );
        s.lift[k] += (target - s.lift[k]) * 0.14;
        if (Math.abs(target - s.lift[k]) > 0.003) busy = true;
        open[k] *= 1 + 0.32 * s.lift[k];
      });

      sheetRef.current?.setAttribute("d", sheetD(ys, W, H, tear.rim));
      rimRef.current?.setAttribute("d", sheetD(ys, W, H));

      const drawFlap = (k: number, f: Flap | undefined, o: number) => {
        const el = flapRefs.current[k];
        const g = gradRefs.current[k];
        if (!el || !g) return;
        if (!f || o < 0.01) {
          el.setAttribute("d", "");
          return;
        }
        const pts = flapPoly(ys, f, W, H, o);
        el.setAttribute("d", polyD(pts));
        const b = Math.min(ys.length - 1, f.at + f.span);
        const tip = pts[f.span + 3];
        g.setAttribute("x1", String(((XS[f.at] + XS[b]) / 2) * W));
        g.setAttribute("y1", String(((ys[f.at] + ys[b]) / 2) * H));
        g.setAttribute("x2", String(tip[0]));
        g.setAttribute("y2", String(tip[1]));
      };

      for (let k = 0; k < FLAPS; k++) {
        drawFlap(k, tear.flaps[k], open[k]);
        drawFlap(FLAPS + k, s.prev?.flaps[k], openOld[k]);
      }

      if (busy) s.raf = requestAnimationFrame(frame);
    },
    [s]
  );

  const kick = React.useCallback(() => {
    if (!s.raf && typeof requestAnimationFrame !== "undefined") {
      s.raf = requestAnimationFrame(frame);
    }
  }, [s, frame]);

  React.useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      s.W = el.clientWidth;
      s.H = el.clientHeight;
      const svg = svgRef.current;
      if (svg) {
        svg.setAttribute("width", String(s.W));
        svg.setAttribute("height", String(s.H));
        svg.setAttribute("viewBox", `0 0 ${s.W} ${s.H}`);
      }
      kick();
    });
    ro.observe(el);
    return () => {
      ro.disconnect();
      cancelAnimationFrame(s.raf);
      s.raf = 0;
    };
  }, [s, kick]);

  React.useEffect(() => {
    if (ripActive !== undefined) {
      setVisible(ripActive);
      return;
    }
    if (ripOnMount) {
      setVisible(true);
      return;
    }
    const el = rootRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), {
      threshold: 0.2,
    });
    io.observe(el);
    return () => io.disconnect();
  }, [ripActive, ripOnMount]);

  React.useEffect(() => {
    setGrain(generatePaperGrainDataUrl(42));
  }, []);

  React.useEffect(() => {
    if (!visible) {
      if (ripActive === false && stage > 0) {
        timers.current.forEach((id) => clearTimeout(id));
        timers.current = [];
        setHit(false);
        setStage(0);
        s.mode = "wait";
        kick();
      }
      return;
    }
    if (stage > 0) return;
    if (still) {
      setStage(3);
      s.mode = "rest";
      kick();
      return;
    }
    setStage(1);
    later(() => setStage(2), showPin ? 460 : 120);
    later(
      () => {
        setHit(true);
        setStage(3);
        s.mode = "intro";
        s.t0 = performance.now();
        s.dur = 1450;
        kick();
      },
      showPin ? 960 : 220
    );
    later(() => setHit(false), showPin ? 1300 : 560);
  }, [visible, ripActive, stage, still, showPin, s, kick, later]);

  React.useEffect(
    () => () => {
      timers.current.forEach((id) => clearTimeout(id));
    },
    []
  );

  React.useEffect(() => {
    if (seed === s.seed) return;
    s.seed = seed;
    s.prev = s.tear;
    s.from = s.ys.length ? s.ys : s.tear.ys;
    s.tear = makeTear(seed, undefined, s.ridgeOffset, s.ridgeSlope, s.ridgePower);
    if (s.mode !== "wait") {
      s.mode = still ? "rest" : "morph";
      s.t0 = performance.now();
      s.dur = 1100;
    }
    kick();
  }, [seed, still, s, kick]);

  const rerip = React.useCallback(
    (nextSeed?: number) => {
      if (s.busy) return;
      const targetSeed = nextSeed ?? s.seed + 1;
      const swap = () => {
        s.seed = targetSeed;
        s.prev = s.tear;
        s.from = s.ys.length ? s.ys : s.tear.ys;
        s.tear = makeTear(targetSeed, undefined, s.ridgeOffset, s.ridgeSlope, s.ridgePower);
      };

      if (still) {
        swap();
        s.prev = null;
        s.mode = "rest";
        kick();
        onRerip?.(targetSeed);
        return;
      }

      s.busy = true;
      if (showPin) setPinState("lift");
      later(
        () => {
          swap();
          s.mode = "morph";
          s.t0 = performance.now();
          s.dur = 1150;
          kick();
        },
        showPin ? 280 : 0
      );
      if (showPin) {
        later(() => setPinState("stab"), 1240);
      }
      later(
        () => {
          if (showPin) setPinState("idle");
          s.busy = false;
          onRerip?.(targetSeed);
        },
        showPin ? 1680 : 1180
      );
    },
    [s, still, showPin, kick, later, onRerip]
  );

  React.useImperativeHandle(ref, () => ({ rerip }), [rerip]);

  const onPointerMove = (e: React.PointerEvent) => {
    const el = rootRef.current;
    if (!el || s.still) return;
    const r = el.getBoundingClientRect();
    s.px = e.clientX - r.left;
    s.py = e.clientY - r.top;
    if (showPin) {
      const tilt = Math.max(-9, Math.min(9, (s.px / r.width - 0.5) * 18));
      pinRef.current?.style.setProperty("--tilt", tilt.toFixed(2) + "deg");
    }
    kick();
  };

  const onPointerLeave = () => {
    s.px = -1e4;
    s.py = -1e4;
    if (showPin) {
      pinRef.current?.style.setProperty("--tilt", "0deg");
    }
    kick();
  };

  const pinBase = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(sheet)
    ? sheet
    : TORN_PAPER_PALETTES.electricBlue.sheet;
  const flapBase =
    flapColor && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(flapColor)
      ? flapColor
      : mixHex(
          /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(paper)
            ? paper
            : TORN_PAPER_PALETTES.electricBlue.paper,
          "#ffffff",
          0.35
        );

  const vars = {
    minHeight: typeof minHeight === "number" ? `${minHeight}px` : minHeight,
    "--tpb-sheet": sheet,
    "--tpb-paper": paper,
    "--tpb-on-sheet": sheetInk,
    "--tpb-on-paper": paperInk ?? sheet,
    "--tpb-rim": mixHex(flapBase, "#ffffff", 0.6),
    ...style,
  } as React.CSSProperties;

  const cls = [
    "tpb",
    stage >= 1 && "s1",
    stage >= 2 && "s2",
    stage >= 3 && "s3",
    hit && "is-hit",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <section
      ref={rootRef}
      className={cls}
      style={vars}
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
    >
      <style>{BACKDROP_CSS}</style>

      <svg ref={svgRef} className="tpb-stage" aria-hidden="true">
        <defs>
          <radialGradient id={uid + "v"} cx=".5" cy=".78" r=".75">
            <stop offset=".45" stopColor="#fff" stopOpacity="0" />
            <stop offset="1" stopColor="#0d1c38" stopOpacity=".07" />
          </radialGradient>
          <linearGradient id={uid + "l"} x1="0" y1="0" x2=".35" y2="1">
            <stop offset="0" stopColor="#fff" stopOpacity=".13" />
            <stop offset=".55" stopColor="#fff" stopOpacity="0" />
            <stop offset="1" stopColor="#001033" stopOpacity=".12" />
          </linearGradient>
          {grain && (
            <pattern
              id={uid + "g"}
              width="160"
              height="160"
              patternUnits="userSpaceOnUse"
            >
              <image href={grain} width="160" height="160" />
            </pattern>
          )}
          <filter id={uid + "d"} x="-5%" y="-5%" width="110%" height="120%">
            <feDropShadow
              dx="0"
              dy="3"
              stdDeviation="3.5"
              floodColor="#0a1a3a"
              floodOpacity=".3"
            />
          </filter>
          <filter id={uid + "f"} x="-30%" y="-30%" width="160%" height="170%">
            <feDropShadow
              dx="-2"
              dy="4"
              stdDeviation="4"
              floodColor="#0a1a3a"
              floodOpacity=".26"
            />
          </filter>
          {Array.from({ length: FLAPS * 2 }, (_, k) => (
            <linearGradient
              key={k}
              id={uid + "fg" + k}
              ref={(el) => {
                gradRefs.current[k] = el;
              }}
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0" stopColor={mixHex(flapBase, "#1c2a44", 0.34)} />
              <stop offset=".5" stopColor={mixHex(flapBase, "#1c2a44", 0.08)} />
              <stop offset="1" stopColor="#ffffff" />
            </linearGradient>
          ))}
          <path id={uid + "s"} ref={sheetRef} />
        </defs>

        <rect className="tpb-paper" width="100%" height="100%" />
        <rect
          width="100%"
          height="100%"
          fill={`url(#${uid}v)`}
          style={{ mixBlendMode: "multiply" }}
        />
        {grain && (
          <rect width="100%" height="100%" fill={`url(#${uid}g)`} opacity=".32" />
        )}

        <g className="tpb-sheet-g" filter={`url(#${uid}d)`}>
          <path ref={rimRef} className="tpb-rim" />
          <use href={`#${uid}s`} className="tpb-sheet" />
        </g>

        <use href={`#${uid}s`} fill={`url(#${uid}l)`} />
        {grain && (
          <use href={`#${uid}s`} fill={`url(#${uid}g)`} opacity=".5" />
        )}

        <g filter={`url(#${uid}f)`}>
          {Array.from({ length: FLAPS * 2 }, (_, k) => (
            <path
              key={k}
              ref={(el) => {
                flapRefs.current[k] = el;
              }}
              fill={`url(#${uid}fg${k})`}
            />
          ))}
        </g>
      </svg>

      {showPin && (
        <button
          ref={pinRef}
          type="button"
          className="tpb-pin"
          data-pin={pinState}
          onClick={() => rerip()}
          aria-label="Re-pin: tear a new edge"
          title="Pull the pin"
        >
          <span className="tpb-shadow" aria-hidden="true" />
          <span className="tpb-tilt">
            <span className="tpb-drop">
              <span className="tpb-body">
                <PushpinGraphic base={pinBase} id={uid + "p"} />
              </span>
            </span>
          </span>
        </button>
      )}

      {children && <div className="tpb-sheet-layer">{children}</div>}
      {paperChildren && <div className="tpb-paper-layer">{paperChildren}</div>}
    </section>
  );
});

export default TornPaperSection;

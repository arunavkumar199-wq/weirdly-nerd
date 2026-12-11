import React, {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
} from "react";
import {
  createPaperCrumple,
  type CrumplePhase,
  type CrumpleTrigger,
  type PaperCrumpleController,
} from "../lib/paperCrumpleEngine";

export type { CrumplePhase, CrumpleTrigger };

export interface MascotPaperCrumpleProps {
  /** Path or URL to the transparent RGBA cutout PNG. */
  src: string;
  /** Accessible alternative text for the mascot cutout. */
  alt: string;
  /** Aspect ratio (width / height) used to reserve responsive space without layout shift. */
  aspectRatio?: number;
  /** Animation trigger mode. Defaults to "load". */
  trigger?: CrumpleTrigger;
  /** Total active crumple + unfold duration in ms. Defaults to 2800. */
  durationMs?: number;
  /** Hold duration in the crumpled paper ball state in ms. Defaults to 380. */
  holdMs?: number;
  /** Initial rest delay before on-load animation starts in ms. Defaults to 260. */
  initialDelayMs?: number;
  /** Whether to repeat: false (once), true (loop), or finite play count. Defaults to false. */
  repeat?: boolean | number;
  /** Deterministic fold seed (produces distinct crease geometry per mascot). Defaults to 1. */
  seed?: number;
  /** Crumple tightness multiplier. Defaults to 1. */
  intensity?: number;
  /** Mesh X subdivisions (Y scales automatically by aspect ratio). Defaults to 80. */
  segmentsX?: number;
  /** Optional starting crumple progress (0 = flat, 1 = crumpled ball). Defaults to 0. */
  initialProgress?: number;
  /** Overlay the site paper grain and 28px grid strictly onto the mascot silhouette. Defaults to true. */
  paperTexture?: boolean;
  /** Optional class name for the outer container. */
  className?: string;
  /** Optional inline styles for the outer container. */
  style?: React.CSSProperties;
  /** Optional callback for phase/progress inspection. */
  onStateChange?: (state: {
    phase: CrumplePhase;
    progress: number;
    webglActive: boolean;
  }) => void;
}

export interface MascotPaperCrumpleHandle {
  play: () => void;
  reset: () => void;
  setProgress: (progress: number) => void;
  setAsset: (src: string, alt: string, seed?: number) => void;
}

export const MascotPaperCrumple = forwardRef<
  MascotPaperCrumpleHandle,
  MascotPaperCrumpleProps
>(function MascotPaperCrumple(
  {
    src,
    alt,
    aspectRatio = 0.62,
    trigger = "load",
    durationMs = 2800,
    holdMs = 380,
    initialDelayMs = 260,
    repeat = false,
    seed = 1,
    intensity = 1,
    segmentsX = 80,
    initialProgress = 0,
    paperTexture = true,
    className,
    style,
    onStateChange,
  },
  ref
) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<PaperCrumpleController | null>(null);
  const onStateChangeRef = useRef(onStateChange);
  onStateChangeRef.current = onStateChange;

  useImperativeHandle(
    ref,
    () => ({
      play: () => controllerRef.current?.play(),
      reset: () => controllerRef.current?.reset(),
      setProgress: (p: number) => controllerRef.current?.setProgress(p),
      setAsset: (nextSrc: string, nextAlt: string, nextSeed?: number) =>
        controllerRef.current?.setAsset(nextSrc, nextAlt, nextSeed),
    }),
    []
  );

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;

    const controller = createPaperCrumple({
      container: el,
      assetSrc: src,
      alt,
      trigger,
      durationMs,
      holdMs,
      initialDelayMs,
      repeat,
      seed,
      intensity,
      segmentsX,
      initialProgress,
      paperTexture,
      onStateChange: (state) => onStateChangeRef.current?.(state),
    });

    controllerRef.current = controller;

    return () => {
      controller.destroy();
      controllerRef.current = null;
    };
  }, [
    src,
    alt,
    trigger,
    durationMs,
    holdMs,
    initialDelayMs,
    repeat,
    seed,
    intensity,
    segmentsX,
    initialProgress,
    paperTexture,
  ]);

  return (
    <div
      ref={hostRef}
      className={className}
      style={{
        position: "relative",
        width: "100%",
        aspectRatio: String(aspectRatio),
        background: "transparent",
        ...style,
      }}
    />
  );
});

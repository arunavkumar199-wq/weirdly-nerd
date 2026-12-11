import gsap from "gsap";
import type { ShowcaseSlotConfig } from "./showcase-data";

export interface ShowcaseAnimationOptions {
  panelEl: HTMLElement;
  headingEl: HTMLElement | null;
  featuredOverlayEl: HTMLElement | null;
  cardEls: (HTMLElement | null)[];
  slots: ShowcaseSlotConfig[];
  featuredIndex: number;
  autoplay: boolean;
  collageDuration: number;
  enableFeaturedTransition: boolean;
  reducedMotion: boolean;
}

const clamp = (v: number, min: number, max: number) =>
  v < min ? min : v > max ? max : v;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smoothstep = (e0: number, e1: number, x: number) => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};

function getViewportKind(width: number): "desktop" | "tablet" | "mobile" {
  if (width < 680) return "mobile";
  if (width < 1024) return "tablet";
  return "desktop";
}

export function initShowcaseAnimation(options: ShowcaseAnimationOptions) {
  const {
    panelEl,
    headingEl,
    featuredOverlayEl,
    cardEls,
    slots,
    featuredIndex,
    autoplay,
    collageDuration,
    enableFeaturedTransition,
    reducedMotion,
  } = options;

  let isInView = true;
  let clockOffset = 0;

  const phaseState = {
    collageExit: 0,
    featuredMix: 0,
    captionAlpha: 0,
  };

  let masterTl: gsap.core.Timeline | null = null;

  const ctx = gsap.context(() => {
    // Anchor all cards by center so GSAP owns 100% of transforms cleanly
    cardEls.forEach((el) => {
      if (!el) return;
      gsap.set(el, {
        xPercent: -50,
        yPercent: -50,
        transformOrigin: "center center",
      });
    });

    const renderFrame = (elapsedSec: number) => {
      const panelW = panelEl.clientWidth || 1000;
      const panelH = panelEl.clientHeight || 580;
      const kind = getViewportKind(window.innerWidth);
      const orbitAmpScale =
        kind === "mobile" ? 0.45 : kind === "tablet" ? 0.72 : 1;

      const featTargetW = panelW * (kind === "mobile" ? 0.82 : 0.58);
      const featTargetH = panelH * (kind === "mobile" ? 0.46 : 0.62);

      // Update featured caption container size so caption aligns directly above top-left corner
      const featuredCardEl = cardEls[featuredIndex];
      const featuredSlot = slots[featuredIndex];
      if (featuredOverlayEl && featuredCardEl && featuredSlot) {
        const cardNaturalW =
          featuredCardEl.offsetWidth ||
          panelW * (featuredSlot.widthPct[kind] / 100);
        const cardNaturalH =
          featuredCardEl.offsetHeight ||
          cardNaturalW / Math.max(featuredSlot.aspectRatio, 0.4);
        const fitScale = Math.min(
          featTargetW / Math.max(cardNaturalW, 1),
          featTargetH / Math.max(cardNaturalH, 1)
        );
        const finalW = cardNaturalW * fitScale;
        const finalH = cardNaturalH * fitScale;

        featuredOverlayEl.style.opacity = phaseState.captionAlpha.toFixed(3);
        const guideEl = featuredOverlayEl.firstElementChild as HTMLElement | null;
        if (guideEl) {
          guideEl.style.width = `${finalW.toFixed(1)}px`;
          guideEl.style.height = `${finalH.toFixed(1)}px`;
        }
      }

      if (headingEl) {
        const headingOpacity = 1 - phaseState.collageExit;
        const headingScale = lerp(1, 0.95, phaseState.collageExit);
        headingEl.style.opacity = headingOpacity.toFixed(3);
        headingEl.style.transform = `translate3d(-50%, -50%, 0) scale(${headingScale.toFixed(3)})`;
      }

      cardEls.forEach((el, i) => {
        const slot = slots[i];
        if (!el || !slot) return;

        // Apply responsive width cleanly without React re-renders
        const targetWidthPct = slot.widthPct[kind];
        const widthStr = `${targetWidthPct}%`;
        if (el.style.width !== widthStr) {
          el.style.width = widthStr;
        }

        const isVisibleForBreakpoint =
          kind === "desktop" ||
          (kind === "tablet" && slot.showOnTablet) ||
          (kind === "mobile" && slot.showOnMobile);

        if (!isVisibleForBreakpoint && i !== featuredIndex) {
          return;
        }

        const isFeatured = i === featuredIndex;
        const cardW = el.offsetWidth || panelW * (targetWidthPct / 100);
        const cardH =
          el.offsetHeight || cardW / Math.max(slot.aspectRatio, 0.4);

        let ox = 0;
        let oy = 0;
        let oScale = 1;
        let oRot = slot.baseRotate;
        let oOpacity =
          slot.tier === "foreground"
            ? 1
            : slot.tier === "midground"
              ? 0.88
              : 0.62;
        let oBlur = slot.tier === "background" ? 3.5 : 0;
        let oZ =
          slot.tier === "foreground"
            ? 18
            : slot.tier === "midground"
              ? 14
              : 5;

        if (!reducedMotion) {
          const period = Math.max(4, slot.duration);
          const angle =
            ((elapsedSec - slot.delay) / period) * Math.PI * 2 + slot.phase;
          const depth = Math.sin(angle); // -1 (back) .. +1 (front)

          const rxPx = (slot.orbitRx / 100) * panelW * orbitAmpScale;
          const ryPx = (slot.orbitRy / 100) * panelH * orbitAmpScale;

          ox = Math.cos(angle) * rxPx;
          oy = Math.sin(angle * 0.85 + slot.phase) * ryPx;
          oScale = lerp(
            slot.scaleRange[0],
            slot.scaleRange[1],
            (depth + 1) * 0.5
          );
          oRot = slot.baseRotate + Math.cos(angle) * slot.rotAmp;
          oOpacity = lerp(0.5, 1, smoothstep(-0.85, 0.35, depth));
          oBlur =
            depth < -0.15
              ? clamp(lerp(0, 5.2, (-0.15 - depth) / 0.85), 0, 5.2)
              : 0;
          oZ =
            depth >= 0
              ? Math.round(16 + depth * 12)
              : Math.round(2 + (depth + 1) * 6);
        }

        if (isFeatured && phaseState.featuredMix > 0.0001) {
          const baseCenterX = (slot.baseX / 100) * panelW;
          const baseCenterY = (slot.baseY / 100) * panelH;
          const destDx = panelW * 0.5 - baseCenterX;
          const destDy = panelH * 0.5 - baseCenterY;

          const expandScale = Math.min(
            featTargetW / Math.max(cardW, 1),
            featTargetH / Math.max(cardH, 1)
          );

          const m = phaseState.featuredMix;
          const fx = lerp(ox, destDx, m);
          const fy = lerp(oy, destDy, m);
          const fs = lerp(oScale, expandScale, m);
          const fr = lerp(oRot, 0, m);
          const fb = lerp(oBlur, 0, m);
          const fo = lerp(oOpacity, 1, m);

          gsap.set(el, {
            x: fx,
            y: fy,
            scale: fs,
            rotation: fr,
            opacity: fo,
            zIndex: m > 0.15 ? 40 : oZ,
            filter: fb > 0.08 ? `blur(${fb.toFixed(2)}px)` : "none",
            borderRadius: `${(14 / Math.max(fs, 0.5)).toFixed(2)}px`,
          });
        } else {
          const exit = phaseState.collageExit;
          const fromCenterX = (slot.baseX - 50) * 0.01 * panelW;
          const fromCenterY = (slot.baseY - 50) * 0.01 * panelH;
          const outX = ox + fromCenterX * 0.24 * exit;
          const outY = oy + fromCenterY * 0.24 * exit;
          const outScale = oScale * lerp(1, 0.84, exit);
          const outOpacity = oOpacity * (1 - exit);
          const outBlur = oBlur + exit * 8;

          gsap.set(el, {
            x: outX,
            y: outY,
            scale: outScale,
            rotation: oRot,
            opacity: outOpacity,
            zIndex: oZ,
            filter: outBlur > 0.08 ? `blur(${outBlur.toFixed(2)}px)` : "none",
            borderRadius: `${(12 / Math.max(outScale, 0.5)).toFixed(2)}px`,
          });
        }
      });
    };

    const onTicker = (_time: number, deltaTime: number) => {
      if (!isInView || document.hidden) return;
      if (autoplay && !reducedMotion) {
        clockOffset += Math.min(deltaTime, 50) / 1000;
      }
      renderFrame(clockOffset);
    };

    gsap.ticker.add(onTicker);
    renderFrame(0);

    if (enableFeaturedTransition && autoplay && !reducedMotion) {
      const holdPhase1 = Math.max(2.5, collageDuration);
      masterTl = gsap.timeline({ repeat: -1 });

      masterTl
        .to(phaseState, { duration: holdPhase1 })
        // Phase 2: Fade out surrounding collage cards + central headline
        .to(phaseState, {
          collageExit: 1,
          duration: 0.9,
          ease: "power2.inOut",
        })
        // Phase 3: Expand featured image into center simultaneously
        .to(
          phaseState,
          {
            featuredMix: 1,
            duration: 1.05,
            ease: "power3.inOut",
          },
          "-=0.72"
        )
        // Phase 4: Reveal small editorial caption and hold
        .to(phaseState, {
          captionAlpha: 1,
          duration: 0.35,
          ease: "power2.out",
        })
        .to(phaseState, { duration: 1.85 })
        // Return cleanly to orbital collage
        .to(phaseState, {
          captionAlpha: 0,
          duration: 0.28,
          ease: "power2.in",
        })
        .to(phaseState, {
          featuredMix: 0,
          collageExit: 0,
          duration: 1.0,
          ease: "power3.inOut",
        });
    }

    const onResize = () => renderFrame(clockOffset);
    window.addEventListener("resize", onResize, { passive: true });

    const io = new IntersectionObserver(
      ([entry]) => {
        isInView = Boolean(entry?.isIntersecting);
        if (masterTl) {
          if (isInView) masterTl.play();
          else masterTl.pause();
        }
      },
      { threshold: 0.08 }
    );
    io.observe(panelEl);

    return () => {
      gsap.ticker.remove(onTicker);
      window.removeEventListener("resize", onResize);
      io.disconnect();
      masterTl?.kill();
    };
  }, panelEl);

  return {
    triggerFeaturedNow: () => {
      if (!enableFeaturedTransition || reducedMotion) return;
      if (masterTl) {
        masterTl.play(Math.max(0, collageDuration));
      }
    },
    destroy: () => {
      ctx.revert();
    },
  };
}

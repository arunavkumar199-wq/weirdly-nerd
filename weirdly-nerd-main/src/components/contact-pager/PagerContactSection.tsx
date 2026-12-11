import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { generatePaperGrainDataUrl } from "../../lib/paperTear";
import {
  PAGER_CONTACT_CONFIG,
  type PagerState,
  type ScreenPhase,
} from "./pager-config";
import {
  Pager3DCanvas,
  type CableAnimPhase,
  type PagerHardwareAction,
} from "./Pager3DCanvas";
import "./PagerContactSection.css";

interface SparkSpec {
  left: string;
  top: string;
  size: number;
  color: string;
  dx: string;
  dy: string;
  delay: string;
  duration: string;
}

const AMBIENT_SPARKS: SparkSpec[] = [
  { left: "16%", top: "22%", size: 7, color: "#fff7ed", dx: "-6px", dy: "-14px", delay: "0s", duration: "3.4s" },
  { left: "21%", top: "52%", size: 5, color: "#fef08a", dx: "-8px", dy: "-10px", delay: "0.45s", duration: "4.1s" },
  { left: "81%", top: "15%", size: 8, color: "#ffffff", dx: "8px", dy: "-12px", delay: "0.8s", duration: "3.7s" },
  { left: "85%", top: "46%", size: 6, color: "#bae6fd", dx: "10px", dy: "-9px", delay: "1.2s", duration: "3.5s" },
  { left: "34%", top: "5%", size: 6, color: "#fed7aa", dx: "-4px", dy: "-14px", delay: "0.25s", duration: "4.3s" },
  { left: "66%", top: "4%", size: 5, color: "#ffffff", dx: "5px", dy: "-11px", delay: "1.5s", duration: "3.9s" },
  { left: "13%", top: "69%", size: 6, color: "#fde68a", dx: "-9px", dy: "-8px", delay: "0.95s", duration: "3.8s" },
  { left: "88%", top: "66%", size: 7, color: "#ffffff", dx: "9px", dy: "-13px", delay: "0.6s", duration: "4.0s" },
  { left: "25%", top: "77%", size: 5, color: "#bae6fd", dx: "-5px", dy: "-12px", delay: "1.8s", duration: "3.6s" },
  { left: "75%", top: "73%", size: 6, color: "#fef08a", dx: "6px", dy: "-10px", delay: "1.1s", duration: "4.2s" },
];

const SCREEN_CYCLE: ScreenPhase[] = ["contact", "logo"];

const SOCIAL_BUTTON_URLS: Partial<Record<PagerHardwareAction, string>> = {
  "btn1-instagram": PAGER_CONTACT_CONFIG.socials.instagram,
  "btn2-linkedin": PAGER_CONTACT_CONFIG.socials.linkedin,
  "btn3-github": PAGER_CONTACT_CONFIG.socials.github,
};

export function PagerContactSection() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const shadowRef = useRef<HTMLDivElement | null>(null);

  const timersRef = useRef<number[]>([]);
  const hasEnteredRef = useRef(false);
  const reducedMotionRef = useRef(false);

  const [grainUrl, setGrainUrl] = useState("");
  const [pagerState, setPagerState] = useState<PagerState>("idle");
  const [screenPhase, setScreenPhase] = useState<ScreenPhase>("blank");
  const [cablePhase, setCablePhase] = useState<CableAnimPhase>("hidden");
  const [particlesVisible, setParticlesVisible] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [inViewport, setInViewport] = useState(true);

  useEffect(() => {
    setGrainUrl(generatePaperGrainDataUrl(42));
  }, []);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => {
      reducedMotionRef.current = mq.matches;
      setReducedMotion(mq.matches);
    };
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  const clearAllTimers = useCallback(() => {
    for (const id of timersRef.current) window.clearTimeout(id);
    timersRef.current = [];
  }, []);

  const scheduleTimer = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  const startFloatingStandby = useCallback(() => {
    clearAllTimers();
    setPagerState("floating");
    setScreenPhase("blank");
    setCablePhase("hidden");
    scheduleTimer(() => {
      setPagerState("particles");
      setParticlesVisible(true);
    }, 350);
  }, [clearAllTimers, scheduleTimer]);

  // Cable attaches first -> complete boot sequence plays -> final contact details appear
  const runConnectAndBootSequence = useCallback(() => {
    clearAllTimers();
    setParticlesVisible(true);

    if (reducedMotionRef.current) {
      setCablePhase("seated");
      setPagerState("contact-ready");
      setScreenPhase("contact");
      return;
    }

    setPagerState("cable-entering");
    setCablePhase("approaching");
    setScreenPhase("blank");

    scheduleTimer(() => {
      setPagerState("connecting");
      setCablePhase("paused");
    }, 720);

    scheduleTimer(() => {
      setCablePhase("inserting");
    }, 1040);

    scheduleTimer(() => {
      setCablePhase("seated");
      setPagerState("screen-startup");
    }, 1340);

    scheduleTimer(() => {
      setScreenPhase("particles");
    }, 1420);

    scheduleTimer(() => {
      setScreenPhase("scanline");
    }, 1980);

    scheduleTimer(() => {
      setScreenPhase("orb");
    }, 2560);

    scheduleTimer(() => {
      setScreenPhase("logo");
    }, 3160);

    scheduleTimer(() => {
      setPagerState("contact-ready");
      setScreenPhase("contact");
    }, 4020);
  }, [clearAllTimers, scheduleTimer]);

  const handleToggleCable = () => {
    const isPluggedOrBusy =
      cablePhase === "seated" ||
      cablePhase === "inserting" ||
      cablePhase === "approaching" ||
      cablePhase === "paused";

    if (isPluggedOrBusy) {
      clearAllTimers();
      setCablePhase("detaching");
      scheduleTimer(() => {
        setCablePhase("hidden");
        setScreenPhase("blank");
        setPagerState("floating");
      }, 440);
    } else {
      runConnectAndBootSequence();
    }
  };

  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;

    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          setInViewport(entry.isIntersecting);
          if (entry.isIntersecting && !hasEnteredRef.current) {
            hasEnteredRef.current = true;
            startFloatingStandby();
          }
        }
      },
      { threshold: [0, 0.2] }
    );
    io.observe(el);
    return () => {
      io.disconnect();
      clearAllTimers();
    };
  }, [clearAllTimers, startFloatingStandby]);

  const mailtoHref = `mailto:${PAGER_CONTACT_CONFIG.email}?subject=${encodeURIComponent(
    PAGER_CONTACT_CONFIG.emailSubject
  )}&body=${encodeURIComponent(PAGER_CONTACT_CONFIG.emailBody)}`;

  const handleHardwareAction = (action: PagerHardwareAction) => {
    const socialUrl = SOCIAL_BUTTON_URLS[action];
    if (socialUrl) {
      window.open(socialUrl, "_blank", "noopener,noreferrer");
      return;
    }
    if (action === "side1-plug") {
      handleToggleCable();
      return;
    }
    if (action === "dial-click" || action === "side2-replay") {
      runConnectAndBootSequence();
      return;
    }
    if (action === "screen-email") {
      window.location.href = mailtoHref;
      return;
    }
    if (action === "screen-call") {
      window.location.href = `tel:${PAGER_CONTACT_CONFIG.phone}`;
      return;
    }

    if (cablePhase !== "seated") return;

    if (action === "jog-spin") {
      clearAllTimers();
      setScreenPhase((curr) => {
        const idx = SCREEN_CYCLE.indexOf(curr);
        return SCREEN_CYCLE[(idx + 1) % SCREEN_CYCLE.length];
      });
    }
  };

  const handleFloatSample = useCallback((liftNorm: number) => {
    const sh = shadowRef.current;
    if (!sh) return;
    const scaleX = 1 - liftNorm * 0.08;
    const scaleY = 1 - liftNorm * 0.14;
    const opacity = 0.9 - liftNorm * 0.24;
    sh.style.transform = `translate(-50%, 0) scale(${scaleX.toFixed(3)}, ${scaleY.toFixed(
      3
    )})`;
    sh.style.opacity = opacity.toFixed(3);
  }, []);

  const isCableActive =
    cablePhase === "seated" ||
    cablePhase === "inserting" ||
    cablePhase === "approaching" ||
    cablePhase === "paused";

  return (
    <section
      ref={sectionRef}
      id="contact"
      aria-label="Contact Pager"
      className="pager-section"
      data-pager-state={pagerState}
    >
      <div className="pager-texture-layer" aria-hidden="true">
        {grainUrl && (
          <div
            className="flipbook-texture-grain"
            style={{ backgroundImage: `url(${grainUrl})` }}
          />
        )}
        <div className="flipbook-texture-grid" />
      </div>

      <div className="pager-container">
        <h2 className="font-zeyada pager-heading">Get in touch</h2>

        <div className="pager-stage-outer">
          <div ref={shadowRef} className="pager-floor-shadow" aria-hidden="true" />

          <div
            className={`pager-particles-layer ${particlesVisible ? "is-visible" : ""}`}
            aria-hidden="true"
          >
            {AMBIENT_SPARKS.map((sp, i) => (
              <span
                key={i}
                className="pager-pixel-spark"
                style={
                  {
                    left: sp.left,
                    top: sp.top,
                    width: `${sp.size}px`,
                    height: `${sp.size}px`,
                    backgroundColor: sp.color,
                    "--dx": sp.dx,
                    "--dy": sp.dy,
                    animationDelay: sp.delay,
                    animationDuration: sp.duration,
                  } as CSSProperties
                }
              />
            ))}
          </div>

          <Pager3DCanvas
            screenPhase={screenPhase}
            cablePhase={cablePhase}
            reducedMotion={reducedMotion}
            inViewport={inViewport}
            onHardwareAction={handleHardwareAction}
            onFloatSample={handleFloatSample}
          />
        </div>

        <div className="pager-actions-dock">
          <button
            type="button"
            onClick={handleToggleCable}
            className="pager-action-btn"
          >
            {isCableActive ? "unplug cable" : "plug in cable"}
          </button>
        </div>
      </div>
    </section>
  );
}

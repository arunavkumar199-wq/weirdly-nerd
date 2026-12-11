import { useEffect, useMemo, useRef, useState } from "react";
import { generatePaperGrainDataUrl } from "../../lib/paperTear";
import {
  PORTFOLIO_PROJECTS,
  SHOWCASE_SLOTS,
  type Project,
} from "./showcase-data";
import { ShowcaseHeading } from "./ShowcaseHeading";
import { ProjectImage } from "./ProjectImage";
import { FeaturedProject } from "./FeaturedProject";
import { initShowcaseAnimation } from "./showcase-animation";
import "./ProjectShowcase.css";

export interface ProjectShowcaseProps {
  projects?: Project[];
  heading?: string;
  description?: string;
  autoplay?: boolean;
  animationDuration?: number;
  enableFeaturedTransition?: boolean;
  className?: string;
}

export function ProjectShowcase({
  projects = PORTFOLIO_PROJECTS,
  heading = "Things I've Built.",
  description = "A collection of digital products, experiences and ideas brought to life.",
  autoplay = true,
  animationDuration = 5.2,
  enableFeaturedTransition = true,
  className = "",
}: ProjectShowcaseProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLDivElement>(null);
  const featuredOverlayRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const controllerRef = useRef<ReturnType<typeof initShowcaseAnimation> | null>(
    null
  );

  const [featuredIdx, setFeaturedIdx] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [grainUrl, setGrainUrl] = useState("");

  useEffect(() => {
    setGrainUrl(generatePaperGrainDataUrl(42));
  }, []);

  const resolvedSlots = useMemo(() => {
    if (projects.length === 0) return [];
    const list = SHOWCASE_SLOTS.map((slot, i) => ({
      slot,
      project: projects[i % projects.length],
    }));
    cardRefs.current = cardRefs.current.slice(0, list.length);
    return list;
  }, [projects]);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReducedMotion(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    const panelEl = panelRef.current;
    if (!panelEl || resolvedSlots.length === 0) return;

    const safeFeaturedIdx = featuredIdx % resolvedSlots.length;
    const ctrl = initShowcaseAnimation({
      panelEl,
      headingEl: headingRef.current,
      featuredOverlayEl: featuredOverlayRef.current,
      cardEls: cardRefs.current,
      slots: resolvedSlots.map((entry) => entry.slot),
      featuredIndex: safeFeaturedIdx,
      autoplay,
      collageDuration: animationDuration,
      enableFeaturedTransition,
      reducedMotion,
    });
    controllerRef.current = ctrl;

    return () => {
      ctrl.destroy();
      controllerRef.current = null;
    };
  }, [
    resolvedSlots,
    featuredIdx,
    autoplay,
    animationDuration,
    enableFeaturedTransition,
    reducedMotion,
  ]);

  if (resolvedSlots.length === 0) return null;

  const activeFeaturedProject =
    resolvedSlots[featuredIdx % resolvedSlots.length]?.project ?? projects[0];

  const handleSelectProject = (_project: Project, index: number) => {
    if (index === featuredIdx) {
      controllerRef.current?.triggerFeaturedNow();
      return;
    }
    setFeaturedIdx(index);
  };

  return (
    <section
      aria-label={heading}
      className={`ps-section ${className}`.trim()}
    >
      <div className="ps-texture-layer" aria-hidden="true">
        {grainUrl && (
          <div
            className="flipbook-texture-grain"
            style={{ backgroundImage: `url(${grainUrl})` }}
          />
        )}
        <div className="flipbook-texture-grid" />
      </div>
      <div ref={panelRef} className="ps-panel">
        {resolvedSlots.map(({ slot, project }, idx) => (
          <ProjectImage
            key={`${project.id}-${idx}`}
            ref={(el) => {
              cardRefs.current[idx] = el;
            }}
            project={project}
            slot={slot}
            index={idx}
            widthPct={slot.widthPct.desktop}
            isFeaturedSource={idx === featuredIdx}
            onSelect={
              enableFeaturedTransition ? handleSelectProject : undefined
            }
          />
        ))}

        <ShowcaseHeading
          ref={headingRef}
          heading={heading}
          description={description}
        />

        {enableFeaturedTransition && (
          <FeaturedProject
            ref={featuredOverlayRef}
            project={activeFeaturedProject}
          />
        )}

        <div
          className="ps-construction-overlay"
          role="status"
          aria-label="Things I've Built section is under construction"
        >
          <div className="ps-construction-tape ps-construction-tape-top" aria-hidden="true" />
          <div className="ps-construction-badge">
            <p className="font-zeyada ps-construction-kicker">
              polishing case studies &amp; live builds
            </p>
            <p className="font-causing-massive ps-construction-title">
              UNDER CONSTRUCTION
            </p>
            <p className="ps-construction-desc">
              Full project breakdowns &amp; interactive demos are dropping soon.
            </p>
          </div>
          <div className="ps-construction-tape ps-construction-tape-bottom" aria-hidden="true" />
        </div>
      </div>
    </section>
  );
}

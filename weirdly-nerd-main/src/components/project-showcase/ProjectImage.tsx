import { forwardRef } from "react";
import type { Project, ShowcaseSlotConfig } from "./showcase-data";

interface ProjectImageProps {
  project: Project;
  slot: ShowcaseSlotConfig;
  index: number;
  widthPct: number;
  isFeaturedSource: boolean;
  onSelect?: (project: Project, index: number) => void;
}

export const ProjectImage = forwardRef<HTMLDivElement, ProjectImageProps>(
  function ProjectImage(
    { project, slot, index, widthPct, isFeaturedSource, onSelect },
    ref
  ) {
    const responsiveClass = [
      "ps-floating-item",
      `is-tier-${slot.tier}`,
      slot.showOnTablet ? "show-tablet" : "hide-tablet",
      slot.showOnMobile ? "show-mobile" : "hide-mobile",
      isFeaturedSource ? "is-featured-source" : "",
    ]
      .filter(Boolean)
      .join(" ");

    return (
      <div
        ref={ref}
        className={responsiveClass}
        data-index={index}
        data-featured={isFeaturedSource ? "true" : undefined}
        style={{
          left: `${slot.baseX}%`,
          top: `${slot.baseY}%`,
          width: `${widthPct}%`,
          aspectRatio: String(slot.aspectRatio),
        }}
        onClick={
          onSelect
            ? () => {
                onSelect(project, index);
              }
            : undefined
        }
        role={onSelect ? "button" : undefined}
        tabIndex={onSelect ? 0 : undefined}
        aria-label={onSelect ? `Feature ${project.title}` : undefined}
        onKeyDown={
          onSelect
            ? (e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onSelect(project, index);
                }
              }
            : undefined
        }
      >
        <img
          src={project.image}
          alt={`${project.title} — ${project.category}`}
          loading={isFeaturedSource || index < 5 ? "eager" : "lazy"}
          decoding="async"
          draggable={false}
          className="ps-floating-img"
        />
      </div>
    );
  }
);

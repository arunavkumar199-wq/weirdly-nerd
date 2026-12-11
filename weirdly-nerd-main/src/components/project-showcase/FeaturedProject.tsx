import { forwardRef } from "react";
import type { Project } from "./showcase-data";

interface FeaturedProjectProps {
  project: Project;
}

/**
 * Editorial caption revealed above the top-left corner of the expanded featured card
 * during Phase 3-4, matching the reference transition composition.
 */
export const FeaturedProject = forwardRef<HTMLDivElement, FeaturedProjectProps>(
  function FeaturedProject({ project }, ref) {
    return (
      <div ref={ref} className="ps-featured-overlay" aria-live="polite">
        <div className="ps-featured-frame-guide">
          <div className="ps-featured-caption">
            <span className="ps-featured-title">{project.title}</span>
            <span className="ps-featured-meta">{project.category}</span>
          </div>
        </div>
      </div>
    );
  }
);

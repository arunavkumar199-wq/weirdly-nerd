import { useEffect, useState, type CSSProperties } from "react";
import { generatePaperGrainDataUrl } from "../../lib/paperTear";
import { CERTIFICATIONS, type CertificateItem } from "./certifications-data";
import "./CertificationsSection.css";

function FolderCornerFillet({ side }: { side: "left" | "right" }) {
  return (
    <svg
      className={`cert-tab-fillet cert-tab-fillet-${side}`}
      viewBox="0 0 14 14"
      aria-hidden="true"
    >
      {side === "left" ? (
        <path d="M14 0 A14 14 0 0 1 0 14 L14 14 Z" fill="currentColor" />
      ) : (
        <path d="M0 0 A14 14 0 0 0 14 14 L0 14 Z" fill="currentColor" />
      )}
    </svg>
  );
}

export function CertificationsSection() {
  const [grainUrl, setGrainUrl] = useState("");
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);

  useEffect(() => {
    setGrainUrl(generatePaperGrainDataUrl(42));
  }, []);

  // Lock page scroll + wire Escape / Left / Right keys while viewer modal is open
  useEffect(() => {
    if (viewerIndex === null) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setViewerIndex(null);
      } else if (e.key === "ArrowLeft") {
        setViewerIndex((curr) =>
          curr === null
            ? null
            : (curr - 1 + CERTIFICATIONS.length) % CERTIFICATIONS.length
        );
      } else if (e.key === "ArrowRight") {
        setViewerIndex((curr) =>
          curr === null ? null : (curr + 1) % CERTIFICATIONS.length
        );
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [viewerIndex]);

  const activeCert: CertificateItem | null =
    viewerIndex !== null ? CERTIFICATIONS[viewerIndex] : null;

  const handleFolderClick = (idx: number, e: React.MouseEvent) => {
    const isTouchOnly = window.matchMedia("(hover: none)").matches;
    if (isTouchOnly && hoveredIndex !== idx) {
      e.preventDefault();
      setHoveredIndex(idx);
      return;
    }
    setViewerIndex(idx);
  };

  return (
    <section
      id="certifications"
      aria-label="Certifications and Hackathons"
      className="cert-section"
    >
      <div className="cert-texture-layer" aria-hidden="true">
        {grainUrl && (
          <div
            className="flipbook-texture-grain"
            style={{ backgroundImage: `url(${grainUrl})` }}
          />
        )}
        <div className="flipbook-texture-grid" />
      </div>

      <div className="cert-panel">
        <header className="cert-header">
          <div>
            <p className="font-zeyada cert-kicker">
              verified credentials, workshops & hackathons
            </p>
            <h2 className="font-causing-massive cert-heading">
              CERTIFICATIONS
            </h2>
          </div>
          <p className="cert-hint">
            Hover a file tab to pull · Click to open viewer
          </p>
        </header>

        <div
          className="cert-cabinet"
          role="list"
          style={
            {
              "--cert-count": CERTIFICATIONS.length,
            } as CSSProperties
          }
          onMouseLeave={() => setHoveredIndex(null)}
        >
          {CERTIFICATIONS.map((cert, idx) => {
            const isPopped = hoveredIndex === idx;
            return (
              <div
                key={cert.id}
                role="listitem"
                data-tab-side={cert.tabLeftPct < 45 ? "left" : "right"}
                className={`cert-folder-slot ${isPopped ? "is-popped" : ""}`}
                style={
                  {
                    "--slot-idx": idx,
                    "--tab-left": `${cert.tabLeftPct}%`,
                    "--folder-bg": cert.bg,
                    "--folder-ink": cert.ink,
                    "--folder-muted": cert.mutedInk,
                    zIndex: idx + 1,
                  } as CSSProperties
                }
                onMouseEnter={() => setHoveredIndex(idx)}
              >
                {/* Popped certificate preview sheet rising out of the folder sleeve */}
                <button
                  type="button"
                  onClick={() => setViewerIndex(idx)}
                  tabIndex={-1}
                  aria-hidden={!isPopped}
                  className="cert-peek-sheet"
                >
                  <span className="cert-peek-thumb-wrap">
                    <img
                      src={cert.imageSrc}
                      alt=""
                      loading="lazy"
                      className="cert-peek-thumb"
                    />
                  </span>
                  <span className="cert-peek-meta">
                    <span className="cert-peek-eyebrow">
                      {cert.issuer} · {cert.date}
                    </span>
                    <span className="cert-peek-title">{cert.title}</span>
                  </span>
                  <span className="cert-peek-cta">Open viewer ↗</span>
                </button>

                {/* Tactile layered cardstock file folder + staggered top tab */}
                <button
                  type="button"
                  onClick={(e) => handleFolderClick(idx, e)}
                  onFocus={() => setHoveredIndex(idx)}
                  onBlur={() =>
                    setHoveredIndex((curr) => (curr === idx ? null : curr))
                  }
                  aria-label={`${cert.title} issued by ${cert.issuer}. Open certificate viewer`}
                  className="cert-folder-btn"
                >
                  <span className="cert-folder-shape">
                    <span className="cert-folder-tab">
                      <FolderCornerFillet side="left" />
                      <span className="cert-tab-label">{cert.tabLabel}</span>
                      <FolderCornerFillet side="right" />
                    </span>

                    <span className="cert-folder-body">
                      {grainUrl && (
                        <span
                          className="cert-folder-grain"
                          style={{ backgroundImage: `url(${grainUrl})` }}
                          aria-hidden="true"
                        />
                      )}
                      <span className="cert-folder-shoulder-meta">
                        <span className="cert-folder-index">
                          {String(idx + 1).padStart(2, "0")}
                        </span>
                        <span className="cert-folder-issuer">{cert.issuer}</span>
                      </span>
                    </span>
                  </span>
                </button>
              </div>
            );
          })}

          <div className="cert-cabinet-bottom-lip" aria-hidden="true" />
        </div>
      </div>

      {/* Full Certificate Viewer Modal */}
      {activeCert && viewerIndex !== null && (
        <div
          className="cert-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cert-modal-title"
          onClick={() => setViewerIndex(null)}
        >
          <div
            className="cert-modal-card"
            onClick={(e) => e.stopPropagation()}
          >
            <header className="cert-modal-header">
              <div className="cert-modal-title-group">
                <div className="cert-modal-badges">
                  <span className="cert-modal-count">
                    {String(viewerIndex + 1).padStart(2, "0")} /{" "}
                    {String(CERTIFICATIONS.length).padStart(2, "0")}
                  </span>
                  <span className="cert-modal-tag">{activeCert.category}</span>
                  {activeCert.credentialId && (
                    <span className="cert-modal-id">
                      ID: {activeCert.credentialId}
                    </span>
                  )}
                </div>
                <h3 id="cert-modal-title" className="cert-modal-title">
                  {activeCert.title}
                </h3>
                <p className="cert-modal-subtitle">
                  {activeCert.issuer} · {activeCert.date}
                </p>
              </div>

              <div className="cert-modal-header-actions">
                <a
                  href={activeCert.pdfSrc ?? activeCert.imageSrc}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="cert-modal-ext-btn"
                >
                  {activeCert.pdfSrc ? "Open PDF ↗" : "Full size ↗"}
                </a>
                <button
                  type="button"
                  onClick={() => setViewerIndex(null)}
                  aria-label="Close certificate viewer"
                  className="cert-modal-close-btn"
                >
                  ✕
                </button>
              </div>
            </header>

            <div className="cert-modal-stage">
              <img
                src={activeCert.imageSrc}
                alt={`${activeCert.title} certificate from ${activeCert.issuer}`}
                className="cert-modal-image"
              />
            </div>

            <footer className="cert-modal-footer">
              <button
                type="button"
                onClick={() =>
                  setViewerIndex(
                    (viewerIndex - 1 + CERTIFICATIONS.length) %
                      CERTIFICATIONS.length
                  )
                }
                className="cert-modal-nav-btn"
              >
                ← Previous
              </button>

              <span className="cert-modal-kbd-hint">
                Use ← / → arrow keys or Esc to close
              </span>

              <button
                type="button"
                onClick={() =>
                  setViewerIndex((viewerIndex + 1) % CERTIFICATIONS.length)
                }
                className="cert-modal-nav-btn"
              >
                Next →
              </button>
            </footer>
          </div>
        </div>
      )}
    </section>
  );
}

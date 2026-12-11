import { useEffect, useState, type CSSProperties } from "react";
import { generatePaperGrainDataUrl } from "../../lib/paperTear";
import { QUEUE_BOOKS } from "./books-data";
import "./BookQueueSection.css";

/**
 * Physical print scaling factor (mm -> CSS px) so every book renders in exact
 * proportion to its real print height, cover aspect ratio, and spine thickness.
 */
const MM_TO_PX = 1.08;

function getLastName(author: string): string {
  const firstAuthor = author.split(/[,&]/)[0].trim();
  const parts = firstAuthor.split(/\s+/);
  return parts[parts.length - 1] ?? firstAuthor;
}

export function BookQueueSection() {
  const [grainUrl, setGrainUrl] = useState("");
  const [flippedIndex, setFlippedIndex] = useState<number | null>(null);
  const [selectedIndex, setSelectedIndex] = useState<number>(0);

  useEffect(() => {
    setGrainUrl(generatePaperGrainDataUrl(42));
  }, []);

  const activeIndex = flippedIndex ?? selectedIndex;
  const activeBook = QUEUE_BOOKS[activeIndex] ?? QUEUE_BOOKS[0];

  return (
    <section
      aria-label="Reading Queue & Hardcopy Library"
      className="bq-section"
    >
      <div className="bq-texture-layer" aria-hidden="true">
        {grainUrl && (
          <div
            className="flipbook-texture-grain"
            style={{ backgroundImage: `url(${grainUrl})` }}
          />
        )}
        <div className="flipbook-texture-grid" />
      </div>

      <div className="bq-panel">
        <header className="bq-header">
          <div>
            <p className="font-zeyada bq-kicker">
              books that shaped how i think & build
            </p>
            <h2 className="font-causing-massive bq-heading">
              THE READING QUEUE
            </h2>
          </div>
          <p className="bq-hint">Hover or tap any spine to flip cover</p>
        </header>

        <div
          className="bq-shelf-scroller"
          onMouseLeave={() => setFlippedIndex(null)}
        >
          <div className="bq-shelf-row" role="list">
            {QUEUE_BOOKS.map((book, idx) => {
              const heightPx = Math.round(book.heightMm * MM_TO_PX);
              const spinePx = Math.max(22, Math.round(book.thicknessMm * MM_TO_PX));
              const coverPx = Math.round(heightPx * book.coverAspect);
              const isFlipped = flippedIndex === idx;

              const vars = {
                "--book-h": `${heightPx}px`,
                "--spine-w": `${spinePx}px`,
                "--cover-w": `${coverPx}px`,
              } as CSSProperties;

              return (
                <button
                  key={book.number}
                  type="button"
                  role="listitem"
                  aria-label={`${book.number} ${book.title} by ${book.author}`}
                  aria-pressed={isFlipped}
                  className={`bq-book-slot ${isFlipped ? "is-flipped" : ""}`}
                  style={vars}
                  onMouseEnter={() => {
                    setFlippedIndex(idx);
                    setSelectedIndex(idx);
                  }}
                  onFocus={() => {
                    setFlippedIndex(idx);
                    setSelectedIndex(idx);
                  }}
                  onBlur={() => {
                    setFlippedIndex((curr) => (curr === idx ? null : curr));
                  }}
                  onClick={() => {
                    setSelectedIndex(idx);
                    setFlippedIndex((curr) => (curr === idx ? null : idx));
                  }}
                >
                  <div className="bq-book-3d">
                    {/* Standing Spine */}
                    <div
                      className="bq-face-spine"
                      style={{
                        backgroundColor: book.spineBg,
                        color: book.spineInk,
                      }}
                    >
                      <span
                        className="bq-spine-band"
                        style={{
                          backgroundColor: book.bandColor ?? book.spineAccent,
                          color: book.spineInk,
                        }}
                      >
                        {book.number}
                      </span>
                      <span className="bq-spine-title">{book.title}</span>
                      <span className="bq-spine-author">
                        {getLastName(book.author)}
                      </span>
                    </div>

                    {/* Real Front Cover */}
                    <div className="bq-face-cover">
                      <img
                        src={book.coverSrc}
                        alt={`${book.title} cover`}
                        loading="lazy"
                        decoding="async"
                        draggable={false}
                        className="bq-cover-img"
                      />
                    </div>

                    {/* Back Cover */}
                    <div
                      className="bq-face-back"
                      style={{ backgroundColor: book.spineBg }}
                      aria-hidden="true"
                    />

                    {/* Stacked paper edges */}
                    <div className="bq-face-top" aria-hidden="true" />
                    <div className="bq-face-pages" aria-hidden="true" />
                  </div>
                </button>
              );
            })}
          </div>
          <div className="bq-shelf-ledge" aria-hidden="true" />
        </div>

        <footer className="bq-inspector" aria-live="polite">
          <div className="bq-inspector-main">
            <span className="bq-inspector-num">{activeBook.number}</span>
            <span className="bq-inspector-cat">{activeBook.category}</span>
            <h3 className="bq-inspector-title">{activeBook.title}</h3>
            <span className="bq-inspector-author">— {activeBook.author}</span>
          </div>
        </footer>
      </div>
    </section>
  );
}

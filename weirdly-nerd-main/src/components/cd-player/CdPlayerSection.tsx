import { useEffect, useRef, useState } from "react";
import { generatePaperGrainDataUrl } from "../../lib/paperTear";
import { MUSIC_TRACKS, type MusicTrack } from "./music-data";
import "./CdPlayerSection.css";

function formatSec(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return "0:00";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function CdPlayerSection() {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const mountedDiscRef = useRef<HTMLDivElement | null>(null);
  const discBtnRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const faderTrackRef = useRef<HTMLDivElement | null>(null);

  const cueTimerRef = useRef<number | null>(null);
  const dropTimerRef = useRef<number | null>(null);
  const primingRef = useRef(false);
  const mutedRef = useRef(false);
  const volumeRef = useRef(0.8);

  const [grainUrl, setGrainUrl] = useState("");
  const [selectedIdx, setSelectedIdx] = useState<number>(0);
  const [discLoaded, setDiscLoaded] = useState<boolean>(false);
  const [discSpinning, setDiscSpinning] = useState<boolean>(false);
  const [armEngaged, setArmEngaged] = useState<boolean>(false);
  const [needleDropped, setNeedleDropped] = useState<boolean>(false);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [duration, setDuration] = useState<number>(0);
  const [volume, setVolume] = useState<number>(0.8);
  const [muted, setMuted] = useState<boolean>(false);
  const [isDraggingFader, setIsDraggingFader] = useState<boolean>(false);
  const [flyingDisc, setFlyingDisc] = useState<{
    track: MusicTrack;
    fromX: number;
    fromY: number;
    fromSize: number;
    dx: number;
    dy: number;
    scale: number;
    moving: boolean;
  } | null>(null);

  useEffect(() => {
    setGrainUrl(generatePaperGrainDataUrl(42));
    return () => {
      if (cueTimerRef.current !== null) window.clearTimeout(cueTimerRef.current);
      if (dropTimerRef.current !== null) window.clearTimeout(dropTimerRef.current);
    };
  }, []);

  useEffect(() => {
    mutedRef.current = muted;
    volumeRef.current = volume;
    if (audioRef.current) {
      audioRef.current.volume = volume;
      audioRef.current.muted = muted;
    }
  }, [volume, muted]);

  const clearCueTimers = () => {
    if (cueTimerRef.current !== null) {
      window.clearTimeout(cueTimerRef.current);
      cueTimerRef.current = null;
    }
    if (dropTimerRef.current !== null) {
      window.clearTimeout(dropTimerRef.current);
      dropTimerRef.current = null;
    }
  };

  const primeAudioForTrack = (src: string, resetTime: boolean) => {
    const audio = audioRef.current;
    if (!audio) return;
    if (resetTime || audio.getAttribute("src") !== src) {
      audio.src = src;
      audio.load();
    }
    // Synchronously bless <audio> playback inside user gesture so delayed needle drop always starts reliably
    primingRef.current = true;
    const prevMuted = mutedRef.current;
    audio.muted = true;
    audio.volume = volumeRef.current;
    const playPromise = audio.play();
    if (playPromise && typeof playPromise.then === "function") {
      playPromise
        .then(() => {
          if (primingRef.current) {
            audio.pause();
            if (resetTime) audio.currentTime = 0;
            audio.muted = prevMuted;
            primingRef.current = false;
          }
        })
        .catch(() => {
          audio.muted = prevMuted;
          primingRef.current = false;
        });
    } else {
      audio.muted = prevMuted;
      primingRef.current = false;
    }
  };

  const dropNeedleAndPlay = (delaySwingMs = 460, delayDropMs = 640) => {
    clearCueTimers();
    setDiscSpinning(true);
    setArmEngaged(true);
    setNeedleDropped(false);

    cueTimerRef.current = window.setTimeout(() => {
      setNeedleDropped(true);
    }, delaySwingMs);

    dropTimerRef.current = window.setTimeout(() => {
      primingRef.current = false;
      const audio = audioRef.current;
      if (!audio) return;
      audio.muted = mutedRef.current;
      audio.volume = volumeRef.current;
      audio
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => setIsPlaying(false));
    }, delayDropMs);
  };

  const liftNeedleAndStop = (stopPlatter: boolean) => {
    clearCueTimers();
    primingRef.current = false;
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
    }
    setIsPlaying(false);
    setNeedleDropped(false);
    if (stopPlatter) {
      setDiscSpinning(false);
    }
    cueTimerRef.current = window.setTimeout(() => {
      setArmEngaged(false);
    }, 140);
  };

  const activeTrack = MUSIC_TRACKS[selectedIdx] ?? MUSIC_TRACKS[0];

  const loadAndPlayIndex = (idx: number, fromBtn?: HTMLElement | null) => {
    const targetTrack = MUSIC_TRACKS[idx];
    if (!targetTrack) return;

    if (idx === selectedIdx && discLoaded) {
      togglePlayPause();
      return;
    }

    // Launch flying CD animation from bottom-right dock onto turntable spindle
    if (fromBtn && mountedDiscRef.current) {
      const discVisual = fromBtn.querySelector(".cd-disc-visual");
      const srcRect = (discVisual ?? fromBtn).getBoundingClientRect();
      const dstRect = mountedDiscRef.current.getBoundingClientRect();

      if (srcRect.width > 0 && dstRect.width > 0) {
        const srcCx = srcRect.left + srcRect.width / 2;
        const srcCy = srcRect.top + srcRect.height / 2;
        const dstCx = dstRect.left + dstRect.width / 2;
        const dstCy = dstRect.top + dstRect.height / 2;

        setFlyingDisc({
          track: targetTrack,
          fromX: srcRect.left,
          fromY: srcRect.top,
          fromSize: srcRect.width,
          dx: dstCx - srcCx,
          dy: dstCy - srcCy,
          scale: dstRect.width / srcRect.width,
          moving: false,
        });

        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            setFlyingDisc((curr) => (curr ? { ...curr, moving: true } : null));
          });
        });

        window.setTimeout(() => {
          setFlyingDisc(null);
        }, 440);
      }
    }

    clearCueTimers();
    setDiscLoaded(true);
    setSelectedIdx(idx);
    setCurrentTime(0);
    setDuration(0);
    setIsPlaying(false);

    // 1. CD lands & platter immediately starts spinning; tonearm lifts briefly to rest then cues onto disc
    setDiscSpinning(true);
    setNeedleDropped(false);
    setArmEngaged(false);

    primeAudioForTrack(targetTrack.audioSrc, true);

    // 2. Once disc lands on platter (~220ms), swing tonearm over outer edge (~540ms) and drop needle (~740ms)
    cueTimerRef.current = window.setTimeout(() => {
      setArmEngaged(true);
      cueTimerRef.current = window.setTimeout(() => {
        setNeedleDropped(true);
        dropTimerRef.current = window.setTimeout(() => {
          primingRef.current = false;
          const audio = audioRef.current;
          if (!audio) return;
          audio.muted = mutedRef.current;
          audio.volume = volumeRef.current;
          audio
            .play()
            .then(() => setIsPlaying(true))
            .catch(() => setIsPlaying(false));
        }, 160);
      }, 480);
    }, 200);
  };

  const togglePlayPause = () => {
    const audio = audioRef.current;
    if (!audio) return;

    if (!discLoaded) {
      loadAndPlayIndex(selectedIdx, discBtnRefs.current[selectedIdx]);
      return;
    }

    if (isPlaying || needleDropped) {
      liftNeedleAndStop(true);
    } else {
      primeAudioForTrack(activeTrack.audioSrc, false);
      dropNeedleAndPlay(440, 600);
    }
  };

  const handleTonearmToggle = () => {
    if (!discLoaded) {
      loadAndPlayIndex(selectedIdx, discBtnRefs.current[selectedIdx]);
      return;
    }

    if (needleDropped || isPlaying) {
      // Lift needle off groove & swing arm back to rest, keeping turntable platter live or cueing
      liftNeedleAndStop(false);
    } else {
      primeAudioForTrack(activeTrack.audioSrc, false);
      dropNeedleAndPlay(armEngaged ? 60 : 420, armEngaged ? 210 : 580);
    }
  };

  const handleStep = (delta: number) => {
    const next =
      (selectedIdx + delta + MUSIC_TRACKS.length) % MUSIC_TRACKS.length;
    loadAndPlayIndex(next, discBtnRefs.current[next]);
  };

  const handleSeek = (value: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.currentTime = value;
    setCurrentTime(value);
  };

  const toggleMute = () => {
    setMuted((prev) => {
      const next = !prev;
      if (!next && volumeRef.current === 0) {
        setVolume(0.5);
      }
      return next;
    });
  };

  const updateVolumeFromClientY = (clientY: number) => {
    const el = faderTrackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.height <= 0) return;
    const raw = 1 - (clientY - rect.top) / rect.height;
    const clamped = Math.max(0, Math.min(1, Math.round(raw * 100) / 100));
    setVolume(clamped);
    if (clamped > 0 && mutedRef.current) {
      setMuted(false);
    } else if (clamped === 0 && !mutedRef.current) {
      setMuted(true);
    }
  };

  const effectiveVolume = muted ? 0 : volume;
  const trackProgress =
    duration > 0 ? Math.min(1, Math.max(0, currentTime / duration)) : 0;
  const tonearmAngleDeg = armEngaged ? 37.0 + trackProgress * 8.0 : 0;

  const statusText = isPlaying
    ? `Spinning · #${activeTrack.number}`
    : discSpinning && armEngaged
      ? `Dropping needle · #${activeTrack.number}`
      : discSpinning
        ? `Motor running · Drop needle`
        : discLoaded
          ? `Paused · #${activeTrack.number}`
          : "Pick a CD to spin";

  return (
    <section
      aria-label="Interactive Turntable & Music Queue"
      className="cd-section"
    >
      <div className="cd-texture-layer" aria-hidden="true">
        {grainUrl && (
          <div
            className="flipbook-texture-grain"
            style={{ backgroundImage: `url(${grainUrl})` }}
          />
        )}
        <div className="flipbook-texture-grid" />
      </div>

      <audio
        ref={audioRef}
        preload="metadata"
        onTimeUpdate={() => {
          if (audioRef.current && !primingRef.current) {
            setCurrentTime(audioRef.current.currentTime);
          }
        }}
        onLoadedMetadata={() => {
          if (audioRef.current) setDuration(audioRef.current.duration || 0);
        }}
        onEnded={() => {
          const next = (selectedIdx + 1) % MUSIC_TRACKS.length;
          loadAndPlayIndex(next);
        }}
        onPause={() => {
          if (!primingRef.current) setIsPlaying(false);
        }}
        onPlay={() => {
          if (!primingRef.current) setIsPlaying(true);
        }}
      />

      {/* Flying disc overlay transitioning from bottom-right rack onto turntable spindle */}
      {flyingDisc && (
        <div
          aria-hidden="true"
          className="cd-flying-disc"
          style={{
            left: flyingDisc.fromX,
            top: flyingDisc.fromY,
            width: flyingDisc.fromSize,
            height: flyingDisc.fromSize,
            transform: flyingDisc.moving
              ? `translate3d(${flyingDisc.dx}px, ${flyingDisc.dy}px, 0) scale(${flyingDisc.scale}) rotate(220deg)`
              : "translate3d(0, 0, 0) scale(1) rotate(0deg)",
            opacity: flyingDisc.moving ? 0.92 : 1,
            transition:
              "transform 0.42s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.42s ease",
          }}
        >
          <img
            src={flyingDisc.track.coverSrc}
            alt=""
            className="cd-disc-cover"
          />
          <span className="cd-hologram-sheen" />
          <span className="cd-inner-ring" />
        </div>
      )}

      <div className="cd-panel">
        <header className="cd-header">
          <div>
            <p className="font-zeyada cd-kicker">
              on heavy rotation while building
            </p>
            <h2 className="font-causing-massive cd-heading">
              MY SOUNDTRACK
            </h2>
          </div>
          <div
            className={`cd-status-pill ${
              isPlaying || discSpinning ? "is-playing" : ""
            }`}
          >
            <span className="cd-status-dot" aria-hidden="true" />
            <span>{statusText}</span>
          </div>
        </header>

        <div className="cd-stage-grid">
          {/* Left: Exact Technics SL-1200MK7 Turntable Deck */}
          <div className="cd-deck-col">
            <div className="cd-deck-frame">
              <img
                src="/music/turntable.png"
                alt="Orange Technics SL-1200MK7 Turntable"
                draggable={false}
                className="cd-deck-img"
              />

              {/* Subtle strobe red glow when platter rotates */}
              <span
                aria-hidden="true"
                className={`cd-strobe-glow ${discSpinning ? "is-active" : ""}`}
              />

              {/* Rotating platter & mounted song CD aligned to spindle (39.21%, 48.13%) */}
              <div
                className={`cd-platter-spin ${
                  discSpinning ? "is-spinning" : ""
                }`}
              >
                <div className="cd-groove-sheen" aria-hidden="true" />
                <div
                  ref={mountedDiscRef}
                  className={`cd-mounted-disc ${discLoaded ? "is-loaded" : ""}`}
                  onClick={togglePlayPause}
                  role="button"
                  tabIndex={0}
                  aria-label={
                    isPlaying
                      ? `Lift needle and stop ${activeTrack.title}`
                      : `Drop needle and play ${activeTrack.title}`
                  }
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      togglePlayPause();
                    }
                  }}
                >
                  <div className="cd-mounted-rotator">
                    <img
                      src={activeTrack.coverSrc}
                      alt={`${activeTrack.title} CD`}
                      className="cd-mounted-art"
                    />
                    <span className="cd-hologram-sheen" aria-hidden="true" />
                    <span className="cd-inner-ring" aria-hidden="true" />
                  </div>
                </div>
              </div>

              {/* Articulated Gold Tonearm + Needle rotating cleanly over CD */}
              <div
                className={`cd-tonearm-pivot ${
                  needleDropped ? "is-dropped" : ""
                } ${isPlaying ? "is-tracking" : ""}`}
                style={{ transform: `rotate(${tonearmAngleDeg.toFixed(2)}deg)` }}
              >
                <img
                  src="/music/tonearm.png"
                  alt=""
                  draggable={false}
                  aria-hidden="true"
                  className="cd-tonearm-img"
                />
                <button
                  type="button"
                  className="cd-tonearm-hitbox"
                  aria-label={
                    needleDropped
                      ? "Lift tonearm needle from CD"
                      : "Drop tonearm needle onto CD to play"
                  }
                  title={needleDropped ? "Lift needle" : "Drop needle"}
                  onClick={handleTonearmToggle}
                />
              </div>

              {/* Hardware PITCH ADJ. Fader repurposing slot as Interactive Volume Slider */}
              <div
                ref={faderTrackRef}
                role="slider"
                tabIndex={0}
                aria-label="Turntable volume fader"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(effectiveVolume * 100)}
                aria-valuetext={`${Math.round(effectiveVolume * 100)} percent`}
                title={`Volume ${Math.round(effectiveVolume * 100)}%`}
                className={`cd-fader-track ${
                  isDraggingFader ? "is-dragging" : ""
                }`}
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  setIsDraggingFader(true);
                  updateVolumeFromClientY(e.clientY);
                }}
                onPointerMove={(e) => {
                  if (!isDraggingFader) return;
                  updateVolumeFromClientY(e.clientY);
                }}
                onPointerUp={(e) => {
                  if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                    e.currentTarget.releasePointerCapture(e.pointerId);
                  }
                  setIsDraggingFader(false);
                }}
                onPointerCancel={() => setIsDraggingFader(false)}
                onKeyDown={(e) => {
                  const step = e.shiftKey ? 0.1 : 0.05;
                  if (e.key === "ArrowUp" || e.key === "ArrowRight") {
                    e.preventDefault();
                    setMuted(false);
                    setVolume((v) => Math.min(1, Math.round((v + step) * 100) / 100));
                  } else if (e.key === "ArrowDown" || e.key === "ArrowLeft") {
                    e.preventDefault();
                    setVolume((v) => {
                      const next = Math.max(0, Math.round((v - step) * 100) / 100);
                      if (next === 0) setMuted(true);
                      return next;
                    });
                  }
                }}
              >
                <div
                  className="cd-fader-knob"
                  style={{ top: `${(1 - effectiveVolume) * 100}%` }}
                >
                  <img
                    src="/music/fader-knob.png"
                    alt=""
                    draggable={false}
                    aria-hidden="true"
                    className="cd-fader-knob-img"
                  />
                </div>
                <span
                  aria-hidden="true"
                  className="cd-fader-badge"
                  style={{ top: `${(1 - effectiveVolume) * 100}%` }}
                >
                  {Math.round(effectiveVolume * 100)}%
                </span>
              </div>

              {/* Hardware START·STOP button hotspot */}
              <button
                type="button"
                className="cd-start-stop-hotspot"
                aria-label={isPlaying || discSpinning ? "Stop turntable" : "Start turntable"}
                title={isPlaying || discSpinning ? "Stop" : "Start"}
                onClick={togglePlayPause}
              />
            </div>
          </div>

          {/* Right Column: Top Track Controls + Bottom-Right Horizontal Scrollable CDs */}
          <div className="cd-right-col">
            <div className="cd-now-playing" aria-live="polite">
              <div className="cd-np-top">
                <img
                  src={activeTrack.coverSrc}
                  alt={activeTrack.title}
                  className="cd-np-thumb"
                />
                <div className="cd-np-meta">
                  <p className="cd-np-index">
                    TRACK {activeTrack.number} · {activeTrack.channel}
                  </p>
                  <h3 className="cd-np-title">{activeTrack.title}</h3>
                  <p className="cd-np-artist">{activeTrack.artist}</p>
                </div>
              </div>

              <div className="cd-np-controls">
                <button
                  type="button"
                  className="cd-ctrl-btn"
                  aria-label="Previous track"
                  onClick={() => handleStep(-1)}
                >
                  <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                    <path d="M6 6h2v12H6zm3.5 6l8.5 6V6z" />
                  </svg>
                </button>

                <button
                  type="button"
                  className="cd-ctrl-btn is-primary"
                  aria-label={isPlaying ? "Pause" : "Play"}
                  onClick={togglePlayPause}
                >
                  {isPlaying ? (
                    <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
                      <path d="M6 5h4v14H6zm8 0h4v14h-4z" />
                    </svg>
                  ) : (
                    <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
                      <path d="M8 5v14l11-7z" />
                    </svg>
                  )}
                </button>

                <button
                  type="button"
                  className="cd-ctrl-btn"
                  aria-label="Next track"
                  onClick={() => handleStep(1)}
                >
                  <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                    <path d="M16 6h2v12h-2zM6 18l8.5-6L6 6z" />
                  </svg>
                </button>

                <div className="cd-scrub-wrap">
                  <span className="cd-time">{formatSec(currentTime)}</span>
                  <input
                    type="range"
                    aria-label="Seek track position"
                    className="cd-range"
                    min={0}
                    max={duration || 100}
                    step={0.5}
                    value={Math.min(currentTime, duration || 100)}
                    onChange={(e) => handleSeek(Number(e.target.value))}
                  />
                  <span className="cd-time">
                    {duration > 0 ? formatSec(duration) : activeTrack.duration}
                  </span>
                </div>

                <button
                  type="button"
                  className="cd-ctrl-btn"
                  aria-label={muted ? "Unmute" : "Mute"}
                  onClick={toggleMute}
                >
                  {muted ? (
                    <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                      <path d="M16.5 12A4.5 4.5 0 0 0 14 7.97v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51A8.796 8.796 0 0 0 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3L3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06a8.99 8.99 0 0 0 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4L9.91 6.09 12 8.18V4z" />
                    </svg>
                  ) : (
                    <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                      <path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3A4.5 4.5 0 0 0 14 7.97v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z" />
                    </svg>
                  )}
                </button>
              </div>
            </div>

            {/* Bottom-Right Horizontal Scrollable CD Collection */}
            <div className="cd-rack-wrap">
              <div className="cd-rack-head">
                <span className="cd-rack-label">
                  CD Collection · {MUSIC_TRACKS.length} Discs
                </span>
                <span className="cd-rack-hint">Scroll & click a CD to play</span>
              </div>

              <div className="cd-rack-scroller" role="list">
                {MUSIC_TRACKS.map((track, idx) => {
                  const isSelected = discLoaded && selectedIdx === idx;
                  const isDiscSpinning = isSelected && discSpinning;

                  return (
                    <button
                      key={track.id}
                      ref={(el) => {
                        discBtnRefs.current[idx] = el;
                      }}
                      type="button"
                      role="listitem"
                      aria-label={`Put ${track.title} by ${track.artist} on turntable`}
                      aria-pressed={isSelected}
                      className={`cd-disc-card ${isSelected ? "is-selected" : ""} ${
                        isDiscSpinning ? "is-playing" : ""
                      }`}
                      onClick={(e) => loadAndPlayIndex(idx, e.currentTarget)}
                    >
                      <span className="cd-disc-visual">
                        <img
                          src={track.coverSrc}
                          alt=""
                          loading="lazy"
                          decoding="async"
                          draggable={false}
                          className="cd-disc-cover"
                        />
                        <span className="cd-hologram-sheen" aria-hidden="true" />
                        <span className="cd-inner-ring" aria-hidden="true" />
                      </span>
                      <span className="cd-disc-title">{track.title}</span>
                      <span className="cd-disc-artist">{track.artist}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

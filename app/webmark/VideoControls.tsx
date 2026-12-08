"use client";

import { motion, useReducedMotion } from "motion/react";
import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type Ref,
  type RefObject,
} from "react";
import styles from "./webmark.module.css";

// Frame-accurate playback controls for the lightbox video, for picking apart
// an animation one frame at a time.
//
// Recordings from the extension are transcoded to a constant 60fps, so frame
// n is exactly n/60s and the readout is real elapsed time. For other videos
// the frame rate isn't stored, so it's measured from playback (falling back
// to 30fps until there's a measurement).

export type VideoControlsHandle = {
  step: (frames: number) => void;
  togglePlay: () => void;
};

const SPEEDS = [0.1, 0.25, 0.5, 1] as const;
const FALLBACK_FPS = 30;
const EASE_OUT = [0.23, 1, 0.32, 1] as const;

type Props = {
  videoRef: RefObject<HTMLVideoElement | null>;
  /** Known frame rate (recordings); measured from playback when absent. */
  fps?: number;
  sourceUrl?: string;
  ref?: Ref<VideoControlsHandle>;
};

function sourceLabel(url: string): string | null {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return null;
  }
}

export default function VideoControls({ videoRef, fps: knownFps, sourceUrl, ref }: Props) {
  const reduceMotion = useReducedMotion();
  const [measuredFps, setMeasuredFps] = useState<number | null>(null);
  const fps = knownFps || measuredFps || FALLBACK_FPS;

  const [duration, setDuration] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [frame, setFrame] = useState(0);
  const [rate, setRate] = useState(1);
  const [scrubbing, setScrubbing] = useState(false);

  const totalFrames = Math.max(1, Math.round(duration * fps));
  const lastFrame = totalFrames - 1;

  // Refs mirror state for the event handlers, which outlive a render.
  const frameRef = useRef(0);
  const rateRef = useRef(rate);
  const fpsRef = useRef(fps);
  const lastFrameRef = useRef(lastFrame);
  useLayoutEffect(() => {
    fpsRef.current = fps;
    lastFrameRef.current = lastFrame;
  }, [fps, lastFrame]);

  const showFrame = useCallback((f: number) => {
    frameRef.current = f;
    setFrame(f);
  }, []);

  // ── Seeking ────────────────────────────────────────────────────────────────
  // Seeks are serialised: while one is decoding, newer targets replace each
  // other and only the latest is sent when it lands. Holding an arrow key or
  // dragging fast therefore never queues up a backlog of stale frames.
  const pendingRef = useRef<number | null>(null);
  const seekingRef = useRef(false);

  const flushSeek = useCallback(() => {
    const video = videoRef.current;
    const target = pendingRef.current;
    if (!video || target == null) return;
    pendingRef.current = null;
    seekingRef.current = true;
    // Aim for the middle of the frame so rounding can't land on its neighbour.
    video.currentTime = (target + 0.5) / fpsRef.current;
  }, [videoRef]);

  const seekToFrame = useCallback(
    (f: number) => {
      const clamped = Math.max(0, Math.min(lastFrameRef.current, Math.round(f)));
      showFrame(clamped);
      pendingRef.current = clamped;
      if (!seekingRef.current) flushSeek();
    },
    [flushSeek, showFrame]
  );

  const step = useCallback(
    (frames: number) => {
      const video = videoRef.current;
      if (!video || !video.duration) return;
      if (!video.paused) video.pause();
      seekToFrame(frameRef.current + frames);
    },
    [videoRef, seekToFrame]
  );

  const togglePlay = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) void video.play().catch(() => {});
    else video.pause();
  }, [videoRef]);

  useImperativeHandle(ref, () => ({ step, togglePlay }), [step, togglePlay]);

  // ── Video events ───────────────────────────────────────────────────────────
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const syncMeta = () => {
      setDuration(Number.isFinite(video.duration) ? video.duration : 0);
      video.playbackRate = rateRef.current;
    };
    const onPlay = () => setPlaying(true);
    const onPause = () => {
      setPlaying(false);
      // Settle on the frame that's actually showing.
      showFrame(Math.min(lastFrameRef.current, Math.floor(video.currentTime * fpsRef.current + 1e-3)));
    };
    const onSeeked = () => {
      seekingRef.current = false;
      if (pendingRef.current != null) flushSeek();
    };

    if (video.readyState >= 1) syncMeta();
    setPlaying(!video.paused);
    video.addEventListener("loadedmetadata", syncMeta);
    video.addEventListener("durationchange", syncMeta);
    video.addEventListener("play", onPlay);
    video.addEventListener("pause", onPause);
    video.addEventListener("seeked", onSeeked);
    return () => {
      video.removeEventListener("loadedmetadata", syncMeta);
      video.removeEventListener("durationchange", syncMeta);
      video.removeEventListener("play", onPlay);
      video.removeEventListener("pause", onPause);
      video.removeEventListener("seeked", onSeeked);
    };
  }, [videoRef, flushSeek, showFrame]);

  // While playing, follow the frames the compositor actually presents (and,
  // when the frame rate is unknown, measure it from their spacing).
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !playing) return;
    let handle = 0;
    let last: { mediaTime: number; presented: number } | null = null;
    let minDelta = Infinity;
    let samples = 0;

    if ("requestVideoFrameCallback" in video) {
      const onFrame: VideoFrameRequestCallback = (_now, meta) => {
        showFrame(Math.min(lastFrameRef.current, Math.round(meta.mediaTime * fpsRef.current)));
        if (!knownFps && last && meta.presentedFrames - last.presented === 1) {
          const delta = meta.mediaTime - last.mediaTime;
          if (delta > 0.001) {
            minDelta = Math.min(minDelta, delta);
            if (++samples === 20) setMeasuredFps(Math.round(1 / minDelta));
          }
        }
        last = { mediaTime: meta.mediaTime, presented: meta.presentedFrames };
        handle = video.requestVideoFrameCallback(onFrame);
      };
      handle = video.requestVideoFrameCallback(onFrame);
      return () => video.cancelVideoFrameCallback(handle);
    }

    // Browsers without requestVideoFrameCallback: sample once per paint.
    const el: HTMLVideoElement = video;
    const tick = () => {
      showFrame(Math.min(lastFrameRef.current, Math.floor(el.currentTime * fpsRef.current)));
      handle = requestAnimationFrame(tick);
    };
    handle = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(handle);
  }, [videoRef, playing, knownFps, showFrame]);

  // ── Speed ──────────────────────────────────────────────────────────────────
  const changeRate = (next: number) => {
    rateRef.current = next;
    setRate(next);
    if (videoRef.current) videoRef.current.playbackRate = next;
  };

  // ── Timeline dragging ──────────────────────────────────────────────────────
  const trackRef = useRef<HTMLDivElement>(null);
  const resumeAfterScrubRef = useRef(false);

  const frameAtPointer = (clientX: number) => {
    const rect = trackRef.current!.getBoundingClientRect();
    const t = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    return t * lastFrameRef.current;
  };

  const onTrackDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const video = videoRef.current;
    if (e.button !== 0 || !video || !video.duration) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    resumeAfterScrubRef.current = !video.paused;
    video.pause();
    setScrubbing(true);
    seekToFrame(frameAtPointer(e.clientX));
  };
  const onTrackMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (scrubbing) seekToFrame(frameAtPointer(e.clientX));
  };
  const onTrackUp = () => {
    if (!scrubbing) return;
    setScrubbing(false);
    if (resumeAfterScrubRef.current) void videoRef.current?.play().catch(() => {});
  };

  const progress = lastFrame > 0 ? frame / lastFrame : 0;
  const ms = Math.round((frame * 1000) / fps);
  const source = sourceUrl ? sourceLabel(sourceUrl) : null;

  return (
    <motion.div
      className={styles.videoControls}
      initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: EASE_OUT, delay: reduceMotion ? 0 : 0.2 }}
    >
      <button
        type="button"
        className={styles.controlButton}
        onClick={togglePlay}
        aria-label={playing ? "Pause" : "Play"}
        title={playing ? "Pause (space)" : "Play (space)"}
      >
        {playing ? (
          <svg viewBox="0 0 16 16" aria-hidden>
            <rect x="4" y="3" width="3" height="10" rx="1" />
            <rect x="9" y="3" width="3" height="10" rx="1" />
          </svg>
        ) : (
          <svg viewBox="0 0 16 16" aria-hidden>
            <path d="M5 3.4v9.2a.6.6 0 0 0 .9.5l7.4-4.6a.6.6 0 0 0 0-1L5.9 2.9a.6.6 0 0 0-.9.5Z" />
          </svg>
        )}
      </button>

      <div className={styles.stepGroup}>
        <button
          type="button"
          className={styles.controlButton}
          onClick={() => step(-1)}
          aria-label="Previous frame"
          title="Previous frame (←, shift for 10)"
        >
          <svg viewBox="0 0 16 16" aria-hidden>
            <path d="M10 4 6 8l4 4" />
          </svg>
        </button>
        <button
          type="button"
          className={styles.controlButton}
          onClick={() => step(1)}
          aria-label="Next frame"
          title="Next frame (→, shift for 10)"
        >
          <svg viewBox="0 0 16 16" aria-hidden>
            <path d="m6 4 4 4-4 4" />
          </svg>
        </button>
      </div>

      <div
        ref={trackRef}
        className={`${styles.timeline} ${scrubbing ? styles.timelineActive : ""}`}
        onPointerDown={onTrackDown}
        onPointerMove={onTrackMove}
        onPointerUp={onTrackUp}
        onPointerCancel={onTrackUp}
        role="slider"
        aria-label="Frame"
        aria-valuemin={0}
        aria-valuemax={lastFrame}
        aria-valuenow={frame}
      >
        <div className={styles.timelineTrack}>
          <div className={styles.timelineFill} style={{ transform: `scaleX(${progress})` }} />
        </div>
        <div className={styles.timelineThumb} style={{ left: `${progress * 100}%` }} />
      </div>

      <div className={styles.readout} title={`${fps}fps`}>
        <span>{ms}ms</span>
        <span className={styles.readoutMuted}>
          {frame}/{lastFrame}
        </span>
      </div>

      <div className={styles.speeds} role="group" aria-label="Playback speed">
        {SPEEDS.map((s) => (
          <button
            key={s}
            type="button"
            className={`${styles.speed} ${s === rate ? styles.speedActive : ""}`}
            onClick={() => changeRate(s)}
            aria-pressed={s === rate}
          >
            {s}×
          </button>
        ))}
      </div>

      {source ? (
        <a
          className={styles.sourceLink}
          href={sourceUrl}
          target="_blank"
          rel="noopener noreferrer"
          title={sourceUrl}
        >
          {source}
          <span className={styles.externalIcon} />
        </a>
      ) : null}
    </motion.div>
  );
}

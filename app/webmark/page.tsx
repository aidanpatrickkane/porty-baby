"use client";

import Script from "next/script";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import styles from "./webmark.module.css";
import MorphShuffle from "./MorphShuffle";
import VideoControls, { type VideoControlsHandle } from "./VideoControls";

// A moodboard item as returned by the get-images endpoint. Items with no
// `type` are plain images or videos (videos end in .mp4).
// `recording` items are area recordings from the extension: a 60fps H.264
// clip plus a poster frame and its dimensions (so the tile can reserve its
// space before the video loads). They keep their origin in `sourceUrl`, not
// `pageUrl`, so they open in the lightbox rather than linking away.
type Item = {
  type?: "text" | "youtube" | "x" | "recording" | string;
  imageUrl?: string;
  textContent?: string;
  pageUrl?: string;
  sourceUrl?: string;
  posterUrl?: string;
  width?: number;
  height?: number;
  fps?: number;
  /** Why it was saved, typed in the extension's save popup. */
  note?: string | null;
};

const PASSWORD = "bananas";
// Same-origin proxy (app/webmark/images/route.ts) — the upstream endpoint's
// CORS policy only allows aidanpkane.com, so we fetch it server-side.
const IMAGES_ENDPOINT = "/webmark/images";

declare global {
  interface Window {
    twttr?: { widgets?: { load?: (el?: HTMLElement) => void } };
  }
}

function getColumnCount(width: number): number {
  if (width < 600) return 1;
  if (width < 900) return 2;
  if (width < 1200) return 3;
  return 4;
}

function extractDomain(url: string): string | null {
  try {
    return new URL(url).hostname.replace("www.", "").toUpperCase();
  } catch {
    return null;
  }
}

function isVideoUrl(url: string): boolean {
  return url.endsWith(".mp4");
}

// A still image (the media that causes the incremental pop-in). Text cards,
// videos, and embeds are excluded from the load gate.
function isStillImage(item: Item): boolean {
  if (item.type === "text" || item.type === "youtube" || item.type === "x") {
    return false;
  }
  return !isVideoUrl(item.imageUrl || "");
}

// Fisher-Yates shuffle (returns a new array).
function shuffleArray<T>(array: T[]): T[] {
  const shuffled = [...array];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

// Everything opens in the lightbox first, where its note and its link (if it
// has them) live. The exceptions are embeds: YouTube and X are interactive
// players that take their own clicks, and don't render as a single piece of
// media to morph.
function canEnlarge(item: Item): boolean {
  if (item.type === "youtube" || item.type === "x") return false;
  if (item.type === "text") return Boolean(item.textContent);
  return Boolean(item.imageUrl);
}

// Ties a grid tile to its enlarged copy, so motion morphs between the two
// instead of cross-fading them.
const mediaLayoutId = (index: number) => `webmark-media-${index}`;

// The media is already on screen and moves to a new spot, so it accelerates
// and brakes (ease-in-out) rather than using the ease-out of something
// arriving from off screen. A little past the usual 300ms ceiling because it
// travels a long way and ends up large.
const EASE = [0.645, 0.045, 0.355, 1] as const;
const MORPH_DURATION = 0.32;
// Matches the grid tile's radius; motion keeps it circular through the scale.
const MEDIA_RADIUS = 6;
const TEXT_RADIUS = 8;
const NOTE_RADIUS = 10;
const NOTE_TAB_RADIUS = 7;
const NOTE_TAB_ROTATE = -45;
// Hovering the tab tips it a little further: it's its own control, separate
// from the media (which opens the link, if there is one).
const NOTE_TAB_HOVER_ROTATE = -57;

// Text cards morph between grid and lightbox like media do. The body is its
// own layout node so motion counter-scales it: the words keep their shape
// while the card around them grows or shrinks.
function TextCardBody({ text }: { text: string }) {
  return (
    <motion.div layout className={styles.textCardBody}>
      <Quote text={text} />
    </motion.div>
  );
}

function Quote({ text }: { text: string }) {
  return (
    <>
      <span className={styles.openingQuote}>{"“"}</span>
      <p className={styles.textQuote}>{text}</p>
      <span className={styles.closingQuote}>{"”"}</span>
    </>
  );
}

export default function WebmarkPage() {
  // Password gate
  const [unlocked, setUnlocked] = useState(false);
  const [passwordValue, setPasswordValue] = useState("");
  const [passwordError, setPasswordError] = useState("");

  // Data + display order (order changes on shuffle)
  const [items, setItems] = useState<Item[]>([]);
  const [displayOrder, setDisplayOrder] = useState<Item[]>([]);

  // Load gate: keep the grid hidden behind a spinner until its images have
  // decoded, then fade the whole board in at once (no incremental pop-in).
  const [fetched, setFetched] = useState(false);
  const [loadedCount, setLoadedCount] = useState(0);
  const [timedOut, setTimedOut] = useState(false);

  // Shuffle-in-progress gate (see `shuffle`): holds the current grid and the
  // pressed button state until the new order's top images have preloaded.
  const [shuffling, setShuffling] = useState(false);
  const shuffleTokenRef = useRef(0);

  // Responsive column count
  const [columnCount, setColumnCount] = useState(4);

  // Lightbox: index into displayOrder, or -1 when closed
  const [lightboxIndex, setLightboxIndex] = useState(-1);
  // The grid slot whose media is currently living in the lightbox. It stays in
  // the layout (so the shared-layout animation has a box to fly to and from)
  // but is hidden, since its enlarged copy is the one on screen.
  const [enlargedIndex, setEnlargedIndex] = useState(-1);
  // The slot flying back to the grid after a close. On the way back it's the
  // grid tile itself that motion animates, so it has to sit above the fading
  // backdrop until it lands.
  const [returningIndex, setReturningIndex] = useState(-1);
  // Whether the lightbox item's note is unfolded beside it.
  const [noteOpen, setNoteOpen] = useState(false);
  // False while the media is still flying in from the grid. The note tab is
  // tucked behind the media's final spot, so it would show before the media
  // gets there.
  const [lightboxSettled, setLightboxSettled] = useState(false);

  const reduceMotion = useReducedMotion();
  // Backdrop and media share one curve and duration so they read as a single
  // gesture rather than two things happening at once.
  const layoutTransition = reduceMotion
    ? { duration: 0 }
    : { duration: MORPH_DURATION, ease: EASE };

  const gridRef = useRef<HTMLDivElement>(null);
  const lightboxVideoRef = useRef<HTMLVideoElement>(null);
  // Aspect ratios read from video metadata, for videos saved without their
  // dimensions (recordings carry them, older uploads don't). Keyed by URL.
  const [videoAspects, setVideoAspects] = useState<Record<string, number>>({});
  const videoControlsRef = useRef<VideoControlsHandle>(null);

  // Fetch the moodboard once.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(IMAGES_ENDPOINT);
        // An upstream failure comes back as `{ error }`, not a list; treat it
        // as an empty board instead of crashing the page.
        const data: unknown = res.ok ? await res.json() : [];
        if (cancelled) return;
        if (!Array.isArray(data)) return;
        setItems(data as Item[]);
        setDisplayOrder(data as Item[]);
      } catch {
        // Network failure: leave the board empty rather than crashing.
      } finally {
        if (!cancelled) setFetched(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Only the first couple of rows count toward the reveal — everything else
  // is lazy-loaded by the browser as the user scrolls, so its arrival is never
  // seen. Round-robin distribution means the first `columnCount * rows` items
  // are the top rows. This is the "first viewport" estimate.
  const priorityCount = Math.max(columnCount * 2, 1);
  const totalPriorityImages = useMemo(
    () => displayOrder.slice(0, priorityCount).filter(isStillImage).length,
    [displayOrder, priorityCount]
  );

  // Reveal once the priority images have settled (loaded or errored).
  // `loadedCount` only grows, so this stays true once reached.
  const priorityLoaded = fetched && loadedCount >= totalPriorityImages;
  const revealed = priorityLoaded || timedOut;

  // Safety net: reveal anyway if images stall without firing load/error.
  useEffect(() => {
    if (!fetched || priorityLoaded) return;
    const timer = setTimeout(() => setTimedOut(true), 6000);
    return () => clearTimeout(timer);
  }, [fetched, priorityLoaded]);

  const onImageSettled = useCallback(() => setLoadedCount((c) => c + 1), []);

  // Once the first viewport is shown, quietly preload the rest of the board's
  // images in the background at low priority. This fills the browser cache so
  // later shuffles are instant (reordered tiles come straight from cache),
  // without slowing the initial paint.
  const prefetchedRef = useRef(false);
  const prefetchPoolRef = useRef<HTMLImageElement[]>([]);
  useEffect(() => {
    if (!revealed || prefetchedRef.current || items.length === 0) return;
    prefetchedRef.current = true;
    prefetchPoolRef.current = items
      .filter(isStillImage)
      .map((i) => i.imageUrl || "")
      .filter(Boolean)
      .map((url) => {
        const img = new window.Image();
        img.decoding = "async";
        img.setAttribute("fetchpriority", "low");
        img.src = url; // held in the ref so it isn't GC'd before it loads
        return img;
      });
  }, [revealed, items]);

  const loadPercent =
    totalPriorityImages > 0
      ? Math.min(100, Math.round((loadedCount / totalPriorityImages) * 100))
      : 0;

  // Track viewport width -> column count.
  useEffect(() => {
    const update = () => setColumnCount(getColumnCount(window.innerWidth));
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);

  // (Re)load embedded tweets whenever the board changes.
  useEffect(() => {
    if (displayOrder.some((i) => i.type === "x")) {
      window.twttr?.widgets?.load?.(gridRef.current ?? undefined);
    }
  }, [displayOrder, columnCount]);

  // Shuffle holds the current (fully-loaded) grid on screen and keeps the
  // button pressed while it preloads the new top-of-grid images, then swaps
  // in the new order — so reordered slots never flash black.
  const shuffle = useCallback(() => {
    if (shuffling) return;
    const next = shuffleArray(displayOrder.length ? displayOrder : items);
    const urls = next
      .slice(0, priorityCount)
      .filter(isStillImage)
      .map((i) => i.imageUrl || "")
      .filter(Boolean);

    // Nothing above the fold to wait on — swap immediately.
    if (urls.length === 0) {
      setDisplayOrder(next);
      return;
    }

    const token = ++shuffleTokenRef.current;
    const commit = () => {
      if (shuffleTokenRef.current !== token) return;
      shuffleTokenRef.current++; // make this commit one-shot
      setDisplayOrder(next);
      setShuffling(false);
    };

    setShuffling(true);
    let remaining = urls.length;
    const settle = () => {
      remaining -= 1;
      if (remaining <= 0) commit();
    };
    urls.forEach((url) => {
      const img = new window.Image();
      img.onload = settle;
      img.onerror = settle;
      img.src = url;
    });
    // Safety net: swap anyway if a preload stalls.
    window.setTimeout(commit, 6000);
  }, [shuffling, displayOrder, items, priorityCount]);

  const openLightbox = useCallback((index: number) => {
    setLightboxIndex(index);
    setEnlargedIndex(index);
    setReturningIndex(-1);
    setNoteOpen(false);
    setLightboxSettled(false);
  }, []);

  // Closing hands the animation back to the grid tile: it's un-hidden (and
  // elevated) so motion can shrink it from the lightbox box into its slot.
  const closeLightbox = useCallback(() => {
    setLightboxIndex(-1);
    setReturningIndex(enlargedIndex);
    setEnlargedIndex(-1);
    setNoteOpen(false);
  }, [enlargedIndex]);

  useEffect(() => {
    if (lightboxIndex < 0) return;
    const timer = setTimeout(
      () => setLightboxSettled(true),
      reduceMotion ? 0 : MORPH_DURATION * 1000 + 40
    );
    return () => clearTimeout(timer);
  }, [lightboxIndex, reduceMotion]);

  // Keyboard while the lightbox is open. On a video, ←/→ step through frames
  // (shift for 10 at a time) and space plays/pauses; ↑/↓ always move between
  // items, and on everything else ←/→ do too. N shows/hides the note; Esc
  // folds the note away first, then closes.
  useEffect(() => {
    if (lightboxIndex < 0) return;
    const isVideo = isVideoUrl(displayOrder[lightboxIndex]?.imageUrl || "");
    const hasNote = Boolean(displayOrder[lightboxIndex]?.note?.trim());
    const go = (dir: -1 | 1) => {
      let idx = lightboxIndex + dir;
      while (idx >= 0 && idx < displayOrder.length && !canEnlarge(displayOrder[idx])) {
        idx += dir;
      }
      if (idx >= 0 && idx < displayOrder.length) openLightbox(idx);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const controls = videoControlsRef.current;
      if (isVideo && controls && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
        e.preventDefault();
        controls.step((e.key === "ArrowLeft" ? -1 : 1) * (e.shiftKey ? 10 : 1));
      } else if (isVideo && controls && (e.key === " " || e.key === "k")) {
        e.preventDefault();
        if (!e.repeat) controls.togglePlay();
      } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
        e.preventDefault();
        go(-1);
      } else if (e.key === "ArrowRight" || e.key === "ArrowDown") {
        e.preventDefault();
        go(1);
      } else if ((e.key === "n" || e.key === "N") && hasNote) {
        setNoteOpen((open) => !open);
      } else if (e.key === "Escape") {
        if (noteOpen) setNoteOpen(false);
        else closeLightbox();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [lightboxIndex, displayOrder, openLightbox, closeLightbox, noteOpen]);

  // Distribute items round-robin across columns, preserving each item's
  // index into displayOrder (used as its lightbox index).
  const columns = useMemo(() => {
    const cols: { item: Item; index: number }[][] = Array.from(
      { length: columnCount },
      () => []
    );
    displayOrder.forEach((item, index) => {
      cols[index % columnCount].push({ item, index });
    });
    return cols;
  }, [displayOrder, columnCount]);

  const handlePasswordKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      if (passwordValue === PASSWORD) {
        setUnlocked(true);
      } else {
        setPasswordError("nosir");
        setPasswordValue("");
      }
    } else {
      setPasswordError("");
    }
  };

  const renderMedia = (item: Item, index: number, priority: boolean) => {
    // Text card
    if (item.type === "text") {
      return (
        <motion.div
          className={styles.textCard}
          layoutId={mediaLayoutId(index)}
          // Same as the image tiles below: without it motion crossfades the
          // two copies, and once the crossfade ends it un-hides this one, so
          // a second card pops up in the grid while the lightbox is open.
          layoutCrossfade={false}
          transition={layoutTransition}
          onClick={() => openLightbox(index)}
          style={{
            borderRadius: TEXT_RADIUS,
            visibility: index === enlargedIndex ? "hidden" : "visible",
          }}
          onLayoutAnimationComplete={() =>
            setReturningIndex((current) => (current === index ? -1 : current))
          }
        >
          <TextCardBody text={item.textContent || ""} />
        </motion.div>
      );
    }
    // YouTube embed
    if (item.type === "youtube") {
      return (
        <iframe
          src={(item.imageUrl || "").replace("watch?v=", "embed/")}
          allowFullScreen
        />
      );
    }
    // X / Twitter embed (imageUrl holds the embed markup)
    if (item.type === "x") {
      return (
        <div
          className={styles.twitterContainer}
          dangerouslySetInnerHTML={{ __html: item.imageUrl || "" }}
        />
      );
    }
    // Image or video
    const url = item.imageUrl || "";
    const enlargeable = canEnlarge(item);
    // Hidden while its enlarged copy is on screen — the box stays in the
    // layout so motion still has somewhere to fly to.
    const shared = enlargeable
      ? {
          layoutId: mediaLayoutId(index),
          transition: layoutTransition,
          // Without this, motion crossfades the two halves of a shared-layout
          // move: whichever copy is taking over starts at opacity 0 and fades
          // up. Both copies are the same image, so the fade reads as a flicker
          // — most visibly on close, when the tile flies home from nothing.
          layoutCrossfade: false,
          onClick: () => openLightbox(index),
          // borderRadius has to live in `style` for motion to keep it round
          // (rather than stretched) while the box is being scaled.
          style: {
            borderRadius: MEDIA_RADIUS,
            visibility: (index === enlargedIndex
              ? "hidden"
              : "visible") as "hidden" | "visible",
          },
          onLayoutAnimationComplete: () =>
            setReturningIndex((current) => (current === index ? -1 : current)),
        }
      : null;

    if (isVideoUrl(url)) {
      const videoProps = {
        src: url,
        poster: item.posterUrl,
        // Known dimensions reserve the tile's height before the video loads.
        width: item.width,
        height: item.height,
        loop: true,
        autoPlay: true,
        muted: true,
        playsInline: true,
      };
      return shared ? (
        <motion.video {...videoProps} {...shared} />
      ) : (
        <video {...videoProps} />
      );
    }

    const imgProps = {
      src: url,
      // Top-of-page images load immediately; the rest defer until scrolled
      // near, keeping bandwidth free so the first viewport paints fast.
      loading: (priority ? "eager" : "lazy") as "eager" | "lazy",
      fetchPriority: (priority ? "high" : "auto") as "high" | "auto",
      decoding: "async" as const,
      // Only priority images gate the reveal.
      onLoad: priority ? onImageSettled : undefined,
      onError: priority ? onImageSettled : undefined,
    };
    return shared ? (
      <motion.img alt="" {...imgProps} {...shared} />
    ) : (
      // eslint-disable-next-line @next/next/no-img-element
      <img alt="" {...imgProps} />
    );
  };

  // Grid tiles never link out directly any more: a click opens the lightbox,
  // and the link (if there is one) is offered there.
  const renderItem = ({ item, index }: { item: Item; index: number }) => {
    const priority = index < priorityCount;
    // While its media is enlarged — or flying home — the slot has to out-rank
    // the backdrop, or the return trip happens behind black. While enlarged
    // the slot is an empty box sitting above the backdrop, so it must let
    // clicks through, or clicking where the tile was wouldn't close.
    const enlarged = index === enlargedIndex;
    const elevated = enlarged || index === returningIndex;
    return (
      <div
        key={index}
        className={styles.mediaWrapper}
        style={
          elevated
            ? { zIndex: 1001, pointerEvents: enlarged ? "none" : undefined }
            : undefined
        }
      >
        {renderMedia(item, index, priority)}
      </div>
    );
  };

  const lightboxItem =
    lightboxIndex >= 0 ? displayOrder[lightboxIndex] : undefined;
  // The lightbox scales every video up to fill the space available (see
  // .lightboxVideo), so tiny recordings are still big enough to study. That
  // needs the aspect ratio up front.
  const lightboxAspect = lightboxItem
    ? lightboxItem.width && lightboxItem.height
      ? lightboxItem.width / lightboxItem.height
      : videoAspects[lightboxItem.imageUrl || ""]
    : undefined;

  const lightboxIsVideo = isVideoUrl(lightboxItem?.imageUrl || "");
  const lightboxNote = lightboxItem?.note?.trim() || null;
  // Recordings show their source in the video controls instead.
  const lightboxLink = lightboxItem?.pageUrl || null;
  const lightboxLinkLabel = lightboxLink ? extractDomain(lightboxLink) : null;
  const openLightboxLink = lightboxLink
    ? () => window.open(lightboxLink, "_blank", "noopener,noreferrer")
    : undefined;
  const linkedClass = lightboxLink ? ` ${styles.linked}` : "";
  const noteLayoutId = `webmark-note-${lightboxIndex}`;

  // The enlarged copy of the lightbox item. Each shares a layoutId with its
  // grid tile, which is what makes motion morph one box into the other.
  let lightboxMedia: React.ReactNode = null;
  if (lightboxItem && lightboxIsVideo) {
    lightboxMedia = (
      <motion.video
        ref={lightboxVideoRef}
        layoutId={mediaLayoutId(lightboxIndex)}
        layoutCrossfade={false}
        className={styles.lightboxVideo}
        style={
          {
            borderRadius: MEDIA_RADIUS,
            "--aspect": lightboxAspect,
          } as React.CSSProperties
        }
        onLoadedMetadata={(e: React.SyntheticEvent<HTMLVideoElement>) => {
          const { videoWidth, videoHeight, src } = e.currentTarget;
          if (!videoWidth || !videoHeight) return;
          setVideoAspects((prev) =>
            prev[src] ? prev : { ...prev, [src]: videoWidth / videoHeight }
          );
        }}
        transition={layoutTransition}
        src={lightboxItem.imageUrl}
        poster={lightboxItem.posterUrl}
        width={lightboxItem.width}
        height={lightboxItem.height}
        preload="auto"
        onClick={() => videoControlsRef.current?.togglePlay()}
        loop
        autoPlay
        muted
        playsInline
      />
    );
  } else if (lightboxItem?.type === "text") {
    lightboxMedia = (
      <motion.div
        layoutId={mediaLayoutId(lightboxIndex)}
        layoutCrossfade={false}
        className={`${styles.textCard} ${styles.lightboxText}${linkedClass}`}
        style={{ borderRadius: TEXT_RADIUS }}
        transition={layoutTransition}
        onClick={openLightboxLink}
      >
        <TextCardBody text={lightboxItem.textContent || ""} />
      </motion.div>
    );
  } else if (lightboxItem) {
    lightboxMedia = (
      <motion.img
        layoutId={mediaLayoutId(lightboxIndex)}
        layoutCrossfade={false}
        className={`${styles.lightboxMedia}${linkedClass}`}
        style={{ borderRadius: MEDIA_RADIUS }}
        transition={layoutTransition}
        src={lightboxItem.imageUrl}
        alt="Enlarged image"
        onClick={openLightboxLink}
      />
    );
  }

  return (
    <div className={styles.page}>
      <Script
        src="https://platform.twitter.com/widgets.js"
        strategy="afterInteractive"
      />

      {!unlocked && (
        <div className={styles.passwordScreen}>
          <h1>what&apos;s the secret password?</h1>
          <input
            type="password"
            autoFocus
            value={passwordValue}
            onChange={(e) => setPasswordValue(e.target.value)}
            onKeyDown={handlePasswordKey}
          />
          <div className={styles.passwordError}>{passwordError}</div>
        </div>
      )}

      <nav className={styles.nav}>
        <MorphShuffle onClick={shuffle} active={shuffling} />
      </nav>

      {unlocked && !revealed && (
        <div className={styles.loadingOverlay}>
          <div className={styles.spinner} />
          <div className={styles.loadingText}>
            {fetched ? `loading… ${loadPercent}%` : "loading…"}
          </div>
        </div>
      )}

      <div
        className={`${styles.grid} ${styles.gridReveal} ${
          revealed ? styles.revealed : ""
        }`}
        ref={gridRef}
      >
        {columns.map((col, colIndex) => (
          <div className={styles.column} key={colIndex}>
            {col.map(renderItem)}
          </div>
        ))}
      </div>

      {/* Backdrop. Its own layer, so the media stacked above it never picks up
          this fade and go translucent mid-flight. */}
      <AnimatePresence>
        {lightboxItem ? (
          <motion.div
            key="backdrop"
            className={styles.lightboxBackdrop}
            onClick={closeLightbox}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={layoutTransition}
          />
        ) : null}
      </AnimatePresence>

      {/* Stage for the enlarged media: [note] [media + its controls]. The
          note sits beside the media, never over it; while it's open the
          media gives up --note-space of width to make room. */}
      <div className={styles.lightboxStage}>
        <AnimatePresence>
          {lightboxItem ? (
            <motion.div
              key="media"
              className={styles.lightboxRow}
              data-note={noteOpen && lightboxNote ? "open" : undefined}
              exit={{ opacity: 0, transition: { duration: 0 } }}
            >
              {/* The note and its tab share a layoutId, so opening it pulls
                  the little tab out from behind the media and unfolds it into
                  the card (and closing tucks it back). */}
              {lightboxNote && noteOpen ? (
                <motion.aside
                  layoutId={noteLayoutId}
                  className={styles.noteCard}
                  style={{ rotate: 0, borderRadius: NOTE_RADIUS }}
                  transition={layoutTransition}
                  onClick={() => setNoteOpen(false)}
                  title="Hide note (N)"
                >
                  <motion.p
                    className={styles.noteText}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{
                      duration: 0.2,
                      delay: reduceMotion ? 0 : MORPH_DURATION * 0.6,
                    }}
                  >
                    {lightboxNote}
                  </motion.p>
                </motion.aside>
              ) : null}

              <motion.div
                // Remounted per item so moving between items doesn't animate
                // this wrapper; within an item it glides aside for the note.
                key={lightboxIndex}
                layout
                transition={layoutTransition}
                className={styles.lightboxColumn}
              >
                <div className={styles.lightboxMediaWrap}>
                  {lightboxNote && !noteOpen ? (
                    <motion.button
                      type="button"
                      layoutId={noteLayoutId}
                      className={`${styles.noteTab} ${
                        lightboxSettled ? "" : styles.noteTabHidden
                      }`}
                      style={{
                        rotate: NOTE_TAB_ROTATE,
                        borderRadius: NOTE_TAB_RADIUS,
                      }}
                      // In motion rather than CSS so that clicking mid-tilt
                      // unfolds the note from the tilted angle, with no jump.
                      whileHover={{
                        rotate: NOTE_TAB_HOVER_ROTATE,
                        transition: { duration: 0.22, ease: [0.23, 1, 0.32, 1] },
                      }}
                      transition={layoutTransition}
                      onClick={() => setNoteOpen(true)}
                      aria-label="Show note"
                      title="Show note (N)"
                    />
                  ) : null}
                  {lightboxMedia}
                  {lightboxLink && lightboxLinkLabel ? (
                    <a
                      className={styles.lightboxLink}
                      href={lightboxLink}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <span>{lightboxLinkLabel}</span>
                      <span className={styles.externalIcon} />
                    </a>
                  ) : null}
                </div>
                {lightboxIsVideo ? (
                  <VideoControls
                    key={lightboxIndex}
                    ref={videoControlsRef}
                    videoRef={lightboxVideoRef}
                    fps={lightboxItem.fps}
                    sourceUrl={lightboxItem.sourceUrl}
                  />
                ) : null}
              </motion.div>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>
    </div>
  );
}

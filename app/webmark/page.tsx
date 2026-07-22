"use client";

import Script from "next/script";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import styles from "./webmark.module.css";
import MorphShuffle from "./MorphShuffle";

// A moodboard item as returned by the get-images endpoint. Items with no
// `type` are plain images or videos (videos end in .mp4).
type Item = {
  type?: "text" | "youtube" | "x" | string;
  imageUrl?: string;
  textContent?: string;
  pageUrl?: string;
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

// Lightbox navigation skips embeds that don't render as media.
const isSkippable = (item: Item) => item.type === "youtube" || item.type === "x";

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

  const gridRef = useRef<HTMLDivElement>(null);

  // Fetch the moodboard once.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(IMAGES_ENDPOINT);
        const data: Item[] = await res.json();
        if (cancelled) return;
        setItems(data);
        setDisplayOrder(data);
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

  const closeLightbox = useCallback(() => setLightboxIndex(-1), []);

  // Keyboard navigation while the lightbox is open.
  useEffect(() => {
    if (lightboxIndex < 0) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") {
        let idx = lightboxIndex - 1;
        while (idx >= 0 && isSkippable(displayOrder[idx])) idx--;
        if (idx >= 0) setLightboxIndex(idx);
      } else if (e.key === "ArrowRight") {
        let idx = lightboxIndex + 1;
        while (idx < displayOrder.length && isSkippable(displayOrder[idx])) idx++;
        if (idx < displayOrder.length) setLightboxIndex(idx);
      } else if (e.key === "Escape") {
        closeLightbox();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [lightboxIndex, displayOrder, closeLightbox]);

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
        <div className={styles.textCard}>
          <Quote text={item.textContent || ""} />
        </div>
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
    if (isVideoUrl(url)) {
      return (
        <video
          src={url}
          loop
          autoPlay
          muted
          playsInline
          onClick={() => setLightboxIndex(index)}
        />
      );
    }
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={url}
        alt=""
        // Top-of-page images load immediately; the rest defer until scrolled
        // near, keeping bandwidth free so the first viewport paints fast.
        loading={priority ? "eager" : "lazy"}
        fetchPriority={priority ? "high" : "auto"}
        decoding="async"
        onClick={() => setLightboxIndex(index)}
        // Only priority images gate the reveal.
        onLoad={priority ? onImageSettled : undefined}
        onError={priority ? onImageSettled : undefined}
      />
    );
  };

  const renderItem = ({ item, index }: { item: Item; index: number }) => {
    const domain =
      item.pageUrl && item.type !== "text"
        ? extractDomain(item.pageUrl)
        : null;
    const priority = index < priorityCount;

    const inner = (
      <>
        {renderMedia(item, index, priority)}
        {domain ? (
          <div className={styles.domainPopup}>
            <span>{domain}</span>
            <div className={styles.externalIcon} />
          </div>
        ) : null}
      </>
    );

    if (item.pageUrl) {
      return (
        <a
          key={index}
          className={styles.mediaWrapper}
          href={item.pageUrl}
          target="_blank"
          rel="noopener noreferrer"
        >
          {inner}
        </a>
      );
    }
    return (
      <div key={index} className={styles.mediaWrapper}>
        {inner}
      </div>
    );
  };

  const lightboxItem =
    lightboxIndex >= 0 ? displayOrder[lightboxIndex] : undefined;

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

      {lightboxItem && (
        <div className={styles.lightbox} onClick={closeLightbox}>
          {lightboxItem.type === "text" ? (
            <div
              className={styles.lightboxText}
              onClick={(e) => e.stopPropagation()}
            >
              <Quote text={lightboxItem.textContent || ""} />
            </div>
          ) : isVideoUrl(lightboxItem.imageUrl || "") ? (
            <video
              src={lightboxItem.imageUrl}
              loop
              autoPlay
              muted
              playsInline
              onClick={(e) => e.stopPropagation()}
            />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={lightboxItem.imageUrl}
              alt="Enlarged image"
              onClick={(e) => e.stopPropagation()}
            />
          )}
        </div>
      )}
    </div>
  );
}

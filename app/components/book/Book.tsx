"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import PageSlot from "./PageSlot";
import CoverArt from "./CoverArt";
import TableOfContents, { type TocEntry } from "./TableOfContents";
import FlipLeaf from "./FlipLeaf";
import TossLeaf from "./TossLeaf";
import DogEar from "./DogEar";
import bookSections from "./content";
import usePaginatedPages from "./usePaginatedPages";
import useWarmBookImages from "./useWarmBookImages";
import type { BookPageData } from "./types";

const EASE = [0.65, 0, 0.35, 1] as const;
// Page layout: 0 blank (hidden backing), 1 cover, 2 TOC, 3+ real content.
const TOC_INDEX = 2;
const CONTENT_START = 3;

type Flip = { dir: "next" | "prev"; from: number; to: number };

export default function Book() {
  useWarmBookImages();
  const reduceMotion = !!useReducedMotion();
  const [pagesPerView, setPagesPerView] = useState<1 | 2>(2);
  const [pageIndex, setPageIndex] = useState(0);
  const [hasOpened, setHasOpened] = useState(false);
  const [flip, setFlip] = useState<Flip | null>(null);
  const [fadeKey, setFadeKey] = useState(0);
  // Which half of the spread the pointer is over — reveals that side's
  // dog-ear. null when the pointer is off the book (so no fold shows at rest).
  const [hoveredSide, setHoveredSide] = useState<"left" | "right" | null>(null);
  // Once the reader has opened the book, closing it shouldn't re-arm the
  // initial auto-open timer.
  const everOpenedRef = useRef(false);

  const paired = pagesPerView === 2;
  const { contentPages, measurer } = usePaginatedPages(bookSections, paired);

  // Stable refs so memoized page content can always reach the latest
  // navigation callbacks without forcing the pages array to rebuild.
  const goToRef = useRef<(target: number) => void>(() => {});
  const openBookRef = useRef<() => void>(() => {});

  // TOC lists the first page of every section at its printed page number.
  const tocEntries: TocEntry[] = useMemo(
    () =>
      contentPages.flatMap((p, i) => {
        if (p.continued) return [];
        const section = bookSections.find((s) => s.id === p.sectionId);
        return [
          {
            id: p.sectionId ?? p.id,
            title: section?.title ?? p.title,
            group: section?.group,
            pageIndex: i,
            pageNumber: i + CONTENT_START - 1,
          },
        ];
      }),
    [contentPages],
  );

  const pages: BookPageData[] = useMemo(() => {
    const list: BookPageData[] = [
      { id: "blank", title: "", content: null, variant: "blank" as const },
      {
        id: "cover",
        title: "",
        variant: "cover" as const,
        content: <CoverArt onOpen={() => openBookRef.current()} />,
      },
      {
        id: "toc",
        title: "Contents",
        content: (
          <TableOfContents
            entries={tocEntries}
            onNavigate={(pageIdx) => goToRef.current(pageIdx + CONTENT_START)}
          />
        ),
      },
      ...contentPages,
    ];
    // Spreads open on even indexes, so with an odd page count the final page
    // would sit alone past the last reachable spread. Pad with a closing
    // blank page so the last content page lands on the left of a spread.
    if (paired && list.length % 2 === 1) {
      list.push({
        id: "end-blank",
        title: "",
        content: null,
        variant: "blank" as const,
      });
    }
    return list;
  }, [contentPages, tocEntries, goToRef, openBookRef, paired]);

  const total = pages.length;

  const minIndex = useCallback(
    (ppv: 1 | 2, opened: boolean) => (ppv === 1 ? 1 : opened ? TOC_INDEX : 0),
    [],
  );

  const clampAndAlign = useCallback(
    (target: number, ppv: 1 | 2, opened: boolean) => {
      const max = total - ppv;
      const min = minIndex(ppv, opened);
      const clamped = Math.max(min, Math.min(max, target));
      return ppv === 2 ? clamped - (clamped % 2) : clamped;
    },
    [total, minIndex],
  );

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 720px)");
    const update = () => setPagesPerView(mq.matches ? 1 : 2);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    setPageIndex((p) => clampAndAlign(p, pagesPerView, hasOpened));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pagesPerView, total]);

  useEffect(() => {
    if (!reduceMotion) return;
    setHasOpened(true);
    everOpenedRef.current = true;
    setPageIndex(TOC_INDEX);
  }, [reduceMotion]);

  const goTo = useCallback(
    (target: number) => {
      const clamped = clampAndAlign(target, pagesPerView, hasOpened);
      if (clamped === pageIndex || flip) return;
      const adjacent = Math.abs(clamped - pageIndex) === pagesPerView;
      if (!reduceMotion && adjacent) {
        setFlip({ dir: clamped > pageIndex ? "next" : "prev", from: pageIndex, to: clamped });
      } else {
        setPageIndex(clamped);
        setFadeKey((k) => k + 1);
      }
    },
    [pageIndex, pagesPerView, reduceMotion, flip, hasOpened, clampAndAlign],
  );

  const openBook = useCallback(() => {
    // In single-page mode the reader can page back onto the cover with the
    // book still "opened" — tapping the cover then reads as opening it again.
    if (hasOpened) {
      goTo(TOC_INDEX);
      return;
    }
    setHasOpened(true);
    everOpenedRef.current = true;
    goTo(TOC_INDEX);
  }, [hasOpened, goTo]);

  useEffect(() => {
    goToRef.current = goTo;
    openBookRef.current = openBook;
  }, [goTo, openBook]);

  // Reverse of opening: flipping back from the first spread turns the TOC
  // leaf over the cover while the clip/shift close around it, landing on the
  // initial closed-book state.
  const closeBook = useCallback(() => {
    if (flip || !paired || !hasOpened) return;
    setHasOpened(false);
    if (reduceMotion) {
      setPageIndex(0);
      setFadeKey((k) => k + 1);
      return;
    }
    setFlip({ dir: "prev", from: TOC_INDEX, to: 0 });
  }, [flip, paired, hasOpened, reduceMotion]);

  useEffect(() => {
    if (reduceMotion || hasOpened || everOpenedRef.current) return;
    // Mobile's single-page cover benefits from a longer beat before the
    // auto-open — the paired desktop spread keeps its original timing.
    const t = setTimeout(() => openBook(), pagesPerView === 1 ? 1100 : 700);
    return () => clearTimeout(t);
  }, [reduceMotion, hasOpened, openBook, pagesPerView]);

  const next = useCallback(() => goTo(pageIndex + pagesPerView), [goTo, pageIndex, pagesPerView]);
  const prev = useCallback(() => {
    if (paired && hasOpened && pageIndex === TOC_INDEX) {
      closeBook();
      return;
    }
    goTo(pageIndex - pagesPerView);
  }, [paired, hasOpened, pageIndex, closeBook, goTo, pagesPerView]);

  useEffect(() => {
    if (!hasOpened) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "ArrowRight") next();
      if (e.key === "ArrowLeft") prev();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [hasOpened, next, prev]);

  // While a flip is in progress, the static spread underneath the flipping
  // leaf must immediately show incoming content on the side the leaf is
  // lifting away from, while the side it lands on stays on the outgoing
  // content until the leaf's back face covers it at the end.
  let leftIndex = pageIndex;
  let rightIndex = pageIndex + 1;
  if (flip) {
    if (pagesPerView === 1) {
      // Single-page mode tosses a full page on/off the stack: advancing shows
      // the incoming page beneath the outgoing one as it flies off, while
      // going back keeps the outgoing page put until the incoming one lands.
      leftIndex = flip.dir === "next" ? flip.to : flip.from;
    } else if (flip.dir === "next") {
      leftIndex = flip.from;
      rightIndex = flip.to + pagesPerView - 1;
    } else {
      leftIndex = flip.to;
      rightIndex = flip.from + pagesPerView - 1;
    }
  }

  const leftPage = pages[leftIndex];
  const rightPage = pagesPerView === 2 ? pages[rightIndex] : undefined;

  const openClass = hasOpened ? "is-open" : "";

  // Turning is available from the whole page, not just the dog-ear: hovering
  // a turnable half shows a pointer cursor and clicking it turns (clicks on
  // links/buttons inside the page are left alone). From the first spread,
  // "previous" closes the book back to its cover.
  // In single-page mode the dog-ears belong to the incoming page during a
  // turn — like a real book, the fold on the next page exists before the turn
  // finishes — so they stay mounted (they sit above the tossed leaf) and
  // their availability is judged from the flip's destination. Mid-flip clicks
  // are already no-ops (goTo bails while a flip is running). The paired
  // spread keeps its original hide-during-flip behavior.
  const displayIndex = flip ? flip.to : pageIndex;
  const canPrev =
    hasOpened &&
    !(flip && paired) &&
    (displayIndex > minIndex(pagesPerView, hasOpened) ||
      (paired && displayIndex === TOC_INDEX));
  // A next-turn only exists if it actually lands on a new spread — on the
  // final spread the aligned target collapses back to the current index, so
  // no dog-ear (or click affordance) appears there.
  const canNext =
    hasOpened &&
    !(flip && paired) &&
    clampAndAlign(displayIndex + pagesPerView, pagesPerView, hasOpened) >
      displayIndex;
  const hoverTurn =
    (hoveredSide === "left" && canPrev) || (hoveredSide === "right" && canNext);

  return (
    <div className="mx-auto flex w-full max-w-[900px] flex-col items-center px-4 py-16 sm:py-24">
      {/* Single-page mode is taller than a 3:4 page so the extra top padding
          that clears the dog-ears (see BookPage) doesn't cost content height. */}
      <motion.div
        initial={reduceMotion ? false : { opacity: 0, scale: 0.94, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.6, ease: EASE }}
        className="book relative aspect-[17/25] w-full max-w-[420px] sm:aspect-[8/5] sm:max-w-[820px]"
        style={{ perspective: "2400px" }}
      >
        <div className="relative h-full w-full" style={{ transformStyle: "preserve-3d" }}>
          {/* Shared horizontal shift so the closed (half-width-visible) cover
              sits centered, then slides back to 0 as the book opens. */}
          <div
            className={`absolute inset-0 ${paired ? `book-shift ${openClass}` : ""} ${
              hoverTurn ? "cursor-pointer" : ""
            }`}
            onMouseMove={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              setHoveredSide(e.clientX - rect.left < rect.width / 2 ? "left" : "right");
            }}
            onMouseLeave={() => setHoveredSide(null)}
            onClick={(e) => {
              if ((e.target as HTMLElement).closest("a,button")) return;
              const rect = e.currentTarget.getBoundingClientRect();
              if (e.clientX - rect.left < rect.width / 2) {
                if (canPrev) prev();
              } else if (canNext) {
                next();
              }
            }}
          >
            {measurer}
            {/* Clip mask: while closed, hides the left (blank) half so only
                the cover shows; opens up as the book is opened. Clipping a
                permanently full-size box (rather than resizing it) means no
                page content ever reflows. */}
            <div
              className={`absolute inset-0 flex overflow-hidden shadow-2xl ring-1 ring-black/10 ${
                paired ? `book-clip ${openClass}` : ""
              }`}
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={fadeKey}
                  className="flex h-full w-full"
                  initial={flip ? false : { opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.25 }}
                >
                  {paired ? (
                    <>
                      <div className="h-full w-1/2">
                        <PageSlot page={leftPage} pageNumber={leftIndex - 1} />
                      </div>
                      <div className="h-full w-1/2">
                        {rightPage ? (
                          <PageSlot page={rightPage} pageNumber={rightIndex - 1} />
                        ) : (
                          <div className="h-full w-full bg-background" />
                        )}
                      </div>
                    </>
                  ) : (
                    <div className="h-full w-full">
                      <PageSlot page={leftPage} pageNumber={leftIndex - 1} />
                    </div>
                  )}
                </motion.div>
              </AnimatePresence>
            </div>

            {/* Spine rule as an overlay, not a page border: a real border-r
                would eat 1px of the left page's content width (border-box),
                making text wrap differently there than on the borderless
                flipping leaf and reflowing a word each turn. It sits above
                the leaf (z-20) because the binding is what the leaf hinges
                on — a next-turn leaf sweeps across the left half and would
                otherwise paint over the line for most of the turn, while a
                prev-turn leaf sweeps the other way and leaves it showing.
                Same clip as the pages so it stays hidden while closed. */}
            {paired ? (
              <div
                aria-hidden
                className={`pointer-events-none absolute inset-0 z-20 book-clip ${openClass}`}
              >
                <div className="absolute inset-y-0 left-1/2 w-px -translate-x-px bg-card-border" />
              </div>
            ) : null}

            <AnimatePresence>
              {flip ? (
                pagesPerView === 1 ? (
                  <TossLeaf
                    key={`${flip.dir}-${flip.from}`}
                    dir={flip.dir}
                    fromIndex={flip.from}
                    toIndex={flip.to}
                    pages={pages}
                    onDone={() => {
                      setPageIndex(flip.to);
                      setFlip(null);
                    }}
                  />
                ) : (
                  <FlipLeaf
                    key={`${flip.dir}-${flip.from}`}
                    dir={flip.dir}
                    fromIndex={flip.from}
                    toIndex={flip.to}
                    pagesPerView={pagesPerView}
                    pages={pages}
                    onDone={() => {
                      setPageIndex(flip.to);
                      setFlip(null);
                    }}
                  />
                )
              ) : null}
            </AnimatePresence>

            {canPrev ? (
              <DogEar
                side="prev"
                active={hoveredSide === "left"}
                onClick={prev}
                label={paired && displayIndex === TOC_INDEX ? "Close book" : "Previous page"}
              />
            ) : null}
            {/* No dog-ear on the single-page cover — a closed book invites the
                tap on its own, and the fold would clutter the cover art. */}
            {canNext && (paired || displayIndex >= TOC_INDEX) ? (
              <DogEar
                side="next"
                active={hoveredSide === "right"}
                onClick={next}
                label="Next page"
              />
            ) : null}
          </div>
        </div>
      </motion.div>
    </div>
  );
}

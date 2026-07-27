"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { BookPageData, BookSection } from "./types";

// Splits sections of blocks into physical pages by measurement: an invisible
// replica of a page (same width, padding, and type styles — it lives inside
// .book so it inherits the book's fonts and variables) renders every block in
// one tall stack. Each block's offsetTop/offsetHeight, compared against the
// replica's usable content height, greedily packs blocks into pages. Overflow
// pages get "Title — continued". Re-measures on resize, layout-mode change,
// and once fonts are ready.
export default function usePaginatedPages(
  sections: BookSection[],
  paired: boolean,
) {
  const availRef = useRef<HTMLDivElement>(null);
  const stackRef = useRef<HTMLDivElement>(null);
  const signatureRef = useRef("");
  const [contentPages, setContentPages] = useState<BookPageData[]>([]);

  const recompute = useCallback(() => {
    const availEl = availRef.current;
    const stack = stackRef.current;
    if (!availEl || !stack) return;
    const avail = availEl.clientHeight;
    if (avail <= 0) return;

    const bySection = new Map<string, HTMLElement[]>();
    for (const child of Array.from(stack.children) as HTMLElement[]) {
      const id = child.dataset.section;
      if (!id) continue;
      const list = bySection.get(id);
      if (list) list.push(child);
      else bySection.set(id, [child]);
    }

    const result: BookPageData[] = [];
    const signature: string[] = [];
    for (const section of sections) {
      const els = bySection.get(section.id) ?? [];
      let start = 0;
      let part = 0;
      while (start < els.length) {
        const base = els[start].offsetTop;
        // First block always ships (a block can't split); then take every
        // following block that still fits within the page's content height.
        let end = start + 1;
        while (
          end < els.length &&
          els[end].offsetTop + els[end].offsetHeight - base <= avail
        ) {
          end++;
        }
        result.push({
          id: `${section.id}-${part}`,
          sectionId: section.id,
          continued: part > 0,
          title: part === 0 ? section.title : `${section.title} — continued`,
          content: (
            <div className="flex flex-col">
              {section.blocks.slice(start, end).map((b, i) => (
                <div key={start + i}>{b}</div>
              ))}
            </div>
          ),
        });
        signature.push(`${section.id}:${start}-${end}`);
        part++;
        start = end;
      }
    }

    const sig = signature.join("|");
    if (sig !== signatureRef.current) {
      signatureRef.current = sig;
      setContentPages(result);
    }
  }, [sections]);

  useEffect(() => {
    recompute();
    const observer = new ResizeObserver(() => recompute());
    if (stackRef.current) observer.observe(stackRef.current);
    if (availRef.current) observer.observe(availRef.current);
    // Font metrics change block heights — re-pack once webfonts settle.
    document.fonts?.ready.then(() => recompute());
    return () => observer.disconnect();
  }, [recompute, paired]);

  // Worst-case heading (longest title as a continuation) so a wrapping title
  // on a real page never steals content height we already promised away.
  const longestTitle = sections.reduce(
    (a, s) => (s.title.length > a.length ? s.title : a),
    "",
  );

  const measurer = (
    <div
      aria-hidden
      // overflow-clip matters: the block stack below is far taller than the
      // book, and `invisible` still contributes to the page's scrollable
      // overflow — without clipping, the document grows by the full height of
      // every section and the page scrolls through thousands of empty pixels.
      // Clipping is purely visual, so offsetTop/offsetHeight still measure.
      className={`pointer-events-none invisible absolute inset-y-0 left-0 overflow-clip ${
        paired ? "w-1/2" : "w-full"
      }`}
    >
      {/* Mirrors BookPage's frame to yield the true content height. */}
      <div className="flex h-full w-full flex-col px-5 pt-16 pb-7 sm:px-9 sm:py-10">
        <h2 className="mb-4 shrink-0 font-serif text-[1.15em] sm:text-[1.25em]">
          {longestTitle} — continued
        </h2>
        <div ref={availRef} className="min-h-0 flex-1" />
        <div className="mt-3 shrink-0 text-center font-serif text-[0.75em]">0</div>
      </div>
      {/* All blocks in one unclipped stack at true content width. */}
      <div
        ref={stackRef}
        className="absolute inset-x-0 top-0 flex flex-col px-5 sm:px-9"
      >
        {sections.flatMap((s) =>
          s.blocks.map((b, i) => (
            <div key={`${s.id}-${i}`} data-section={s.id}>
              {b}
            </div>
          )),
        )}
      </div>
    </div>
  );

  return { contentPages, measurer };
}

"use client";

import { motion } from "motion/react";
import PageSlot from "./PageSlot";
import type { BookPageData } from "./types";

const EASE_OUT = [0.22, 1, 0.36, 1] as const;

// Off-stage pose: well past the top-left edge of the book so the page reads
// as thrown off the stack, tilted counterclockwise mid-air and faded out.
// Advancing animates to here; going back plays the exact reverse from here.
const OFFSTAGE = { x: "-70%", y: "-45%", rotate: -14, opacity: 0 };
const AT_REST = { x: "0%", y: "0%", rotate: 0, opacity: 1 };

// Airborne shadow (Tailwind's shadow-xl). On a backward turn it eases away
// over the landing stretch so it doesn't stack on the book's own shadow and
// then vanish in one frame when the leaf unmounts.
const LEAF_SHADOW =
  "0 20px 25px -5px rgba(0,0,0,0.1), 0 8px 10px -6px rgba(0,0,0,0.1)";
const LEAF_SHADOW_NONE =
  "0 20px 25px -5px rgba(0,0,0,0), 0 8px 10px -6px rgba(0,0,0,0)";

/**
 * Single-page (mobile) turn: instead of folding at a spine, the outgoing page
 * is tossed up and off to the left, revealing the next page beneath it; a
 * backward turn flies the previous page back in along the same arc to land on
 * the stack.
 */
export default function TossLeaf({
  dir,
  fromIndex,
  toIndex,
  pages,
  onDone,
}: {
  dir: "next" | "prev";
  fromIndex: number;
  toIndex: number;
  pages: BookPageData[];
  onDone: () => void;
}) {
  // Advancing animates the outgoing page (leaving the book); going back
  // animates the incoming one (landing on top of the current page).
  const index = dir === "next" ? fromIndex : toIndex;
  const page = pages[index];

  // The toss-off gets a longer, floatier arc; the return snaps back quicker
  // so backtracking doesn't feel sluggish.
  const duration = dir === "next" ? 0.75 : 0.45;

  return (
    <motion.div
      className="absolute inset-0 z-10"
      style={{ willChange: "transform, opacity" }}
      initial={dir === "next" ? AT_REST : OFFSTAGE}
      animate={dir === "next" ? OFFSTAGE : AT_REST}
      transition={{ duration, ease: EASE_OUT }}
      onAnimationComplete={onDone}
    >
      <motion.div
        className="absolute inset-0"
        initial={{ boxShadow: LEAF_SHADOW }}
        animate={{
          boxShadow:
            dir === "prev"
              ? [LEAF_SHADOW, LEAF_SHADOW, LEAF_SHADOW_NONE]
              : LEAF_SHADOW,
        }}
        transition={{ duration, times: [0, 0.55, 1], ease: "linear" }}
      >
        <PageSlot page={page} pageNumber={index - 1} />
      </motion.div>
    </motion.div>
  );
}

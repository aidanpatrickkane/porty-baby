"use client";

import { motion } from "motion/react";
import PageSlot from "./PageSlot";
import type { BookPageData } from "./types";

const EASE = [0.65, 0, 0.35, 1] as const;

// The leaf's lifted shadow (Tailwind's shadow-xl) holds through most of the
// turn, then eases away over the final stretch so it doesn't vanish the
// instant the leaf lands and unmounts.
const LEAF_SHADOW =
  "0 20px 25px -5px rgba(0,0,0,0.1), 0 8px 10px -6px rgba(0,0,0,0.1)";
const LEAF_SHADOW_NONE =
  "0 20px 25px -5px rgba(0,0,0,0), 0 8px 10px -6px rgba(0,0,0,0)";

export default function FlipLeaf({
  dir,
  fromIndex,
  toIndex,
  pagesPerView,
  pages,
  onDone,
}: {
  dir: "next" | "prev";
  fromIndex: number;
  toIndex: number;
  pagesPerView: 1 | 2;
  pages: BookPageData[];
  onDone: () => void;
}) {
  const frontIndex = dir === "next" ? fromIndex + pagesPerView - 1 : fromIndex;
  const backIndex = dir === "next" ? toIndex : toIndex + pagesPerView - 1;

  const front = pages[frontIndex];
  const back = pages[backIndex];

  const origin = dir === "next" ? "left center" : "right center";
  const targetRotate = dir === "next" ? -179 : 179;

  const positionClass =
    pagesPerView === 1
      ? "left-0 w-full"
      : dir === "next"
        ? "left-1/2 w-1/2"
        : "left-0 w-1/2";

  // Only the outgoing (front) face darkens as it lifts — deepest at the
  // spine — and it fades in over the first stretch of the turn rather than
  // popping on. The incoming page on the back face stays clean.
  const shade =
    dir === "next"
      ? "linear-gradient(90deg, rgba(0,0,0,0.22), rgba(0,0,0,0.05))"
      : "linear-gradient(270deg, rgba(0,0,0,0.22), rgba(0,0,0,0.05))";

  return (
    <motion.div
      className={`absolute inset-y-0 z-10 ${positionClass}`}
      style={{ transformOrigin: origin, transformStyle: "preserve-3d" }}
      initial={{ rotateY: 0 }}
      animate={{ rotateY: targetRotate }}
      transition={{ duration: 0.7, ease: EASE }}
      onAnimationComplete={onDone}
    >
      <motion.div
        className="absolute inset-0"
        style={{ backfaceVisibility: "hidden" }}
        initial={{ boxShadow: LEAF_SHADOW }}
        animate={{ boxShadow: [LEAF_SHADOW, LEAF_SHADOW, LEAF_SHADOW_NONE] }}
        transition={{ duration: 0.7, times: [0, 0.7, 1], ease: "linear" }}
      >
        <PageSlot page={front} pageNumber={frontIndex - 1} />
        <motion.div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{ background: shade }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.3, ease: "easeOut" }}
        />
      </motion.div>
      <motion.div
        className="absolute inset-0"
        style={{ backfaceVisibility: "hidden", transform: "rotateY(180deg)" }}
        initial={{ boxShadow: LEAF_SHADOW }}
        animate={{ boxShadow: [LEAF_SHADOW, LEAF_SHADOW, LEAF_SHADOW_NONE] }}
        transition={{ duration: 0.7, times: [0, 0.7, 1], ease: "linear" }}
      >
        <PageSlot page={back} pageNumber={backIndex - 1} />
      </motion.div>
    </motion.div>
  );
}

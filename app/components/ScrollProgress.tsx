"use client";

import { motion, useScroll, useSpring, useTransform } from "motion/react";
import { SIZE, morph } from "./shapeMorph";

const rainbow = [
  "#ef4444", // red
  "#f97316", // orange
  "#eab308", // yellow
  "#22c55e", // green
  "#3b82f6", // blue
  "#a855f7", // purple
];

export default function ScrollProgress() {
  const { scrollYProgress } = useScroll();
  // Ease toward the target progress so that when the page height changes
  // (e.g. a work card dropdown opens/closes), the tracker glides to its new
  // position instead of snapping. Stiff enough to still feel tied to scroll.
  const progress = useSpring(scrollYProgress, {
    stiffness: 400,
    damping: 45,
    restDelta: 0.0005,
  });
  const color = useTransform(progress, [0, 0.2, 0.4, 0.6, 0.8, 1], rainbow);
  const d = useTransform(progress, morph);
  const top = useTransform(progress, (v) => `${v * 100}%`);

  return (
    <>
      <div
        aria-hidden
        className="fixed inset-y-6 w-0.75 overflow-hidden rounded-full bg-rule"
        style={{ left: "max(0.75rem, calc(50vw - 300px - 3rem))" }}
      >
        <motion.div
          className="h-full w-full origin-top rounded-full will-change-transform"
          style={{ scaleY: progress, backgroundColor: color }}
        />
      </div>
      <div
        aria-hidden
        className="fixed inset-y-6"
        style={{
          left: "calc(max(0.75rem, calc(50vw - 300px - 3rem)) - 23.5px)",
        }}
      >
        <motion.svg
          width={SIZE}
          height={SIZE}
          viewBox={`0 0 ${SIZE} ${SIZE}`}
          className="absolute -translate-y-1/2"
          style={{ top }}
        >
          <motion.path d={d} style={{ fill: 'black' }} />
        </motion.svg>
      </div>
    </>
  );
}

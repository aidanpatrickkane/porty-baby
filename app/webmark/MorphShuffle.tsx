"use client";

import { useEffect, useRef } from "react";
import { SIZE, morph } from "../components/shapeMorph";
import styles from "./webmark.module.css";

// One full cycle: 6s circle → triangle → square → pentagon, then 6s back.
const PERIOD = 12000;

// Same rainbow stops as the homepage scroll indicator, evenly spaced.
const rainbow: [number, number, number][] = [
  [239, 68, 68], // red     #ef4444
  [249, 115, 22], // orange #f97316
  [234, 179, 8], // yellow  #eab308
  [34, 197, 94], // green   #22c55e
  [59, 130, 246], // blue   #3b82f6
  [168, 85, 247], // purple #a855f7
];

// progress 0 → red, 1 → purple (linear across the stops).
function rainbowColor(progress: number): string {
  const segments = rainbow.length - 1;
  const x = Math.min(Math.max(progress, 0), 1) * segments;
  const i = Math.min(Math.floor(x), segments - 1);
  const t = x - i;
  const [r0, g0, b0] = rainbow[i];
  const [r1, g1, b1] = rainbow[i + 1];
  const mix = (a: number, b: number) => Math.round(a + (b - a) * t);
  return `rgb(${mix(r0, r1)}, ${mix(g0, g1)}, ${mix(b0, b1)})`;
}

export default function MorphShuffle({
  onClick,
  active = false,
  size = 56,
}: {
  onClick: () => void;
  active?: boolean;
  size?: number;
}) {
  const pathRef = useRef<SVGPathElement>(null);

  useEffect(() => {
    const path = pathRef.current;
    if (!path) return;

    // Respect reduced motion: hold a static red circle.
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      path.setAttribute("d", morph(0));
      path.setAttribute("fill", rainbowColor(0));
      return;
    }

    let raf = 0;
    let start = 0;
    const loop = (time: number) => {
      if (!start) start = time;
      const phase = ((time - start) % PERIOD) / PERIOD; // 0..1 over 12s
      // Triangle wave: 0 → 1 over the first half, 1 → 0 over the second.
      const progress = phase < 0.5 ? phase * 2 : 2 - phase * 2;
      path.setAttribute("d", morph(progress));
      path.setAttribute("fill", rainbowColor(progress));
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <button
      type="button"
      className={`${styles.morphButton} ${
        active ? styles.morphButtonActive : ""
      }`}
      onClick={onClick}
      aria-label="Shuffle"
      title="Shuffle"
    >
      <svg width={size} height={size} viewBox={`0 0 ${SIZE} ${SIZE}`}>
        <path ref={pathRef} d={morph(0)} fill={rainbowColor(0)} />
      </svg>
    </button>
  );
}

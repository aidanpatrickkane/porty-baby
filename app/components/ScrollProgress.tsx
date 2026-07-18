"use client";

import { motion, useScroll, useTransform } from "motion/react";

const rainbow = [
  "#ef4444", // red
  "#f97316", // orange
  "#eab308", // yellow
  "#22c55e", // green
  "#3b82f6", // blue
  "#a855f7", // purple
];

const SIZE = 50;
const RADIUS = 8;
const CENTER = SIZE / 2;

type Pt = [number, number];

const rad = (deg: number) => (deg * Math.PI) / 180;

// Point on the circumscribed circle at the given angle (degrees, -90 = top).
const vert = (angle: number): Pt => [
  CENTER + RADIUS * Math.cos(rad(angle)),
  CENTER + RADIUS * Math.sin(rad(angle)),
];

const mid = (a: Pt, b: Pt): Pt => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];

// Regular polygon vertex angles, first vertex at the top.
const polyAngles = (sides: number) =>
  Array.from({ length: sides }, (_, i) => -90 + (360 * i) / sides);

// Closed path as a flat number list: [Mx, My, then 6 numbers per cubic
// segment (c1, c2, end)]. Stages interpolate these lists number-by-number.

// The circle drawn as one cubic arc per anchor angle, so each arc can
// later flatten into a polygon edge.
function arcNums(angles: number[]): number[] {
  const nums = [...vert(angles[0])];
  for (let i = 0; i < angles.length; i++) {
    const a = angles[i];
    let b = angles[(i + 1) % angles.length];
    if (b <= a) b += 360;
    const sweep = rad(b - a);
    const k = (4 / 3) * Math.tan(sweep / 4) * RADIUS;
    const p0 = vert(a);
    const p1 = vert(b);
    nums.push(
      p0[0] - k * Math.sin(rad(a)),
      p0[1] + k * Math.cos(rad(a)),
      p1[0] + k * Math.sin(rad(b)),
      p1[1] - k * Math.cos(rad(b)),
      p1[0],
      p1[1]
    );
  }
  return nums;
}

// A polygon with the same structure: each edge is a cubic whose control
// points sit on the straight line.
function straightNums(points: Pt[]): number[] {
  const nums = [...points[0]];
  for (let i = 0; i < points.length; i++) {
    const p0 = points[i];
    const p1 = points[(i + 1) % points.length];
    const dx = p1[0] - p0[0];
    const dy = p1[1] - p0[1];
    nums.push(
      p0[0] + dx / 3,
      p0[1] + dy / 3,
      p0[0] + (2 * dx) / 3,
      p0[1] + (2 * dy) / 3,
      p1[0],
      p1[1]
    );
  }
  return nums;
}

const tri = polyAngles(3).map(vert);
const pentagon = polyAngles(5).map(vert);

// Axis-aligned square sharing the triangle's base: bottom corners are the
// triangle's base vertices, top corners sit directly above them.
const [triTop, triBR, triBL] = tri;
const side = triBR[0] - triBL[0];
const sqTL: Pt = [triBL[0], triBL[1] - side];
const sqTR: Pt = [triBR[0], triBR[1] - side];
const square: Pt[] = [sqTL, sqTR, triBR, triBL];

// Each stage morphs between two paths with identical segment counts.
const stages: { a: number[]; b: number[] }[] = [
  // Circle (three arcs anchored at the triangle's vertices) → triangle:
  // each arc straightens into an edge.
  { a: arcNums(polyAngles(3)), b: straightNums(tri) },
  // Triangle → square: the base stays pinned while the apex (carried
  // twice) splits into the square's top-left and top-right corners.
  {
    a: straightNums([triTop, triTop, triBR, triBL]),
    b: straightNums(square),
  },
  // Square → pentagon: placeholder — the top edge's midpoint rises into
  // the pentagon's tip. To be redesigned.
  {
    a: straightNums([mid(sqTL, sqTR), sqTR, triBR, triBL, sqTL]),
    b: straightNums(pentagon),
  },
];

const easeInOutCubic = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

function toPath(nums: number[]): string {
  let d = `M ${nums[0].toFixed(2)} ${nums[1].toFixed(2)}`;
  for (let i = 2; i < nums.length; i += 6) {
    d += ` C ${nums
      .slice(i, i + 6)
      .map((n) => n.toFixed(2))
      .join(" ")}`;
  }
  return d + " Z";
}

function morph(progress: number): string {
  const v = Math.min(Math.max(progress, 0), 1);
  const stage = Math.min(Math.floor(v * 3), 2);
  const t = easeInOutCubic(v * 3 - stage);
  const { a, b } = stages[stage];
  return toPath(a.map((n, i) => n + (b[i] - n) * t));
}

export default function ScrollProgress() {
  const { scrollYProgress } = useScroll();
  const color = useTransform(
    scrollYProgress,
    [0, 0.2, 0.4, 0.6, 0.8, 1],
    rainbow
  );
  const d = useTransform(scrollYProgress, morph);
  const top = useTransform(scrollYProgress, (v) => `${v * 100}%`);

  return (
    <>
      <div
        aria-hidden
        className="fixed inset-y-6 w-0.75 overflow-hidden rounded-full bg-rule"
        style={{ left: "max(0.75rem, calc(50vw - 300px - 3rem))" }}
      >
        <motion.div
          className="h-full w-full origin-top rounded-full will-change-transform"
          style={{ scaleY: scrollYProgress, backgroundColor: color }}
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

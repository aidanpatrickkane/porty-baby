"use client";

import { useEffect } from "react";
import Lenis from "lenis";

/**
 * Enables inertia/smooth scrolling site-wide. Lenis keeps a target scroll
 * position and eases the rendered position toward it each frame, producing the
 * weighted start / glide-to-stop feel. It still dispatches native `scroll`
 * events, so components relying on them (e.g. ScrollProgress) stay in sync.
 */
export default function SmoothScroll() {
  useEffect(() => {
    // Respect users who prefer reduced motion — leave native scrolling alone.
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const lenis = new Lenis({
      duration: 1.1, // seconds to ease toward the target; higher = floatier
      easing: (t) => 1 - Math.pow(1 - t, 3), // easeOutCubic
    });

    let raf = 0;
    const loop = (time: number) => {
      lenis.raf(time);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      lenis.destroy();
    };
  }, []);

  return null;
}

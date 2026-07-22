"use client";

import { usePathname } from "next/navigation";
import ScrollProgress from "./ScrollProgress";
import SmoothScroll from "./SmoothScroll";

/**
 * Site-wide chrome (smooth scroll + rainbow scroll-progress indicator).
 * The standalone /webmark page is a full-black takeover that shouldn't carry
 * the portfolio's scroll chrome, so we omit it there.
 */
export default function SiteChrome() {
  const pathname = usePathname();
  if (pathname?.startsWith("/webmark")) return null;

  return (
    <>
      <SmoothScroll />
      <ScrollProgress />
    </>
  );
}

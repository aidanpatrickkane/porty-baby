"use client";

import { usePathname } from "next/navigation";
import ScrollProgress from "./ScrollProgress";
import SmoothScroll from "./SmoothScroll";

/**
 * Site-wide chrome (smooth scroll + rainbow scroll-progress indicator).
 * The standalone /webmark page is a full-black takeover, and the home page
 * is a fixed interactive book rather than a scrolling document — neither
 * should carry the portfolio's scroll chrome.
 */
export default function SiteChrome() {
  const pathname = usePathname();
  if (pathname?.startsWith("/webmark")) return null;
  if (pathname === "/") return null;

  return (
    <>
      <SmoothScroll />
      <ScrollProgress />
    </>
  );
}

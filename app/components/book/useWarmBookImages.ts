"use client";

import { useEffect } from "react";
import { bookImages } from "./content";
import { bookImageProps } from "./BookImage";

// Decoded bitmaps are only guaranteed to stick around while something still
// references the element that holds them, so the warmed images live at module
// scope for the life of the tab rather than in a ref that dies with the book.
const warmed: HTMLImageElement[] = [];

/**
 * Fetches and decodes every image in the book on mount, at the exact URLs the
 * pages will render, so turning to a page with an image is never the moment
 * its bytes are first requested. Without this the first turn to each image
 * shows a blank box for a beat on mobile — noticeable on a phone's slower
 * network and decode, invisible on a warm desktop connection.
 */
export default function useWarmBookImages() {
  useEffect(() => {
    if (warmed.length) return;
    for (const { src, size } of bookImages) {
      const { src: url, srcSet } = bookImageProps(src, "", size);
      const img = new window.Image();
      // srcset before src so the browser picks the right candidate once
      // instead of fetching the fallback first.
      if (srcSet) img.srcset = srcSet;
      img.src = url;
      warmed.push(img);
      img.decode().catch(() => {});
    }
  }, []);
}

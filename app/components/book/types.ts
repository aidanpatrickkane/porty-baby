import type { ReactNode } from "react";

// A logical chapter of the book. Its blocks are laid out top-to-bottom and
// packed into as many physical pages as they need — a block never splits, so
// each one should be a reasonably small unit (a paragraph, a bullet, a row).
export type BookSection = {
  id: string;
  title: string;
  // Optional TOC grouping label (e.g. "My Work"); consecutive sections with
  // the same group render indented under one heading in the contents page.
  group?: string;
  blocks: ReactNode[];
};

export type BookPageData = {
  id: string;
  title: string;
  content: ReactNode;
  variant?: "cover" | "blank";
  // Which section this page was paginated from, and whether it's an
  // overflow continuation (rendered as "Title — continued").
  sectionId?: string;
  continued?: boolean;
};

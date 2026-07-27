import type { ReactNode } from "react";

// A physical page: square corners, no scrolling — content that doesn't fit is
// paginated onto the next page upstream (usePaginatedPages), so overflow here
// is simply clipped.
export default function BookPage({
  title,
  pageNumber,
  children,
}: {
  title?: string;
  pageNumber: number;
  children: ReactNode;
}) {
  return (
    // The single-page (mobile) layout starts lower: the dog-ears are 56px tall
    // and always visible on touch, so the title would otherwise run under them.
    <div className="flex h-full w-full flex-col bg-background px-5 pt-16 pb-7 sm:px-9 sm:py-10">
      {title ? (
        <h2 className="mb-4 shrink-0 font-serif text-[1.15em] text-foreground sm:text-[1.25em]">
          {title}
        </h2>
      ) : null}
      <div className="min-h-0 flex-1 overflow-hidden">{children}</div>
      <div className="mt-3 shrink-0 text-center font-serif text-[0.75em] text-faint">
        {pageNumber}
      </div>
    </div>
  );
}

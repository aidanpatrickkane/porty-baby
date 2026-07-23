import type { ReactNode } from "react";

export type TocEntry = {
  id: string;
  title: string;
  group?: string;
  // Index into the paginated content pages (for navigation) and the printed
  // page number shown to the reader.
  pageIndex: number;
  pageNumber: number;
};

export default function TableOfContents({
  entries,
  onNavigate,
}: {
  entries: TocEntry[];
  onNavigate: (pageIndex: number) => void;
}) {
  const rows: ReactNode[] = [];
  let lastGroup: string | undefined;

  for (const entry of entries) {
    if (entry.group && entry.group !== lastGroup) {
      rows.push(
        <li
          key={`group-${entry.group}`}
          className="px-2 pb-0.5 pt-2 text-[0.68em] font-medium uppercase tracking-wider text-faint"
        >
          {entry.group}
        </li>,
      );
    }
    lastGroup = entry.group;

    rows.push(
      <li key={entry.id}>
        <button
          type="button"
          onClick={() => onNavigate(entry.pageIndex)}
          className={`flex w-full cursor-pointer items-baseline gap-3 px-2 py-1 text-left transition-colors hover:bg-hover ${
            entry.group ? "pl-5" : ""
          }`}
        >
          <span className="text-[0.85em] text-foreground">{entry.title}</span>
          <span
            aria-hidden
            className="mx-1 flex-1 border-b border-dotted border-rule"
          />
          <span className="shrink-0 text-[0.75em] tabular-nums text-faint">
            {entry.pageNumber}
          </span>
        </button>
      </li>,
    );
  }

  return <ul>{rows}</ul>;
}

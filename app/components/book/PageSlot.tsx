import BookPage from "./BookPage";
import type { BookPageData } from "./types";

export default function PageSlot({
  page,
  pageNumber,
}: {
  page: BookPageData;
  pageNumber: number;
}) {
  if (page.variant === "blank") {
    return <div className="h-full w-full bg-background" />;
  }

  if (page.variant === "cover") {
    return <div className="h-full w-full overflow-hidden">{page.content}</div>;
  }

  return (
    <BookPage pageNumber={pageNumber} title={page.title}>
      {page.content}
    </BookPage>
  );
}

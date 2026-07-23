"use client";

export default function CoverArt({ onOpen }: { onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label="Open book"
      className="relative block h-full w-full cursor-pointer overflow-hidden text-left"
      style={{
        background:
          "linear-gradient(135deg, var(--book-cover) 0%, var(--book-cover-dark) 100%)",
      }}
    >
      <div
        className="absolute inset-4 rounded-sm sm:inset-6"
        style={{
          border: "2px solid var(--book-gold)",
          boxShadow: "inset 0 0 0 1px rgba(201,162,39,0.35)",
        }}
      />
      <div
        className="absolute inset-6 rounded-sm sm:inset-9"
        style={{ border: "1px solid var(--book-gold)" }}
      />
      <div
        aria-hidden
        className="absolute inset-y-0 left-0 w-6"
        style={{
          background: "linear-gradient(90deg, rgba(0,0,0,0.45), transparent)",
        }}
      />
      <div className="flex h-full items-center justify-center px-8">
        <span
          className="font-serif text-2xl sm:text-3xl"
          style={{
            color: "var(--book-gold-bright)",
            textShadow: "0 1px 0 rgba(0,0,0,0.5)",
            letterSpacing: "0.04em",
          }}
        >
          Aidan Kane
        </span>
      </div>
    </button>
  );
}

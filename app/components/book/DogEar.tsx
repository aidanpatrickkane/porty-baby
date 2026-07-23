"use client";

// A folded-paper corner that acts as the page-turn affordance. It stays hidden
// until the page is hovered (`active`), then folds in from the page corner.
// "next" folds the top-right corner (forward); "prev" the top-left (back).
//
// The shape is an SVG triangle so we can round two of its three points: the two
// crease corners (where paper bends) are rounded, while the folded tip pointing
// toward the page center stays a sharp point. __gap fills the revealed area
// behind the fold with clean page color; __flap is the folded-back paper.
export default function DogEar({
  side,
  active,
  onClick,
  label,
}: {
  side: "next" | "prev";
  active: boolean;
  onClick: () => void;
  label: string;
}) {
  const isNext = side === "next";

  // 100×100 box, fold in the corner. Sharp tip points to the page center; the
  // two crease-end corners are rounded. A plain rounded corner recedes from its
  // vertex, and those vertices are the only points where the fold meets the
  // page edges — so the whole flap is nudged out toward the corner (up+out) by
  // the amount it was receding, landing the rounded corners flush on the edges
  // while keeping the clean rounding intact.
  const flapPath = isNext
    ? "M0 100 L84 100 Q100 100 88.7 88.7 L11.3 11.3 Q0 0 0 16 Z"
    : "M100 100 L16 100 Q0 100 11.3 88.7 L88.7 11.3 Q100 0 100 16 Z";
  const flapTransform = isNext ? "translate(6.6 -6.6)" : "translate(-6.6 -6.6)";
  const gapPath = isNext ? "M0 0 L100 0 L100 100 Z" : "M100 0 L0 0 L0 100 Z";
  const gradId = `dogear-flap-${side}`;

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={`dogear dogear--${side} ${active ? "is-active" : ""}`}
    >
      <svg className="dogear__svg" viewBox="0 0 100 100" preserveAspectRatio="none">
        <defs>
          <linearGradient
            id={gradId}
            x1={isNext ? "100%" : "0%"}
            y1="0%"
            x2={isNext ? "0%" : "100%"}
            y2="100%"
          >
            <stop offset="0%" stopColor="#f4eddb" />
            <stop offset="100%" stopColor="#ddceac" />
          </linearGradient>
        </defs>
        <path className="dogear__gap" d={gapPath} />
        <path
          className="dogear__flap"
          d={flapPath}
          transform={flapTransform}
          fill={`url(#${gradId})`}
        />
      </svg>
    </button>
  );
}

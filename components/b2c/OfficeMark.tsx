import type { ReactNode } from "react";
import { Star } from "lucide-react";
import { OFFICES, type OfficeKey } from "@/lib/b2c/data";

const TONES = {
  blue: "bg-mk-blue-surface text-mk-blue-500",
  mint: "bg-mk-mint-500/20 text-mk-mint-700",
  violet: "bg-mk-violet-500/15 text-mk-violet-500",
} as const;

/** One distinctive glyph per office (24×24, drawn with currentColor), standing in for the office's real logo until offices upload theirs. */
const GLYPHS: Record<OfficeKey, ReactNode> = {
  // Najd: sun over desert dunes
  najd: (
    <>
      <circle cx="16.5" cy="8" r="3.2" />
      <path d="M2 21c2.5-5.5 5.5-8 8.5-6.2 2 1.2 3.4 2.1 6 .8 1.8-.9 3.6-2.3 5.5-4.1V21Z" />
    </>
  ),
  // Red Sea: three waves
  redsea: (
    <g fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <path d="M2.5 7.5c2.2-2 4.3-2 6.5 0s4.3 2 6.5 0 3.3-1.6 5-.6" />
      <path d="M2.5 12.5c2.2-2 4.3-2 6.5 0s4.3 2 6.5 0 3.3-1.6 5-.6" />
      <path d="M2.5 17.5c2.2-2 4.3-2 6.5 0s4.3 2 6.5 0 3.3-1.6 5-.6" />
    </g>
  ),
  // Al Safwa: a clear diamond (ring)
  safwa: <path fillRule="evenodd" d="M12 2.5 21.5 12 12 21.5 2.5 12ZM12 7.2 16.8 12 12 16.8 7.2 12Z" />,
  // Falcon: bird in flight
  falcon: <path d="M2 6c5 .5 8.5 2.5 10 6 1.5-3.5 5-5.5 10-6-1.5 6-5 9.5-10 11.5C7 15.5 3.5 12 2 6Z" />,
  // Oasis: a palm
  oasis: (
    <>
      <path d="M12.2 22c-.2-4.3.2-8 1.1-11.2h1.9c-1.1 3.2-1.5 7-1.3 11.2Z" />
      <path d="M14 11c-.2-3 .6-5.6 3-7.6-1.2 2.4-1.5 4.9-1 7.4ZM14 11c-1.8-2.4-4.8-3.3-8.6-2.2 3.1-.4 5.5.4 7.3 2.8ZM14 11c2-2.2 5-2.8 8.4-1.2-3-.2-5.4.6-7.2 2.6ZM14 11c-3-.9-6-.4-8.4 2 2.7-1.4 5.3-1.5 8.1-.6Z" />
    </>
  ),
  // Wadi: valley between two peaks
  wadi: <path d="M1.5 21 8 8.5l3.2 5.3L14 10l8.5 11Z" />,
  // Tuwaiq: crescent
  tuwaiq: <path d="M15.5 3.2a9 9 0 1 0 5.3 15.4A7.2 7.2 0 0 1 15.5 3.2Z" />,
  // Haramain: two minarets and a dome
  haramain: (
    <>
      <path d="M3 22V9l1.5-5L6 9v13ZM18 22V9l1.5-5L21 9v13ZM8.5 22v-5a3.5 3.5 0 0 1 7 0v5Z" />
      <circle cx="12" cy="11.6" r="1" />
    </>
  ),
};

export function OfficeMark({ office, size = 24, className = "" }: { office: OfficeKey; size?: number; className?: string }) {
  const o = OFFICES[office];
  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center rounded-md ${TONES[o.tone]} ${className}`}
      style={{ width: size, height: size }}
    >
      <svg viewBox="0 0 24 24" width={Math.round(size * 0.66)} height={Math.round(size * 0.66)} fill="currentColor">
        {GLYPHS[office]}
      </svg>
    </span>
  );
}

/** Star + average score (and the review count when `showCount`) for a rental office. */
export function OfficeRating({ office, showCount = false, className = "" }: { office: OfficeKey; showCount?: boolean; className?: string }) {
  const { rating, reviews } = OFFICES[office];
  return (
    <span className={`inline-flex items-center gap-1 leading-none ${className}`} title={`${rating} / 5 · ${reviews}`}>
      <Star size={12} className="shrink-0 fill-mk-warning text-mk-warning" aria-hidden="true" />
      {/* The Arabic UI font leaves more room under digits than above, so the line box is centred but the digits read high: nudge them down 1px. */}
      <span className="relative top-px font-medium leading-none text-mk-ink-900">{rating.toFixed(1)}</span>
      {showCount && <span className="relative top-px leading-none text-mk-ink-500">({reviews})</span>}
    </span>
  );
}

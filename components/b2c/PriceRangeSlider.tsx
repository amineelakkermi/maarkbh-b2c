"use client";

type Range = [number, number];

// The inputs are transparent and stacked; only their thumbs are drawn and take pointer events. Each input is taller than the 32px row
// (12px of transparent room above and below), because the browser clips a thumb's shadow to its input's box.
const THUMBS =
  "absolute inset-x-0 -top-3 m-0 h-14 w-full appearance-none bg-transparent pointer-events-none [&::-webkit-slider-runnable-track]:h-full [&::-webkit-slider-runnable-track]:bg-transparent [&::-moz-range-track]:bg-transparent [&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:mt-[19px] [&::-webkit-slider-thumb]:size-[18px] [&::-webkit-slider-thumb]:cursor-grab [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-0 [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:shadow-[var(--shadow-xs)] [&::-webkit-slider-thumb]:transition-[transform,box-shadow] [&::-webkit-slider-thumb]:duration-[350ms] [&::-webkit-slider-thumb]:ease-[cubic-bezier(0.22,1,0.36,1)] hover:[&::-webkit-slider-thumb]:scale-125 active:[&::-webkit-slider-thumb]:scale-125 hover:[&::-webkit-slider-thumb]:shadow-[0_6px_14px_-4px_rgba(15,20,48,0.2),0_2px_6px_-2px_rgba(15,20,48,0.1)] active:[&::-webkit-slider-thumb]:shadow-[0_6px_14px_-4px_rgba(15,20,48,0.2),0_2px_6px_-2px_rgba(15,20,48,0.1)] [&::-moz-range-thumb]:pointer-events-auto [&::-moz-range-thumb]:size-[18px] [&::-moz-range-thumb]:cursor-grab [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-white [&::-moz-range-thumb]:shadow-[var(--shadow-xs)] [&::-moz-range-thumb]:transition-[transform,box-shadow] [&::-moz-range-thumb]:duration-[350ms] [&::-moz-range-thumb]:ease-[cubic-bezier(0.22,1,0.36,1)] hover:[&::-moz-range-thumb]:scale-125 active:[&::-moz-range-thumb]:scale-125 hover:[&::-moz-range-thumb]:shadow-[0_6px_14px_-4px_rgba(15,20,48,0.2),0_2px_6px_-2px_rgba(15,20,48,0.1)] active:[&::-moz-range-thumb]:shadow-[0_6px_14px_-4px_rgba(15,20,48,0.2),0_2px_6px_-2px_rgba(15,20,48,0.1)] max-lg:[&::-webkit-slider-thumb]:shadow-[0_6px_14px_-4px_rgba(15,20,48,0.2),0_2px_6px_-2px_rgba(15,20,48,0.1)] max-lg:[&::-moz-range-thumb]:shadow-[0_6px_14px_-4px_rgba(15,20,48,0.2),0_2px_6px_-2px_rgba(15,20,48,0.1)] focus:outline-none focus-visible:[&::-webkit-slider-thumb]:ring-4 focus-visible:[&::-webkit-slider-thumb]:ring-mk-blue-500/25";

/** A two-handle price slider: drag either end, or use the arrow keys on a focused handle. The two native range inputs sit on top of
 *  one track; only their thumbs take pointer events, and the filled stretch between them follows the logical (start/end) edges so it
 *  mirrors in Arabic. */
export function PriceRangeSlider({
  min,
  max,
  step,
  value,
  onChange,
  ar,
}: {
  min: number;
  max: number;
  step: number;
  value: Range;
  onChange: (next: Range) => void;
  ar: boolean;
}) {
  const [lo, hi] = value;
  const span = Math.max(1, max - min);
  const pct = (v: number) => ((v - min) / span) * 100;
  // When both handles are at the top end the upper input would cover the lower one, so the lower one takes the front.
  const lowOnTop = lo > min + span / 2;
  const label = (v: number) => (ar ? `${v} ريال` : `${v} SAR`);

  return (
    <div className="flex flex-col">
      <div className="relative mt-7 h-8">
        {/* The values ride above their handles. The native thumb travels a thumb-width less than the track, hence the offset. */}
        {[lo, hi].map((v, i) => (
          <span
            key={i}
            className={`mk-caption pointer-events-none absolute -top-6 whitespace-nowrap font-medium transition-colors duration-base ease-standard text-mk-ink-600`}
            style={{
              insetInlineStart: `${pct(v)}%`,
              // The pill slides from "starts at the track's start" (min end) to "ends at the track's end" (max end), so at each end it sits flush
              // with the slider and in between it stays over its handle; it never leaves the track.
              transform: `translateX(${ar ? "" : "-"}${pct(v)}%)`,
            }}
          >
            {label(v)}
          </span>
        ))}
        <div className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-mk-ink-200" aria-hidden="true" />
        <div
          className="absolute top-1/2 h-1 -translate-y-1/2 rounded-full bg-mk-blue-500"
          style={{ insetInlineStart: `${pct(lo)}%`, insetInlineEnd: `${100 - pct(hi)}%` }}
          aria-hidden="true"
        />
        <input
          type="range"
          className={THUMBS}
          style={{ zIndex: lowOnTop ? 4 : 3 }}
          min={min}
          max={max}
          step={step}
          value={lo}
          aria-label={ar ? "أقل سعر" : "Minimum price"}
          onChange={(e) => onChange([Math.min(Number(e.target.value), hi - step), hi])}
        />
        <input
          type="range"
          className={THUMBS}
          style={{ zIndex: 3 }}
          min={min}
          max={max}
          step={step}
          value={hi}
          aria-label={ar ? "أعلى سعر" : "Maximum price"}
          onChange={(e) => onChange([lo, Math.max(Number(e.target.value), lo + step)])}
        />
      </div>
    </div>
  );
}

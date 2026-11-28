"use client";

import { useState, type CSSProperties } from "react";

interface BarStripProps {
  data: number[];
  /** Resample `data` to this many bars (linear interpolation) so the bars stay slim.
   *  Omit to draw one bar per data point. */
  bars?: number;
  /** Tailwind height class of the strip. */
  heightClass?: string;
  gapClass?: string;
  /** Bar fill classes: resting, the newest bar, and the hovered bar. */
  barClass?: string;
  lastBarClass?: string;
  activeBarClass?: string;
  /** Per-bar overrides (e.g. a faded "previous period" half). Receives the bar index. */
  barClassFor?: (i: number) => string | undefined;
  barStyleFor?: (i: number) => CSSProperties | undefined;
  formatValue?: (v: number, i: number) => string;
  /** Small caption above the value in the tooltip (e.g. the bar's date) — same two-line tooltip as AreaChart. */
  labelFor?: (i: number) => string;
  className?: string;
  /** "spaced": fixed-width pill bars spread across the width, heights drawn from
   *  zero up to `maxValue`, the peak highlighted until a bar is hovered (the
   *  large revenue-chart look). Default "dense" is the slim KPI strip. */
  variant?: "dense" | "spaced";
  /** Domain top for the "spaced" variant (defaults to the data max). */
  maxValue?: number;
  barWidthClass?: string;
  /** "spaced" only: draw heights from the data min (not zero), with a 10% floor so
   *  the smallest values read as dots — the mini KPI look. */
  fromMin?: boolean;
  /** "spaced" only: show the tooltip on the peak bar before any hover (default true). */
  peakTip?: boolean;
  /** Hover lift, highlight and tooltip. Turn off for purely decorative strips (KPI cards). */
  interactive?: boolean;
}

/** The app's one slim bar chart. Hovering a bar lifts it and its neighbours
 *  (a small "wave"), fills it with the accent color and shows its value in a
 *  tooltip styled like AreaChart's (.mk-panel surface, optional label + value). */
export function BarStrip({
  data, bars, heightClass = "h-8", gapClass = "gap-[2px]",
  barClass = "bg-mk-ink-200", lastBarClass = "bg-mk-ink-300", activeBarClass = "bg-mk-blue-500",
  barClassFor, barStyleFor, formatValue, labelFor, className = "",
  variant = "dense", maxValue, barWidthClass = "w-2.5", fromMin = false, peakTip = true, interactive = true,
}: BarStripProps) {
  const [hover, setHover] = useState<number | null>(null);
  const spaced = variant === "spaced";
  const n = bars ?? data.length;
  const min = Math.min(...data), max = Math.max(...data);

  const values = Array.from({ length: n }, (_, i) => {
    if (!bars || bars === data.length) return data[i];
    const x = (i / (n - 1)) * (data.length - 1);
    const lo = Math.floor(x), hi = Math.min(lo + 1, data.length - 1);
    return data[lo] + (data[hi] - data[lo]) * (x - lo);
  });

  return (
    <div className={`relative flex items-end ${spaced ? "justify-between" : gapClass} ${heightClass} ${className}`} onMouseLeave={interactive ? () => setHover(null) : undefined}>
      {values.map((v, i) => {
        const top = maxValue ?? max;
        const h = spaced ? (fromMin ? Math.max(((v - min) / ((max - min) || 1)) * 100, 10) : Math.max((v / (top || 1)) * 100, 3)) : max === min ? 60 : 20 + ((v - min) / (max - min)) * 80;
        const peak = spaced && v === max && values.indexOf(v) === i;
        const d = hover == null ? 9 : Math.abs(hover - i);
        const lift = spaced ? 1 : d === 0 ? 1.14 : d === 1 ? 1.08 : d === 2 ? 1.04 : 1;
        const active = d === 0 || (peak && hover == null);
        const base = barClassFor?.(i) ?? (i === n - 1 && hover == null ? lastBarClass : barClass);
        return (
          <span key={i} onMouseEnter={interactive ? () => setHover(i) : undefined} className={`relative h-full flex items-end ${interactive ? "cursor-default" : "pointer-events-none"} ${spaced ? `${barWidthClass} shrink-0` : "flex-1"}`}>
            <span
              className={`mk-kpi-bar mk-grow-y ${active ? "mk-kpi-bar-on" : i === n - 1 && !spaced ? "mk-kpi-bar-last" : ""} relative block w-full origin-bottom ${spaced ? "rounded-full" : "rounded-[2px]"} transition-[transform,background-color] duration-[var(--duration-base)] ease-[var(--ease-standard)] ${activeBarClass === base ? (active ? activeBarClass : base) : base}`}
              style={{ height: `${h}%`, transform: `scaleY(${lift})`, "--bar-i": i, ...(active ? undefined : barStyleFor?.(i)) } as CSSProperties}
            >
              {/* The active fill sits on top and fades in/out, so a hover transitions smoothly even when the active fill is a gradient (gradients can't be transitioned directly). */}
              {activeBarClass !== base && (
                <span aria-hidden className={`absolute inset-0 rounded-[inherit] transition-opacity duration-[var(--duration-base)] ease-[var(--ease-standard)] ${activeBarClass} ${active ? "opacity-100" : "opacity-0"}`} />
              )}
            </span>
            {interactive && active && (hover != null || peakTip) && (
              <span className="mk-chart-tip absolute start-1/2 -translate-x-1/2 rtl:translate-x-1/2 z-10 whitespace-nowrap rounded-md px-2.5 py-1.5 mk-panel mk-shadow-menu normal-case tracking-normal pointer-events-none text-center"
                style={{ bottom: `calc(${h}% + 8px)` }}>
                {labelFor && <span className="block mk-overline text-mk-ink-500">{labelFor(i)}</span>}
                <span className="block mk-kpi-value mk-label text-mk-ink-900">{formatValue ? formatValue(v, i) : Math.round(v).toLocaleString()}</span>
              </span>
            )}
          </span>
        );
      })}
    </div>
  );
}

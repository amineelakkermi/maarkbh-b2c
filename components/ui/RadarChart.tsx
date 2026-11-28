"use client";

import { useId, useState, type CSSProperties } from "react";

export interface RadarChartPoint {
  label: string;
  value: number;
  /** Dot color for this axis (and its legend swatch). Defaults to the chart color. */
  color?: string;
}

interface RadarChartProps {
  data: RadarChartPoint[];
  /** Outer ring value; defaults to the data max rounded up to a "nice" number. */
  max?: number;
  /** Concentric rings. */
  rings?: number;
  /** Outline + fill color of the shape (the brand gradient fills it when `gradient`). */
  color?: string;
  gradient?: boolean;
  /** Size of the square plot in px (labels live outside it, inside the viewBox padding). */
  size?: number;
  formatValue?: (v: number) => string;
  ariaLabel?: string;
  /** Controlled highlight (e.g. synced with a legend next to the chart); omit to let the chart manage hover itself. */
  activeIndex?: number | null;
  onActiveChange?: (i: number | null) => void;
}

const niceMax = (m: number) => {
  if (m <= 0) return 1;
  const pow = Math.pow(10, Math.floor(Math.log10(m)));
  const n = m / pow;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * pow;
};

/**
 * Spider (radar) chart — one axis per category, the shape's vertex distance = the value.
 * Shows how a set of categories compares at a glance; hover a vertex for its value. Pure SVG, no dependency.
 * The shape scales out from the center on mount (.mk-radar-shape) and the vertices pop in after it.
 */
export function RadarChart({
  data, max, rings = 4, color = "var(--color-mk-blue-500)", gradient = false, size = 220,
  formatValue = (v) => v.toLocaleString("en-US"), ariaLabel, activeIndex, onActiveChange,
}: RadarChartProps) {
  const gid = useId();
  const [localActive, setLocalActive] = useState<number | null>(null);
  const controlled = activeIndex !== undefined;
  const active = controlled ? activeIndex : localActive;
  const setActive = (i: number | null) => { if (!controlled) setLocalActive(i); onActiveChange?.(i); };
  const n = data.length;
  if (n < 3) return null;

  const top = max ?? niceMax(Math.max(...data.map((d) => d.value)));
  const PAD = 56; // room for the axis labels around the plot
  const W = size + PAD * 2, H = size + PAD * 2;
  const cx = W / 2, cy = H / 2, R = size / 2;
  const angle = (i: number) => -Math.PI / 2 + (i / n) * Math.PI * 2;
  const pt = (i: number, r: number) => [cx + Math.cos(angle(i)) * r, cy + Math.sin(angle(i)) * r] as const;
  const poly = (r: (i: number) => number) => data.map((_, i) => pt(i, r(i)).map((v) => v.toFixed(1)).join(",")).join(" ");

  const total = data.reduce((sum, d) => sum + d.value, 0);
  const shape = poly((i) => (Math.min(data[i].value, top) / top) * R);
  const stroke = gradient ? `url(#${gid}-line)` : color;

  return (
    <div dir="ltr" className="relative w-full max-w-[360px] mx-auto">
      <svg viewBox={`0 0 ${W} ${H}`} className="block w-full h-auto overflow-visible" role="img" aria-label={ariaLabel}>
        <defs>
          <linearGradient id={`${gid}-fill`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={gradient ? "var(--gradient-brand-start)" : color} stopOpacity="0.32" />
            <stop offset="100%" stopColor={gradient ? "var(--gradient-brand-end)" : color} stopOpacity="0.18" />
          </linearGradient>
          <linearGradient id={`${gid}-line`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="var(--gradient-brand-start)" />
            <stop offset="100%" stopColor="var(--gradient-brand-end)" />
          </linearGradient>
        </defs>

        {/* Rings */}
        {Array.from({ length: rings }, (_, k) => (k + 1) / rings).map((f) => (
          <polygon key={f} points={poly(() => R * f)} fill="none" stroke="var(--color-mk-ink-200)" strokeDasharray={f === 1 ? undefined : "3 5"} className="mk-chart-grid" />
        ))}
        {/* Axes */}
        {data.map((_, i) => {
          const [x, y] = pt(i, R);
          return <line key={i} x1={cx} y1={cy} x2={x} y2={y} stroke={active === i ? (data[i].color ?? color) : "var(--color-mk-ink-200)"} strokeWidth={active === i ? 2 : 1} strokeOpacity={active === i ? 0.7 : 1} className="mk-chart-grid" style={{ transition: "stroke 150ms" }} />;
        })}

        {/* The shape */}
        <g className="mk-radar-shape" style={{ transformOrigin: `${cx}px ${cy}px` } as CSSProperties}>
          <polygon points={shape} fill={`url(#${gid}-fill)`} stroke={stroke} strokeWidth={2.25} strokeLinejoin="round" />
        </g>

        {/* Vertices */}
        {data.map((d, i) => {
          const [x, y] = pt(i, (Math.min(d.value, top) / top) * R);
          return (
            <g key={i} className="mk-radar-dot" style={{ "--n-i": i / n } as CSSProperties}>
              {active === i && <circle cx={x} cy={y} r={11} fill={d.color ?? color} fillOpacity={0.18} />}
              <circle cx={x} cy={y} r={active === i ? 6.5 : 4} fill="var(--bg-elevated)" stroke={d.color ?? color} strokeWidth={2.25} style={{ transition: "r 150ms" }} />
              <circle cx={x} cy={y} r={16} fill="transparent" className="cursor-pointer" onPointerEnter={() => setActive(i)} onPointerLeave={() => setActive(null)} />
            </g>
          );
        })}

        {/* Axis labels */}
        {data.map((d, i) => {
          const [x, y] = pt(i, R + 22);
          const cos = Math.cos(angle(i));
          const anchor = Math.abs(cos) < 0.2 ? "middle" : cos > 0 ? "start" : "end";
          return (
            <g key={i} className="mk-chart-label cursor-pointer" style={{ "--label-i": i } as CSSProperties} onPointerEnter={() => setActive(i)} onPointerLeave={() => setActive(null)}>
              <text x={x} y={y - 2} textAnchor={anchor} className={`mk-caption ${active === i ? "fill-mk-ink-900" : "fill-mk-ink-500"}`} style={{ fontSize: 12 }}>{d.label}</text>
              <text x={x} y={y + 14} textAnchor={anchor} className="mk-kpi-value fill-mk-ink-900" style={{ fontSize: 14, fontWeight: 600 }}>{formatValue(d.value)}</text>
            </g>
          );
        })}
      </svg>

      {/* Tooltip — the hovered axis' value and its share of the total */}
      {active != null && (() => {
        const d = data[active];
        const [x, y] = pt(active, (Math.min(d.value, top) / top) * R);
        const share = total > 0 ? Math.round((d.value / total) * 100) : 0;
        return (
          <div
            className="mk-chart-tip pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full rounded-md px-2.5 py-1.5 mk-panel mk-shadow-menu whitespace-nowrap"
            style={{ left: `${(x / W) * 100}%`, top: `calc(${(y / H) * 100}% - 12px)` }}
          >
            <div className="flex items-center gap-2 mk-overline text-mk-ink-500">
              <span aria-hidden className="w-2 h-2 rounded-full" style={{ background: d.color ?? color }} />{d.label}
            </div>
            <div className="mk-kpi-value mk-label text-mk-ink-900">{formatValue(d.value)} <span className="text-mk-ink-500 font-normal">· {share}%</span></div>
          </div>
        );
      })()}
    </div>
  );
}

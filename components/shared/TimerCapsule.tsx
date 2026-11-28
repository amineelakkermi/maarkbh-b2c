"use client";

import { useEffect, useState, type ReactNode } from "react";

/** The timer icon (the stopwatch of the icon set, same stroke) with its hand running: one turn every 3 seconds. The turning is SVG's own
 *  (animateTransform), so it needs no stylesheet. For a visitor who asked for less motion the hand ticks a quarter turn a second instead. */
export function TimerIcon({ className }: { className: string }) {
  const [calm, setCalm] = useState(false);
  useEffect(() => {
    const q = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setCalm(q.matches);
    sync();
    q.addEventListener("change", sync);
    return () => q.removeEventListener("change", sync);
  }, []);
  return (
    <svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <line x1="10" x2="14" y1="2" y2="2" />
      <circle cx="12" cy="14" r="8" />
      <line x1="12" x2="12" y1="14" y2="9">
        <animateTransform
          attributeName="transform"
          type="rotate"
          {...(calm
            ? { values: "0 12 14;90 12 14;180 12 14;270 12 14;360 12 14", calcMode: "discrete", dur: "4s" }
            : { from: "0 12 14", to: "360 12 14", dur: "3s" })}
          repeatCount="indefinite"
        />
      </line>
    </svg>
  );
}

/** A countdown as one capsule, the payment screen's timer: a light neutral that a colour (the brand gradient, then warning, then danger) empties
 *  from as the time goes. The text is dark on the neutral and white on the colour, the same line drawn twice, the white one clipped to the coloured
 *  part. `fraction` is the share of the time left (0 to 1); `stage` picks the colour. */
export function TimerCapsule({ fraction, stage, children, ar, className = "" }: { fraction: number; stage: "calm" | "soon" | "last"; children: ReactNode; ar: boolean; className?: string }) {
  const side = ar ? "right-0" : "left-0";
  const line = (tone: string) => (
    <span className="inline-flex shrink-0 items-center gap-2">
      <TimerIcon className={tone} />
      <span className={`mk-caption whitespace-nowrap font-medium tabular-nums ${tone}`}>{children}</span>
    </span>
  );
  return (
    <div role="timer" aria-live="off" className={`relative h-8 w-28 shrink-0 overflow-hidden rounded-full bg-mk-ink-100 [container-type:inline-size] ${className}`}>
      <div className="flex h-full items-center px-3">{line("text-mk-ink-900")}</div>
      <div
        aria-hidden="true"
        className={`absolute inset-y-0 ${side} overflow-hidden transition-[width,background] duration-1000 ease-linear motion-reduce:transition-none`}
        style={{
          width: `${Math.min(1, Math.max(0, fraction)) * 100}%`,
          background:
            stage === "calm"
              ? "linear-gradient(90deg, var(--color-mk-mint-500), var(--color-mk-blue-500), var(--color-mk-violet-500))"
              : stage === "soon"
                ? "var(--color-mk-warning)"
                : "var(--color-mk-danger)",
        }}
      >
        <div className={`absolute inset-y-0 ${side} flex items-center px-3`} style={{ width: "100cqw" }}>
          {line("text-white")}
        </div>
      </div>
    </div>
  );
}

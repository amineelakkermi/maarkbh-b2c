"use client";

import { useId } from "react";

interface SpinnerProps {
  /** Diameter in px. */
  size?: number;
  className?: string;
}

/** The loading spinner: a thin track and one arc in the brand gradient (mint → blue → violet) with round ends, which lengthens and shortens
 *  as it turns. Crisp, no glow. For waits where the product is working (finding an office for a request). */
function Spinner({ size = 48, className = "" }: SpinnerProps) {
  const id = `sp-${useId().replace(/:/g, "")}`;
  const stroke = size < 28 ? 4.5 : 3.5;
  return (
    <svg viewBox="0 0 50 50" width={size} height={size} role="img" aria-hidden="true" className={`shrink-0 animate-[spin_1.6s_linear_infinite] motion-reduce:animate-none ${className}`}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" style={{ stopColor: "var(--color-mk-mint-500)" }} />
          <stop offset="0.5" style={{ stopColor: "var(--color-mk-blue-500)" }} />
          <stop offset="1" style={{ stopColor: "var(--color-mk-violet-500)" }} />
        </linearGradient>
      </defs>
      <circle cx="25" cy="25" r="20" fill="none" strokeWidth={stroke} className="stroke-mk-border" />
      <circle
        cx="25"
        cy="25"
        r="20"
        fill="none"
        strokeWidth={stroke}
        strokeLinecap="round"
        stroke={`url(#${id})`}
        strokeDasharray="1 150"
        className="animate-[mk-spinner-arc_1.6s_ease-in-out_infinite] motion-reduce:animate-none"
        style={{ strokeDashoffset: 0 }}
      />
    </svg>
  );
}

export { Spinner };
export type { SpinnerProps };

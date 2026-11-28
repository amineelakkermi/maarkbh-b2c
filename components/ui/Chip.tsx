import { ButtonHTMLAttributes, forwardRef } from "react";

type ChipSize = "sm" | "md" | "lg";
// Controls the *active* look only — an inactive chip is always the same
// neutral outline (matching the Iconography "Outline" tile) regardless of
// variant, so a tray of chips never mixes two different resting looks.
type ChipVariant = "outline" | "tonal" | "filled";

interface ChipProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  active?: boolean;
  size?: ChipSize;
  variant?: ChipVariant;
}

// Same rule as Button: sm/md share one type-scale rung (only padding grows),
// lg steps up one rung.
const sizeClasses: Record<ChipSize, string> = {
  sm: "px-2.5 py-1 mk-body-sm",
  md: "px-3 py-2 mk-body-sm",
  lg: "px-4 py-2.5 mk-body",
};

const inactiveClasses = "bg-transparent text-mk-ink-600 border-mk-ink-300 hover:border-mk-ink-400 hover:text-mk-ink-900";

const activeClasses: Record<ChipVariant, string> = {
  // Same neutral-border shape as the resting state — an "active outline"
  // chip reads as selected by weight/color alone, not a filled box.
  outline: "bg-transparent text-mk-blue-500 border-mk-blue-500",
  tonal:   "bg-mk-blue-surface text-mk-blue-500 border-mk-blue-100",
  filled:  "bg-mk-blue-500 text-mk-fg-on-brand border-mk-blue-500",
};

const Chip = forwardRef<HTMLButtonElement, ChipProps>(
  ({ active = false, size = "md", variant = "tonal", className = "", children, type = "button", ...props }, ref) => (
    <button
      ref={ref}
      type={type}
      aria-pressed={active}
      className={`
        inline-flex items-center rounded-pill cursor-pointer
        border transition-[background,color,border-color] duration-base ease-standard
        focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mk-blue-500/50
        disabled:opacity-50 disabled:cursor-not-allowed disabled:pointer-events-none
        ${sizeClasses[size]}
        ${active ? activeClasses[variant] : inactiveClasses}
        ${className}
      `}
      {...props}
    >
      {children}
    </button>
  )
);

Chip.displayName = "Chip";
export { Chip };
export type { ChipProps, ChipSize, ChipVariant };

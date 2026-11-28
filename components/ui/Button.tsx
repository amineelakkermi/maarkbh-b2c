import { ButtonHTMLAttributes, forwardRef } from "react";

type Variant = "primary" | "secondary" | "tonal" | "ghost" | "outline" | "danger" | "ghost-danger" | "mint" | "gradient" | "outline-gradient";
type Size = "xs" | "sm" | "md" | "lg";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
}

const variantClasses: Record<Variant, string> = {
  primary: "bg-mk-blue-500 text-mk-fg-on-brand border-transparent hover:bg-mk-blue-600 shadow-xs",
  secondary: "bg-mk-ink-100 text-mk-ink-900 border-transparent hover:bg-mk-ink-200",
  // Medium-emphasis: blue tint tile, matching the logo mark's light/dark
  // surface treatment — for actions that matter but shouldn't compete with
  // primary. bg/text ride the theme-aware blue-surface & blue-500 tokens so
  // it auto-adjusts across light/dark instead of a fixed brand hex.
  tonal: "bg-mk-blue-surface text-mk-blue-500 border-transparent hover:bg-mk-blue-100",
  ghost: "bg-transparent text-mk-blue-500 border-transparent hover:bg-mk-blue-50",
  outline: "bg-transparent text-mk-ink-900 border-mk-ink-200 hover:border-mk-ink-300",
  danger: "bg-mk-danger text-white border-transparent hover:opacity-90",
  // Destructive but secondary (e.g. "Sign out"): red text on a transparent fill, no border.
  "ghost-danger": "bg-transparent text-mk-danger border-transparent hover:bg-mk-danger/10",
  // Positive counterpart to danger (e.g. "Start engine"): the brand mint, same fill Card/CardIcon use for mint.
  mint: "bg-mk-mint-600 text-white border-transparent hover:opacity-90",
  gradient: "border-transparent text-mk-fg-on-brand mk-btn-gradient-solid",
  "outline-gradient": "relative overflow-hidden group mk-btn-gradient-outline",
};

// Fixed heights (not py-*) so every size renders at an exact, predictable
// pixel height regardless of icon/text line-height: xs 32px, sm 36px, md 40px, lg 48px (--control-height-*).
const sizeClasses: Record<Size, string> = {
  xs: "px-[var(--space-lg)] h-[var(--control-height-xs)] mk-caption",
  sm: "px-[var(--space-xl)] h-[var(--control-height-sm)] mk-body-sm",
  md: "px-[var(--space-xl)] h-[var(--control-height-md)] mk-body-sm",
  lg: "px-[var(--space-3xl)] h-[var(--control-height-lg)] mk-body",
};

const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ variant = "primary", size = "md", disabled, className = "", children, ...props }, ref) => {
    const isOutlineGradient = variant === "outline-gradient";
    const base =
      "appearance-none inline-flex items-center justify-center gap-[var(--space-md)] font-medium! rounded-pill border cursor-pointer whitespace-nowrap shrink-0 transition-[background,color,border-color,scale] duration-base ease-standard active:scale-[0.98] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mk-blue-500/50 select-none";

    const disabledClasses = disabled
      ? "bg-mk-ink-100 text-mk-ink-300 border-transparent cursor-not-allowed pointer-events-none"
      : variantClasses[variant];

    return (
      <button
        ref={ref}
        disabled={disabled}
        className={`${base} ${sizeClasses[size]} ${disabledClasses} ${className}`}
        {...props}
      >
        {isOutlineGradient && (
          <span
            className={`pointer-events-none ${
              props.dir === "rtl"
                ? "mk-btn-sweep-rtl"
                : props.dir === "ltr"
                ? "mk-btn-sweep-ltr"
                : "mk-btn-sweep"
            }`}
          />
        )}
        {children}
      </button>
    );
  }
);

Button.displayName = "Button";
export { Button };
export type { ButtonProps, Variant as ButtonVariant, Size as ButtonSize };

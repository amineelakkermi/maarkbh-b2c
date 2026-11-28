import { HTMLAttributes } from "react";

type BadgeVariant =
  | "info"
  | "success"
  | "warning"
  | "danger"
  | "violet"
  | "neutral"
  | "solid"
  | "inverse"
  | "outline-info"
  | "outline-success"
  | "outline-warning"
  | "outline-danger"
  | "outline-violet"
  | "outline-neutral";

type BadgeSize = "sm" | "md" | "lg";

interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
  size?: BadgeSize;
}

const variantClasses: Record<BadgeVariant, string> = {
  info:    "bg-mk-blue-50      text-mk-blue-700",
  success: "bg-mk-success-100  text-mk-success-700",
  warning: "bg-mk-warning-100  text-mk-warning-700",
  danger:  "bg-mk-danger-100   text-mk-danger-700",
  violet:  "bg-mk-violet-100   text-mk-violet-700",
  neutral: "bg-mk-ink-100      text-mk-ink-700",
  solid:   "bg-mk-blue-500     text-mk-fg-on-brand",
  // For use on a colored/solid background (e.g. active sidebar nav item,
  // active tab) where a regular light-bg badge would disappear.
  inverse: "bg-white/[0.22]    text-white",
  // Outline — border + card surface, transparent fill; the border carries
  // the same color as the text (matches Chip's active-outline look) so
  // each variant reads as its own color at a glance, not just by the text.
  "outline-info":    "bg-white border border-[length:var(--border-width-sm)] border-mk-blue-500/40    text-mk-blue-700",
  "outline-success": "bg-white border border-[length:var(--border-width-sm)] border-mk-success/40     text-mk-success-700",
  "outline-warning": "bg-white border border-[length:var(--border-width-sm)] border-mk-warning/40     text-mk-warning-700",
  "outline-danger":  "bg-white border border-[length:var(--border-width-sm)] border-mk-danger/40      text-mk-danger-700",
  "outline-violet":  "bg-white border border-[length:var(--border-width-sm)] border-mk-violet-500/40  text-mk-violet-700",
  "outline-neutral": "bg-white border border-[length:var(--border-width-sm)] border-mk-ink-300         text-mk-ink-700",
};

// Same rule as Button: sm/md share one type-scale rung (only padding grows),
// lg steps up one rung — never mixed independently of the size prop.
const sizeClasses: Record<BadgeSize, string> = {
  sm: "px-2 py-[var(--space-xxs)] mk-caption",
  md: "px-3 py-1 mk-caption",
  lg: "px-4 py-[var(--space-sm)] mk-label-muted",
};

function Badge({ variant = "neutral", size = "md", className = "", children, ...props }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-pill ${sizeClasses[size]} ${variantClasses[variant]} ${className}`}
      {...props}
    >
      {children}
    </span>
  );
}

export { Badge };
export type { BadgeProps, BadgeVariant, BadgeSize };

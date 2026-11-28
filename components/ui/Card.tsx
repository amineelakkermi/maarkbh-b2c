import { HTMLAttributes } from "react";

/** "dark" places the card on a fixed-dark surface (mk-midnight — see
 *  globals.css' own dark-mode override on .bg-mk-midnight, which keeps it
 *  dark regardless of the page's own light/dark toggle), where the default
 *  white surface and the theme-flipping fg-* text tokens can't be used.
 *  No dedicated dark-band tokens: a translucent white wash for the raised
 *  surface (the same technique .bg-mk-ink-50's own dark-mode override
 *  already uses for "raised" panels), and white text at full/reduced
 *  opacity. Pass the same tone to CardTitle / CardBody inside it. */
type CardTone = "surface" | "dark";

/** Surface style for the card's own background/border — independent of
 *  `tone` (which only picks light vs. fixed-dark placement). Omit for the
 *  original plain white/bordered look every existing call site already
 *  uses; pass one of these + `color` to opt a specific card into the
 *  Badge/Chip/CardIcon-style variant system instead:
 *  - "filled" — solid color fill, white text, no border.
 *  - "outline" — transparent fill, colored border + text.
 *  - "tonal" — soft tinted fill, colored text, no border.
 *  - "outline-tonal" — tonal's soft tint PLUS outline's colored border,
 *    for a card that needs to read as active/selected without going as
 *    loud as a full outline or filled treatment.
 *  - "gradient" — the two-tone diagonal fill (see `gradient` prop), same
 *    as CardIcon's own gradient option; `color` is ignored in this mode. */
type CardSurfaceVariant = "filled" | "outline" | "tonal" | "outline-tonal" | "gradient";
type CardSurfaceColor = "blue" | "mint" | "violet" | "success" | "warning" | "danger" | "neutral";

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  hover?: boolean;
  tone?: CardTone;
  shadow?: boolean;
  variant?: CardSurfaceVariant;
  color?: CardSurfaceColor;
  /** Only read when variant="gradient" — same two options as CardIcon. */
  gradient?: "brand" | "hero";
}

const TONE_SURFACE: Record<CardTone, string> = {
  surface: "bg-white border-mk-border",
  dark: "bg-mk-white/5 border-mk-white/10",
};

// Border carries the same color as the text, matching CardIcon/Badge/Chip's
// own outline convention so each color reads at a glance, not just by fill.
const SURFACE_OUTLINE: Record<CardSurfaceColor, string> = {
  blue: "bg-white border-mk-blue-500/40 text-mk-blue-700", mint: "bg-white border-mk-mint-500/40 text-mk-mint-700", violet: "bg-white border-mk-violet-500/40 text-mk-violet-700",
  success: "bg-white border-mk-success/40 text-mk-success-700", warning: "bg-white border-mk-warning/40 text-mk-warning-700", danger: "bg-white border-mk-danger/40 text-mk-danger-700", neutral: "bg-white border-mk-ink-300 text-mk-ink-700",
};
const SURFACE_TONAL: Record<CardSurfaceColor, string> = {
  blue: "bg-mk-blue-50 border-transparent text-mk-blue-700", mint: "bg-mk-mint-100 border-transparent text-mk-mint-700", violet: "bg-mk-violet-100 border-transparent text-mk-violet-700",
  success: "bg-mk-success-100 border-transparent text-mk-success-700", warning: "bg-mk-warning-100 border-transparent text-mk-warning-700", danger: "bg-mk-danger-100 border-transparent text-mk-danger-700", neutral: "bg-mk-ink-100 border-transparent text-mk-ink-700",
};
const SURFACE_OUTLINE_TONAL: Record<CardSurfaceColor, string> = {
  blue: "bg-mk-blue-50 border-mk-blue-500/40 text-mk-blue-700", mint: "bg-mk-mint-100 border-mk-mint-500/40 text-mk-mint-700", violet: "bg-mk-violet-100 border-mk-violet-500/40 text-mk-violet-700",
  success: "bg-mk-success-100 border-mk-success/40 text-mk-success-700", warning: "bg-mk-warning-100 border-mk-warning/40 text-mk-warning-700", danger: "bg-mk-danger-100 border-mk-danger/40 text-mk-danger-700", neutral: "bg-mk-ink-100 border-mk-ink-300 text-mk-ink-700",
};
const SURFACE_FILLED: Record<CardSurfaceColor, string> = {
  blue: "bg-mk-blue-500 border-transparent text-white", mint: "bg-mk-mint-600 border-transparent text-white", violet: "bg-mk-violet-500 border-transparent text-white",
  success: "bg-mk-success border-transparent text-white", warning: "bg-mk-warning border-transparent text-white", danger: "bg-mk-danger border-transparent text-white", neutral: "bg-mk-ink-700 border-transparent text-white",
};
const SURFACE_CLASSES: Record<Exclude<CardSurfaceVariant, "gradient">, Record<CardSurfaceColor, string>> = {
  filled: SURFACE_FILLED,
  outline: SURFACE_OUTLINE,
  tonal: SURFACE_TONAL,
  "outline-tonal": SURFACE_OUTLINE_TONAL,
};

// The default hover cue (a lift plus shadow-md) needs its own dark-surface
// variant: shadow-md is a dark-tinted shadow, effectively invisible against
// mk-midnight, so the dark tone additionally brightens its own translucent
// wash and border a step on hover — same tokens (mk-white/N), just a
// higher opacity — so the lift still reads as an interactive card there.
const TONE_HOVER: Record<CardTone, string> = {
  surface: "hover:shadow-md",
  dark: "hover:bg-mk-white/10 hover:border-mk-white/20 hover:shadow-none",
};

function Card({ hover = true, tone = "surface", shadow = true, variant, color = "blue", gradient = "brand", className = "", style, children, ...props }: CardProps) {
  const withShadow = shadow && !className.includes("shadow-none");
  const isGradient = variant === "gradient";
  const surfaceClasses = isGradient
    ? "border-transparent text-white"
    : variant
    ? SURFACE_CLASSES[variant][color]
    : TONE_SURFACE[tone];
  return (
    <div
      className={`
        ${surfaceClasses} mk-card rounded-lg border ${withShadow ? "shadow-sm" : ""}
        p-4
        ${hover
          ? `transition-[transform,translate,background-color,border-color,box-shadow] duration-base ease-standard hover:-translate-y-0.5 ${withShadow ? TONE_HOVER[tone] : ""}`
          : ""}
        ${className}
      `}
      style={isGradient ? { background: GRADIENTS[gradient], ...style } : style}
      {...props}
    >
      {children}
    </div>
  );
}

type CardHeaderProps = HTMLAttributes<HTMLDivElement>;

function CardHeader({ className = "", children, ...props }: CardHeaderProps) {
  return (
    <div className={`flex items-center gap-3 ${className}`} {...props}>
      {children}
    </div>
  );
}

type CardIconVariant = "gradient" | "outline" | "tonal" | "outline-tonal" | "filled";
type CardIconColor = "blue" | "mint" | "violet" | "success" | "warning" | "danger" | "neutral";

interface CardIconProps extends HTMLAttributes<HTMLDivElement> {
  /** "gradient" (default) — the original two-tone diagonal fill, picked via
   * `gradient`. "outline" / "tonal" / "filled" — a single flat `color`,
   * matching Badge/Chip/Tabs' own outline/tonal/filled system so an icon
   * chip's style can be picked per-context instead of always reaching for
   * a gradient. */
  variant?: CardIconVariant;
  gradient?: "brand" | "hero";
  color?: CardIconColor;
}

// Both are the actual named tokens from the Colours section's Gradient
// swatches (not invented combos) — "brand" (mint → blue, the diagonal
// flavor) and "hero" (violet → blue → mint).
const GRADIENTS: Record<"brand" | "hero", string> = {
  brand: `var(--gradient-brand-diagonal)`,
  hero:  `var(--gradient-hero)`,
};

// Border carries the same color as the text (matches Badge/Chip's
// active-outline look) so each color reads at a glance, not just by icon color.
const OUTLINE_CLASSES: Record<CardIconColor, string> = {
  blue: "border-mk-blue-500/40 text-mk-blue-700", mint: "border-mk-mint-500/40 text-mk-mint-700", violet: "border-mk-violet-500/40 text-mk-violet-700",
  success: "border-mk-success/40 text-mk-success-700", warning: "border-mk-warning/40 text-mk-warning-700", danger: "border-mk-danger/40 text-mk-danger-700", neutral: "border-mk-ink-300 text-mk-ink-700",
};
const TONAL_CLASSES: Record<CardIconColor, string> = {
  blue: "bg-mk-blue-50 text-mk-blue-700", mint: "bg-mk-mint-100 text-mk-mint-700", violet: "bg-mk-violet-100 text-mk-violet-700",
  success: "bg-mk-success-100 text-mk-success-700", warning: "bg-mk-warning-100 text-mk-warning-700", danger: "bg-mk-danger-100 text-mk-danger-700", neutral: "bg-mk-ink-100 text-mk-ink-700",
};
const FILLED_CLASSES: Record<CardIconColor, string> = {
  blue: "bg-mk-blue-500", mint: "bg-mk-mint-600", violet: "bg-mk-violet-500",
  success: "bg-mk-success", warning: "bg-mk-warning", danger: "bg-mk-danger", neutral: "bg-mk-ink-700",
};

function CardIcon({ variant = "gradient", gradient = "brand", color = "blue", className = "", style, ...props }: CardIconProps) {
  const base = "w-9 h-9 rounded-md shrink-0 flex items-center justify-center";
  if (variant === "outline") {
    return <div className={`${base} bg-white border ${OUTLINE_CLASSES[color]} ${className}`} {...props} />;
  }
  if (variant === "outline-tonal") {
    // Tonal's soft tint PLUS outline's colored border (same pairing as Card's "outline-tonal").
    return <div className={`${base} border ${TONAL_CLASSES[color]} ${OUTLINE_CLASSES[color].split(" ")[0]} ${className}`} {...props} />;
  }
  if (variant === "tonal") {
    return <div className={`${base} ${TONAL_CLASSES[color]} ${className}`} {...props} />;
  }
  if (variant === "filled") {
    return <div className={`${base} ${FILLED_CLASSES[color]} text-mk-fg-on-brand ${className}`} {...props} />;
  }
  return (
    <div
      className={`${base} text-mk-fg-on-brand ${className}`}
      style={{ background: GRADIENTS[gradient], ...style }}
      {...props}
    />
  );
}

interface CardTitleProps extends HTMLAttributes<HTMLDivElement> {
  tone?: CardTone;
}

function CardTitle({ tone = "surface", className = "", children, ...props }: CardTitleProps) {
  const color = tone === "dark" ? "text-mk-white" : "text-mk-fg";
  return (
    <div className={`mk-card-title leading-snug ${color} tracking-tight ${className}`} {...props}>
      {children}
    </div>
  );
}

type CardMetaProps = HTMLAttributes<HTMLDivElement>;

function CardMeta({ className = "", children, ...props }: CardMetaProps) {
  return (
    <div className={`mk-caption text-mk-fg-elevated ${className}`} {...props}>
      {children}
    </div>
  );
}

interface CardBodyProps extends HTMLAttributes<HTMLDivElement> {
  tone?: CardTone;
}

function CardBody({ tone = "surface", className = "", children, ...props }: CardBodyProps) {
  const color = tone === "dark" ? "text-mk-white/70" : "text-mk-fg-muted";
  return (
    <div className={`mk-body-sm ${color} leading-relaxed ${className}`} {...props}>
      {children}
    </div>
  );
}

type CardFooterProps = HTMLAttributes<HTMLDivElement>;

function CardFooter({ className = "", children, ...props }: CardFooterProps) {
  return (
    <div className={`flex items-center justify-between gap-2 ${className}`} {...props}>
      {children}
    </div>
  );
}

export { Card, CardHeader, CardIcon, CardTitle, CardMeta, CardBody, CardFooter };
export type { CardProps, CardTone, CardSurfaceVariant, CardSurfaceColor };

"use client";

import { InputHTMLAttributes, forwardRef, ReactNode } from "react";

type InputVariant = "default" | "search" | "muted";

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: ReactNode;
  helpText?: string;
  error?: string;
  variant?: InputVariant;
  /** variant="search" only — fill the pill with the Tabs tray color instead of the card surface, so a search bar sitting next to Tabs matches them. */
  tray?: boolean;
  /** variant="search" only — 36px tall (matches Button sm) instead of the default 40px (Button md). */
  compact?: boolean;
  /** variant="search" only — no surface, no border and no focus ring: just the icon and the text, for a search that sits inside an already-styled row (e.g. a table toolbar). */
  bare?: boolean;
  /** Icon shown at the start of the field (e.g. a search glyph). */
  icon?: ReactNode;
  /** Trailing content inside the field — a clear button, a ⌘K hint, etc.
   * Only rendered for variant="search", which owns the whole pill as one
   * focus target instead of the bare `<input>` owning its own ring. */
  suffix?: ReactNode;
}

// Split so an error state can swap just the border color without losing
// the variant's own radius/background (both live in the same "border-*"
// utility group, so mixing them in one string left the winner to
// Tailwind's arbitrary class order instead of this component's intent).
// Radius/border match Select's chrome (rounded-md + border-mk-ink-200) —
// Input and Select are the two most common form controls sitting side by
// side in the same forms, so they read as one family instead of two.
// Search stays the exception: fully rounded (rounded-pill), the one field
// shape that's deliberately distinct from the rest of the form family.
const variantShapeClasses: Record<InputVariant, string> = {
  default: "bg-white rounded-md",
  search: "bg-transparent rounded-pill",
  // Filled well look used in drawers/forms (e.g. registration, OTP) — keeps
  // its own fill, only the radius follows the shared Input/Select shape.
  muted: "bg-mk-ink-50 rounded-md",
};

// search isn't read from here — its own early-return branch below sets its
// border directly (border-transparent at rest) — kept for type completeness.
const variantBorderClasses: Record<InputVariant, string> = {
  default: "border-mk-ink-200",
  search: "border-transparent",
  muted: "border-mk-ink-100",
};

const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ label, helpText, error, variant = "default", tray, compact, bare, icon, suffix, className = "", id, dir, ...props }, ref) => {
    const inputId = id ?? (typeof label === "string" ? label.toLowerCase().replace(/\s+/g, "-") : undefined);

    // Search fields put the pill itself (icon + input + suffix) behind one
    // focus-within ring — previously the bare <input> carried its own
    // focus:border/shadow, which (since it has no border/bg of its own)
    // rendered as a small ring hugging just the text caret area instead of
    // the whole search bar the user actually sees as "the field".
    if (variant === "search") {
      return (
        <div className="flex flex-col gap-1">
          {label && (
            <label htmlFor={inputId} className="mk-label-muted mk-field-label">
              {label}
            </label>
          )}
          <div
            className={`
              flex items-center gap-3 ${compact ? "h-9" : "h-10"} px-3 rounded-pill ${bare ? "bg-transparent" : tray ? "mk-view-toggle--reversed" : "mk-surface"} text-mk-ink-500
              border border-transparent has-[:disabled]:opacity-50 has-[:disabled]:cursor-not-allowed
              transition-[border-color,box-shadow] duration-base ease-standard
              ${bare ? "" : "focus-within:border-mk-blue-500 focus-within:shadow-[var(--shadow-focus)]"}
              ${className}
            `}
          >
            {icon && <span className="shrink-0 flex items-center">{icon}</span>}
            <input
              ref={ref}
              id={inputId}
              className="flex-1 min-w-0 bg-transparent border-0 outline-none mk-body-sm text-mk-ink-900 placeholder:text-mk-ink-400 font-[family-name:var(--font-body)]"
              {...props}
            />
            {suffix}
          </div>
          {error && <p className="mk-caption text-mk-danger">{error}</p>}
          {helpText && !error && <p className="mk-caption text-mk-fg-elevated">{helpText}</p>}
        </div>
      );
    }

    const field = (
      <input
        ref={ref}
        id={inputId}
        dir={dir}
        className={`
          font-[family-name:var(--font-body)] mk-body-sm h-10 px-3
          border text-mk-fg w-full
          placeholder:text-mk-ink-400
          transition-[border-color,box-shadow] duration-base ease-standard
          focus:outline-none focus:border-mk-blue-500 focus:shadow-[var(--shadow-focus)]
          disabled:opacity-50 disabled:cursor-not-allowed
          ${variantShapeClasses[variant]}
          ${error ? "border-mk-danger" : variantBorderClasses[variant]}
          ${icon ? "ps-11" : ""}
          ${suffix ? "pe-11" : ""}
          ${className}
        `}
        {...props}
      />
    );

    return (
      <div className="flex flex-col gap-1">
        {label && (
          <label htmlFor={inputId} className="mk-label-muted mk-field-label">
            {label}
          </label>
        )}
        {icon || suffix ? (
          <div className="relative flex items-center" dir={dir}>
            {icon && <span className="absolute start-4 text-mk-ink-400 pointer-events-none flex items-center">{icon}</span>}
            {field}
            {suffix && <span className="absolute end-4 flex items-center">{suffix}</span>}
          </div>
        ) : (
          field
        )}
        {error && <p className="mk-caption text-mk-danger">{error}</p>}
        {helpText && !error && <p className="mk-caption text-mk-fg-elevated">{helpText}</p>}
      </div>
    );
  }
);

Input.displayName = "Input";
export { Input };
export type { InputProps, InputVariant };

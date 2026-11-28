"use client";

import type { ReactNode } from "react";
import { Checkbox } from "./Checkbox";

type CheckboxRowVariant = "surface" | "outline" | "muted";

interface CheckboxRowProps {
  checked: boolean;
  onChange?: (checked: boolean) => void;
  /** The option's name (first line). */
  label: ReactNode;
  /** Supporting text under the label. */
  description?: ReactNode;
  /** Sits at the end of the row — a price, a badge. */
  trailing?: ReactNode;
  /**
   * - "surface" — the elevated white card surface (booking add-ons).
   * - "outline" — transparent with a hairline border (lists inside a panel).
   * - "muted"   — the soft ink-50 fill (inside a card already on white).
   */
  variant?: CheckboxRowVariant;
  disabled?: boolean;
  className?: string;
}

const VARIANT: Record<CheckboxRowVariant, string> = {
  surface: "mk-surface",
  outline: "border border-mk-ink-100",
  muted: "bg-mk-ink-50",
};

/** A selectable option row: the whole row ticks (the checkbox in it is display-only), 12px padding, 12px radius (rounded-md).
 *  The one pattern for "pick from a list with a price / note" — booking add-ons, imported branches, permission lists. */
function CheckboxRow({
  checked,
  onChange,
  label,
  description,
  trailing,
  variant = "surface",
  disabled,
  className = "",
}: CheckboxRowProps) {
  const toggle = () => !disabled && onChange?.(!checked);
  return (
    <div
      role="checkbox"
      aria-checked={checked}
      aria-disabled={disabled || undefined}
      tabIndex={disabled ? -1 : 0}
      onClick={toggle}
      onKeyDown={(e) => {
        if (e.key === " " || e.key === "Enter") {
          e.preventDefault();
          toggle();
        }
      }}
      className={`flex w-full items-center gap-3 rounded-md p-3 transition-colors duration-base ease-standard focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mk-blue-500/50 ${
        disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer"
      } ${VARIANT[variant]} ${className}`}
    >
      <Checkbox readOnly checked={checked} disabled={disabled} aria-label={typeof label === "string" ? label : undefined} />
      <span className="mk-body-sm flex min-w-0 flex-1 flex-col gap-1">
        <span className="font-medium text-mk-ink-900">{label}</span>
        {description && <span className="mk-caption text-mk-ink-500">{description}</span>}
      </span>
      {trailing && <span className="mk-body-sm shrink-0 text-mk-ink-600">{trailing}</span>}
    </div>
  );
}

export { CheckboxRow };
export type { CheckboxRowProps, CheckboxRowVariant };

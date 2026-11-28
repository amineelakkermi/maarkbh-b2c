"use client";

import { useState, forwardRef, InputHTMLAttributes, ReactNode } from "react";
import { Check, AlertTriangle } from "lucide-react";

interface CheckboxProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "type" | "size" | "onChange"
> {
  label?: ReactNode;
  /** Supporting text rendered below the label — switches the layout to
   * top-aligned so the control lines up with the title, not the block. */
  description?: ReactNode;
  checked?: boolean;
  defaultChecked?: boolean;
  onChange?: (checked: boolean) => void;
  /** Display-only: same look as a normal checkbox but not focusable or clickable (the parent row owns the interaction, or it just reflects a state). */
  readOnly?: boolean;
  /** Error state — red box with a warning glyph (e.g. a value that doesn't match the expected one). */
  error?: boolean;
}

const Checkbox = forwardRef<HTMLInputElement, CheckboxProps>(
  (
    {
      label,
      description,
      checked,
      defaultChecked = false,
      onChange,
      disabled,
      readOnly,
      error,
      className = "",
      id,
      ...props
    },
    ref,
  ) => {
    const [internalChecked, setInternalChecked] = useState(defaultChecked);
    const isChecked = checked !== undefined ? checked : internalChecked;
    const checkboxId =
      id ??
      (typeof label === "string"
        ? label.toLowerCase().replace(/\s+/g, "-")
        : undefined);

    function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
      if (checked === undefined) setInternalChecked(e.target.checked);
      onChange?.(e.target.checked);
    }

    return (
      <label
        htmlFor={checkboxId}
        className={`inline-flex gap-2 mk-body-sm text-mk-fg select-none ${description ? "items-start" : "items-center"} ${disabled ? "opacity-50 cursor-not-allowed" : readOnly ? "pointer-events-none" : "cursor-pointer"} ${className}`}
      >
        <span
          className={`relative inline-flex w-[18px] h-[18px] shrink-0 ${description ? "mt-0.5" : ""}`}
        >
          <input
            ref={ref}
            type="checkbox"
            id={checkboxId}
            checked={isChecked}
            onChange={handleChange}
            disabled={disabled}
            tabIndex={readOnly ? -1 : undefined}
            aria-readonly={readOnly || undefined}
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer disabled:cursor-not-allowed peer"
            {...props}
          />
          <span
            className={`w-full h-full rounded-xs border flex items-center justify-center shrink-0 transition-colors duration-base ease-standard
            peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-mk-blue-500/50
            ${error ? "bg-mk-danger border-mk-danger" : isChecked ? "bg-mk-blue-500 border-mk-blue-500" : "bg-white border-mk-ink-300"}`}
          >
            {error ? (
              <AlertTriangle size={11} className="text-white" strokeWidth={3} />
            ) : (
              isChecked && (
                <Check
                  size={13}
                  className="text-mk-fg-on-brand"
                  strokeWidth={3}
                />
              )
            )}
          </span>
        </span>
        {(label || description) && (
          <span className="flex min-w-0 flex-1 flex-col gap-1">
            {label && <span className="mk-label text-mk-fg">{label}</span>}
            {description && (
              <span className="mk-caption text-mk-fg-elevated">{description}</span>
            )}
          </span>
        )}
      </label>
    );
  },
);

Checkbox.displayName = "Checkbox";
export { Checkbox };
export type { CheckboxProps };

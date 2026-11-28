"use client";

import { useState } from "react";

type ToggleSize = "sm" | "md";
type ToggleVariant = "switch" | "button";

interface ToggleProps {
  label?: string;
  size?: ToggleSize;
  defaultChecked?: boolean;
  checked?: boolean;
  onChange?: (checked: boolean) => void;
  disabled?: boolean;
  variant?: ToggleVariant;
  onLabel?: string;
  offLabel?: string;
  className?: string;
}

const TRACK_SIZE: Record<ToggleSize, string> = {
  sm: "w-7 h-4",
  md: "w-9 h-5",
};

const THUMB_SIZE: Record<ToggleSize, string> = {
  sm: "w-3 h-3",
  md: "w-4 h-4",
};

const THUMB_OFFSET: Record<ToggleSize, string> = {
  sm: "left-[13px]",
  md: "left-[18px]",
};

function Toggle({
  label,
  size = "md",
  defaultChecked = false,
  checked,
  onChange,
  disabled = false,
  variant = "switch",
  onLabel = "ON",
  offLabel = "OFF",
  className = "",
}: ToggleProps) {
  const [internalChecked, setInternalChecked] = useState(defaultChecked);
  const isOn = checked !== undefined ? checked : internalChecked;

  function handleClick() {
    if (disabled) return;
    const next = !isOn;
    setInternalChecked(next);
    onChange?.(next);
  }

  function handleSelect(next: boolean) {
    if (disabled || next === isOn) return;
    setInternalChecked(next);
    onChange?.(next);
  }

  if (variant === "button") {
    const isSm = size === "sm";
    return (
      <div className={`inline-flex items-center gap-2 ${disabled ? "opacity-50 cursor-not-allowed" : ""} ${className}`}>
        {label && <span className="mk-body-sm text-mk-ink-900">{label}</span>}
        <div
          role="group"
          aria-label={label || "Toggle"}
          className={`
            inline-flex items-center p-0.5 rounded-pill shrink-0 select-none
            bg-mk-ink-100 dark:bg-mk-ink-800 border border-mk-ink-200/80 dark:border-mk-ink-700
            shadow-2xs
          `}
        >
          <button
            type="button"
            disabled={disabled}
            onClick={() => handleSelect(true)}
            className={`
              rounded-pill font-bold tracking-wider transition-all duration-150 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mk-blue-500/50
              ${isSm ? "px-2 py-0.5 text-[10px]" : "px-3 py-1 text-[11px]"}
              ${isOn
                ? "bg-mk-blue-600 dark:bg-mk-blue-500 text-mk-fg-on-brand shadow-xs"
                : "text-mk-ink-400 hover:text-mk-ink-700 dark:text-mk-ink-400 dark:hover:text-mk-ink-200 bg-transparent"
              }
            `}
          >
            {onLabel}
          </button>
          <button
            type="button"
            disabled={disabled}
            onClick={() => handleSelect(false)}
            className={`
              rounded-pill font-bold tracking-wider transition-all duration-150 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mk-blue-500/50
              ${isSm ? "px-2 py-0.5 text-[10px]" : "px-3 py-1 text-[11px]"}
              ${!isOn
                ? "bg-white dark:bg-mk-ink-700 text-mk-ink-900 dark:text-mk-ink-100 shadow-xs border border-mk-ink-200/60 dark:border-mk-ink-600/60"
                : "text-mk-ink-400 hover:text-mk-ink-700 dark:text-mk-ink-400 dark:hover:text-mk-ink-200 bg-transparent"
              }
            `}
          >
            {offLabel}
          </button>
        </div>
      </div>
    );
  }

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isOn}
      disabled={disabled}
      onClick={handleClick}
      className={`
        inline-flex items-center gap-2 mk-body-sm text-mk-fg cursor-pointer rounded-sm
        focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mk-blue-500/50
        ${disabled ? "opacity-50 cursor-not-allowed" : ""}
        ${className}
      `}
    >
      <span
        className={`
          relative rounded-pill border transition-colors duration-base ease-standard shrink-0
          ${TRACK_SIZE[size]}
          ${isOn ? "bg-mk-blue-500 border-mk-blue-500" : "bg-mk-ink-300 border-mk-ink-200/60"}
        `}
      >
        <span
          className={`
            absolute top-1/2 -translate-y-1/2 rounded-full bg-white
            shadow-thumb
            transition-[left] duration-base ease-standard
            ${THUMB_SIZE[size]}
            ${isOn ? THUMB_OFFSET[size] : "left-0.5"}
          `}
        />
      </span>
      {label && <span>{label}</span>}
    </button>
  );
}

function ToggleButton(props: Omit<ToggleProps, "variant">) {
  return <Toggle variant="button" {...props} />;
}

export { Toggle, ToggleButton };
export type { ToggleProps, ToggleSize, ToggleVariant };

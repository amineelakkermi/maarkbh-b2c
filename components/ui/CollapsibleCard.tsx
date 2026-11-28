"use client";

import { useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";

type CollapsibleCardTone = "surface" | "blue" | "flat";

interface CollapsibleCardProps {
  title: ReactNode;
  action?: ReactNode;
  /** Uncontrolled initial state — ignored once `open` is passed. */
  defaultOpen?: boolean;
  /** Controlled open state, e.g. a parent tracking "only one row expanded
   * at a time". Pass together with `onToggle`. */
  open?: boolean;
  onToggle?: (open: boolean) => void;
  tone?: CollapsibleCardTone;
  compact?: boolean;
  /** CSS max-height of the expanded body — keep this close to the real
   * content height so the collapse/expand transition doesn't look like an
   * abrupt snap (the transition interpolates against this value, not the
   * content's actual height). */
  maxHeight?: string;
  className?: string;
  children: ReactNode;
}

function CollapsibleCard({
  title, action, defaultOpen = true, open: openProp, onToggle, tone = "surface", compact = false, maxHeight = "6000px", className = "", children,
}: CollapsibleCardProps) {
  const [internalOpen, setInternalOpen] = useState(defaultOpen);
  const open = openProp !== undefined ? openProp : internalOpen;
  const blue = tone === "blue";

  function handleToggle() {
    const next = !open;
    if (openProp === undefined) setInternalOpen(next);
    onToggle?.(next);
  }

  // "flat" only takes a surface color while expanded — matching the page
  // canvas (--color-mk-bg) rather than a raised card tone, with the border
  // keyed off the same token so it disappears into the fill instead of
  // standing out. Collapsed rows stay borderless-but-outlined and never
  // pick up a hover tint.
  const toneClass =
    tone === "blue" ? "bg-mk-blue-50 shadow-[var(--shadow-card)]"
      : tone === "flat" ? `border ${open ? "bg-mk-bg border-mk-bg" : "bg-transparent border-mk-border"}`
        : "mk-surface";
  const padX = compact ? "px-3" : "px-4";
  const padTop = compact ? "px-3 py-2.5" : "p-4";
  const padBottom = compact ? "pb-3" : "pb-4";

  return (
    <div className={`rounded-md overflow-hidden transition-colors duration-200 ${toneClass} ${className}`}>
      <div
        role="button"
        tabIndex={0}
        onClick={handleToggle}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); handleToggle(); } }}
        className={`flex items-center gap-3 ${padTop} cursor-pointer select-none`}
      >
        <ChevronDown size={compact ? 14 : 16} className={`shrink-0 transition-transform duration-300 ${open ? "rotate-180" : ""} ${blue ? "text-mk-blue-400" : "text-mk-ink-400"}`} />
        <div className={`flex-1 ${compact ? "mk-label" : "mk-card-title"} ${blue ? "text-mk-blue-700" : "text-mk-ink-900"}`}>{title}</div>
        {action && (
          <div onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
            {action}
          </div>
        )}
      </div>
      <div
        className="transition-all duration-300 ease-in-out overflow-hidden"
        style={{ maxHeight: open ? maxHeight : "0px", opacity: open ? 1 : 0 }}
      >
        <div className={`${padX} ${padBottom}`}>{children}</div>
      </div>
    </div>
  );
}

export { CollapsibleCard };
export type { CollapsibleCardProps, CollapsibleCardTone };

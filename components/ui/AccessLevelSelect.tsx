"use client";

import { useState, useRef, useEffect } from "react";
import { ChevronDown, Check, ShieldCheck, Pencil, SlidersHorizontal, Eye, Lock, type LucideIcon } from "lucide-react";
import { PERMISSION_LEVELS, permissionLevelLabel, type PermissionLevel } from "@/lib/data";
import { useDropdownPlacement } from "./useDropdownPlacement";
import { announceDropdownOpen, useDropdownCoordinator } from "./useDropdownCoordinator";
import { DropdownPortal } from "./DropdownPortal";

// One glyph + resting tint per level — read the pill's color/icon before
// even reading its text, and "No Access" reads as visually different (red)
// rather than just sorting last under a divider.
const LEVEL_STYLE: Record<PermissionLevel, { Icon: LucideIcon; textClass: string }> = {
  full: { Icon: ShieldCheck, textClass: "text-mk-blue-600" },
  editor: { Icon: Pencil, textClass: "text-mk-violet-600" },
  limited: { Icon: SlidersHorizontal, textClass: "text-mk-warning-700" },
  viewer: { Icon: Eye, textClass: "text-mk-ink-600" },
  "no-access": { Icon: Lock, textClass: "text-mk-danger" },
};

interface AccessLevelSelectProps {
  value: PermissionLevel;
  onChange: (level: PermissionLevel) => void;
  ar?: boolean;
  disabled?: boolean;
  className?: string;
  /** Announces which row this picker belongs to — the visible label alone
   * ("Full Control ⌄") doesn't say *of what* to a screen reader when the
   * row title sits in a separate element next to it. */
  "aria-label"?: string;
}

/** Pill-style access-level picker for permission rows — "Full Control /
 * Editor / Limited / Viewer" read as one tier of choices, "No Access" is
 * set apart below a divider since picking it is a step down out of that
 * ladder rather than another rung on it. */
export function AccessLevelSelect({ value, onChange, ar = false, disabled, className = "", "aria-label": ariaLabel }: AccessLevelSelectProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const { style: panelStyle } = useDropdownPlacement(open, rootRef, panelRef, "end");
  const instanceId = useDropdownCoordinator(open, () => setOpen(false));

  useEffect(() => {
    if (!open) return;
    function handlePointerDown(e: MouseEvent) {
      // The panel is portaled to document.body (see DropdownPortal), so
      // it's no longer a DOM descendant of rootRef — without also
      // excluding panelRef here, every click inside the open panel would
      // register as "outside" and close it before the option's own click
      // handler can run.
      const target = e.target as Node;
      if (rootRef.current?.contains(target) || panelRef.current?.contains(target)) return;
      setOpen(false);
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  const currentStyle = LEVEL_STYLE[value];

  return (
    <div className={`relative inline-block ${className}`} ref={rootRef}>
      <button
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        onClick={() => {
          const next = !open;
          setOpen(next);
          if (next) announceDropdownOpen(instanceId);
        }}
        className={`flex items-center gap-2 h-8 px-3 rounded-pill mk-label-muted border cursor-pointer whitespace-nowrap transition-colors duration-base ease-standard focus-visible:outline-none focus-visible:shadow-focus disabled:opacity-50 disabled:cursor-not-allowed ${open ? "border-mk-blue-500 text-mk-blue-700 bg-mk-blue-50" : `border-mk-ink-200 bg-transparent hover:bg-mk-ink-50 ${currentStyle.textClass}`}`}
      >
        <currentStyle.Icon size={13} aria-hidden className={open ? "text-mk-blue-700" : currentStyle.textClass} />
        {permissionLevelLabel(value, ar)}
        <ChevronDown size={13} aria-hidden className={`shrink-0 transition-transform duration-base ease-standard ${open ? "rotate-180" : ""}`} />
      </button>

      <DropdownPortal>
        <div
          ref={panelRef}
          role="listbox"
          aria-label={ariaLabel}
          style={panelStyle}
          className={`z-[250] w-[170px] rounded-lg mk-surface mk-shadow-menu overflow-hidden mk-menu-motion ${open ? "open" : ""}`}
        >
          <div className="py-1">
            {PERMISSION_LEVELS.map((level, i) => {
              const isSelected = level.value === value;
              const isLast = i === PERMISSION_LEVELS.length - 1;
              const style = LEVEL_STYLE[level.value];
              return (
                <div key={level.value}>
                  {isLast && <div className="my-1 border-t border-mk-ink-100" />}
                  <button
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => { onChange(level.value); setOpen(false); }}
                    className={`w-full flex items-center gap-2 px-3 py-2 text-start mk-body-sm cursor-pointer border-0 transition-colors duration-base ease-standard focus-visible:outline-none focus-visible:bg-mk-ink-50 ${isSelected ? "bg-mk-blue-50 text-mk-blue-700" : isLast ? "text-mk-danger hover:bg-mk-danger/6" : "bg-transparent text-mk-ink-900 hover:bg-mk-ink-50"}`}
                  >
                    <style.Icon size={13} aria-hidden className={`shrink-0 ${isSelected ? "text-mk-blue-700" : style.textClass}`} />
                    <span className="flex-1">{ar ? level.labelAr : level.labelEn}</span>
                    {isSelected && <Check size={13} aria-hidden className="shrink-0" />}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </DropdownPortal>
    </div>
  );
}

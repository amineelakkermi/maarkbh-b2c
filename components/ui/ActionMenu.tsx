"use client";

import { useState, useRef, useEffect, type ReactNode } from "react";
import { MoreVertical } from "lucide-react";
import { useDropdownPlacement } from "./useDropdownPlacement";
import { announceDropdownOpen, useDropdownCoordinator } from "./useDropdownCoordinator";
import { DropdownPortal } from "./DropdownPortal";

interface ActionMenuItem {
  key: string;
  label: ReactNode;
  icon?: ReactNode;
  onClick: () => void;
  /** "danger" for a destructive action (cancel, delete). */
  tone?: "default" | "danger";
  disabled?: boolean;
}

interface ActionMenuProps {
  items: ActionMenuItem[];
  /** The trigger's accessible name (e.g. "Actions"); the trigger itself is just the dots. */
  label: string;
  className?: string;
  /** Sizes of the round trigger (32px by default), e.g. "!h-10 !w-10" to sit level with 40px buttons. */
  triggerClassName?: string;
  "aria-label"?: string;
}

/** A row's secondary actions in one dropdown (preview, extend, cancel…), so a table row carries a single control (three vertical dots in a round button) instead of a string of buttons. Same panel as the other dropdowns (portaled, flips above near the bottom, closes on outside click / Esc). */
export function ActionMenu({ items, label, className = "", triggerClassName = "", "aria-label": ariaLabel }: ActionMenuProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const { style: panelStyle } = useDropdownPlacement(open, rootRef, panelRef, "end");
  const instanceId = useDropdownCoordinator(open, () => setOpen(false));

  useEffect(() => {
    if (!open) return;
    function onDown(e: MouseEvent) {
      const t = e.target as Node;
      if (rootRef.current?.contains(t) || panelRef.current?.contains(t)) return;
      setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (items.length === 0) return null;

  return (
    <div className={`relative inline-block ${className}`} ref={rootRef}>
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={ariaLabel ?? label}
        title={label}
        onClick={() => {
          const next = !open;
          setOpen(next);
          if (next) announceDropdownOpen(instanceId);
        }}
        className={`flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border-0 ${triggerClassName} text-mk-ink-600 transition-colors duration-base ease-standard focus-visible:outline-none focus-visible:shadow-focus ${open ? "bg-mk-ink-100 text-mk-ink-900" : "bg-mk-ink-50 hover:bg-mk-ink-100"}`}
      >
        <MoreVertical size={16} aria-hidden />
      </button>

      <DropdownPortal>
        <div
          ref={panelRef}
          role="menu"
          style={panelStyle}
          className={`z-[250] w-max min-w-40 max-w-[calc(100vw-1rem)] overflow-hidden rounded-lg mk-surface mk-shadow-menu mk-menu-motion ${open ? "open" : ""}`}
        >
          <div className="py-1">
            {items.map((it) => (
              <button
                key={it.key}
                type="button"
                role="menuitem"
                disabled={it.disabled}
                onClick={() => {
                  setOpen(false);
                  it.onClick();
                }}
                className={`mk-label-muted flex w-full cursor-pointer items-center gap-3 border-0 px-4 py-[9px] text-start transition-colors duration-base ease-standard focus-visible:bg-mk-ink-50 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50 ${it.tone === "danger" ? "bg-transparent text-mk-danger hover:bg-mk-danger/6" : "bg-transparent text-mk-ink-800 hover:bg-mk-ink-50"}`}
              >
                {it.icon && <span className="shrink-0 text-mk-ink-500 [&_svg]:size-4">{it.icon}</span>}
                <span className="flex-1">{it.label}</span>
              </button>
            ))}
          </div>
        </div>
      </DropdownPortal>
    </div>
  );
}

export type { ActionMenuItem, ActionMenuProps };

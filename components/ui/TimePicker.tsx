"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Clock } from "lucide-react";
import { TimeRow } from "./DateTimePicker";
import { useDropdownPlacement } from "./useDropdownPlacement";
import { DropdownPortal } from "./DropdownPortal";
import { pad } from "./dateGridUtils";

const T = (en: string, ar: string, isAr: boolean) => (isAr ? ar : en);

const variantClasses = {
  default: "bg-white border-mk-ink-200",
  muted: "bg-mk-ink-50 border-mk-ink-100",
} as const;

/** "HH:mm" as 12h text: "8:00 AM" / "8:00 ص". */
function format(value: string, ar: boolean) {
  const m = /^(\d{2}):(\d{2})/.exec(value);
  if (!m) return "";
  const h = Number(m[1]);
  return `${h % 12 || 12}:${m[2]} ${h < 12 ? T("AM", "ص", ar) : T("PM", "م", ar)}`;
}

/** A time-of-day field with the same dropdown as the booking date pickers (hour and minute steppers, morning / evening toggle; wheels on phones),
 *  in place of the browser's own time input. `value` and `onChange` use "HH:mm". */
export function TimePicker({
  value,
  onChange,
  ar,
  label,
  placeholder,
  variant = "default",
  className = "",
  id,
  "aria-label": ariaLabel,
}: {
  value: string;
  onChange: (v: string) => void;
  ar: boolean;
  label?: ReactNode;
  placeholder?: string;
  variant?: keyof typeof variantClasses;
  className?: string;
  id?: string;
  "aria-label"?: string;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const { style } = useDropdownPlacement(open, rootRef, panelRef);
  const m = /^(\d{2}):(\d{2})/.exec(value);
  const h = m ? Number(m[1]) : 8;
  const min = m ? Number(m[2]) : 0;

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (rootRef.current?.contains(t) || panelRef.current?.contains(t)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="flex flex-col gap-1">
      {label && (
        <label htmlFor={id} className="mk-label-muted mk-field-label">
          {label}
        </label>
      )}
      <div className="relative" ref={rootRef}>
        <button
          type="button"
          id={id}
          aria-label={ariaLabel}
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
          className={`font-body mk-body-sm flex h-10 w-full cursor-pointer items-center gap-2 rounded-md border px-3 text-start text-mk-fg transition-[border-color,box-shadow,background-color] duration-base ease-standard focus:border-mk-blue-500 focus:shadow-focus focus:outline-none ${variantClasses[variant]} ${open ? "border-mk-blue-500 shadow-focus" : ""} ${className}`}
        >
          <Clock size={14} className="shrink-0 text-mk-blue-500" aria-hidden="true" />
          <span className={`flex-1 truncate ${value ? "text-mk-ink-900" : "text-mk-ink-400"}`}>
            {value ? <bdi dir="ltr">{format(value, ar)}</bdi> : (placeholder ?? T("Select time", "اختر الوقت", ar))}
          </span>
        </button>
      </div>
      <DropdownPortal>
        {/* Phones: a bottom sheet over a dimmed page, like the date pickers. */}
        <div aria-hidden="true" className={`fixed inset-0 z-[249] bg-black/40 transition-opacity duration-base ease-standard md:hidden ${open ? "opacity-100" : "pointer-events-none opacity-0"}`} />
        <div
          ref={panelRef}
          style={style}
          className={`z-[250] w-[320px] mk-glass-strong mk-pop-glass rounded-xl p-1 mk-menu-motion max-md:!bottom-[max(2rem,env(safe-area-inset-bottom))] max-md:!top-auto max-md:!w-auto ${open ? "open" : ""}`}
        >
          <div className="px-3 py-2">
            <TimeRow bare ar={ar} h={h} min={min} onChange={(n) => onChange(`${pad(n.h ?? h)}:${pad(n.min ?? min)}`)} />
          </div>
        </div>
      </DropdownPortal>
    </div>
  );
}

"use client";

import { useState, useRef, useEffect } from "react";
import { Calendar, ChevronRight, ChevronLeft } from "lucide-react";
import { Button } from "./Button";
import { useDropdownPlacement } from "./useDropdownPlacement";
import { DropdownPortal } from "./DropdownPortal";
import { YearGrid } from "./YearGrid";
import { MONTHS_EN, MONTHS_AR, WEEKDAYS_EN, WEEKDAYS_AR, WEEKEND_INDEXES, pad, buildMonthCells, goMonth } from "./dateGridUtils";

const T = (en: string, ar: string, isAr: boolean) => (isAr ? ar : en);

const MONTHS_SHORT_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTHS_SHORT_AR = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];

function formatShort(value: string, ar: boolean) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!m) return "";
  const months = ar ? MONTHS_SHORT_AR : MONTHS_SHORT_EN;
  return ar ? `${Number(m[3])} ${months[Number(m[2]) - 1]}` : `${months[Number(m[2]) - 1]} ${Number(m[3])}`;
}

function parseISO(value: string) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  return m ? { y: Number(m[1]), m: Number(m[2]), d: Number(m[3]) } : null;
}

export interface DateRangePickerProps {
  ar: boolean;
  from: string;
  to: string;
  onChange: (from: string, to: string) => void;
}

/** Date-range trigger — same outline pill as the other toolbar buttons.
 * Opens two calendars side by side (current + next month), sharing one
 * range selection: first click anywhere sets the start, second click sets
 * the end (swapping if picked before the start), with the days between —
 * across both calendars — highlighted as one connected range. Originally
 * hand-rolled inside the Bookings screen; promoted here so every list
 * screen with a date-range filter shares the exact same picker instead of
 * each re-implementing it. */
export function DateRangePicker({ ar, from, to, onChange }: DateRangePickerProps) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"days" | "years">("days");
  const [hoverDay, setHoverDay] = useState<string | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const { style: panelStyle } = useDropdownPlacement(open, rootRef, panelRef);
  const today = new Date();
  const parsedFrom = parseISO(from);
  const [viewY, setViewY] = useState(parsedFrom?.y ?? today.getFullYear());
  const [viewM, setViewM] = useState(parsedFrom?.m ?? today.getMonth() + 1);

  useEffect(() => {
    if (!open) return;
    function handlePointerDown(e: MouseEvent) {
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

  const monthNames = ar ? MONTHS_AR : MONTHS_EN;
  const weekdays = ar ? WEEKDAYS_AR : WEEKDAYS_EN;
  const PrevIcon = ar ? ChevronRight : ChevronLeft;
  const NextIcon = ar ? ChevronLeft : ChevronRight;
  const nextMonth = goMonth(viewY, viewM, 1);

  function nav(delta: number) {
    const n = goMonth(viewY, viewM, delta);
    setViewY(n.y);
    setViewM(n.m);
  }

  function iso(c: { y: number; m: number; d: number }) {
    return `${c.y}-${pad(c.m)}-${pad(c.d)}`;
  }

  function pick(d: string) {
    if (!from || (from && to)) {
      onChange(d, "");
    } else {
      if (d < from) onChange(d, from);
      else onChange(from, d);
      setOpen(false);
    }
  }

  const rangeEnd = to || hoverDay;
  const [lo, hi] = rangeEnd && from ? (from < rangeEnd ? [from, rangeEnd] : [rangeEnd, from]) : [from, from];
  const label = from && to ? `${formatShort(from, ar)} – ${formatShort(to, ar)}`
    : from ? `${formatShort(from, ar)} – …`
      : T("Select dates", "اختر التواريخ", ar);

  function renderMonth(y: number, m: number) {
    const cells = buildMonthCells(y, m);
    return (
      <div className="flex-1">
        <button
          type="button"
          onClick={() => setMode("years")}
          className="w-full mk-label text-mk-ink-900 text-center mb-3 cursor-pointer border-0 bg-transparent hover:text-mk-blue-600 transition-colors duration-base ease-standard py-1 rounded-md hover:bg-mk-ink-50"
        >
          {monthNames[m - 1]} {y}
        </button>
        <div className="grid grid-cols-7 mb-2">
          {weekdays.map((w, i) => (
            <span key={w} className={`mk-overline text-center py-1 ${WEEKEND_INDEXES.includes(i) ? "text-mk-ink-500" : "text-mk-ink-400"}`}>{w}</span>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-y-1">
          {cells.map((c, i) => {
            const d = iso(c);
            const isStart = d === from;
            const isEnd = d === to;
            const isEdge = isStart || isEnd;
            const inRange = !!lo && !!hi && lo !== hi && d > lo && d < hi;
            const isRowStart = i % 7 === 0;
            const isRowEnd = i % 7 === 6;
            const isToday = today.getFullYear() === c.y && today.getMonth() + 1 === c.m && today.getDate() === c.d;
            return (
              <div
                key={`${d}-${i}`}
                className="relative"
                style={{
                  background: (inRange || isEdge) && lo !== hi ? "var(--color-mk-blue-surface)" : undefined,
                  borderStartStartRadius: isRowStart || d === lo ? 9999 : 0,
                  borderEndStartRadius: isRowStart || d === lo ? 9999 : 0,
                  borderStartEndRadius: isRowEnd || d === hi ? 9999 : 0,
                  borderEndEndRadius: isRowEnd || d === hi ? 9999 : 0,
                }}
                onMouseEnter={() => { if (from && !to) setHoverDay(d); }}
              >
                <button
                  type="button"
                  onClick={() => pick(d)}
                  className={`
                    h-8 w-8 mx-auto flex items-center justify-center rounded-full mk-body-sm cursor-pointer border-0 relative z-10
                    transition-colors duration-base ease-standard
                    ${isEdge ? "bg-mk-blue-500 text-white" : "bg-transparent hover:bg-mk-ink-50"}
                    ${!isEdge && !c.inMonth ? "text-mk-ink-300" : ""}
                    ${!isEdge && c.inMonth && WEEKEND_INDEXES.includes(i % 7) ? "text-mk-ink-500" : ""}
                    ${!isEdge && c.inMonth && !WEEKEND_INDEXES.includes(i % 7) ? "text-mk-ink-900" : ""}
                    ${isToday && !isEdge ? "shadow-[inset_0_0_0_1px_var(--color-mk-blue-500)]" : ""}
                  `}
                >
                  {c.d}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="relative" ref={rootRef}>
      <Button
        variant="secondary"
        size="md"
        className="mk-surface"
        onClick={() => {
          if (!open) setMode("days");
          setOpen(o => !o);
        }}
      >
        <Calendar size={13} /> {label}
      </Button>
      <DropdownPortal>
        <div ref={panelRef} style={panelStyle} className={`z-[250] w-[560px] rounded-lg mk-surface mk-shadow-menu p-4 mk-menu-motion ${open ? "open" : ""}`}>
          {mode === "years" ? (
            <YearGrid
              viewY={viewY}
              ar={ar}
              selectedYear={parsedFrom?.y}
              currentYear={today.getFullYear()}
              onPageChange={setViewY}
              onPick={(y) => { setViewY(y); setMode("days"); }}
            />
          ) : (
            <>
              <div className="flex items-center justify-between mb-1">
                <button type="button" aria-label={T("Previous month", "الشهر السابق", ar)} onClick={() => nav(-1)} className="w-7 h-7 flex items-center justify-center rounded-full text-mk-ink-500 hover:bg-mk-ink-50 cursor-pointer border-0 bg-transparent transition-colors duration-base ease-standard">
                  <PrevIcon size={16} />
                </button>
                <button type="button" aria-label={T("Next month", "الشهر التالي", ar)} onClick={() => nav(1)} className="w-7 h-7 flex items-center justify-center rounded-full text-mk-ink-500 hover:bg-mk-ink-50 cursor-pointer border-0 bg-transparent transition-colors duration-base ease-standard">
                  <NextIcon size={16} />
                </button>
              </div>
              <div className="flex items-start gap-6" onMouseLeave={() => setHoverDay(null)}>
                {renderMonth(viewY, viewM)}
                {renderMonth(nextMonth.y, nextMonth.m)}
              </div>
            </>
          )}

          {from && mode === "days" && (
            <button
              type="button"
              onClick={() => onChange("", "")}
              className="mt-3 w-full text-center mk-caption text-mk-ink-500 hover:text-mk-danger cursor-pointer border-0 bg-transparent transition-colors duration-base ease-standard"
            >
              {T("Clear", "مسح", ar)}
            </button>
          )}
        </div>
      </DropdownPortal>
    </div>
  );
}

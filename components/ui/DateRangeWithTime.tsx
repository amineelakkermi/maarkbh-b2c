"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { MONTHS_EN, MONTHS_AR, WEEKDAYS_EN, WEEKDAYS_AR, WEEKEND_INDEXES, pad, buildMonthCells, goMonth } from "./dateGridUtils";
import { TimeRow, to12h } from "./DateTimePicker";
import { useDropdownPlacement } from "./useDropdownPlacement";
import { useDropdownCoordinator, announceDropdownOpen } from "./useDropdownCoordinator";
import { DropdownPortal } from "./DropdownPortal";
import { Button } from "./Button";

const T = (en: string, ar: string, isAr: boolean) => (isAr ? ar : en);

const key = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`;
const parseDay = (v: string) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
  return m ? { y: Number(m[1]), m: Number(m[2]), d: Number(m[3]) } : null;
};
const clock = (t: string) => {
  const m = /^(\d{2}):(\d{2})$/.exec(t);
  return m ? { h: Number(m[1]), min: Number(m[2]) } : { h: 10, min: 0 };
};
/** The default length of a rental: picking the first day also sets the return a week later (the customer can still move it). */
const DEFAULT_DAYS = 7;
const plusDays = (day: string, n: number) => {
  const d = new Date(`${day}T00:00:00`);
  d.setDate(d.getDate() + n);
  return key(d.getFullYear(), d.getMonth() + 1, d.getDate());
};
const dayCount = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00`) - Date.parse(`${from}T00:00:00`)) / 86_400_000);

export type DateRangeWithTimeValue = { start: string; end: string; startTime: string; endTime: string };

/** Like DateTimeRangePicker, but the pick-up and the return each have their own time of day. Pick the first day, then the last on the same
 *  calendar (the days between are shaded), then set the two times underneath. `min` ("YYYY-MM-DDTHH:mm") is the earliest moment a trip can
 *  start: earlier days cannot be picked, and on that day an earlier pick-up time is lifted to it. The return is always a later day, so its
 *  time needs no check against the pick-up time. */
export function DateRangeWithTime({
  start,
  end,
  startTime,
  endTime,
  onChange,
  ar,
  label,
  placeholder,
  icon,
  dense = false,
  min,
}: {
  start: string;
  end: string;
  startTime: string;
  endTime: string;
  onChange: (next: DateRangeWithTimeValue) => void;
  ar: boolean;
  label: ReactNode;
  placeholder?: string;
  icon?: ReactNode;
  dense?: boolean;
  min?: string;
}) {
  const [open, setOpen] = useState(false);
  // While picking: true once the first day is chosen and the return is awaited.
  const [awaitingEnd, setAwaitingEnd] = useState(false);
  const [hover, setHover] = useState("");
  const rootRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const { style: panelStyle } = useDropdownPlacement(open, rootRef, panelRef, "center");
  const instanceId = useDropdownCoordinator(open, () => setOpen(false));
  const now = new Date();
  const focus = parseDay(start) ?? { y: now.getFullYear(), m: now.getMonth() + 1, d: now.getDate() };
  const [view, setView] = useState({ y: focus.y, m: focus.m });
  const minDay = min?.slice(0, 10);
  const minClock = min?.slice(11, 16);
  const { h, min: minutes } = clock(startTime);
  const { h: eh, min: eminutes } = clock(endTime);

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

  const months = ar ? MONTHS_AR : MONTHS_EN;
  const weekdays = ar ? WEEKDAYS_AR : WEEKDAYS_EN;
    const PrevIcon = ar ? ChevronRight : ChevronLeft;
  const NextIcon = ar ? ChevronLeft : ChevronRight;

  /** The time, lifted to the earliest allowed one when the first day is the earliest day. */
  const timeFor = (startDay: string, t: string) => (minDay && minClock && startDay === minDay && t < minClock ? minClock : t);

  function pick(day: string) {
    if (!awaitingEnd || !start || day <= start) {
      // First click (or one on/before the current start): a new start, with the return a week later until another day is picked.
      onChange({ start: day, end: plusDays(day, DEFAULT_DAYS), startTime: timeFor(day, startTime || "10:00"), endTime: endTime || startTime || "10:00" });
      setAwaitingEnd(true);
      return;
    }
    onChange({ start, end: day, startTime, endTime });
    setAwaitingEnd(false);
  }

  function changeStartTime(next: { h?: number; min?: number }) {
    const t = `${pad(next.h ?? h)}:${pad(next.min ?? minutes)}`;
    onChange({ start, end, startTime: start ? timeFor(start, t) : t, endTime });
  }
  function changeEndTime(next: { h?: number; min?: number }) {
    onChange({ start, end, startTime, endTime: `${pad(next.h ?? eh)}:${pad(next.min ?? eminutes)}` });
  }

  const shown = (v: string) => {
    const p = parseDay(v);
    return p ? `${pad(p.d)}/${pad(p.m)}/${p.y}` : "";
  };
  const { h12, period } = to12h(h);
  const clockText = `${pad(h12)}:${pad(minutes)} ${period}`;
  const { h12: eh12, period: eperiod } = to12h(eh);
  const endClockText = `${pad(eh12)}:${pad(eminutes)} ${eperiod}`;
  const days = start && end && !awaitingEnd ? dayCount(start, end) : 0;
  // The length of the trip, shown in the field itself.
  const fieldDays = start && end ? dayCount(start, end) : 0;
  // While the return is awaited, an end the page filled in by default is not shown as chosen: only the hovered day previews the range.
  const shownEnd = awaitingEnd ? "" : end;
  const rangeEnd = shownEnd || (awaitingEnd && hover > start ? hover : "");

  return (
    <div className="group relative" ref={rootRef}>
      {icon && (
        <span className={`pointer-events-none absolute ${dense ? "start-4" : "start-5"} top-1/2 z-10 -translate-y-1/2 transition-colors duration-base ease-standard group-hover:text-mk-blue-500 ${open ? "text-mk-blue-500" : "text-mk-ink-400"}`}>
          {icon}
        </span>
      )}
      <span className={`max-md:hidden pointer-events-none absolute ${dense ? "top-1" : "top-2"} ${icon ? (dense ? "start-11" : "start-12") : "start-4"} z-10 max-w-[calc(100%-3rem)] truncate mk-caption font-semibold text-mk-ink-900`}>
        {label}
      </span>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => {
          const next = !open;
          if (next) {
            announceDropdownOpen(instanceId);
            setView({ y: focus.y, m: focus.m });
            setAwaitingEnd(false);
          }
          setOpen(next);
        }}
        className={`font-body mk-body-sm flex w-full cursor-pointer items-center gap-2 rounded-pill border-0 bg-transparent text-start text-mk-fg transition-colors duration-base ease-standard hover:bg-mk-ink-100 ${open ? "bg-mk-ink-100" : ""} ${dense ? "h-11 pt-4" : "h-14 pt-[1.125rem]"} ${icon ? (dense ? "ps-11" : "ps-12") : "ps-4"} pe-4 max-md:pt-0`}
      >
        <span className="shrink-0 mk-caption font-semibold text-mk-ink-900 md:hidden">{label}</span>
        <span className={`min-w-0 flex-1 truncate max-md:text-end ${start && end ? "text-mk-ink-900" : "text-mk-ink-400"}`}>
          {start && end ? (
            <bdi dir="ltr">
              {shown(start)} · {clockText} → {shown(end)} · {endClockText}
              {fieldDays > 0 && ` · ${T(fieldDays === 1 ? "1 day" : `${fieldDays} days`, fieldDays === 1 ? "يوم" : `${fieldDays} أيام`, ar)}`}
            </bdi>
          ) : (
            (placeholder ?? T("Add dates", "أضف التواريخ", ar))
          )}
        </span>
      </button>

      <DropdownPortal>
        {/* Phones: the whole screen, with a close button on top and "Done" at the bottom. From md up it is a panel under the field. */}
        <div
          ref={panelRef}
          style={panelStyle}
          role="dialog"
          aria-label={T("Pick-up and return dates", "تواريخ الاستلام والإرجاع", ar)}
          className={`z-[250] w-[min(40rem,calc(100vw-2rem))] rounded-2xl !border-transparent mk-surface mk-shadow-menu p-6 mk-menu-motion max-md:!fixed max-md:!inset-0 max-md:flex max-md:!h-dvh max-md:!w-full max-md:!min-w-0 max-md:flex-col max-md:!rounded-none max-md:!border-0 max-md:p-0 max-md:!shadow-none ${open ? "open" : ""}`}
        >
          <div className="flex items-center justify-between border-b border-mk-border px-4 py-3 md:hidden">
            <span className="mk-card-title text-mk-ink-900">{T("Pick-up & return", "الاستلام والإرجاع", ar)}</span>
            <button type="button" aria-label={T("Close", "إغلاق", ar)} onClick={() => setOpen(false)} className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent text-mk-ink-700 transition-colors duration-base ease-standard hover:bg-mk-ink-100">
              <X size={20} aria-hidden="true" />
            </button>
          </div>
          <div data-lenis-prevent className="max-md:min-h-0 max-md:flex-1 max-md:overflow-y-auto max-md:overscroll-contain max-md:p-4">
          <div className="grid gap-x-8 gap-y-6 md:grid-cols-2">
            {[0, 1].map((idx) => {
              const mv = goMonth(view.y, view.m, idx);
              const monthCells = buildMonthCells(mv.y, mv.m);
              return (
                <div key={idx}>
                  <div className="mb-3 flex items-center justify-between">
                    {/* Back arrow on the first month, forward arrow on the second (stacked on phones, side by side from md). */}
                    <button type="button" aria-label={T("Previous month", "الشهر السابق", ar)} onClick={() => setView((v) => goMonth(v.y, v.m, -1))} className={`flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent text-mk-ink-500 transition-colors duration-base ease-standard hover:bg-mk-ink-50 ${idx === 1 ? "invisible" : ""}`}>
                      <PrevIcon size={16} />
                    </button>
                    <span className="mk-label text-mk-ink-900">
                      {months[mv.m - 1]} {mv.y}
                    </span>
                    <button type="button" aria-label={T("Next month", "الشهر التالي", ar)} onClick={() => setView((v) => goMonth(v.y, v.m, 1))} className={`flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent text-mk-ink-500 transition-colors duration-base ease-standard hover:bg-mk-ink-50 ${idx === 0 ? "invisible" : ""}`}>
                      <NextIcon size={16} />
                    </button>
                  </div>

                  <div className="mb-2 grid grid-cols-7">
                    {weekdays.map((w, wi) => (
                      <span key={w} className={`mk-overline py-1 text-center ${WEEKEND_INDEXES.includes(wi) ? "text-mk-ink-500" : "text-mk-ink-400"}`}>
                        {w}
                      </span>
                    ))}
                  </div>

                  <div className="grid grid-cols-7 gap-y-1" onMouseLeave={() => setHover("")}>
                {monthCells.map((c, i) => {
                  const k = key(c.y, c.m, c.d);
                  const past = Boolean(minDay) && k < (minDay as string);
                  const isStart = k === start;
                  const isEnd = k === shownEnd;
                  const inRange = Boolean(start && rangeEnd) && k > start && k < rangeEnd;
                  const isToday = k === key(now.getFullYear(), now.getMonth() + 1, now.getDate());
                  const weekend = WEEKEND_INDEXES.includes(i % 7);
                  // The band that joins the days: full width on the days between, half on the start (toward the return) and on the end (back toward the
                  // start). "Later" is the inline-end side in both directions, so the same classes serve right-to-left.
                  const col = i % 7;
                  const hasRange = Boolean(start && rangeEnd);
                  const band = !hasRange || past
                    ? ""
                    : inRange
                      ? `inset-x-0 ${col === 0 ? "rounded-s-full" : ""} ${col === 6 ? "rounded-e-full" : ""}`
                      : isStart && rangeEnd > k
                        ? "start-1/2 end-0"
                        : k === rangeEnd && rangeEnd > start
                          ? "start-0 end-1/2"
                          : "";
                  return (
                    <div key={`${k}-${i}`} className="relative flex h-8 items-center justify-center">
                      {band && <span aria-hidden="true" className={`pointer-events-none absolute inset-y-0 bg-mk-blue-500 ${band}`} />}
                      <button
                        type="button"
                        disabled={past}
                        onMouseEnter={() => setHover(k)}
                        onClick={() => pick(k)}
                        className={`relative flex h-8 w-8 items-center justify-center rounded-full border-0 mk-body-sm transition-colors duration-base ease-standard ${
                          past
                            ? "cursor-not-allowed bg-transparent text-mk-ink-300 line-through opacity-40"
                            : isStart || isEnd
                              ? "cursor-pointer bg-mk-blue-500 text-mk-fg-on-brand"
                              : inRange
                                ? "cursor-pointer bg-transparent text-mk-fg-on-brand hover:bg-white/15"
                                : `cursor-pointer bg-transparent hover:bg-mk-ink-50 ${!c.inMonth ? "text-mk-ink-300" : weekend ? "text-mk-ink-500" : "text-mk-ink-900"}`
                        } ${isToday && !isStart && !isEnd ? "shadow-[inset_0_0_0_1px_var(--color-mk-blue-500)]" : ""}`}
                      >
                        {c.d}
                      </button>
                    </div>
                  );
                })}
                  </div>

                </div>
              );
            })}
          </div>

          {/* One time per end of the trip, each under its own month. */}
          <div className="mt-3 grid gap-x-8 gap-y-3 border-t border-mk-border pt-3 md:grid-cols-2">
            {[
              { title: T("Pick-up time", "وقت الاستلام", ar), hh: h, mm: minutes, set: changeStartTime },
              { title: T("Return time", "وقت الإرجاع", ar), hh: eh, mm: eminutes, set: changeEndTime },
            ].map(({ title, hh, mm, set }) => (
              <div key={title} className="flex w-full flex-col items-start gap-1 md:mx-auto md:w-fit">
                <p className="mk-caption font-semibold text-mk-ink-900">{title}</p>
                <TimeRow bare hideLabels h={hh} min={mm} onChange={set} ar={ar} />
              </div>
            ))}
          </div>
          {(days > 0 || (minDay && minClock && start === minDay)) && (
            <div className="mt-2 flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
              {days > 0 && <p className="mk-label text-mk-ink-900">{T(days === 1 ? "1 day" : `${days} days`, days === 1 ? "يوم واحد" : `${days} أيام`, ar)}</p>}
              {minDay && minClock && start === minDay && (
                <p className="mk-caption text-mk-ink-500">
                  {T(`Earliest time today: ${pad(to12h(Number(minClock.slice(0, 2))).h12)}:${minClock.slice(3, 5)} ${to12h(Number(minClock.slice(0, 2))).period}`, `أقرب وقت اليوم: ${pad(to12h(Number(minClock.slice(0, 2))).h12)}:${minClock.slice(3, 5)} ${to12h(Number(minClock.slice(0, 2))).period === "AM" ? "ص" : "م"}`, ar)}
                </p>
              )}
            </div>
          )}

          </div>
          <div className="border-t border-mk-border px-4 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] md:hidden">
            <Button size="lg" className="w-full" onClick={() => setOpen(false)}>
              {T("Done", "تم", ar)}
            </Button>
          </div>
        </div>
      </DropdownPortal>
    </div>
  );
}

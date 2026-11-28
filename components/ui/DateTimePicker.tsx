"use client";

import { useState, useRef, useEffect, type CSSProperties, type ReactNode } from "react";
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, ChevronUp, ChevronDown, Moon, Sun } from "lucide-react";
import { MONTHS_EN, MONTHS_AR, WEEKDAYS_EN, WEEKDAYS_AR, WEEKEND_INDEXES, pad, buildMonthCells, goMonth as shiftMonth } from "./dateGridUtils";
import { YearGrid } from "./YearGrid";
import { useDropdownPlacement } from "./useDropdownPlacement";
import { DropdownPortal } from "./DropdownPortal";

const T = (en: string, ar: string, isAr: boolean) => (isAr ? ar : en);

interface Parsed { y: number; m: number; d: number; h: number; min: number; }

function parseValue(value: string): Parsed | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(value);
  if (!match) return null;
  return { y: Number(match[1]), m: Number(match[2]), d: Number(match[3]), h: Number(match[4]), min: Number(match[5]) };
}

export function to12h(h: number) {
  const period: "AM" | "PM" = h >= 12 ? "PM" : "AM";
  let h12 = h % 12;
  if (h12 === 0) h12 = 12;
  return { h12, period };
}

export function to24h(h12: number, period: "AM" | "PM") {
  if (period === "AM") return h12 === 12 ? 0 : h12;
  return h12 === 12 ? 12 : h12 + 12;
}

function formatParts(value: string, ar = false) {
  const parsed = parseValue(value);
  if (!parsed) return null;
  const { h12, period } = to12h(parsed.h);
  return { date: `${pad(parsed.d)}/${pad(parsed.m)}/${parsed.y}`, time: `${pad(h12)}:${pad(parsed.min)} ${ar ? (period === "AM" ? "ص" : "م") : period}` };
}

const HOURS_12 = Array.from({ length: 12 }, (_, i) => i + 1);
const MINUTES_60 = Array.from({ length: 60 }, (_, i) => i);

const WHEEL_ITEM = 40;

/** A scroll wheel for phones: the list snaps item by item under a fixed highlight band, like the native time pickers.
 *  It loops (the items are laid out three times and the scroll jumps back to the middle copy), so the band never sits next to empty space. */
function WheelColumn({ value, items, onSelect, label, format = pad, ariaLabel, loop = true }: { value: number; items: number[]; onSelect: (v: number) => void; label: string; format?: (v: number) => ReactNode; ariaLabel?: string; /** Off for a short list (morning / evening): just its own items, no repeats. */ loop?: boolean }) {
  const ref = useRef<HTMLUListElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const n = items.length;
  const idx = Math.max(0, items.indexOf(value));
  const base = loop ? n : 0;
  const looped = loop ? [...items, ...items, ...items] : items;
  // Follow the value when it changes from outside (a different day clamps the time, the AM/PM column moves the hour, ...).
  const placed = useRef(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!placed.current || Math.round(el.scrollTop / WHEEL_ITEM) % n !== idx) el.scrollTo({ top: (base + idx) * WHEEL_ITEM });
    placed.current = true;
  }, [idx, n, base]);
  useEffect(() => () => clearTimeout(timer.current), []);
  function settle() {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const el = ref.current;
      if (!el) return;
      const i = Math.min(looped.length - 1, Math.max(0, Math.round(el.scrollTop / WHEEL_ITEM)));
      const next = items[i % n];
      // Landed on the first or last copy: jump to the same item in the middle one (invisible, the list looks the same).
      if (loop && (i < n || i >= 2 * n)) el.scrollTo({ top: (n + (i % n)) * WHEEL_ITEM });
      if (next !== value) onSelect(next);
    }, 90);
  }
  return (
    <div className="flex flex-1 flex-col items-center gap-1">
      <span className="mk-caption font-medium text-mk-ink-500">{label}</span>
      <div className="relative h-[120px] w-full">
        <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-10 h-10 rounded-md bg-mk-ink-100" />
        <ul
          ref={ref}
          data-lenis-prevent
          role="listbox"
          aria-label={ariaLabel ?? label}
          onScroll={settle}
          className="relative m-0 h-full w-full list-none snap-y snap-mandatory overflow-y-auto overscroll-contain p-0 py-10 [&::-webkit-scrollbar]:hidden [mask-image:linear-gradient(transparent,black_30%,black_70%,transparent)]"
          style={{ touchAction: "pan-y", scrollbarWidth: "none" }}
        >
          {looped.map((it, i) => (
            <li key={i} role="option" aria-selected={it === value && (!loop || Math.floor(i / n) === 1)} className="h-10 snap-center">
              <button
                type="button"
                onClick={() => { onSelect(it); ref.current?.scrollTo({ top: (base + items.indexOf(it)) * WHEEL_ITEM, behavior: "smooth" }); }}
                className={`flex h-10 w-full cursor-pointer items-center justify-center gap-2 border-0 bg-transparent mk-body ${it === value ? "font-semibold text-mk-ink-900" : "text-mk-ink-500"}`}
              >
                {format(it)}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

// Compact up/down stepper standing in for the scroll-wheel style native
// pickers use — shows only the current value, no scrollable list, so the
// panel never carries the dead whitespace a fixed-height scroll area leaves
// once you're at the first/last item.
function TimeStepper({ value, items, onSelect, label, grow = false, ar = false, name }: { ar?: boolean; name?: string; value: number; items: number[]; onSelect: (v: number) => void; label?: string; /** On phones the stepper widens to share the row instead of leaving gaps. */ grow?: boolean }) {
  function step(delta: number) {
    const idx = items.indexOf(value);
    const nextIdx = (idx + delta + items.length) % items.length;
    onSelect(items[nextIdx]);
  }

  return (
    <div className={`flex flex-col items-center gap-1 ${grow ? "w-[4.5rem] max-md:w-auto max-md:flex-1" : "w-[4.5rem]"}`}>
      {/* Says which column is the hour and which the minutes, so "10 : 00" is never read the wrong way round. */}
      {label && <span className="mk-caption font-medium text-mk-ink-500">{label}</span>}
      <button type="button" aria-label={T("Increase", "زيادة", ar) + (name ? " " + name : "")} onClick={() => step(1)} className="w-8 h-6 flex items-center justify-center text-mk-ink-400 hover:text-mk-ink-700 cursor-pointer border-0 bg-transparent">
        <ChevronUp size={14} />
      </button>
      <div className="w-full h-10 rounded-md bg-mk-ink-100 flex items-center justify-center mk-body text-mk-ink-900 font-medium">
        {pad(value)}
      </div>
      <button type="button" aria-label={T("Decrease", "إنقاص", ar) + (name ? " " + name : "")} onClick={() => step(-1)} className="w-8 h-6 flex items-center justify-center text-mk-ink-400 hover:text-mk-ink-700 cursor-pointer border-0 bg-transparent">
        <ChevronDown size={14} />
      </button>
    </div>
  );
}

/** The hour / minute steppers with the morning / evening toggle: the time row shared by the date-time pickers. */
export function TimeRow({ h, min, onChange, ar, bare = false, hideLabels = false }: { h: number; min: number; onChange: (next: { h?: number; min?: number }) => void; ar: boolean; /** No top rule or margin: the caller lays the row out itself. */ bare?: boolean; /** Leaves out the "Hour" / "Minute" captions above the steppers. */ hideLabels?: boolean }) {
  const { h12, period } = to12h(h);
  return (
    <div className={`${hideLabels ? "flex items-center justify-center gap-2 max-md:w-full" : ""} ${bare ? "" : "mt-4 pt-4 border-t border-mk-border"}`}>
      {/* Phones: three scroll wheels (hour, minute, morning / evening) instead of the up / down steppers. */}
      {!hideLabels && (
        <div className="flex items-start gap-2 md:hidden">
          <WheelColumn label={T("Hour", "ساعة", ar)} items={HOURS_12} value={h12} format={String} onSelect={(v) => onChange({ h: to24h(v, period) })} />
          <WheelColumn label={T("Minute", "دقيقة", ar)} items={MINUTES_60} value={min} onSelect={(v) => onChange({ min: v })} />
          <WheelColumn label={T("Period", "الفترة", ar)} items={[0, 1]} loop={false} value={period === "AM" ? 0 : 1} format={(v) => (
            <>
              {v === 0 ? <Sun size={14} aria-hidden="true" className="text-amber-500" /> : <Moon size={14} aria-hidden="true" className="text-indigo-400" />}
              {v === 0 ? T("AM", "صباحاً", ar) : T("PM", "مساءً", ar)}
            </>
          )} onSelect={(v) => onChange({ h: to24h(h12, v === 0 ? "AM" : "PM") })} />
        </div>
      )}
      <div className={hideLabels ? "contents" : "flex items-center justify-center gap-2 max-md:hidden"}>
      <TimeStepper ar={ar} name={T("hour", "الساعة", ar)} label={hideLabels ? undefined : T("Hour", "ساعة", ar)} items={HOURS_12} grow={hideLabels} value={h12} onSelect={(v) => onChange({ h: to24h(v, period) })} />
      {/* With captions the colon is lowered to the boxes' row (caption + chevron above them) instead of the middle of the whole column. */}
      <span className={`mk-card-title text-mk-ink-400 ${hideLabels ? "" : "self-start mt-12 flex h-10 items-center"}`}>:</span>
      <TimeStepper ar={ar} name={T("minute", "الدقيقة", ar)} label={hideLabels ? undefined : T("Minute", "دقيقة", ar)} items={MINUTES_60} grow={hideLabels} value={min} onSelect={(v) => onChange({ min: v })} />
      {/* Morning / evening: a sun and a moon; the chosen one lights up and turns into place. */}
      {/* Compact rows (no captions) get a horizontal segmented toggle as tall as the hour / minute boxes, so it sits level with them. */}
      {/* With captions the toggle sits in a column built like the steppers (caption and chevron spacers), so it lines up with the hour / minute boxes. */}
      {hideLabels && (
      <div role="group" className="flex h-10 ms-1 p-1 gap-1 rounded-md bg-mk-ink-100">
        {([
          { pd: "AM", Icon: Sun, label: T("AM", "صباحاً", ar), name: T("Morning", "صباحاً", ar), tone: "text-amber-500" },
          { pd: "PM", Icon: Moon, label: T("PM", "مساءً", ar), name: T("Evening", "مساءً", ar), tone: "text-indigo-400" },
        ] as const).map(({ pd, Icon, label, name, tone }) => {
          const on = period === pd;
          return (
            <button
              key={pd}
              type="button"
              aria-pressed={on}
              aria-label={name}
              onClick={() => onChange({ h: to24h(h12, pd) })}
              className={`group rounded-md mk-caption cursor-pointer border-0 flex items-center justify-center gap-1 transition-colors duration-base ease-standard h-8 px-2 ${on ? "bg-mk-bg-elevated font-medium text-mk-ink-900 shadow-sm" : "bg-transparent text-mk-ink-500 hover:bg-mk-ink-50 hover:text-mk-ink-900"}`}
            >
              <Icon
                size={14}
                aria-hidden="true"
                className={`transition-[color,rotate,scale] duration-slow ease-standard group-hover:scale-110 ${on ? `${tone} ${pd === "AM" ? "rotate-90" : "-rotate-12"} scale-110` : "text-mk-ink-400"}`}
              />
              {label}
            </button>
          );
        })}
      </div>
      )}
      {/* With captions the period is a third column built like the hour and minute ones: caption, chevron, box, chevron. */}
      {!hideLabels && (
        <div className="flex flex-col items-center gap-1">
          <span className="mk-caption font-medium text-mk-ink-500">{T("Period", "الفترة", ar)}</span>
          <button type="button" aria-label={T("Toggle morning / evening", "تبديل صباحاً / مساءً", ar)} onClick={() => onChange({ h: to24h(h12, period === "AM" ? "PM" : "AM") })} className="w-8 h-6 flex items-center justify-center text-mk-ink-400 hover:text-mk-ink-700 cursor-pointer border-0 bg-transparent">
            <ChevronUp size={14} />
          </button>
          <div className="w-[4.5rem] h-10 rounded-md bg-mk-ink-100 flex items-center justify-center gap-1 mk-body-sm text-mk-ink-900 font-medium">
            {period === "AM" ? <Sun size={14} aria-hidden="true" className="text-amber-500" /> : <Moon size={14} aria-hidden="true" className="text-indigo-400" />}
            {period === "AM" ? T("AM", "صباحاً", ar) : T("PM", "مساءً", ar)}
          </div>
          <button type="button" aria-label={T("Toggle morning / evening", "تبديل صباحاً / مساءً", ar)} onClick={() => onChange({ h: to24h(h12, period === "AM" ? "PM" : "AM") })} className="w-8 h-6 flex items-center justify-center text-mk-ink-400 hover:text-mk-ink-700 cursor-pointer border-0 bg-transparent">
            <ChevronDown size={14} />
          </button>
        </div>
      )}
      </div>
    </div>
  );
}

// Mirrors Input's variantShapeClasses/variantBorderClasses split.
const variantClasses = {
  default: "bg-white border-mk-ink-200",
  muted: "bg-mk-ink-50 border-mk-ink-100",
} as const;

interface DateTimePickerProps {
  value: string; // "YYYY-MM-DDTHH:mm" or ""
  onChange: (v: string) => void;
  ar: boolean;
  placeholder?: string;
  /** Matches Input's variant — "muted" is the filled-well look used
   * throughout drawers/forms, so this doesn't stand out as a stark white
   * box among the muted Inputs around it. */
  variant?: keyof typeof variantClasses;
  className?: string;
  /** Matches Input/Select's built-in label — renders the mk-label-muted
   * caption above the field for you instead of every call site hand-rolling
   * its own <label> + wrapper div. */
  label?: ReactNode;
  id?: string;
  /** Airbnb-style search segment — same as DatePicker's `segment`: borderless, pill-shaped, the label printed inside the field. */
  segment?: boolean;
  /** Segment only: shorter field (44px). */
  dense?: boolean;
  /** Segment only: icon vertically centred at the start of the field. */
  icon?: ReactNode;
  /** "YYYY-MM-DDTHH:mm": the earliest moment that can be picked. Earlier days are dimmed and cannot be picked, and on that day a time before it
   *  is lifted to it (the picker says so under the time). */
  min?: string;
  /** "YYYY-MM-DD" start and end of a trip this field belongs to: the days between are shaded and both ends are marked. */
  range?: { start: string; end: string };
  /** With this, the calendar picks a range: the first day click sets this field, the next (a day on or after it) calls this with the end day
   *  and the panel stays open for the time. A click before the first day starts over. */
  onPickEnd?: (day: string) => void;
  /** Shown after the chosen value in the field, e.g. the length of the rental. */
  suffix?: string;
}

export function DateTimePicker({ value, onChange, ar, placeholder, variant = "default", className = "", label, id, segment = false, dense = false, icon, min, range, onPickEnd, suffix }: DateTimePickerProps) {
  const [pickingEnd, setPickingEnd] = useState(false);
  const pickerId = id ?? (typeof label === "string" ? label.toLowerCase().replace(/\s+/g, "-") : undefined);
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"days" | "years">("days");
  const rootRef = useRef<HTMLDivElement>(null);
  const parsed = parseValue(value);
  const now = new Date();
  const fallback: Parsed = { y: now.getFullYear(), m: now.getMonth() + 1, d: now.getDate(), h: now.getHours(), min: now.getMinutes() };
  const active = parsed ?? fallback;
  const [viewY, setViewY] = useState(active.y);
  const [viewM, setViewM] = useState(active.m);
  const panelRef = useRef<HTMLDivElement>(null);
  const { style: panelStyle } = useDropdownPlacement(open, rootRef, panelRef);

  useEffect(() => {
    if (!open) return;
    function handlePointerDown(e: MouseEvent) {
      // The panel is portaled to document.body (see DropdownPortal), so
      // it's no longer a DOM descendant of rootRef — without also
      // excluding panelRef here, every click inside the open panel (a day
      // cell, a time stepper) would register as "outside" and close it
      // before its own click handler can run.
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
  const cells = buildMonthCells(viewY, viewM);
  const { h12, period } = to12h(active.h);
  // RTL flips reading direction, so the chevron pointing toward "back in
  // time" swaps sides too — right-pointing means "previous" in Arabic.
  const PrevIcon = ar ? ChevronRight : ChevronLeft;
  const NextIcon = ar ? ChevronLeft : ChevronRight;

  function nav(delta: number) {
    const next = shiftMonth(viewY, viewM, delta);
    setViewY(next.y);
    setViewM(next.m);
  }

  const minDay = min?.slice(0, 10);
  const minClock = min?.slice(11, 16);
  function commit(next: Partial<Parsed>) {
    const merged = { ...active, ...next };
    let out = `${merged.y}-${pad(merged.m)}-${pad(merged.d)}T${pad(merged.h)}:${pad(merged.min)}`;
    // Nothing before the earliest moment: on its day an earlier time becomes that time.
    if (min && out < min && out.slice(0, 10) === minDay) out = `${minDay}T${minClock}`;
    onChange(out);
  }

  function pickDay(y: number, m: number, d: number) {
    const day = `${y}-${pad(m)}-${pad(d)}`;
    if (onPickEnd && pickingEnd && day >= `${active.y}-${pad(active.m)}-${pad(active.d)}`) {
      onPickEnd(day);
      setPickingEnd(false);
      return;
    }
    commit({ y, m, d });
    if (onPickEnd) setPickingEnd(true);
  }

  return (
    <div className="flex flex-col gap-1">
      {label && !segment && (
        <label htmlFor={pickerId} className="mk-label-muted mk-field-label">
          {label}
        </label>
      )}
      <div className="group relative" ref={rootRef}>
      {segment && icon && (
        <span className={`pointer-events-none absolute ${dense ? "start-4" : "start-5"} top-1/2 z-10 -translate-y-1/2 transition-colors duration-base ease-standard group-hover:text-mk-blue-500 ${open ? "text-mk-blue-500" : "text-mk-ink-400"}`}>
          {icon}
        </span>
      )}
      {label && segment && (
        <label htmlFor={pickerId} className={`max-md:hidden pointer-events-none absolute ${dense ? "top-1" : "top-2"} ${icon ? (dense ? "start-11" : "start-12") : "start-4"} z-10 max-w-[calc(100%-3rem)] truncate mk-caption font-semibold text-mk-ink-900`}>
          {label}
          {/* From md up the length of the rental rides on the label line, so the field itself stays as narrow as the date. */}
          {value && suffix && <span className="font-normal text-mk-ink-500"> · {suffix}</span>}
        </label>
      )}
      <button
        type="button"
        id={pickerId}
        onClick={() => {
          if (!open) { setMode("days"); setViewY(active.y); setViewM(active.m); setPickingEnd(false); }
          setOpen((o) => !o);
        }}
        className={`
          font-body w-full text-start flex items-center gap-2
          rounded-md border text-mk-fg ${segment ? `${dense ? "h-11 pt-4" : "h-14 pt-[1.125rem]"} max-md:pt-0 max-md:pe-4 rounded-pill! ${icon ? (dense ? "ps-11 pe-4" : "ps-12 pe-3") : "px-4"} !border-transparent !bg-transparent !shadow-none hover:!bg-mk-ink-100 ${open ? "!bg-mk-ink-100" : ""}` : "h-10 px-3"}
          ${variantClasses[variant]}
          transition-[border-color,box-shadow,background-color] duration-base ease-standard
          focus:outline-none focus:border-mk-blue-500 focus:shadow-focus
          cursor-pointer mk-body-sm
          ${open ? "border-mk-blue-500 shadow-focus" : ""}
          ${className}
        `}
      >
        {!segment && <CalendarIcon size={14} className="shrink-0 text-mk-blue-500" />}
        {/* Phones: the segment is one row — its label at the start, the chosen value (no year) at the end. */}
        {segment && label && <span className="flex min-w-0 items-baseline gap-1 mk-caption font-semibold text-mk-ink-900 md:hidden"><span className="min-w-0 truncate">{label}</span>{value && suffix && <span className="shrink-0 whitespace-nowrap font-normal text-mk-ink-500">· {suffix}</span>}</span>}
        <span className={`flex-1 truncate ${segment ? "max-md:shrink-0 max-md:flex-none max-md:ms-auto max-md:overflow-visible max-md:whitespace-nowrap" : ""} ${value ? "text-mk-ink-900" : "text-mk-ink-400"}`}>
          {value ? (() => {
            const p = formatParts(value, ar);
            return p ? <><bdi dir="ltr">{p.date} · {p.time}</bdi></> : null;
          })() : (placeholder ?? T("Select date & time", "اختر التاريخ والوقت", ar))}
        </span>
      </button>

      <DropdownPortal>
      {/* Phones: the panel is a bottom sheet (as wide as the field, like the dropdown menus; scrolls if the screen is short) over a dimmed page, not a small popover under the field. */}
      <div aria-hidden="true" className={`fixed inset-0 z-[249] bg-black/40 transition-opacity duration-base ease-standard md:hidden ${open ? "opacity-100" : "pointer-events-none opacity-0"}`} />
      <div ref={panelRef} style={panelStyle} className={`z-[250] w-[320px] mk-glass-strong mk-pop-glass rounded-xl p-1 mk-menu-motion max-md:!bottom-[max(2rem,env(safe-area-inset-bottom))] max-md:!top-auto max-md:max-h-[calc(100dvh-3rem)] max-md:!w-auto max-md:overflow-y-auto max-md:overscroll-contain ${open ? "open" : ""}`}>
        {/* Same surface, radius and edge padding as the header menus (mk-glass-strong, rounded-xl, p-1); the content brings its own inset like the menu items do. */}
        <div className="px-3 py-2">
        {mode === "years" ? (
          <YearGrid
            viewY={viewY}
            ar={ar}
            selectedYear={active.y}
            currentYear={now.getFullYear()}
            onPageChange={setViewY}
            onPick={(y) => { setViewY(y); setMode("days"); }}
          />
        ) : (
          <>
            <div className="flex items-center justify-between mb-4">
              <button type="button" aria-label={T("Previous month", "الشهر السابق", ar)} onClick={() => nav(-1)} className="w-7 h-7 flex items-center justify-center rounded-full text-mk-ink-500 hover:bg-mk-ink-50 cursor-pointer border-0 bg-transparent transition-colors duration-base ease-standard">
                <PrevIcon size={16} />
              </button>
              <button type="button" onClick={() => setMode("years")} className="mk-label text-mk-ink-900 cursor-pointer border-0 bg-transparent hover:text-mk-blue-600 transition-colors duration-base ease-standard px-2.5 py-1 rounded-md hover:bg-mk-ink-50">
                {monthNames[viewM - 1]} {viewY}
              </button>
              <button type="button" aria-label={T("Next month", "الشهر التالي", ar)} onClick={() => nav(1)} className="w-7 h-7 flex items-center justify-center rounded-full text-mk-ink-500 hover:bg-mk-ink-50 cursor-pointer border-0 bg-transparent transition-colors duration-base ease-standard">
                <NextIcon size={16} />
              </button>
            </div>

            <div className="grid grid-cols-7 mb-2">
              {weekdays.map((w, i) => (
                <span key={w} className={`mk-overline text-center py-1 ${WEEKEND_INDEXES.includes(i) ? "text-mk-ink-500" : "text-mk-ink-400"}`}>{w}</span>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-y-1">
              {cells.map((c, i) => {
                const isSelected = active.y === c.y && active.m === c.m && active.d === c.d;
                const isToday = now.getFullYear() === c.y && now.getMonth() + 1 === c.m && now.getDate() === c.d;
                const isWeekend = WEEKEND_INDEXES.includes(i % 7);
                const cellDay = `${c.y}-${pad(c.m)}-${pad(c.d)}`;
                const isPast = Boolean(minDay) && cellDay < (minDay as string);
                const hasSpan = Boolean(range) && (range?.start ?? "") < (range?.end ?? "");
                const isRangeStart = Boolean(range) && cellDay === range?.start;
                const isRangeEnd = Boolean(range) && cellDay === range?.end;
                const inRange = Boolean(range) && cellDay > (range?.start ?? "") && cellDay < (range?.end ?? "");
                // The band takes the brand gradient from the first day to the last: each cell shows its own slice, so the colour runs on across the cells.
                const grad = hasSpan && (isRangeStart || isRangeEnd || inRange);
                let bandStyle: CSSProperties | undefined;
                if (grad && range) {
                  const dayNo = (d: string) => Math.round(new Date(`${d}T00:00:00`).getTime() / 86400000);
                  const span = dayNo(range.end) - dayNo(range.start);
                  const k = dayNo(cellDay) - dayNo(range.start);
                  const mix = (t: number) => `color-mix(in srgb, var(--gradient-brand-start) ${Math.round((1 - t) * 100)}%, var(--gradient-brand-end) ${Math.round(t * 100)}%)`;
                  const [t0, t1] = isRangeStart ? [0, 0.5 / span] : isRangeEnd ? [1 - 0.5 / span, 1] : [(k - 0.5) / span, (k + 0.5) / span];
                  // Later days sit to the left in Arabic, so the gradient runs that way too.
                  const image = `linear-gradient(${ar ? "to left" : "to right"}, ${mix(t0)}, ${mix(t1)})`;
                  bandStyle = { backgroundImage: image };
                }
                // Each cell's band overhangs its neighbour by 1px so no hairline shows at the joins between days.
                const bandPos = inRange ? "-inset-x-px" : isRangeStart ? "start-[calc(50%-1rem)] -end-px rounded-s-full" : "-start-px end-[calc(50%-1rem)] rounded-e-full";
                return (
                  <div key={`${c.y}-${c.m}-${c.d}-${i}`} className="relative h-8">
                  {/* The shaded days are one band with one gradient running through it: full cells between the ends, rounded caps where the first and last day sit (logical, so it flips in Arabic). The day buttons on top have no fill of their own. */}
                  {hasSpan && !isPast && (inRange || isRangeStart || isRangeEnd) && (
                    <span aria-hidden="true" style={bandStyle} className={`absolute inset-y-0 ${bandPos}`} />
                  )}
                  <button
                    type="button"
                    disabled={isPast}
                    onClick={() => pickDay(c.y, c.m, c.d)}
                    className={`
                      relative h-8 w-8 mx-auto flex items-center justify-center rounded-full mk-body-sm border-0
                      transition-colors duration-base ease-standard
                      ${isPast ? "cursor-not-allowed bg-transparent text-mk-ink-400 opacity-50 line-through" : "cursor-pointer"}
                      ${isPast ? "" : grad ? "text-mk-fg-on-brand" : isSelected || isRangeStart || isRangeEnd || inRange ? "bg-mk-blue-500 text-mk-fg-on-brand" : "bg-transparent hover:bg-mk-ink-50"}
                      ${!isPast && !isSelected && !isRangeStart && !isRangeEnd && !inRange && !c.inMonth ? "text-mk-ink-300" : ""}
                      ${!isPast && !isSelected && !isRangeStart && !isRangeEnd && !inRange && c.inMonth && isWeekend ? "text-mk-ink-500" : ""}
                      ${!isPast && !isSelected && !isRangeStart && !isRangeEnd && !inRange && c.inMonth && !isWeekend ? "text-mk-ink-900" : ""}
                      ${isToday && !isSelected && !grad ? "shadow-[inset_0_0_0_1px_var(--color-mk-blue-500)]" : ""}
                    `}
                  >
                    {c.d}
                  </button>
                  </div>
                );
              })}
            </div>

            {onPickEnd && pickingEnd && (
              <p className="mk-caption mt-3 text-center text-mk-blue-600">{T("Now pick the return day", "اختر الآن يوم الإرجاع", ar)}</p>
            )}
            <TimeRow h={active.h} min={active.min} onChange={commit} ar={ar} />
            {/* One neutral line under the time: the trip length and the earliest time, separated by a dot. */}
            {(() => {
              const parts: string[] = [];
              if (range) {
                const n = Math.round((new Date(`${range.end}T00:00:00`).getTime() - new Date(`${range.start}T00:00:00`).getTime()) / 86400000);
                parts.push(ar ? (n === 0 ? "نفس اليوم" : n === 1 ? "يوم" : n === 2 ? "يومان" : n <= 10 ? `${n} أيام` : `${n} يوماً`) : n === 0 ? "Same day" : `${n} ${n === 1 ? "day" : "days"}`);
              }
              if (minDay && minClock) {
                const selectedDay = `${active.y}-${pad(active.m)}-${pad(active.d)}`;
                const t = `${pad(to12h(Number(minClock.slice(0, 2))).h12)}:${minClock.slice(3, 5)}`;
                const pd = to12h(Number(minClock.slice(0, 2))).period;
                const isToday = minDay === `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
                // Pick-up (min = now): the note stays visible whichever day is shown. Return (min = pick-up): only on the pick-up day.
                if (isToday || selectedDay === minDay) {
                  parts.push(isToday
                    ? T(`Earliest time today: ${t} ${pd}`, `أقرب وقت اليوم: ${t} ${pd === "AM" ? "ص" : "م"}`, ar)
                    : T(`Earliest time on this day: ${t} ${pd}`, `أقرب وقت في هذا اليوم: ${t} ${pd === "AM" ? "ص" : "م"}`, ar));
                }
              }
              return parts.length > 0 ? <p className="mk-caption mt-4 text-center text-mk-ink-500">{parts.join(" · ")}</p> : null;
            })()}
          </>
        )}
        </div>
      </div>
      </DropdownPortal>
      </div>
    </div>
  );
}

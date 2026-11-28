"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Briefcase, CalendarClock, Clock, MapPin, Minus, Plane, Plus, Route, Search, Timer, Users } from "lucide-react";
import { Button, DateTimePicker, Select, SelectOption } from "@/components/ui";
import { DropdownPortal } from "@/components/ui/DropdownPortal";
import { ChauffeurLocationField } from "./ChauffeurLocationField";
import { useDropdownPlacement } from "@/components/ui/useDropdownPlacement";
import { baseCity, CITIES, distanceKm } from "@/lib/b2c/data";
import {
  CHAUFFEUR_DEFAULT_TIME,
  CHAUFFEUR_HOURS,
  missingChauffeurFields,
  type ChauffeurKind,
  type ChauffeurValues,
} from "@/lib/b2c/chauffeur";

const T = (en: string, ar: string, isAr: boolean) => (isAr ? ar : en);

export const nowISO = () => {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};

/** The four choices shown as tabs. "Airport" is one service with two directions, so the two airport tabs both map to kind "airport". */
const TABS = [
  { id: "airport-from", kind: "airport", direction: "from", icon: Plane, en: "From the airport", ar: "من المطار" },
  { id: "airport-to", kind: "airport", direction: "to", icon: Plane, en: "To the airport", ar: "إلى المطار" },
  { id: "city", kind: "city", direction: "from", icon: Route, en: "By destination", ar: "بالوجهة" },
  { id: "hourly", kind: "hourly", direction: "from", icon: Timer, en: "By the hour", ar: "بالساعة" },
] as const satisfies readonly { id: string; kind: ChauffeurKind; direction: "from" | "to"; icon: unknown; en: string; ar: string }[];

/** The two airport tabs are hidden: an airport is picked as a place in the location fields (the pick-up and the destination), like a city or a district.
 *  Their code stays, so the tabs can come back by turning this on. */
const SHOW_AIRPORT_TABS = false;
const VISIBLE_TABS = TABS.filter((t) => SHOW_AIRPORT_TABS || t.kind !== "airport");

const Divider = () => <span className="h-px w-[calc(100%-2rem)] shrink-0 self-center bg-mk-ink-200/60 md:h-8 md:w-px" aria-hidden="true" />;

/** One row of the travellers panel: a name, and a minus / count / plus. */
function Stepper({ label, icon, value, min, max, onChange, ar }: { label: string; icon: ReactNode; value: number; min: number; max: number; onChange: (n: number) => void; ar: boolean }) {
  const btn = "flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-mk-ink-200 bg-transparent text-mk-ink-900 transition-colors duration-base ease-standard hover:border-mk-blue-500 hover:text-mk-blue-500 disabled:cursor-default disabled:opacity-40 disabled:hover:border-mk-ink-200 disabled:hover:text-mk-ink-900";
  return (
    <div className="flex items-center gap-3 px-3 py-2">
      <span className="text-mk-ink-400" aria-hidden="true">{icon}</span>
      <span className="mk-body-sm min-w-0 flex-1 font-medium text-mk-ink-900">{label}</span>
      <button type="button" className={btn} disabled={value <= min} onClick={() => onChange(value - 1)} aria-label={T(`Fewer ${label.toLowerCase()}`, `أقل: ${label}`, ar)}>
        <Minus size={14} aria-hidden="true" />
      </button>
      <span className="mk-body-sm w-5 text-center font-semibold tabular-nums text-mk-ink-900" aria-live="polite">{value}</span>
      <button type="button" className={btn} disabled={value >= max} onClick={() => onChange(value + 1)} aria-label={T(`More ${label.toLowerCase()}`, `أكثر: ${label}`, ar)}>
        <Plus size={14} aria-hidden="true" />
      </button>
    </div>
  );
}

/** One counter as a row of the phone form, laid out like the other fields: 56px tall, icon and label at the start, and the minus / count / plus at the end, always
 *  visible so nothing has to be opened to change it. */
export function PhoneCounter({ label, icon, value, min, max, onChange, compact = false, ar }: { label: string; icon: ReactNode; value: number; min: number; max: number; onChange: (n: number) => void; /** Two counters side by side, half the width each: the controls go on a line of their own under the label and span the column. */ compact?: boolean; ar: boolean }) {
  const btn = "flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-mk-ink-200 bg-transparent text-mk-ink-900 transition-colors duration-base ease-standard hover:border-mk-blue-500 hover:text-mk-blue-500 disabled:cursor-default disabled:opacity-40 disabled:hover:border-mk-ink-200 disabled:hover:text-mk-ink-900";
  const controls = (
    <>
      <button type="button" className={btn} disabled={value <= min} onClick={() => onChange(value - 1)} aria-label={T(`Fewer ${label.toLowerCase()}`, `أقل: ${label}`, ar)}>
        <Minus size={14} aria-hidden="true" />
      </button>
      <span className={`mk-body-sm ${compact ? "flex-1" : "w-5"} text-center tabular-nums text-mk-ink-900`} aria-live="polite">{value}</span>
      <button type="button" className={btn} disabled={value >= max} onClick={() => onChange(value + 1)} aria-label={T(`More ${label.toLowerCase()}`, `أكثر: ${label}`, ar)}>
        <Plus size={14} aria-hidden="true" />
      </button>
    </>
  );
  if (compact) {
    // Two lines: the icon and the label, then the controls under them, both starting at the same edge.
    return (
      <div className="flex flex-col gap-2 px-5 py-3">
        <span className="flex items-center gap-3">
          <span className="text-mk-ink-400" aria-hidden="true">{icon}</span>
          <span className="mk-caption font-semibold text-mk-ink-900">{label}</span>
        </span>
        {/* The counter runs the whole width of its column: a button at each edge, the count between them. */}
        <div className="flex w-full items-center gap-2">{controls}</div>
      </div>
    );
  }
  return (
    <div className="relative flex h-14 items-center">
      <span className="pointer-events-none absolute start-5 top-1/2 -translate-y-1/2 text-mk-ink-400" aria-hidden="true">{icon}</span>
      <span className="pointer-events-none absolute start-12 top-1/2 -translate-y-1/2 mk-caption font-semibold text-mk-ink-900">{label}</span>
      <div className="absolute end-4 top-1/2 flex -translate-y-1/2 items-center gap-2">{controls}</div>
    </div>
  );
}

/** Passengers (and bags, for an airport transfer) as one segment: the closed field reads "2 passengers · 2 bags", and opens a small panel with a stepper for each. */
function TravelersSegment({ passengers, bags, withBags, only, onChange, ar }: { passengers: number; bags: number; withBags: boolean; /** Just one of the two counters, as a field of its own (the phone shows passengers and bags as two rows). */ only?: "passengers" | "bags"; onChange: (patch: { passengers?: number; bags?: number }) => void; ar: boolean }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const { style: panelStyle } = useDropdownPlacement(open, rootRef, panelRef);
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
  const paxText = passengers === 1 ? T("1 passenger", "راكب", ar) : T(`${passengers} passengers`, passengers >= 3 && passengers <= 10 ? `${passengers} ركاب` : `${passengers} راكباً`, ar);
  const bagText = bags === 0 ? T("no bags", "بدون حقائب", ar) : bags === 1 ? T("1 bag", "حقيبة", ar) : T(`${bags} bags`, bags <= 10 ? `${bags} حقائب` : `${bags} حقيبة`, ar);
  const label = only === "bags" ? T("Bags", "الحقائب", ar) : only === "passengers" ? T("Passengers", "الركاب", ar) : withBags ? T("Passengers & bags", "الركاب والحقائب", ar) : T("Passengers", "الركاب", ar);
  const FieldIcon = only === "bags" ? Briefcase : Users;
  return (
    <div className="group relative w-full min-w-0" ref={rootRef}>
      <span className={`pointer-events-none absolute start-5 top-1/2 z-10 -translate-y-1/2 transition-colors duration-base ease-standard group-hover:text-mk-blue-500 ${open ? "text-mk-blue-500" : "text-mk-ink-400"}`} aria-hidden="true">
        <FieldIcon size={18} />
      </span>
      <span className="pointer-events-none absolute start-12 top-2 z-10 max-w-[calc(100%-3rem)] truncate mk-caption font-semibold text-mk-ink-900 max-md:hidden">{label}</span>
      <span className="pointer-events-none absolute start-12 top-1/2 z-10 -translate-y-1/2 mk-caption font-semibold text-mk-ink-900 md:hidden">{label}</span>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={`font-body mk-body-sm h-14 w-full cursor-pointer truncate rounded-pill border-0 pe-4 ps-12 pt-[1.125rem] text-start text-mk-fg transition-[background-color] duration-base ease-standard hover:bg-mk-ink-100 max-md:pt-0 max-md:text-end max-md:ps-[9rem] ${open ? "bg-mk-ink-100" : "bg-transparent"}`}
      >
        {only === "bags" ? bagText : only === "passengers" ? paxText : <>{paxText}{withBags && ` · ${bagText}`}</>}
      </button>
      <DropdownPortal>
        <div
          ref={panelRef}
          role="dialog"
          aria-label={label}
          style={{ ...panelStyle, minWidth: undefined, width: Math.max(280, Number(panelStyle.minWidth) || 0) }}
          className={`z-[250] mk-glass-strong mk-pop-glass rounded-xl p-1 mk-menu-motion ${open ? "open" : ""}`}
          inert={!open}
        >
          {only !== "bags" && <Stepper label={T("Passengers", "الركاب", ar)} icon={<Users size={16} />} value={passengers} min={1} max={8} onChange={(n) => onChange({ passengers: n })} ar={ar} />}
          {withBags && only !== "passengers" && <Stepper label={T("Bags", "الحقائب", ar)} icon={<Briefcase size={16} />} value={bags} min={0} max={8} onChange={(n) => onChange({ bags: n })} ar={ar} />}
        </div>
      </DropdownPortal>
    </div>
  );
}

/** The duration of a trip by the hour, as the passengers field is: a summary ("4 hours") that opens a panel with a stepper. It steps through the hours that
 *  can be booked (CHAUFFEUR_HOURS), not through every number. */
function DurationSegment({ hours, onChange, ar }: { hours: number; onChange: (h: number) => void; ar: boolean }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const { style: panelStyle } = useDropdownPlacement(open, rootRef, panelRef);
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
  const label = T("Duration", "المدة", ar);
  const text = T(`${hours} hours`, hours >= 3 && hours <= 10 ? `${hours} ساعات` : `${hours} ساعة`, ar);
  return (
    <div className="group relative w-full min-w-0" ref={rootRef}>
      <span className={`pointer-events-none absolute start-5 top-1/2 z-10 -translate-y-1/2 transition-colors duration-base ease-standard group-hover:text-mk-blue-500 ${open ? "text-mk-blue-500" : "text-mk-ink-400"}`} aria-hidden="true">
        <Clock size={18} />
      </span>
      <span className="pointer-events-none absolute start-12 top-2 z-10 max-w-[calc(100%-3rem)] truncate mk-caption font-semibold text-mk-ink-900">{label}</span>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={`font-body mk-body-sm h-14 w-full cursor-pointer truncate rounded-pill border-0 pe-4 ps-12 pt-[1.125rem] text-start text-mk-fg transition-[background-color] duration-base ease-standard hover:bg-mk-ink-100 ${open ? "bg-mk-ink-100" : "bg-transparent"}`}
      >
        {text}
      </button>
      <DropdownPortal>
        <div
          ref={panelRef}
          role="dialog"
          aria-label={label}
          style={{ ...panelStyle, minWidth: undefined, width: Math.max(280, Number(panelStyle.minWidth) || 0) }}
          className={`z-[250] mk-glass-strong mk-pop-glass rounded-xl p-1 mk-menu-motion ${open ? "open" : ""}`}
          inert={!open}
        >
          <Stepper label={label} icon={<Clock size={16} />} value={hours} min={CHAUFFEUR_HOURS[0]} max={CHAUFFEUR_HOURS[CHAUFFEUR_HOURS.length - 1]} onChange={(n) => onChange(stepHours(hours, n > hours ? 1 : -1))} ar={ar} />
        </div>
      </DropdownPortal>
    </div>
  );
}

/** The bookable hour next to this one (up or down); the same hour at either end of the list. */
export function stepHours(hours: number, dir: 1 | -1) {
  const i = CHAUFFEUR_HOURS.indexOf(hours);
  const j = Math.min(CHAUFFEUR_HOURS.length - 1, Math.max(0, (i < 0 ? 0 : i) + dir));
  return CHAUFFEUR_HOURS[j];
}

/** The search form of "car with a driver". The service type (tabs) decides the fields: an airport transfer has an airport, an address, the moment, the
 *  passengers and the bags; a ride inside a city has a start, a destination, the moment and the passengers; a trip by the hour has a start, the moment, the
 *  hours and the passengers. The trip is one moment plus a route, never a pick-up and return period. Wraps itself in the same frosted bar as the self-drive form. */
export function ChauffeurSearchBar({
  values,
  onChange,
  onSearch,
  ar,
}: {
  values: ChauffeurValues;
  onChange: (patch: Partial<ChauffeurValues>) => void;
  onSearch: () => void;
  ar: boolean;
}) {
  const [tried, setTried] = useState(false);
  const missing = tried ? missingChauffeurFields(values) : [];
  const bad = (k: keyof ChauffeurValues) => missing.includes(k);
  const tabId = values.kind === "airport" ? (values.direction === "to" ? "airport-to" : "airport-from") : values.kind;

  // The place field means the airport for an airport transfer and the city otherwise, so a switch clears it (an airport is not a city).
  const pickTab = (t: (typeof TABS)[number]) => {
    const placeKind = (k: ChauffeurKind) => (k === "airport" ? "airport" : "city");
    onChange({ kind: t.kind, direction: t.direction, ...(placeKind(t.kind) !== placeKind(values.kind) ? { place: "" } : {}) });
  };

  const airports = CITIES.filter((c) => c.airport);
  const travelerProps = {
    passengers: Number(values.passengers) || 1,
    bags: Number(values.bags) || 0,
    // Bags are asked for every trip: an airport is now just a place in the location fields, so any ride can be to or from one.
    withBags: true,
    onChange: (patch: { passengers?: number; bags?: number }) => onChange({ ...(patch.passengers !== undefined ? { passengers: String(patch.passengers) } : {}), ...(patch.bags !== undefined ? { bags: String(patch.bags) } : {}) }),
    ar,
  };

  // The app finds the customer by itself: when the form has no place yet, the phone's location sets the nearest airport (airport transfer) or the nearest
  // city and the pick-up address (the other services). It asks once, never replaces a place the customer chose, and stays quiet if they say no.
  const latest = useRef(values);
  useEffect(() => {
    latest.current = values;
  });
  const position = useRef<{ lat: number; lng: number } | null>(null);
  const asked = useRef(false);
  useEffect(() => {
    const apply = (p: { lat: number; lng: number }) => {
      const v = latest.current;
      if (v.place) return;
      const near = (list: typeof CITIES) => list.reduce((a, b) => (distanceKm(p.lat, p.lng, b.lat, b.lng) < distanceKm(p.lat, p.lng, a.lat, a.lng) ? b : a));
      if (v.kind === "airport") return onChange({ place: near(CITIES.filter((c) => c.airport)).value });
      onChange({
        place: near(CITIES.filter((c) => !c.airport && !c.station)).value,
        ...(v.from ? {} : { from: T("My current location", "موقعي الحالي", ar), fromPin: `${p.lat.toFixed(5)},${p.lng.toFixed(5)}` }),
      });
    };
    if (values.place) return;
    if (position.current) return apply(position.current);
    if (asked.current || typeof navigator === "undefined" || !navigator.geolocation) return;
    asked.current = true;
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        position.current = { lat: coords.latitude, lng: coords.longitude };
        apply(position.current);
      },
      () => {},
      { timeout: 8000 },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [values.kind, values.place]);

  const submit = () => {
    if (missingChauffeurFields(values).length > 0) return setTried(true);
    onSearch();
  };

  const addressLabel =
    values.kind === "airport"
      ? values.direction === "from"
        ? T("Drop-off address", "عنوان الوصول", ar)
        : T("Pick-up address", "عنوان الانطلاق", ar)
      : T("Pick-up location", "نقطة الانطلاق", ar);

  return (
    <div className="relative z-30 mx-auto mt-3 w-full max-w-5xl">
      {/* The fade-in sits on the glass element itself: an opacity animation on a parent would flatten the blur behind the bar until it ended, and the surface would change colour when it did. */}
      <div className="mk-glass-strong mk-search-bar animate-[mk-fade-in_450ms_ease-out] rounded-[2rem] p-1 md:rounded-pill">
        <div className="flex flex-col gap-1 max-md:p-1 md:flex-row md:items-center md:gap-0">
          {/* 0. The service type. On a phone: four text tabs in one inline row, equal widths, no scrolling. From a tablet up: a drop-down segment of the bar.
              Either way the fields after it follow the choice. */}
          <div role="tablist" aria-label={T("Service type", "نوع الخدمة", ar)} style={{ gridTemplateColumns: `repeat(${VISIBLE_TABS.length}, minmax(0, 1fr))` }} className="relative grid h-11 items-center rounded-pill bg-mk-ink-100 p-1 md:hidden">
            {/* The same look as the rental-type chips above the form: a round container in the colour the bar's fields take on hover (mk-ink-100; a frosted one would just turn white on the white form and hide the active tab), the active tab white (the form's surface colour) with blue text, no border, a hairline shadow.
                The surface slides, one column wide, moved by one column per tab (the other way in right-to-left). */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute bottom-1 start-1 top-1 rounded-pill bg-mk-bg-elevated shadow-xs transition-transform duration-base ease-standard motion-reduce:transition-none"
              style={{ width: `calc((100% - 0.5rem) / ${VISIBLE_TABS.length})`, transform: `translateX(${(ar ? -1 : 1) * Math.max(0, VISIBLE_TABS.findIndex((t) => t.id === tabId)) * 100}%)` }}
            />
            {VISIBLE_TABS.map((t) => {
              const selected = t.id === tabId;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => pickTab(t)}
                  className={`relative z-10 flex h-9 min-w-0 cursor-pointer mk-body-sm items-center justify-center whitespace-nowrap rounded-pill border-0 bg-transparent px-2 transition-colors duration-base ease-standard ${selected ? "text-mk-blue-500" : "text-mk-ink-600 hover:text-mk-ink-900"}`}
                >
                  {T(t.en, t.ar, ar)}
                </button>
              );
            })}
          </div>
          <div className="min-w-0 flex-[0.8] max-md:hidden md:min-w-[11rem]">
            <Select
              segment
              icon={(() => {
                const Icon = VISIBLE_TABS.find((t) => t.id === tabId)?.icon ?? Plane;
                return <Icon size={18} />;
              })()}
              id="chauffeur-service"
              label={T("Service", "الخدمة", ar)}
              value={tabId}
              onChange={(e) => {
                const t = VISIBLE_TABS.find((x) => x.id === e.target.value);
                if (t) pickTab(t);
              }}
            >
              {VISIBLE_TABS.map((t) => {
                const Icon = t.icon;
                return (
                  <SelectOption key={t.id} value={t.id} icon={<Icon size={16} aria-hidden="true" />}>
                    {T(t.en, t.ar, ar)}
                  </SelectOption>
                );
              })}
            </Select>
          </div>
          {/* The line under the service type is only for the wide bar (side by side); on a phone the tabs have their own container. */}
          <div className="contents max-md:hidden">
            <Divider />
          </div>

          {/* 1. Where, for an airport transfer: the airport. (For the other services the city is chosen in the location field below.) */}
          {values.kind === "airport" && (
            <>
              <div className="min-w-0 flex-1">
                <ChauffeurLocationField
                  id="chauffeur-place"
                  label={T("Airport", "المطار", ar)}
                  icon={<Plane size={18} />}
                  mode="airport"
                  text={(() => {
                    const a = airports.find((c) => c.value === values.place);
                    return a ? T(a.en, a.ar, ar) : "";
                  })()}
                  place={values.place}
                  invalid={bad("place")}
                  placeholder={bad("place") ? T("Choose an airport", "اختر المطار", ar) : T("Search for an airport", "ابحث عن مطار", ar)}
                  onChange={(patch) => patch.place !== undefined && onChange({ place: patch.place })}
                  ar={ar}
                />
              </div>
              <Divider />
            </>
          )}

          {/* 2. When: one moment (the start), not a period. */}
          <div className="min-w-0 flex-[0.85] md:min-w-[12.5rem]">
            <DateTimePicker
              segment
              icon={<CalendarClock size={18} />}
              ar={ar}
              id="chauffeur-datetime"
              label={values.kind === "airport" && values.direction === "from" ? T("Arrival date & time", "تاريخ ووقت الوصول", ar) : T("Pick-up date & time", "تاريخ ووقت الانطلاق", ar)}
              placeholder={T("Add date", "أضف التاريخ", ar)}
              value={values.date ? `${values.date}T${values.time || CHAUFFEUR_DEFAULT_TIME}` : ""}
              min={nowISO()}
              onChange={(v) => {
                const [date, time] = v.split("T");
                onChange({ date, time });
              }}
            />
          </div>

          {/* 3. By the hour: how long. */}
          {values.kind === "hourly" && (
            <>
              <Divider />
              <div className="min-w-0 flex-[0.6] md:min-w-[8.5rem]">
                {/* Like passengers: on a wide screen a summary that opens a stepper, on a phone the counter in the row itself. */}
                <div className="max-md:hidden">
                  <DurationSegment hours={Number(values.hours) || CHAUFFEUR_HOURS[0]} onChange={(h) => onChange({ hours: String(h) })} ar={ar} />
                </div>
                <div className="md:hidden">
                  <PhoneCounter
                    label={T("Duration (hours)", "المدة (ساعات)", ar)}
                    icon={<Clock size={18} />}
                    value={Number(values.hours) || CHAUFFEUR_HOURS[0]}
                    min={CHAUFFEUR_HOURS[0]}
                    max={CHAUFFEUR_HOURS[CHAUFFEUR_HOURS.length - 1]}
                    onChange={(n) => onChange({ hours: String(stepHours(Number(values.hours) || CHAUFFEUR_HOURS[0], n > (Number(values.hours) || CHAUFFEUR_HOURS[0]) ? 1 : -1)) })}
                    ar={ar}
                  />
                </div>
              </div>
            </>
          )}
          <Divider />

          {/* 4. The route: where the trip starts (for an airport transfer, the customer's end), and for a ride inside the city, the destination. Each is an address
              field that can also take the current location or a pin on the map; the first one also chooses the city when there is no airport. */}
          <div className="min-w-0 flex-1">
            <ChauffeurLocationField
              id="chauffeur-from"
              label={addressLabel}
              icon={<MapPin size={18} />}
              text={values.from}
              pin={values.fromPin}
              place={values.place}
              withCities={values.kind !== "airport"}
              invalid={bad("from") || (values.kind !== "airport" && bad("place"))}
              placeholder={
                values.kind !== "airport" && bad("place") && values.from
                  ? T("Choose a city, use your location or pin the map", "اختر مدينة أو استخدم موقعك أو حدّد على الخريطة", ar)
                  : bad("from")
                    ? T("Add an address or a landmark", "أضف عنواناً أو معلماً", ar)
                    : T("Address, hotel or landmark", "عنوان أو فندق أو معلم", ar)
              }
              onChange={(patch) => {
                // The place follows the address: a pin or the phone's location sets the nearest airport (airport transfer) or city (the field itself sets
                // that), and a typed city name does the same when no place is chosen yet. A place the customer chose is not replaced by typing.
                let place = patch.place;
                if (values.kind === "airport") {
                  const pin = patch.pin ? patch.pin.split(",").map(Number) : null;
                  if (pin && Number.isFinite(pin[0]) && Number.isFinite(pin[1])) {
                    place = airports.reduce((a, b) => (distanceKm(pin[0], pin[1], b.lat, b.lng) < distanceKm(pin[0], pin[1], a.lat, a.lng) ? b : a)).value;
                  } else if (patch.text && !values.place) {
                    const q = patch.text.trim().toLowerCase();
                    const city = q ? CITIES.find((c) => !c.airport && !c.station && (q.includes(c.en.toLowerCase()) || patch.text!.includes(c.ar))) : undefined;
                    place = airports.find((a) => city && baseCity(a.value) === city.value)?.value;
                  }
                } else if (patch.text && patch.place === undefined) {
                  const q = patch.text.trim().toLowerCase();
                  const city = q ? CITIES.find((c) => !c.airport && !c.station && (q.includes(c.en.toLowerCase()) || patch.text!.includes(c.ar))) : undefined;
                  if (city) place = city.value;
                }
                onChange({
                  ...(patch.text !== undefined ? { from: patch.text } : {}),
                  ...(patch.pin !== undefined ? { fromPin: patch.pin } : {}),
                  ...(place !== undefined ? { place } : {}),
                });
              }}
              ar={ar}
            />
          </div>
          {values.kind === "city" && (
            <>
              <Divider />
              <div className="min-w-0 flex-1">
                <ChauffeurLocationField
                  id="chauffeur-to"
                  label={T("Destination", "الوجهة", ar)}
                  icon={<Route size={18} />}
                  text={values.to}
                  pin={values.toPin}
                  place={values.place}
                  withCities={false}
                  currentLocation={false}
                  invalid={bad("to")}
                  placeholder={bad("to") ? T("Add a destination", "أضف الوجهة", ar) : T("Address, hotel or landmark", "عنوان أو فندق أو معلم", ar)}
                  onChange={(patch) =>
                    onChange({
                      ...(patch.text !== undefined ? { to: patch.text } : {}),
                      ...(patch.pin !== undefined ? { toPin: patch.pin } : {}),
                    })
                  }
                  ar={ar}
                />
              </div>
            </>
          )}
          <Divider />

          {/* 5. Who and what: passengers, and the bags for an airport transfer, in one field (they only narrow the vehicle classes, and have defaults). */}
          <div className="min-w-0 flex-[0.8] md:min-w-[11rem]">
            {/* One field with both counters (opening a panel) on a wide screen; on a phone passengers and bags are two columns, each with its counter in place. */}
            <div className="max-md:hidden">
              <TravelersSegment {...travelerProps} />
            </div>
            <div className="grid grid-cols-2 gap-x-3 md:hidden">
              <PhoneCounter compact label={T("Passengers", "الركاب", ar)} icon={<Users size={18} />} value={travelerProps.passengers} min={1} max={8} onChange={(n) => travelerProps.onChange({ passengers: n })} ar={ar} />
              <div className="relative before:pointer-events-none before:absolute before:inset-y-3 before:-start-1.5 before:w-px before:bg-mk-ink-200/60">
                <PhoneCounter compact label={T("Bags", "الحقائب", ar)} icon={<Briefcase size={18} />} value={travelerProps.bags} min={0} max={8} onChange={(n) => travelerProps.onChange({ bags: n })} ar={ar} />
              </div>
            </div>
          </div>

          <Button
            size="lg"
            className="group shrink-0 self-center !h-14 !p-0 max-md:mt-1 max-md:!w-full md:!w-14"
            aria-label={T("Search for a car with a driver", "ابحث عن سيارة بسائق", ar)}
            title={T("Search for a car with a driver", "ابحث عن سيارة بسائق", ar)}
            onClick={submit}
          >
            <Search size={20} className="transition-[scale,rotate] duration-base ease-standard group-hover:scale-110 group-hover:-rotate-12 rtl:group-hover:rotate-12" />
          </Button>
        </div>
      </div>
    </div>
  );
}

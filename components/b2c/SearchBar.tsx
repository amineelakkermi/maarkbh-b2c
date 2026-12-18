"use client";

import { useEffect, useRef, useState } from "react";
import { CalendarRange, Building2, LoaderCircle, LocateFixed, MapPin, MapPinPlus, Pencil, Plane, Route, Search, TrainFront, X } from "lucide-react";
import { Button, DateRangeWithTime, DateTimePicker, DateTimeRangePicker, Input, Modal, ScrollArea } from "@/components/ui";
import { DropdownPortal } from "@/components/ui/DropdownPortal";
import { MONTHS_AR, MONTHS_EN } from "@/components/ui/dateGridUtils";
import { useDropdownPlacement } from "@/components/ui/useDropdownPlacement";
import { baseCity, CATEGORY_LABEL, CITIES, distanceKm, OTHER_SAUDI_CITIES } from "@/lib/b2c/data";
import { suggestPlaces, type PlaceSuggestion, type PlaceType } from "@/lib/b2c/locations";
import { isApiAbortError } from "@/lib/b2c/api";
import { serviceDates, useChauffeurSearch } from "@/lib/b2c/chauffeur-trip";
import { MapPinPicker } from "./MapPinPicker";
import { DeliveryFeeNote } from "./DeliveryFeeNote";
import { ListMapSwitch, type PlaceView } from "./ListMapSwitch";

const T = (en: string, ar: string, isAr: boolean) => (isAr ? ar : en);

/** Pick-up and return times ("HH:MM"), picked together with the date; a new search starts at 10:00. */
export type SearchValues = {
  city: string;
  pickup: string;
  dropoff: string;
  pickupTime: string;
  dropoffTime: string;
  /** Return in another city: undefined = off, "" = on but no city picked yet. */
  returnCity?: string;
  /** "lat,lng" of the customer when the pick-up was set from their own location: offices and cars are ordered by how near they are to it. */
  near?: string;
  /** "1" = rent the car with a driver (a chauffeur), left out for a self-drive rental. */
  driver?: string;
  /** With a driver: the vehicle class asked for and the passengers, which narrow the results. */
  vclass?: string;
  pax?: string;
  /** Backend place identifiers captured from the location typeahead — sent to the search API (city lat/lng is the documented fallback). */
  placeId?: string;
  placeType?: string;
  /** The API place's display names — heading/pill fallback for places with no local city row. */
  placeNameEn?: string;
  placeNameAr?: string;
  /** Return-city backend placeId (the contract accepts a placeId only — no coordinates). */
  returnPlaceId?: string;
  returnPlaceNameEn?: string;
  returnPlaceNameAr?: string;
};
/** Now as "YYYY-MM-DDTHH:mm", in the viewer's time zone: the earliest moment a trip can start. */
const nowISO = () => {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};

/** The search as URL params (a return city rides along only once one is picked). */
export function searchQuery({ returnCity, near, driver, vclass, pax, placeId, placeType, placeNameEn, placeNameAr, returnPlaceId, returnPlaceNameEn, returnPlaceNameAr, ...rest }: SearchValues) {
  const optional = { returnCity, near, driver, vclass, pax, placeId, placeType, placeNameEn, placeNameAr, returnPlaceId, returnPlaceNameEn, returnPlaceNameAr };
  return new URLSearchParams({ ...rest, ...Object.fromEntries(Object.entries(optional).filter((e): e is [string, string] => Boolean(e[1]))) });
}
export const DEFAULT_TIME = "10:00";
/** "14:30" → "2:30 PM" / "2:30 م". */
export function timeLabel(value: string, ar: boolean) {
  const [h, m] = value.split(":").map(Number);
  if (Number.isNaN(h)) return value;
  const h12 = h % 12 || 12;
  return `${h12}:${String(m).padStart(2, "0")} ${h < 12 ? (ar ? "ص" : "AM") : ar ? "م" : "PM"}`;
}

/** "search" starts a new search (landing, results). "edit" is the same form on a page that already has a trip: the button
 *  updates that trip, so it shows a pencil instead of the magnifier to make clear nothing new is being searched. */
export type SearchMode = "search" | "edit";

/** "2026-10-04" → "4/10"; empty → the "Add date" prompt. */
function shortDate(value: string, ar: boolean, withYear = true) {
  const [y, m, d] = value.split("-");
  return m && d ? `${Number(d)}/${Number(m)}${withYear ? `/${y}` : ""}` : T("Add date", "أضف التاريخ", ar);
}

/** The "return in another city" field: a segment with a type-ahead list of cities (and airports), like the pick-up city picker. */
function ReturnCityField({
  value,
  active,
  exclude,
  onChange,
  onClose,
  onLocate,
  invalid = false,
  focusKey = 0,
  ar,
  dense,
  pickup = false,
  idSuffix = "",
}: {
  /** Keeps ids unique when the same form is rendered twice on the page. */
  idSuffix?: string;
  /** The pick-up city field: always showing and never cleared; it lists what matches only while the customer types. */
  pickup?: boolean;
  value: string;
  /** Whether the field is showing (the toggle button shows otherwise): it stays mounted so the swap can fade. */
  active: boolean;
  /** The pick-up city: returning "in another city" never lists it. */
  exclude: string;
  /** The picked value plus its backend identifiers + names when it came from locations/suggest (undefined for a local row). */
  onChange: (v: string, place?: { placeId: number; placeType: PlaceType; nameEn: string; nameAr: string }) => void;
  onClose: () => void;
  /** The pick-up field's "use my location": the nearest city and where the customer is ("lat,lng"). */
  onLocate?: (city: string, near: string) => void;
  /** The search was tried with this field empty: it shows the validation state. */
  invalid?: boolean;
  /** Changes to ask the field to take focus (a search tried while it is empty). */
  focusKey?: number;
  ar: boolean;
  dense: boolean;
}) {
  const chosen = CITIES.find((c) => c.value === value);
  const [query, setQuery] = useState(chosen ? T(chosen.en, chosen.ar, ar) : "");
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const { style: panelStyle } = useDropdownPlacement(open, rootRef, panelRef, "start", `${typed ? query : ""}|${value}`);
  const inputRef = useRef<HTMLInputElement>(null);
  // Phones (like Booking.com): the field opens a full-screen sheet with its own search box at the top and the list right under it, so the on-screen
  // keyboard never covers the list or zooms the page; the field itself is only a button there.
  const [phone, setPhone] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [sheetText, setSheetText] = useState("");
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const sync = () => setPhone(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);
  useEffect(() => {
    if (!sheet) return;
    const keep = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = keep;
    };
  }, [sheet]);
  const openSheet = () => {
    setSheetText("");
    setSheet(true);
  };
  const blurTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Focus (and so open the list) only when the customer turns the field on — not when a page loads with it already on.
  useEffect(() => {
    if (focusKey > 0) inputRef.current?.focus();
  }, [focusKey]);
  const wasActive = useRef(active);
  useEffect(() => {
    if (active && !wasActive.current) inputRef.current?.focus();
    wasActive.current = active;
  }, [active]);
  // Like Booking.com's location field: nothing is listed until the customer types; then a short, flat list of what matches, best match first, each with
  // its kind (city, airport, train station) and where it is. Choosing one closes the list.
  // Opening a field that already holds a place lists the places matching it (as Booking does after the clear button), so the customer can switch to a nearby one.
  const shownText = !typed && chosen ? T(chosen.en, chosen.ar, ar) : query;
  const q = (sheet ? sheetText : shownText).trim().toLowerCase();
  type Spot = { value: string; en: string; ar: string; kind: "city" | "airport" | "station"; /** A Saudi city no office serves yet: found by search, not selectable. */ soon?: boolean; /** Backend identifiers when the spot came from locations/suggest. */ placeId?: number; placeType?: PlaceType };
  const spots: Spot[] = [
    ...CITIES.filter((c) => c.value !== exclude).map((c) => ({ value: c.value, en: c.en, ar: c.ar, kind: (c.airport ? "airport" : c.station ? "station" : "city") as Spot["kind"] })),
    ...OTHER_SAUDI_CITIES.map((c) => ({ ...c, kind: "city" as const, soon: true })),
  ];
  const KIND_RANK = { city: 0, airport: 1, station: 2 };
  const rankOf = (c: Spot) => (c.en.toLowerCase().startsWith(q) || c.ar.startsWith(q) ? 0 : 1) * 10 + KIND_RANK[c.kind] + (c.soon ? 4 : 0);
  // Typing: a short list of what matches. Opening a field that holds a place: everything in that place's city (the city, its airport, train station).
  const browsing = (sheet ? !sheetText.trim() : !typed) && chosen ? baseCity(chosen.value) : null;
  const suggesting = !browsing && !q;
  // Live city suggestions while typing — debounced, latest-only and keyed to
  // the query they answered; a failure falls back to the local list.
  const [remote, setRemote] = useState<{ for: string; items: PlaceSuggestion[] | null } | null>(null);
  const [busy, setBusy] = useState(false);
  const seq = useRef(0);
  useEffect(() => {
    if (!q || browsing) return;
    const id = ++seq.current;
    const ctrl = new AbortController();
    const timer = setTimeout(() => {
      setBusy(true);
      suggestPlaces({ q, limit: 10, placeTypes: ["City"], signal: ctrl.signal })
        .then((items) => {
          if (id === seq.current) setRemote({ for: q, items });
        })
        .catch((err) => {
          if (id === seq.current && !isApiAbortError(err)) setRemote({ for: q, items: null });
        })
        .finally(() => {
          if (id === seq.current) setBusy(false);
        });
    }, 300);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [q, browsing]);
  // An API item resolves to a local row by name so the picked place keeps its
  // catalogue value; an unknown name shows as "coming soon" — not selectable.
  const apiSpot = (p: PlaceSuggestion): Spot => {
    const local = spots.find(
      (c) => c.kind === "city" && (c.en.toLowerCase() === p.nameEn.toLowerCase() || c.ar === p.nameAr),
    );
    return {
      ...(local ?? { value: `place-${p.placeId}`, en: p.nameEn, ar: p.nameAr, kind: "city" as const, soon: true }),
      placeId: p.placeId,
      placeType: p.placeType,
    };
  };
  const localTyped = q
    ? spots
        .filter((c) => c.en.toLowerCase().includes(q) || c.ar.includes(q))
        .sort((a, b) => rankOf(a) - rankOf(b))
    : [];
  const remoteItems = remote?.for === q ? remote.items : null;
  const matches = browsing
    ? spots.filter((c) => baseCity(c.value) === browsing).sort((a, b) => KIND_RANK[a.kind] - KIND_RANK[b.kind])
    : q
      ? remoteItems
        ? [...remoteItems.filter((p) => p.placeType === "City").map(apiSpot), ...localTyped.filter((c) => c.kind !== "city")]
            .sort((a, b) => rankOf(a) - rankOf(b))
            .slice(0, 8)
        : localTyped.slice(0, 5)
      : // Nothing typed and nothing chosen yet: every city as a suggestion, each followed by its airport, train station.
        spots
          .filter((c) => c.kind === "city" && !c.soon)
          .flatMap((city) => [city, ...spots.filter((c) => c.kind !== "city" && baseCity(c.value) === city.value).sort((a, b) => KIND_RANK[a.kind] - KIND_RANK[b.kind])]);
  // The pick-up field also offers the customer's own location: the nearest city to where they are.
  const [geo, setGeo] = useState<"idle" | "busy" | "failed">("idle");
  // The pick-up field can also take a pin on the map (the nearest city, as with "use my location"): the List / Map switch swaps what the panel (or the
  // phone's sheet) shows. The ref lets the blur timer see the current view.
  const [view, setView] = useState<PlaceView>("list");
  const viewRef = useRef<PlaceView>("list");
  useEffect(() => {
    viewRef.current = view;
  }, [view]);
  // While the map shows, focus moving around inside it does not close the panel, so a click outside does (and Escape).
  useEffect(() => {
    if (!open || view !== "map") return;
    const close = () => {
      setOpen(false);
      setView("list");
    };
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (rootRef.current?.contains(t) || panelRef.current?.contains(t)) return;
      close();
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, view]);
  const useMyLocation = () => {
    if (!navigator.geolocation) return setGeo("failed");
    setGeo("busy");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const near = CITIES.filter((c) => !c.airport && !c.station).reduce((a, b) =>
          distanceKm(coords.latitude, coords.longitude, b.lat, b.lng) < distanceKm(coords.latitude, coords.longitude, a.lat, a.lng) ? b : a,
        );
        setGeo("idle");
        pick({ value: near.value, en: near.en, ar: near.ar, kind: "city" });
        onLocate?.(near.value, `${coords.latitude.toFixed(5)},${coords.longitude.toFixed(5)}`);
      },
      () => setGeo("failed"),
      { timeout: 8000 },
    );
  };
  const cityOf = (c: Spot) => CITIES.find((x) => x.value === baseCity(c.value));
  /** The chosen place's city: where the map opens. */
  const cityOf2 = () => (chosen ? CITIES.find((x) => x.value === baseCity(chosen.value)) : undefined);
  const pick = (c: Spot) => {
    onChange(c.value, c.placeId != null && c.placeType ? { placeId: c.placeId, placeType: c.placeType, nameEn: c.en, nameAr: c.ar } : undefined);
    setQuery(T(c.en, c.ar, ar));
    setTyped(false);
    setOpen(false);
    setSheet(false);
    setView("list");
  };

  // The map view of the pick-up field: a pin sets the nearest city. It keeps the delivery fee rule of the map it replaces.
  const mapView = pickup ? (
    <MapPinPicker
      center={{ lat: cityOf2()?.lat ?? 24.7136, lng: cityOf2()?.lng ?? 46.6753 }}
      radiusKm={cityOf2()?.radiusKm ?? 35}
      cityLabel={cityOf2() ? T(cityOf2()!.en, cityOf2()!.ar, ar) : T("Riyadh", "الرياض", ar)}
      value={null}
      address=""
      onConfirm={(p) => {
        const near = CITIES.filter((c) => !c.airport && !c.station).reduce((a, b) => (distanceKm(p.lat, p.lng, b.lat, b.lng) < distanceKm(p.lat, p.lng, a.lat, a.lng) ? b : a));
        pick({ value: near.value, en: near.en, ar: near.ar, kind: "city" });
        onLocate?.(near.value, `${p.lat.toFixed(5)},${p.lng.toFixed(5)}`);
      }}
      footer={<DeliveryFeeNote ar={ar} />}
      ar={ar}
    />
  ) : null;

  const list = (
    <ul role="listbox" className="m-0 list-none p-0">
      {pickup && (
        <li role="option" aria-selected={false}>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={useMyLocation}
            disabled={geo === "busy"}
            className="flex w-full cursor-pointer items-center gap-3 rounded-md border-0 bg-transparent px-3 py-2 text-start text-mk-ink-900 transition-colors duration-base ease-standard hover:bg-mk-ink-50 disabled:cursor-default"
          >
            {geo === "busy" ? <LoaderCircle size={16} className="shrink-0 animate-spin text-mk-blue-500" aria-hidden="true" /> : <LocateFixed size={16} className="shrink-0 text-mk-blue-500" aria-hidden="true" />}
            <span className="min-w-0 flex-1">
              <span className="mk-body-sm block truncate font-medium text-mk-blue-600">{T("Use my current location", "استخدم موقعي الحالي", ar)}</span>
              <span className={`mk-caption block truncate ${geo === "failed" ? "text-mk-danger" : "text-mk-ink-500"}`}>
                {geo === "failed"
                  ? T("Couldn't get your location. Allow location access or type a place.", "تعذّر تحديد موقعك. اسمح بالوصول إلى الموقع أو اكتب مكاناً.", ar)
                  : geo === "busy"
                    ? T("Finding your location…", "جارٍ تحديد موقعك…", ar)
                    : T("Shows the nearest offices and cars", "يعرض أقرب المكاتب والمركبات إليك", ar)}
              </span>
            </span>
          </button>
        </li>
      )}
      {suggesting && matches.length > 0 && <li role="presentation" className="mk-caption px-3 pb-1 pt-3 font-semibold text-mk-ink-500">{T("Suggested cities", "مدن مقترحة", ar)}</li>}
      {q && busy && <li className="mk-caption flex items-center gap-2 px-3 py-2 text-mk-ink-500"><LoaderCircle size={14} className="animate-spin" aria-hidden="true" />{T("Searching…", "جارٍ البحث…", ar)}</li>}
      {q && !busy && matches.length === 0 && <li className="mk-body-sm px-3 py-2 text-mk-ink-500">{T("No matching place", "لا يوجد مكان مطابق", ar)}</li>}
      {matches.map((c) => {
        const Icon = c.kind === "airport" ? Plane : c.kind === "station" ? TrainFront : Building2;
        const where = cityOf(c);
        return (
          <li key={`${c.kind}-${c.value}-${c.en}`} role="option" aria-selected={c.value === value} className={c.kind !== "city" && matches.some((m) => m.kind === "city" && baseCity(m.value) === baseCity(c.value)) ? "ms-6" : undefined}>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => pick(c)}
              disabled={c.soon}
              className={`flex w-full items-center gap-3 rounded-md border-0 bg-transparent px-3 py-2 text-start text-mk-ink-900 transition-colors duration-base ease-standard ${c.soon ? "cursor-default opacity-60" : "cursor-pointer hover:bg-mk-ink-50"}`}
            >
              <Icon size={16} className="shrink-0 text-mk-ink-500" aria-hidden="true" />
              <span className="min-w-0 flex-1">
                <span className="mk-body-sm block truncate font-medium">{T(c.en, c.ar, ar)}</span>
                {/* Search matches say where each is; the grouped lists (a city and what is in it) already show that by their layout, so one line each. */}
                {!suggesting && !browsing && (
                  <span className="mk-caption block truncate text-mk-ink-500">
                    {c.soon ? T("Coming soon — no offices there yet", "قريباً — لا توجد مكاتب بعد", ar) : c.kind === "city" ? T("Saudi Arabia", "المملكة العربية السعودية", ar) : where ? `${T(where.en, where.ar, ar)}${ar ? "، " : ", "}${T("Saudi Arabia", "المملكة العربية السعودية", ar)}` : ""}
                  </span>
                )}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );

  return (
    <div className={`group relative w-full min-w-0 transition-opacity duration-base ease-standard ${active ? "" : "pointer-events-none opacity-0"}`} aria-hidden={!active} inert={!active} ref={rootRef}>
      {pickup ? <MapPin size={18} className={`pointer-events-none absolute ${dense ? "start-4" : "start-5"} top-1/2 z-10 -translate-y-1/2 transition-colors duration-base ease-standard group-hover:text-mk-blue-500 ${open ? "text-mk-blue-500" : "text-mk-ink-400"}`} aria-hidden="true" /> : <Route size={18} className={`pointer-events-none absolute ${dense ? "start-4" : "start-5"} top-1/2 z-10 -translate-y-1/2 transition-colors duration-base ease-standard group-hover:text-mk-blue-500 ${open ? "text-mk-blue-500" : "text-mk-ink-400"}`} aria-hidden="true" />}
      <label htmlFor={(pickup ? "pickup-city" : "return-city") + idSuffix} className={`max-md:hidden pointer-events-none absolute ${dense ? "top-1" : "top-2"} ${dense ? "start-11" : "start-12"} z-10 max-w-[calc(100%-3rem)] truncate mk-caption font-semibold ${invalid ? "text-mk-danger" : "text-mk-ink-900"}`}>
        {pickup ? T("City or airport", "المدينة أو المطار", ar) : T("Return city", "مدينة الإرجاع", ar)}
      </label>
      <span className="pointer-events-none absolute start-12 top-1/2 z-10 -translate-y-1/2 mk-caption font-semibold text-mk-ink-900 md:hidden">{pickup ? T("City or airport", "المدينة أو المطار", ar) : T("Return city", "مدينة الإرجاع", ar)}</span>
      <input
        ref={inputRef}
        id={(pickup ? "pickup-city" : "return-city") + idSuffix}
        role="combobox"
        aria-expanded={open}
        aria-autocomplete="list"
        autoComplete="off"
        // The chosen place can change from outside (a URL, another control): the text follows it unless the customer is typing.
        value={shownText}
        placeholder={invalid ? T("Choose a pick-up place", "اختر مكان الاستلام", ar) : T("City, airport or train station", "مدينة أو مطار أو محطة قطار", ar)}
        aria-invalid={invalid || undefined}
        readOnly={phone}
        onFocus={(e) => {
          if (phone) {
            e.currentTarget.blur();
            openSheet();
            return;
          }
          // Coming back to the field before the last blur's timer ran: that timer must not close the list that is opening now.
          if (blurTimer.current) clearTimeout(blurTimer.current);
          // An unfinished edit survives blur (blur only hides it behind the chosen-city fallback): bring it back so the text and the open list agree.
          setTyped(query.trim() !== "");
          setOpen(true);
          e.currentTarget.select();
        }}
        // The field keeps focus after a pick (the list closes but the caret stays), so a click on it opens the list again.
        onClick={() => (phone ? openSheet() : setOpen(true))}
        onChange={(e) => {
          setQuery(e.target.value);
          setTyped(true);
          setOpen(true);
          // Return city: typing drops the chosen one. Pick-up city: emptying the field empties the city too (it stays empty, offering the suggestions and "my location").
          if (value && (!pickup || e.target.value.trim() === "")) onChange("");
        }}
        onBlur={() => {
          blurTimer.current = setTimeout(() => {
            // The map view has its own inputs and buttons: focus moving into them is not leaving the field (an outside click closes it, below).
            if (viewRef.current === "map") return;
            setOpen(false);
            // A completed name commits like a row click (typing "الدمام" then leaving picks الدمام). Anything else stays
            // exactly as the customer typed it — the field never substitutes the default city for their text.
            if (pickup) {
              const pickable = matches.filter((m) => !m.soon);
              const commit =
                pickable.find((m) => m.en.toLowerCase() === q || m.ar === query.trim()) ??
                (pickable.length === 1 ? pickable[0] : undefined);
              if (commit) pick(commit);
            }
          }, 120);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" && matches.find((m) => !m.soon)) {
            e.preventDefault();
            pick(matches.find((m) => !m.soon)!);
          } else if (e.key === "Escape") setOpen(false);
        }}
        className={`font-body mk-body-sm w-full truncate rounded-pill border-0 bg-transparent text-start text-mk-fg outline-none transition-[background-color] duration-base ease-standard ${invalid ? "placeholder:text-mk-danger ring-2 ring-mk-danger/60" : "placeholder:text-mk-ink-400"} hover:bg-mk-ink-100 focus:bg-mk-ink-100 ${open ? "bg-mk-ink-100" : ""} ${dense ? "h-11 pt-4 ps-11" : "h-14 pt-[1.125rem] ps-12"} pe-10 max-md:pt-0 max-md:text-end max-md:ps-[9rem]`}
      />
      {(!pickup || shownText) && (
      <button
        type="button"
        aria-label={pickup ? T("Clear", "مسح", ar) : T("Remove return city", "إزالة مدينة الإرجاع", ar)}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => {
          if (pickup) {
            // The pick-up city can't be left empty: the text clears to type a new place (an unfinished search falls back to the chosen city).
            // Focus first: the field's focus handler marks the text as "not typed" (showing the chosen city again), and the clear must come after it.
            inputRef.current?.focus();
            setQuery("");
            setTyped(true);
            setOpen(true);
            if (value) onChange("");
            return;
          }
          setQuery("");
          setTyped(false);
          setOpen(false);
          onClose();
        }}
        className="absolute end-3 top-1/2 z-10 flex h-6 w-6 -translate-y-1/2 max-md:end-2 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent text-mk-ink-400 hover:bg-mk-ink-200 hover:text-mk-ink-900"
      >
        <X size={14} aria-hidden="true" />
      </button>
      )}
      <DropdownPortal>
        {!phone && (
        <div ref={panelRef} style={{ ...panelStyle, minWidth: undefined, width: Math.max(320, Number(panelStyle.minWidth) || 0) }} className={`z-[250] mk-glass-strong mk-pop-glass rounded-xl p-1 mk-menu-motion ${open ? "open" : ""}`}>
          {/* The map is for phones only (the List / Map switch is in the phone sheet below); a wide screen shows the list. */}
          <ScrollArea data-lenis-prevent className="max-h-[260px]" contentClassName="overscroll-contain">
          {list}
          </ScrollArea>
        </div>
        )}
      </DropdownPortal>
      {/* Phones: the app's full-screen dialog with its pill search field on top and the list under it (Booking.com's flow in this design system). */}
      <Modal open={phone && sheet} onClose={() => setSheet(false)} title={pickup ? T("Enter pick-up location", "أدخل مكان الاستلام", ar) : T("Enter return city", "أدخل مدينة الإرجاع", ar)}>
        {pickup && view === "map" ? (
          <div dir={ar ? "rtl" : "ltr"} className="flex h-full flex-col gap-3 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-1">
            <ListMapSwitch view={view} onChange={setView} ar={ar} />
            <div className="min-h-0 flex-1">{mapView}</div>
          </div>
        ) : (
        <div dir={ar ? "rtl" : "ltr"} className={`flex h-full flex-col gap-3 px-4 pb-4 ${pickup ? "pt-1" : "pt-4"}`}>
          {pickup && <ListMapSwitch view={view} onChange={setView} ar={ar} />}
          <Input
            variant="muted"
            className="!rounded-pill"
            autoFocus
            autoComplete="off"
            value={sheetText}
            onChange={(e) => setSheetText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && q && matches.find((m) => !m.soon)) {
                e.preventDefault();
                pick(matches.find((m) => !m.soon)!);
              }
            }}
            placeholder={T("City, airport or train station", "مدينة أو مطار أو محطة قطار", ar)}
            icon={<Search size={16} aria-hidden="true" />}
            suffix={
              sheetText ? (
                <button
                  type="button"
                  aria-label={T("Clear", "مسح", ar)}
                  onClick={() => setSheetText("")}
                  className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent text-mk-ink-400 hover:bg-mk-ink-200 hover:text-mk-ink-900"
                >
                  <X size={14} aria-hidden="true" />
                </button>
              ) : undefined
            }
          />
          <ScrollArea data-lenis-prevent className="min-h-0 flex-1" contentClassName="overscroll-contain">
            {list}
          </ScrollArea>
        </div>
        )}
      </Modal>
    </div>
  );
}

/** Airbnb-style search bar contents: borderless segments split by hairlines and a
 *  round search button. Wrap it in a pill Card (hero) or a fixed pill (results). */
export function SearchFields({
  values,
  onChange,
  onSearch,
  ar,
  dense = false,
  mode = "search",
  separateTimes = false,
  splitPickers = false,
  hideButton = false,
  idSuffix = "",
}: {
  /** Keeps ids unique when the form is rendered twice (wide header and the drop-down). */
  idSuffix?: string;
  values: SearchValues;
  onChange: (patch: Partial<SearchValues>) => void;
  onSearch: () => void;
  ar: boolean;
  /** Shorter fields (44px) — used by the results page header. */
  dense?: boolean;
  mode?: SearchMode;
  /** Pick-up and return each get their own time of day (DateRangeWithTime) instead of sharing one. */
  separateTimes?: boolean;
  /** Pick-up and return are two separate date-and-time fields (a calendar plus hour/minute/AM-PM each) instead of one range field. */
  splitPickers?: boolean;
  /** No search button: the page applies every change by itself (results and car screens). */
  hideButton?: boolean;
}) {
  const [cityTried, setCityTried] = useState(0);
  const returnCity = values.returnCity ?? null;
  const onReturnCityChange = (v: string | null, place?: { placeId: number; placeType: PlaceType; nameEn: string; nameAr: string }) =>
    onChange({
      returnCity: v ?? undefined,
      returnPlaceId: place ? String(place.placeId) : undefined,
      returnPlaceNameEn: place?.nameEn,
      returnPlaceNameAr: place?.nameAr,
    });
  const edit = mode === "edit";
  const Icon = edit ? Pencil : Search;
  // The button's tooltip names the place chosen in the city field; before one is chosen it says what can be searched.
  const place = CITIES.find((c) => c.value === values.city);
  // The length of the rental, shown in the return field (a same-day return counts as one day).
  const rentalDays = values.pickup && values.dropoff ? Math.max(1, Math.round((Date.parse(`${values.dropoff}T00:00:00`) - Date.parse(`${values.pickup}T00:00:00`)) / 86_400_000)) : 0;
  const hint = place ? T(`Search in ${place.en}`, `ابحث في ${place.ar}`, ar) : T("City, airport or train station", "مدينة أو مطار أو محطة قطار", ar);
  const label = edit ? T("Update trip", "تعديل الرحلة", ar) : T("Search cars", "ابحث عن سيارة", ar);
  return (
    <div className="flex flex-col gap-1 max-md:p-1 md:flex-row md:items-center md:gap-0">
      <div className={`min-w-0 ${dense ? "flex-[0.7] md:w-[13.5rem] md:flex-none" : "flex-1"}`}>
        {/* Type-ahead over the cities and each city's airport — picking an airport swaps the results banner photo too. */}
        <ReturnCityField pickup idSuffix={idSuffix} value={values.city} active exclude="" onChange={(v, place) => onChange({ city: v, near: undefined, placeId: place ? String(place.placeId) : undefined, placeType: place?.placeType, placeNameEn: place?.nameEn, placeNameAr: place?.nameAr })} onLocate={(city, near) => onChange({ city, near, placeId: undefined, placeType: undefined, placeNameEn: undefined, placeNameAr: undefined })} invalid={cityTried > 0 && !values.city} focusKey={cityTried} onClose={() => {}} ar={ar} dense={dense} />
      </div>
      <span className={`${dense ? "md:h-6" : "md:h-8"} h-px w-[calc(100%-2rem)] shrink-0 self-center bg-mk-ink-200/60 md:w-px`} aria-hidden="true" />
      {/* With two times the field text is longer ("22/10 · 05:00 PM → 28/10 · 05:00 PM · 6 days"), so this segment takes more of the bar. */}
      {splitPickers ? (
        <>
          <div className="min-w-0 flex-[0.85] md:min-w-[12.5rem]">
            <DateTimePicker
              segment
              dense={dense}
              icon={<CalendarRange size={18} />}
              ar={ar}
              id={`pickup-datetime${idSuffix}`}
              label={T("Pick-up date & time", "تاريخ ووقت الاستلام", ar)}
              placeholder={T("Add date", "أضف التاريخ", ar)}
              value={values.pickup ? `${values.pickup}T${values.pickupTime || DEFAULT_TIME}` : ""}
              min={nowISO()}
              range={values.pickup && values.dropoff ? { start: values.pickup, end: values.dropoff } : undefined}
              // The calendar picks the whole range: pick-up day first, then the return day.
              onPickEnd={(day) => onChange({ dropoff: day, dropoffTime: values.dropoffTime || values.pickupTime || DEFAULT_TIME })}
              onChange={(v) => {
                const [day, time] = v.split("T");
                const patch: Partial<SearchValues> = { pickup: day, pickupTime: time };
                // A return that now falls before the pick-up moves to the pick-up moment.
                if (values.dropoff && `${values.dropoff}T${values.dropoffTime || DEFAULT_TIME}` < v) {
                  patch.dropoff = day;
                  patch.dropoffTime = time;
                }
                onChange(patch);
              }}
            />
          </div>
          <span className={`${dense ? "md:h-6" : "md:h-8"} h-px w-[calc(100%-2rem)] shrink-0 self-center bg-mk-ink-200/60 md:w-px`} aria-hidden="true" />
          <div className="min-w-0 flex-[0.85] md:min-w-[12.5rem]">
            <DateTimePicker
              segment
              dense={dense}
              icon={<CalendarRange size={18} />}
              ar={ar}
              id={`return-datetime${idSuffix}`}
              label={T("Return date & time", "تاريخ ووقت الإرجاع", ar)}
              suffix={rentalDays > 0 ? (rentalDays === 1 ? T("1 day", "يوم", ar) : T(`${rentalDays} days`, `${rentalDays} أيام`, ar)) : undefined}
              placeholder={T("Add date", "أضف التاريخ", ar)}
              value={values.dropoff ? `${values.dropoff}T${values.dropoffTime || values.pickupTime || DEFAULT_TIME}` : ""}
              min={values.pickup ? `${values.pickup}T${values.pickupTime || DEFAULT_TIME}` : nowISO()}
              range={values.pickup && values.dropoff ? { start: values.pickup, end: values.dropoff } : undefined}
              onChange={(v) => {
                const [day, time] = v.split("T");
                onChange({ dropoff: day, dropoffTime: time });
              }}
            />
          </div>
        </>
      ) : (
      <div className={`min-w-0 ${separateTimes ? "flex-1 md:flex-[1.4]" : "flex-1 md:flex-[1.2] md:min-w-[17rem]"}`}>
        {separateTimes ? (
          <DateRangeWithTime
            dense={dense}
            icon={<CalendarRange size={18} />}
            ar={ar}
            label={T("Pick-up & return", "الاستلام والإرجاع", ar)}
            placeholder={T("Add dates", "أضف التواريخ", ar)}
            start={values.pickup}
            end={values.dropoff}
            startTime={values.pickupTime || DEFAULT_TIME}
            endTime={values.dropoffTime || values.pickupTime || DEFAULT_TIME}
            min={nowISO()}
            onChange={({ start, end, startTime, endTime }) => onChange({ pickup: start, dropoff: end, pickupTime: startTime, dropoffTime: endTime })}
          />
        ) : (
          // One field for the rental period, with one time for both ends: a daily rental ends at the hour it starts.
          <DateTimeRangePicker
            dense={dense}
            icon={<CalendarRange size={18} />}
            ar={ar}
            label={T("Pick-up & return", "الاستلام والإرجاع", ar)}
            placeholder={T("Add dates", "أضف التواريخ", ar)}
            start={values.pickup}
            end={values.dropoff}
            time={values.pickupTime || DEFAULT_TIME}
            min={nowISO()}
            onChange={({ start, end, time }) => onChange({ pickup: start, dropoff: end, pickupTime: time, dropoffTime: time })}
          />
        )}
      </div>
      )}
      {(
        <>
          <span className={`${dense ? "md:h-6" : "md:h-8"} h-px w-[calc(100%-2rem)] shrink-0 self-center bg-mk-ink-200/60 md:w-px`} aria-hidden="true" />
          <div className={`grid min-w-0 flex-[0.7] ${dense ? "md:w-[13.5rem] md:flex-none" : "md:min-w-[9.5rem]"}`}>
            <button
              type="button"
              role="switch"
              aria-checked={false}
              aria-hidden={returnCity != null}
              tabIndex={returnCity == null ? 0 : -1}
              onClick={() => onReturnCityChange("")}
              className={`group relative col-start-1 row-start-1 flex w-full min-w-0 cursor-pointer items-center overflow-hidden whitespace-nowrap rounded-pill border-0 bg-transparent pe-4 text-start transition-[background-color,opacity] duration-base ease-standard hover:bg-mk-ink-100 ${returnCity == null ? "" : "pointer-events-none opacity-0"} ${dense ? "h-11 ps-11" : "h-14 ps-12"}`}
            >
              <MapPinPlus
                size={18}
                aria-hidden="true"
                className={`pointer-events-none absolute ${dense ? "start-4" : "start-5"} top-1/2 -translate-y-1/2 text-mk-ink-400 transition-colors duration-base ease-standard group-hover:text-mk-blue-500`}
              />
              <span className="mk-body-sm min-w-0 flex-1 truncate font-body text-mk-fg">{T("Return in another city", "إرجاع في مدينة أخرى", ar)}</span>
            </button>
            <div className="col-start-1 row-start-1 min-w-0">
              <ReturnCityField
                idSuffix={idSuffix}
                value={returnCity ?? ""}
                active={returnCity != null}
                exclude={values.city}
                onChange={onReturnCityChange}
                onClose={() => onReturnCityChange(null)}
                ar={ar}
                dense={dense}
              />
            </div>
          </div>
        </>
      )}
      {!hideButton && (
      <Button
        size="lg"
        className={`group shrink-0 self-center !p-0 max-md:mt-1 max-md:!w-full ${dense ? "!h-11 md:!w-11" : "!h-14 md:!w-14"}`}
        aria-label={label}
        title={hint}
        // A search needs a pick-up place: with the field emptied, the button stays enabled and the field shows what is missing.
        onClick={() => (values.city ? onSearch() : setCityTried((n) => n + 1))}
      >
        {/* Editing the trip on a phone: the button says "Apply" (the pencil is already on the pill above the form). */}
        <Icon
          size={edit ? 18 : 20}
          className={`transition-[scale,rotate] duration-base ease-standard group-hover:scale-110 group-hover:-rotate-12 rtl:group-hover:rotate-12 ${edit ? "max-md:hidden" : ""}`}
        />
        {edit && <span className="mk-body-sm font-medium md:hidden">{T("Apply", "تطبيق", ar)}</span>}
      </Button>
      )}
    </div>
  );
}

/** The collapsed form of the bar: a one-line summary of the current search. */
export function SearchSummary({ values, ar, onClick, mode = "search", hideIcon = false }: { values: SearchValues; ar: boolean; onClick: () => void; mode?: SearchMode; hideIcon?: boolean }) {
  const Icon = mode === "edit" ? Pencil : Search;
  const c = CITIES.find((x) => x.value === values.city) ??
    (values.placeNameEn ? { en: values.placeNameEn, ar: values.placeNameAr ?? values.placeNameEn } : undefined);
  const rc = CITIES.find((x) => x.value === values.returnCity) ??
    (values.returnPlaceNameEn ? { en: values.returnPlaceNameEn, ar: values.returnPlaceNameAr ?? values.returnPlaceNameEn } : undefined);
  const saved = useChauffeurSearch(values);
  const chauffeur = saved
    ? {
        kind: saved.values.kind,
        destinationsCount: 1 + saved.extraDestinations.length,
        dates: serviceDates(saved),
        time: values.pickupTime,
        hours: saved.values.hours,
        vehicleClass: saved.vehicleClass,
      }
    : null;

  const isDriver = values.driver === "1";
  const destLabel = chauffeur
    ? chauffeur.kind === "hourly"
      ? T(`By the hour · ${chauffeur.hours}h`, `بالساعة · ${chauffeur.hours} ساعات`, ar)
      : chauffeur.destinationsCount === 1
        ? T("1 destination", "وجهة واحدة", ar)
        : chauffeur.destinationsCount === 2
          ? T("2 destinations", "وجهتان", ar)
          : T(`${chauffeur.destinationsCount} destinations`, `${chauffeur.destinationsCount} وجهات`, ar)
    : T("With driver", "بسائق", ar);
  const classLabel = chauffeur ? T(CATEGORY_LABEL[chauffeur.vehicleClass].en, CATEGORY_LABEL[chauffeur.vehicleClass].ar, ar) : "";
  const datesShort = chauffeur && chauffeur.dates.length > 0
    ? chauffeur.dates.slice(0, 2).map((d) => shortDate(d, ar, false)).join(ar ? "، " : ", ") + (chauffeur.dates.length > 2 ? ` +${chauffeur.dates.length - 2}` : "")
    : shortDate(values.pickup, ar, false);
  const datesFull = chauffeur && chauffeur.dates.length > 0
    ? chauffeur.dates.length === 1
      ? `${shortDate(chauffeur.dates[0], ar)} · ${timeLabel(chauffeur.time, ar)}`
      : chauffeur.dates.slice(0, 3).map((d) => shortDate(d, ar, false)).join(ar ? "، " : ", ") + (chauffeur.dates.length > 3 ? ` +${chauffeur.dates.length - 3}` : "")
    : `${shortDate(values.pickup, ar)} · ${timeLabel(values.pickupTime, ar)}`;
  // One month: "19–21/11" instead of "19/11 – 21/11" (the pill on a phone has little room).
  // The length of the rental (a same-day return counts as one day), as in the return field of the wide form.
  const days = values.pickup && values.dropoff ? Math.max(1, Math.round((Date.parse(`${values.dropoff}T00:00:00`) - Date.parse(`${values.pickup}T00:00:00`)) / 86_400_000)) : 0;
  const daysLabel = days === 1 ? T("1 day", "يوم", ar) : T(`${days} days`, `${days} أيام`, ar);
  const sameMonth = values.pickup.slice(0, 7) === values.dropoff.slice(0, 7) && values.pickup.length === 10;
  // The dates in words a customer reads at a glance: "19 – 21 نوفمبر" / "Nov 19–21" (two months: "19/11 – 2/12").
  const monthName = sameMonth ? (ar ? MONTHS_AR : MONTHS_EN.map((m) => m.slice(0, 3)))[Number(values.pickup.split("-")[1]) - 1] : "";
  const dayOf = (v: string) => Number(v.split("-")[2]);
  const rangeLabel = sameMonth
    ? ar
      ? `${dayOf(values.pickup)} – ${dayOf(values.dropoff)} ${monthName}`
      : `${monthName} ${dayOf(values.pickup)}–${dayOf(values.dropoff)}`
    : `${shortDate(values.pickup, ar, false)} – ${shortDate(values.dropoff, ar, false)}`;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={T("Edit search", "تعديل البحث", ar)}
      className={`flex h-8 max-w-full min-w-0 cursor-pointer overflow-hidden items-center gap-3 rounded-pill border-0 bg-transparent ps-4 max-md:gap-2 max-md:ps-3 max-xl:pe-3 max-sm:ps-2.5 max-sm:pe-2.5 md:ps-4 ${hideIcon ? "pe-4" : "pe-0"}`}
    >
      {/* On a phone the pill is one line at every width: the place, a hairline, then the dates, the time and the length of the rental. On the narrowest
          phones the text is a notch smaller and the place gets less room, so it still fits between the menu and the logo. */}
      <span className="flex min-w-0 items-center justify-center gap-2 max-[479px]:gap-1.5 sm:hidden">
        <span className="mk-body-sm flex min-w-0 shrink items-center gap-2 font-semibold text-mk-ink-900 max-[479px]:gap-1.5 max-[479px]:!text-[12px]">
          <span className="max-w-[7rem] truncate max-[479px]:max-w-[3.5rem]">
            {c ? T(c.en, c.ar, ar) : ""}
            {rc && ` ${ar ? "←" : "→"} ${T(rc.en, rc.ar, ar)}`}
          </span>
          <span className="h-4 w-px shrink-0 bg-mk-ink-200/60" aria-hidden="true" />
        </span>
        <span className="mk-body-sm shrink-0 whitespace-nowrap text-mk-ink-600 max-[479px]:!text-[12px]">
          {isDriver ? (
            <>
              {destLabel}
              {datesShort && ` · ${datesShort}`}
            </>
          ) : (
            <>
              {/* The usual trip starts and ends at the same hour: say it once, after the dates. */}
              {values.pickupTime === values.dropoffTime
                ? `${rangeLabel} · ${timeLabel(values.pickupTime, ar).replace(" ", "")}`
                : `${shortDate(values.pickup, ar, false)} ${timeLabel(values.pickupTime, ar).replace(" ", "")} – ${shortDate(values.dropoff, ar, false)} ${timeLabel(values.dropoffTime, ar).replace(" ", "")}`}
              {days > 0 && ` · ${daysLabel}`}
            </>
          )}
        </span>
      </span>
      <span className="mk-body-sm min-w-0 truncate font-semibold text-mk-ink-900 max-sm:hidden">
        {c ? T(c.en, c.ar, ar) : ""}
        {rc && ` ${ar ? "←" : "→"} ${T(rc.en, rc.ar, ar)}`}
      </span>
      <span className="h-5 w-px bg-mk-ink-200/60 max-sm:hidden" aria-hidden="true" />
      {isDriver ? (
        <>
          <span className="mk-body-sm whitespace-nowrap text-mk-ink-600 max-sm:hidden">
            {destLabel}
            {classLabel && ` · ${classLabel}`}
          </span>
          <span className="h-5 w-px bg-mk-ink-200/60 max-sm:hidden" aria-hidden="true" />
          <span className="mk-body-sm whitespace-nowrap text-mk-ink-600 max-sm:hidden">{datesFull}</span>
        </>
      ) : (
        <>
          <span className="mk-body-sm whitespace-nowrap text-mk-ink-600 max-sm:hidden">{shortDate(values.pickup, ar)} · {timeLabel(values.pickupTime, ar)}</span>
          <span className="h-5 w-px bg-mk-ink-200/60 max-sm:hidden" aria-hidden="true" />
          <span className="mk-body-sm whitespace-nowrap text-mk-ink-600 max-sm:hidden">{shortDate(values.dropoff, ar)} · {timeLabel(values.dropoffTime, ar)}{days > 0 && ` · ${daysLabel}`}</span>
        </>
      )}
      {!hideIcon && (
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-mk-blue-500 text-white max-xl:hidden">
        <Icon size={mode === "edit" ? 14 : 15} />
      </span>
      )}
    </button>
  );
}

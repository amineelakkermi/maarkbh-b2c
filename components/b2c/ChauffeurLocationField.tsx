"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Building2, LoaderCircle, LocateFixed, MapPin, Plane, Search, TrainFront, X } from "lucide-react";
import { Input, Modal, ScrollArea } from "@/components/ui";
import { DropdownPortal } from "@/components/ui/DropdownPortal";
import { useDropdownPlacement } from "@/components/ui/useDropdownPlacement";
import type { LatLng } from "@/components/b2c/DeliveryMapPopover";
import { MapPinPicker } from "@/components/b2c/MapPinPicker";
import { ListMapSwitch } from "@/components/b2c/ListMapSwitch";
import { baseCity, CITIES, CITY_PLACES, distanceKm } from "@/lib/b2c/data";

const T = (en: string, ar: string, isAr: boolean) => (isAr ? ar : en);

const CITY_LIST = CITIES.filter((c) => !c.airport && !c.station);
const AIRPORT_LIST = CITIES.filter((c) => c.airport);
const nearest = (list: typeof CITIES, p: LatLng) => list.reduce((a, b) => (distanceKm(p.lat, p.lng, b.lat, b.lng) < distanceKm(p.lat, p.lng, a.lat, a.lng) ? b : a));
const pinText = (p: LatLng) => `${p.lat.toFixed(5)},${p.lng.toFixed(5)}`;
const parsePin = (v: string): LatLng | null => {
  const [lat, lng] = v.split(",").map(Number);
  return Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;
};

/** What the field reports when the customer picks a way to say where: the text shown in it, the pin ("lat,lng") when it came from the map or the phone's
 *  location, and the place (a CITIES value: the city, or in airport mode the airport). */
export type LocationPatch = { text?: string; pin?: string; place?: string };

/** The "where" fields of the chauffeur form, opened the way the self-drive city field opens: a list under the field on a wide screen, a full-screen sheet
 *  with its own search box on a phone. Two modes:
 *  - address (default): an address typed freely, with "use my current location", "choose on the map" and, with `withCities`, the cities (so the city and the
 *    address are one field);
 *  - airport: the airport is chosen from a searchable list of airports (or "use my current location", which picks the nearest one). */
export function ChauffeurLocationField({
  id,
  label,
  icon,
  text = "",
  pin = "",
  place,
  mode = "address",
  withCities = false,
  currentLocation = true,
  invalid,
  placeholder,
  onChange,
  ar,
}: {
  id: string;
  label: string;
  icon: ReactNode;
  /** Address mode: the address typed (or filled in). Airport mode: the name of the chosen airport. */
  text: string;
  /** "lat,lng" of the pin or of the phone's location, if the text came from one (address mode). */
  pin?: string;
  /** The chosen city or airport (a CITIES value): where the map opens, and what the list marks as chosen. */
  place: string;
  mode?: "address" | "airport";
  withCities?: boolean;
  /** Offer "use my current location" (the pick-up does; a destination is somewhere the customer is going to, not where they are). */
  currentLocation?: boolean;
  invalid: boolean;
  placeholder: string;
  onChange: (patch: LocationPatch) => void;
  ar: boolean;
}) {
  const airport = mode === "airport";
  const [open, setOpen] = useState(false);
  // "map" swaps what the field shows (the sheet on a phone, the panel under the field on a wide screen) from the list to a map to pin a place on.
  const [view, setView] = useState<"list" | "map">("list");
  const [geo, setGeo] = useState<"idle" | "busy" | "failed">("idle");
  // Airport mode filters its list by what is typed, without changing the chosen airport until one is picked.
  const [query, setQuery] = useState("");
  const [typed, setTyped] = useState(false);
  // Phones: the field is only a button that opens a full-screen sheet (the same flow as the self-drive city field).
  const [phone, setPhone] = useState(false);
  const [sheet, setSheet] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const { style: panelStyle } = useDropdownPlacement(open, rootRef, panelRef, "start", `${text}|${query}`);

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
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (rootRef.current?.contains(t) || panelRef.current?.contains(t)) return;
      setOpen(false);
      setTyped(false);
      setView("list");
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        setTyped(false);
        setView("list");
      }
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const shown = airport ? (typed ? query : text) : text;
  const q = (airport ? (typed ? query : "") : (text ?? "")).trim().toLowerCase();
  const chosenCity = CITY_LIST.find((c) => c.value === place);
  // Address mode: typing narrows the cities; an empty field (or one holding a city's own name) lists them all.
  const showAllCities = !q || (chosenCity && (chosenCity.en.toLowerCase() === q || chosenCity.ar === q));
  // Address mode lists the determined city as a group: the city, and indented under it its airport and train station and its districts and landmarks. The city is the one chosen, the one the phone's location gave (an airport's city counts), or the one the typed text names.
  // Text that matches only a place's own name lists the matching places flat. Choosing a row fills in the address and, for a place, its pin.
  const cityHit = airport ? undefined : q ? CITY_LIST.find((c) => c.en.toLowerCase() === q || c.ar === q || (q.length >= 2 && (c.en.toLowerCase().startsWith(q) || c.ar.startsWith(q)))) : chosenCity ?? CITY_LIST.find((c) => c.value === baseCity(place));
  const groupCity = cityHit;
  const groupSpots = groupCity ? CITIES.filter((c) => (c.airport || c.station) && baseCity(c.value) === groupCity.value) : [];
  const groupPlaces = groupCity ? (CITY_PLACES[groupCity.value] ?? []) : [];
  // The other cities (those that are not the group above), narrowed by what is typed.
  const cities = (!airport ? (showAllCities ? CITY_LIST : CITY_LIST.filter((c) => c.en.toLowerCase().includes(q) || c.ar.includes(q))) : []).filter((c) => c.value !== groupCity?.value);
  const placeResults = (() => {
    if (airport || groupCity || !q) return [];
    const all = CITY_LIST.flatMap((c) => (CITY_PLACES[c.value] ?? []).map((pl) => ({ ...pl, city: c })));
    return all.filter((pl) => pl.en.toLowerCase().includes(q) || pl.ar.includes(q)).slice(0, 8);
  })();
  // Typing "airport" or "station" (or part of a name) lists the matching airports and train stations of every city, flat, each with its city under it.
  const spotResults = !airport && q && !groupCity ? CITIES.filter((c) => (c.airport || c.station) && (c.en.toLowerCase().includes(q) || c.ar.includes(q))) : [];
  const airports = airport ? (q ? AIRPORT_LIST.filter((c) => c.en.toLowerCase().includes(q) || c.ar.includes(q)) : AIRPORT_LIST) : [];

  const close = () => {
    setOpen(false);
    setSheet(false);
    setTyped(false);
    setView("list");
  };

  const useMyLocation = () => {
    if (!navigator.geolocation) return setGeo("failed");
    setGeo("busy");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const p = { lat: coords.latitude, lng: coords.longitude };
        setGeo("idle");
        close();
        if (airport) {
          const a = nearest(AIRPORT_LIST, p);
          onChange({ place: a.value, text: T(a.en, a.ar, ar) });
        } else {
          onChange({ text: T("My current location", "موقعي الحالي", ar), pin: pinText(p), ...(withCities ? { place: nearest(CITY_LIST, p).value } : {}) });
        }
      },
      () => setGeo("failed"),
      { timeout: 8000 },
    );
  };

  const mapCity = chosenCity ?? (place ? CITY_LIST.find((c) => place.startsWith(c.value)) : undefined) ?? CITY_LIST[0];
  const mapView = (
    <MapPinPicker
      center={{ lat: mapCity.lat, lng: mapCity.lng }}
      radiusKm={mapCity.radiusKm ?? 30}
      cityLabel={T(mapCity.en, mapCity.ar, ar)}
      value={parsePin(pin)}
      address={text}
      onConfirm={(p, address) => {
        close();
        onChange({ text: address || T("Pinned location", "موقع محدد على الخريطة", ar), pin: pinText(p), ...(withCities ? { place: nearest(CITY_LIST, p).value } : {}) });
      }}
      ar={ar}
    />
  );
  // List / Map as a switch at the top (address mode only; the airport field has no map).
  const viewSwitch = airport ? null : <ListMapSwitch view={view} onChange={setView} ar={ar} />;
  const row = "flex w-full cursor-pointer items-center gap-3 rounded-md border-0 bg-transparent px-3 py-2 text-start text-mk-ink-900 transition-colors duration-base ease-standard hover:bg-mk-ink-50 disabled:cursor-default";

  const list = (
    <ul id={`${id}-list`} role="listbox" className="m-0 list-none p-0">
      {/* The airport field has no "use my current location": the airport is already chosen from the phone's location when the form opens. */}
      {!airport && currentLocation && (
        <li role="option" aria-selected={false}>
          <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={useMyLocation} disabled={geo === "busy"} className={row}>
            {geo === "busy" ? <LoaderCircle size={16} className="shrink-0 animate-spin text-mk-blue-500" aria-hidden="true" /> : <LocateFixed size={16} className="shrink-0 text-mk-blue-500" aria-hidden="true" />}
            <span className="min-w-0 flex-1">
              <span className="mk-body-sm block truncate font-medium text-mk-blue-600">{T("Use my current location", "استخدم موقعي الحالي", ar)}</span>
              {geo !== "idle" && (
                <span className={`mk-caption block truncate ${geo === "failed" ? "text-mk-danger" : "text-mk-ink-500"}`}>
                  {geo === "failed" ? T("Couldn't get your location. Allow location access or type a place.", "تعذّر تحديد موقعك. اسمح بالوصول إلى الموقع أو اكتب مكاناً.", ar) : T("Finding your location…", "جارٍ تحديد موقعك…", ar)}
                </span>
              )}
            </span>
          </button>
        </li>
      )}
      {groupCity && (
        <>
          <li role="option" aria-selected={groupCity.value === place}>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                close();
                onChange({ text: T(groupCity.en, groupCity.ar, ar), pin: "", ...(withCities ? { place: groupCity.value } : {}) });
              }}
              className={`${row} mt-1`}
            >
              <Building2 size={16} className="shrink-0 text-mk-ink-500" aria-hidden="true" />
              <span className="mk-body-sm min-w-0 flex-1 truncate font-medium">{T(groupCity.en, groupCity.ar, ar)}</span>
            </button>
          </li>
          {groupSpots.map((c) => (
            <li key={c.value} role="option" aria-selected={false} className="ms-6">
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  close();
                  onChange({ text: T(c.en, c.ar, ar), pin: "", ...(withCities ? { place: groupCity.value } : {}) });
                }}
                className={row}
              >
                {c.airport ? <Plane size={16} className="shrink-0 text-mk-ink-500" aria-hidden="true" /> : <TrainFront size={16} className="shrink-0 text-mk-ink-500" aria-hidden="true" />}
                <span className="mk-body-sm min-w-0 flex-1 truncate font-medium">{T(c.en, c.ar, ar)}</span>
              </button>
            </li>
          ))}
          {groupPlaces.map((pl) => (
            <li key={`${groupCity.value}-${pl.en}`} role="option" aria-selected={false} className="ms-6">
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  close();
                  onChange({
                    text: `${T(pl.en, pl.ar, ar)}${ar ? "، " : ", "}${T(groupCity.en, groupCity.ar, ar)}`,
                    pin: pinText({ lat: pl.lat, lng: pl.lng }),
                    ...(withCities ? { place: groupCity.value } : {}),
                  });
                }}
                className={row}
              >
                <MapPin size={16} className="shrink-0 text-mk-ink-500" aria-hidden="true" />
                <span className="mk-body-sm min-w-0 flex-1 truncate font-medium">{T(pl.en, pl.ar, ar)}</span>
              </button>
            </li>
          ))}
        </>
      )}
      {cities.length > 0 && <li role="presentation" className="mk-caption px-3 pb-1 pt-3 font-semibold text-mk-ink-500">{groupCity ? T("Other cities", "مدن أخرى", ar) : T("Cities", "المدن", ar)}</li>}
      {cities.map((c) => (
        <li key={c.value} role="option" aria-selected={c.value === place}>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              close();
              onChange({ text: T(c.en, c.ar, ar), pin: "", ...(withCities ? { place: c.value } : {}) });
            }}
            className={row}
          >
            <Building2 size={16} className="shrink-0 text-mk-ink-500" aria-hidden="true" />
            <span className="mk-body-sm min-w-0 flex-1 truncate font-medium">{T(c.en, c.ar, ar)}</span>
          </button>
        </li>
      ))}
      {placeResults.length > 0 && <li role="presentation" className="mk-caption px-3 pb-1 pt-3 font-semibold text-mk-ink-500">{T("Suggested places", "أماكن مقترحة", ar)}</li>}
      {placeResults.map((pl) => (
        <li key={`${pl.city.value}-${pl.en}`} role="option" aria-selected={false}>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              close();
              onChange({
                text: `${T(pl.en, pl.ar, ar)}${ar ? "، " : ", "}${T(pl.city.en, pl.city.ar, ar)}`,
                pin: pinText({ lat: pl.lat, lng: pl.lng }),
                ...(withCities ? { place: pl.city.value } : {}),
              });
            }}
            className={row}
          >
            <MapPin size={16} className="shrink-0 text-mk-ink-500" aria-hidden="true" />
            <span className="min-w-0 flex-1">
              <span className="mk-body-sm block truncate font-medium">{T(pl.en, pl.ar, ar)}</span>
              <span className="mk-caption block truncate text-mk-ink-500">{T(pl.city.en, pl.city.ar, ar)}</span>
            </span>
          </button>
        </li>
      ))}
      {spotResults.length > 0 && <li role="presentation" className="mk-caption px-3 pb-1 pt-3 font-semibold text-mk-ink-500">{T("Airports and stations", "المطارات والمحطات", ar)}</li>}
      {spotResults.map((c) => {
        const city = CITY_LIST.find((x) => x.value === baseCity(c.value));
        return (
          <li key={c.value} role="option" aria-selected={false}>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                close();
                onChange({ text: T(c.en, c.ar, ar), pin: "", ...(withCities && city ? { place: city.value } : {}) });
              }}
              className={row}
            >
              {c.airport ? <Plane size={16} className="shrink-0 text-mk-ink-500" aria-hidden="true" /> : <TrainFront size={16} className="shrink-0 text-mk-ink-500" aria-hidden="true" />}
              <span className="min-w-0 flex-1">
                <span className="mk-body-sm block truncate font-medium">{T(c.en, c.ar, ar)}</span>
                {city && <span className="mk-caption block truncate text-mk-ink-500">{T(city.en, city.ar, ar)}</span>}
              </span>
            </button>
          </li>
        );
      })}
      {airport && airports.length > 0 && <li role="presentation" className="mk-caption px-3 pb-1 pt-3 font-semibold text-mk-ink-500">{T("Airports", "المطارات", ar)}</li>}
      {airports.map((c) => (
        <li key={c.value} role="option" aria-selected={c.value === place}>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              close();
              onChange({ place: c.value, text: T(c.en, c.ar, ar) });
            }}
            className={row}
          >
            <Plane size={16} className="shrink-0 text-mk-ink-500" aria-hidden="true" />
            <span className="mk-body-sm min-w-0 flex-1 truncate font-medium">{T(c.en, c.ar, ar)}</span>
          </button>
        </li>
      ))}
      {!airport && q && !groupCity && cities.length === 0 && placeResults.length === 0 && spotResults.length === 0 && <li className="mk-body-sm px-3 py-2 text-mk-ink-500">{T("No matching place", "لا يوجد مكان مطابق", ar)}</li>}
      {airport && q && airports.length === 0 && <li className="mk-body-sm px-3 py-2 text-mk-ink-500">{T("No matching airport", "لا يوجد مطار مطابق", ar)}</li>}
    </ul>
  );

  return (
    <div className="group relative w-full min-w-0" ref={rootRef}>
      <span className={`pointer-events-none absolute start-5 top-1/2 z-10 -translate-y-1/2 transition-colors duration-base ease-standard group-hover:text-mk-blue-500 ${open ? "text-mk-blue-500" : "text-mk-ink-400"}`} aria-hidden="true">
        {icon}
      </span>
      <label htmlFor={id} className={`pointer-events-none absolute start-12 top-2 z-10 max-w-[calc(100%-3rem)] truncate mk-caption font-semibold max-md:hidden ${invalid ? "text-mk-danger" : "text-mk-ink-900"}`}>
        {label}
      </label>
      <span className="pointer-events-none absolute start-12 top-1/2 z-10 -translate-y-1/2 mk-caption font-semibold text-mk-ink-900 md:hidden">{label}</span>
      <input
        id={id}
        role="combobox"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        aria-autocomplete="list"
        autoComplete="off"
        value={shown}
        placeholder={placeholder}
        aria-invalid={invalid || undefined}
        readOnly={phone}
        onFocus={(e) => {
          if (phone) {
            e.currentTarget.blur();
            setSheet(true);
            return;
          }
          setOpen(true);
          if (airport) e.currentTarget.select();
        }}
        onClick={() => (phone ? setSheet(true) : setOpen(true))}
        onChange={(e) => {
          setOpen(true);
          if (airport) {
            setQuery(e.target.value);
            setTyped(true);
          } else {
            // Typing means the address is the customer's own words: a pin from before no longer describes it.
            onChange({ text: e.target.value, pin: "" });
          }
        }}
        className={`font-body mk-body-sm h-14 w-full truncate rounded-pill border-0 bg-transparent pe-4 ps-12 pt-[1.125rem] text-start text-mk-fg outline-none transition-[background-color] duration-base ease-standard hover:bg-mk-ink-100 focus:bg-mk-ink-100 max-md:pt-0 max-md:text-end max-md:ps-[9rem] ${open ? "bg-mk-ink-100" : ""} ${invalid ? "ring-2 ring-mk-danger/60 placeholder:text-mk-danger" : "placeholder:text-mk-ink-400"}`}
      />
      <DropdownPortal>
        {!phone && (
          <div
            ref={panelRef}
            style={{ ...panelStyle, minWidth: undefined, width: Math.max(320, Number(panelStyle.minWidth) || 0) }}
            className={`z-[250] mk-glass-strong mk-pop-glass rounded-xl p-1 mk-menu-motion ${open ? "open" : ""}`}
            inert={!open}
          >
            {/* The map is for phones only (the List / Map switch is in the phone sheet below); a wide screen shows the list. */}
            <ScrollArea data-lenis-prevent className="max-h-[300px]" contentClassName="overscroll-contain">
              {list}
            </ScrollArea>
          </div>
        )}
      </DropdownPortal>
      {/* Phones: the app's full-screen dialog with its pill search field on top and the list under it, like the self-drive city field. */}
      <Modal open={phone && sheet} onClose={close} title={label}>
        {view === "map" ? (
          <div dir={ar ? "rtl" : "ltr"} className="flex h-full flex-col gap-3 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-1">
            {viewSwitch}
            <div className="min-h-0 flex-1">{mapView}</div>
          </div>
        ) : (
        <div dir={ar ? "rtl" : "ltr"} className="flex h-full flex-col gap-3 px-4 pb-4 pt-1">
          {viewSwitch}
          <Input
            variant="muted"
            className="!rounded-pill"
            autoFocus
            autoComplete="off"
            value={shown}
            onChange={(e) => {
              if (airport) {
                setQuery(e.target.value);
                setTyped(true);
              } else {
                onChange({ text: e.target.value, pin: "" });
              }
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                if (airport && airports[0] && q) {
                  onChange({ place: airports[0].value, text: T(airports[0].en, airports[0].ar, ar) });
                }
                close();
              }
            }}
            placeholder={placeholder}
            icon={<Search size={16} aria-hidden="true" />}
            suffix={
              shown ? (
                <button
                  type="button"
                  aria-label={T("Clear", "مسح", ar)}
                  onClick={() => {
                    if (airport) {
                      setQuery("");
                      setTyped(true);
                    } else onChange({ text: "", pin: "" });
                  }}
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

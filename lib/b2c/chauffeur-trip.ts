"use client";

import { useMemo, useSyncExternalStore } from "react";
import { CITIES, CITY_PLACES, distanceKm } from "@/lib/b2c/data";
import { CHAUFFEUR_DEFAULT_TIME, EMPTY_CHAUFFEUR, type ChauffeurKind, type ChauffeurValues } from "@/lib/b2c/chauffeur";

/** The "car with a driver" search the customer made, kept on this device until it becomes a request; and the trip as a request carries it
 *  (hours, destinations, kilometres and what each destination costs), so the office and the customer read the same thing. */

export const CHAUFFEUR_STORAGE_KEY = "mk-chauffeur-search";
export const CHAUFFEUR_EVENT = "mk-chauffeur-updated";

export type VehicleClass = "sedan" | "suv" | "luxury";

/** A destination after the first one. */
export type ExtraDestination = {
  id: string;
  from: string;
  fromPin: string;
  fromEdited?: boolean;
  to: string;
  toPin: string;
  date: string;
  time: string;
};

/** What each service type asks on its own: where and when (and the hours, or the destinations after the first). The vehicle,
 *  passengers and bags are the same whichever type is chosen. */
export type KindInputs = {
  fields: Pick<ChauffeurValues, "place" | "from" | "fromPin" | "to" | "toPin" | "date" | "time" | "hours">;
  extraDestinations: ExtraDestination[];
};
/** The inputs of the service types that are not the one being searched, kept so that coming back to a type finds them as they were. */
export type ParkedInputs = Partial<Record<ChauffeurKind, KindInputs>>;

export type ChauffeurSearch = { values: ChauffeurValues; extraDestinations: ExtraDestination[]; vehicleClass: VehicleClass; parked?: ParkedInputs };

export type TripStop = {
  from: string;
  to: string;
  date: string;
  time: string;
  /** Approximate road distance, km; null when a place was typed freely and has no point on the map. */
  km: number | null;
  /** This destination's share of the day's car rent and driver fee, SAR (VAT included). */
  amount: number;
};

export type ChauffeurTrip = {
  kind: Extract<ChauffeurKind, "city" | "hourly">;
  /** By the hour only. */
  hours?: number;
  passengers: number;
  bags: number;
  vehicleClass: VehicleClass;
  stops: TripStop[];
  /** The car's daily km allowance, and the charge per km over it (settled when the car comes back). */
  kmPerDay: number | "unlimited";
  extraKmCost: number | null;
};

export function readChauffeurSearch(raw: string | null): ChauffeurSearch | null {
  if (!raw) return null;
  try {
    const saved = JSON.parse(raw) as { values?: Partial<ChauffeurValues>; extraDestinations?: ExtraDestination[]; vehicleClass?: VehicleClass; parked?: ParkedInputs };
    if (!saved.values) return null;
    const values: ChauffeurValues = { ...EMPTY_CHAUFFEUR, ...saved.values, kind: saved.values.kind === "hourly" ? "hourly" : "city" };
    return {
      values,
      extraDestinations: values.kind === "city" && Array.isArray(saved.extraDestinations) ? saved.extraDestinations : [],
      vehicleClass: saved.vehicleClass ?? "sedan",
      parked: saved.parked ?? {},
    };
  } catch {
    return null;
  }
}

/** The days the driver is booked, earliest first: each date once. */
export const serviceDates = (s: ChauffeurSearch) =>
  [...new Set([s.values.date, ...s.extraDestinations.map((d) => d.date)].filter(Boolean))].sort();

const subscribe = (cb: () => void) => {
  window.addEventListener(CHAUFFEUR_EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(CHAUFFEUR_EVENT, cb);
    window.removeEventListener("storage", cb);
  };
};
const snapshot = () => {
  try {
    return window.localStorage.getItem(CHAUFFEUR_STORAGE_KEY);
  } catch {
    return null;
  }
};

/** The saved search, only when it is the one behind this trip (with a driver, same city and first day); null otherwise. */
export function useChauffeurSearch(trip: { driver?: string; city: string; pickup: string }): ChauffeurSearch | null {
  const raw = useSyncExternalStore(subscribe, snapshot, () => null);
  const saved = useMemo(() => readChauffeurSearch(raw), [raw]);
  if (!saved || trip.driver !== "1") return null;
  return (saved.values.place || "riyadh") === trip.city && serviceDates(saved)[0] === trip.pickup ? saved : null;
}

/** The days a trip is charged for: with a driver, the days the driver is booked; else the length of the rental. */
export const billedDays = (search: ChauffeurSearch | null, rentalDays: number | null) =>
  search ? serviceDates(search).length || 1 : rentalDays;

/** How a driver booking is counted wherever its price is shown: the hours, or the number of destinations. */
export function chauffeurCount(kind: string, destinations: number, hours: number, ar: boolean) {
  if (kind === "hourly") return ar ? `${hours === 2 ? "ساعتان" : hours > 10 ? `${hours} ساعة` : `${hours} ساعات`}` : `${hours} hours`;
  if (!ar) return destinations === 1 ? "1 destination" : `${destinations} destinations`;
  return destinations === 1 ? "وجهة واحدة" : destinations === 2 ? "وجهتان" : destinations > 10 ? `${destinations} وجهة` : `${destinations} وجهات`;
}
export const searchCount = (s: ChauffeurSearch, ar: boolean) =>
  chauffeurCount(s.values.kind, 1 + s.extraDestinations.length, Number(s.values.hours), ar);
export const tripCount = (t: ChauffeurTrip, ar: boolean) => chauffeurCount(t.kind, t.stops.length, t.hours ?? 0, ar);

/** The kind of booking as a request names it: with a driver, by destination or by the hour. */
export const driverTypeLabel = (trip: ChauffeurTrip | undefined, ar: boolean) =>
  !trip ? (ar ? "بسائق" : "With driver")
  : trip.kind === "hourly" ? (ar ? "بسائق · بالساعة" : "With driver · by the hour")
  : ar ? "بسائق · بالوجهة" : "With driver · by destination";

/** Roads are longer than the straight line between two points: an estimate until a routing service gives the real distance. */
const ROAD_FACTOR = 1.3;

function pointOf(text: string, pin: string): { lat: number; lng: number } | null {
  const [lat, lng] = (pin || "").split(",").map(Number);
  if (pin && Number.isFinite(lat) && Number.isFinite(lng)) return { lat, lng };
  const t = text.trim().toLowerCase();
  if (!t) return null;
  const city = CITIES.find((c) => c.en.toLowerCase() === t || c.ar === t);
  if (city) return city;
  const [name, cityName = ""] = t.split(/\s*[,،]\s*/);
  for (const c of CITIES) {
    if (cityName && c.en.toLowerCase() !== cityName && c.ar !== cityName) continue;
    const place = (CITY_PLACES[c.value] ?? []).find((p) => p.en.toLowerCase() === name || p.ar === name);
    if (place) return place;
  }
  return null;
}

function roadKm(from: { text: string; pin: string }, to: { text: string; pin: string }) {
  const a = pointOf(from.text, from.pin);
  const b = pointOf(to.text, to.pin);
  return a && b ? Math.round(distanceKm(a.lat, a.lng, b.lat, b.lng) * ROAD_FACTOR * 10) / 10 : null;
}

/** The trip as the request carries it. `dayCost` is one service day of this car with its driver (VAT included); destinations on the same day share it. */
export function chauffeurTripOf(search: ChauffeurSearch, dayCost: number, policy: { kmPerDay: number | "unlimited"; extraKmCost: number | null }): ChauffeurTrip {
  const v = search.values;
  const kind = v.kind === "hourly" ? "hourly" : "city";
  const raw =
    kind === "hourly"
      ? [{ from: v.from, fromPin: v.fromPin, to: "", toPin: "", date: v.date, time: v.time }]
      : [v, ...search.extraDestinations];
  const sorted = [...raw].sort((a, b) => `${a.date}T${a.time}`.localeCompare(`${b.date}T${b.time}`));
  const stops = sorted.map((s, i) => {
    const sameDay = sorted.filter((x) => x.date === s.date).length;
    const share = Math.round((dayCost / sameDay) * 100) / 100;
    // The last destination of a day takes what rounding left, so the destinations add up to the day exactly.
    const lastOfDay = sorted[i + 1]?.date !== s.date;
    return {
      from: s.from,
      to: s.to,
      date: s.date,
      time: s.time || CHAUFFEUR_DEFAULT_TIME,
      km: kind === "hourly" ? null : roadKm({ text: s.from, pin: s.fromPin }, { text: s.to, pin: s.toPin }),
      amount: lastOfDay ? Math.round((dayCost - share * (sameDay - 1)) * 100) / 100 : share,
    };
  });
  return {
    kind,
    ...(kind === "hourly" ? { hours: Number(v.hours) || 0 } : {}),
    passengers: Number(v.passengers) || 1,
    bags: Number(v.bags) || 0,
    vehicleClass: search.vehicleClass,
    stops,
    kmPerDay: policy.kmPerDay,
    extraKmCost: policy.extraKmCost,
  };
}

"use client";

import { useMemo, useSyncExternalStore } from "react";
import { defaultTrip } from "@/lib/b2c/data";
import { DEFAULT_TIME, type SearchValues } from "./SearchBar";

const subscribe = () => () => {};

export const plusDays = (day: string, n: number) => {
  const d = new Date(`${day}T00:00:00`);
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

/** 10:00, unless the pick-up is today and that has already passed: then the next full hour (or now, late in the evening). */
function defaultPickupTime(pickup: string) {
  const now = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  const today = `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
  if (pickup !== today || DEFAULT_TIME > `${p(now.getHours())}:${p(now.getMinutes())}`) return DEFAULT_TIME;
  return now.getHours() < 23 ? `${p(now.getHours() + 1)}:00` : `${p(now.getHours())}:${p(now.getMinutes())}`;
}

/** Fills empty pick-up/return dates with a two-day rental from today (and the times with 10:00). Empty until mounted, so server and client markup match (derived at render, no effect). */
export function useDefaultTrip(values: SearchValues): SearchValues {
  const mounted = useSyncExternalStore(subscribe, () => true, () => false);
  const trip = useMemo(() => (mounted ? defaultTrip() : { pickup: "", dropoff: "" }), [mounted]);
  const pickup = values.pickup || trip.pickup;
  const pickupTime = values.pickupTime || defaultPickupTime(mounted ? pickup : "");
  return {
    ...values,
    pickup,
    // No return picked yet: a week from the chosen pick-up day.
    dropoff: values.dropoff || (values.pickup ? plusDays(values.pickup, 7) : trip.dropoff),
    pickupTime,
    // A daily rental ends at the hour it starts (Tajeer works the end out from the start), so the return time is the pick-up time
    // unless the search form lets the customer pick a return time of their own.
    dropoffTime: values.dropoffTime || pickupTime,
  };
}

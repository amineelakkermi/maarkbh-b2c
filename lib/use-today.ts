import { useSyncExternalStore } from "react";

const subscribe = () => () => {};
// A stable string (a new Date on every call would never settle); "" on the server so the first client render matches the server markup.
const todayKey = () => new Date().toDateString();

/** Today's date, or null on the server / hydration render — set without a setState inside an effect. */
export function useToday(): Date | null {
  const key = useSyncExternalStore(subscribe, todayKey, () => "");
  return key ? new Date(key) : null;
}

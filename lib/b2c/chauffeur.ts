/** "Car with a driver" (chauffeur): a standalone service, not a self-drive rental with a driver fee. The trip is one moment plus a route (or a duration),
 *  not a pick-up and return period. See the Chauffeur Service MVP analysis (section 4, service types). */

/** The three service types of the MVP: to/from an airport, a ride inside a city, or a driver and car for a set number of hours. */
export type ChauffeurKind = "airport" | "city" | "hourly";

export type ChauffeurValues = {
  kind: ChauffeurKind;
  /** Airport service only: "from" = the driver meets the customer at the airport, "to" = the driver takes the customer to it. */
  direction: "from" | "to";
  /** Airport service: the airport (a CITIES value). City ride and by-the-hour: the city. */
  place: string;
  /** Start of the route (city ride, by the hour) or the address at the customer's end (airport service: the drop-off or the pick-up address). */
  from: string;
  /** City ride only: where the ride ends. */
  to: string;
  /** "lat,lng" when the address at `from` / `to` came from the map or the phone's location (empty when typed or picked from the cities). */
  fromPin: string;
  toPin: string;
  /** "YYYY-MM-DD" and "HH:MM": the one moment the trip starts. */
  date: string;
  time: string;
  passengers: string;
  /** Airport service only. */
  bags: string;
  /** By the hour only. */
  hours: string;
};

export const CHAUFFEUR_DEFAULT_TIME = "10:00";

export const EMPTY_CHAUFFEUR: ChauffeurValues = {
  kind: "city",
  direction: "from",
  place: "",
  from: "",
  to: "",
  fromPin: "",
  toPin: "",
  date: "",
  time: CHAUFFEUR_DEFAULT_TIME,
  passengers: "2",
  bags: "2",
  hours: "4",
};

/** The hours a by-the-hour trip can be booked for. */
export const CHAUFFEUR_HOURS = [2, 3, 4, 5, 6, 8, 10, 12];

/** Which fields a service type needs before it can be searched (the rest are optional or have defaults). */
export function missingChauffeurFields(v: ChauffeurValues): (keyof ChauffeurValues)[] {
  const need: (keyof ChauffeurValues)[] = ["place", "date"];
  if (v.kind === "airport") need.push("from");
  if (v.kind === "city") need.push("from", "to");
  if (v.kind === "hourly") need.push("from");
  return need.filter((k) => !String(v[k] ?? "").trim());
}

export const CHAUFFEUR_HREF = "/b2c/chauffeur";

/** The trip as URL params. Only the fields of the chosen service type ride along. */
export function chauffeurQuery(v: ChauffeurValues) {
  const q = new URLSearchParams({ kind: v.kind, place: v.place, from: v.from, date: v.date, time: v.time, passengers: v.passengers });
  q.set("bags", v.bags);
  if (v.kind === "airport") q.set("direction", v.direction);
  if (v.fromPin) q.set("fromPin", v.fromPin);
  if (v.kind === "city") {
    q.set("to", v.to);
    if (v.toPin) q.set("toPin", v.toPin);
  }
  if (v.kind === "hourly") q.set("hours", v.hours);
  return q;
}

/** The inverse of `chauffeurQuery`, for the pages that follow the form. Unknown or missing params fall back to the empty trip. */
export function parseChauffeurQuery(params: URLSearchParams): ChauffeurValues {
  const kind = params.get("kind");
  return {
    ...EMPTY_CHAUFFEUR,
    kind: kind === "city" || kind === "hourly" ? kind : "airport",
    direction: params.get("direction") === "to" ? "to" : "from",
    place: params.get("place") ?? "",
    from: params.get("from") ?? "",
    to: params.get("to") ?? "",
    fromPin: params.get("fromPin") ?? "",
    toPin: params.get("toPin") ?? "",
    date: params.get("date") ?? "",
    time: params.get("time") || CHAUFFEUR_DEFAULT_TIME,
    passengers: params.get("passengers") || EMPTY_CHAUFFEUR.passengers,
    bags: params.get("bags") || EMPTY_CHAUFFEUR.bags,
    hours: params.get("hours") || EMPTY_CHAUFFEUR.hours,
  };
}

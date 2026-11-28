"use client";

import { Clock, Gauge, MapPin, Route, Users, type LucideIcon } from "lucide-react";
import { Badge, Money } from "@/components/ui";
import { ICON_TILE } from "@/components/shared/tile";
import { TimelineFact, TimelineStop } from "@/components/shared/TripTimeline";
import { timeLabel } from "@/components/b2c/SearchBar";
import { CATEGORY_LABEL } from "@/lib/b2c/data";
import type { RequestDetails } from "@/lib/b2c/requests";
import { tripCount, type ChauffeurTrip } from "@/lib/b2c/chauffeur-trip";

const T = (en: string, ar: string, isAr: boolean) => (isAr ? ar : en);
const num = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 2 });
const shortDay = (iso: string) => iso.split("-").reverse().slice(0, 2).join("/");
const km = (n: number, ar: boolean) => T(`≈ ${num(n)} km`, `≈ ${num(n)} كم`, ar);

/** When a booking by the hour ends: its start plus the hours booked. */
function endOf(date: string, time: string, hours: number) {
  const d = new Date(`${date}T${time}:00`);
  d.setHours(d.getHours() + hours);
  const two = (n: number) => String(n).padStart(2, "0");
  return { date: `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`, time: `${two(d.getHours())}:${two(d.getMinutes())}` };
}

/** The columns of the office's request card: its facts, destinations, total and the customer's check all line up on them. */
export const CARD_COLUMNS = "grid grid-cols-3 gap-x-4 gap-y-2 xl:grid-cols-6 xl:gap-x-6";

/** One fact or destination, the way the car page shows a fact of the car: an icon tile, a grey label over the value, and what it
 *  costs at the end. */
function Tile({ icon: Icon, label, value, end, className }: { icon: LucideIcon; label: React.ReactNode; value: React.ReactNode; end?: React.ReactNode; className: string }) {
  return (
    <li className={`mk-body-sm flex items-center gap-3 ${className}`}>
      <span className={ICON_TILE}>
        <Icon size={16} aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="mk-caption block text-mk-ink-500">{label}</span>
        <span className="mt-0.5 block font-medium text-mk-ink-900">{value}</span>
      </span>
      {end}
    </li>
  );
}

/** A "car with a driver" trip as it was requested: what was booked, then each destination (its route, date, time, approximate
 *  distance and total), written the way the screen around it writes its own sections: "tiles" on the car page; "card" inside a
 *  white card; "timeline" in a request's summary, as a self-drive rental's stops; "list" on the office's request card. */
export function ChauffeurTripDetails({
  driver,
  ar,
  layout = "list",
}: {
  driver: NonNullable<RequestDetails["driver"]>;
  ar: boolean;
  layout?: "list" | "tiles" | "timeline" | "card";
}) {
  const trip = driver.trip;
  if (!trip) {
    return (
      <p className="mk-caption text-mk-ink-500">
        {T("The destinations weren't sent with this request.", "لم تُرسل تفاصيل الوجهات مع هذا الطلب.", ar)}
      </p>
    );
  }
  const hourly = trip.kind === "hourly";
  const totalKm = trip.stops.reduce((sum, s) => sum + (s.km ?? 0), 0);
  // The days whose destinations add up to more than the car's daily allowance.
  const overDays =
    typeof trip.kmPerDay === "number"
      ? [...new Set(trip.stops.map((s) => s.date))].filter(
          (d) => trip.stops.filter((s) => s.date === d).reduce((n, s) => n + (s.km ?? 0), 0) > (trip.kmPerDay as number),
        )
      : [];

  const route = (s: ChauffeurTrip["stops"][number]) => (
    <>
      <bdi>{s.from || "—"}</bdi>
      {!hourly && (
        <>
          <span className="mx-1.5 text-mk-ink-400" aria-hidden="true">{ar ? "←" : "→"}</span>
          <bdi>{s.to || "—"}</bdi>
        </>
      )}
    </>
  );
  const when = (s: ChauffeurTrip["stops"][number]) => (
    <>
      <bdi dir="ltr">{shortDay(s.date)}</bdi> · {timeLabel(s.time, ar)}
      {hourly && ` ${T("to", "حتى", ar)} ${timeLabel(endOf(s.date, s.time, trip.hours ?? 0).time, ar)}`}
      {!hourly && ` · ${s.km === null ? T("distance not set", "المسافة غير محددة", ar) : km(s.km, ar)}`}
    </>
  );
  const allowance = (withCharge: boolean) => overDays.length > 0 && (
    <p className="mk-caption text-mk-warning-700">
      {T(
        `Over the ${trip.kmPerDay} km daily allowance on ${overDays.map(shortDay).join(", ")}${withCharge && trip.extraKmCost ? `: ${trip.extraKmCost} SAR per extra km, settled on return` : ""}.`,
        `تتجاوز حد ${trip.kmPerDay} كم اليومي في ${overDays.map(shortDay).join("، ")}${withCharge && trip.extraKmCost ? `: ${trip.extraKmCost} ريال لكل كم زائد عند التسوية` : ""}.`,
        ar,
      )}
    </p>
  );

  const warning = allowance(true);

  const passengers = trip.passengers;
  const bags = trip.bags;
  const people = !ar ? `${passengers} passenger${passengers === 1 ? "" : "s"}` : passengers === 1 ? "راكب واحد" : passengers === 2 ? "راكبان" : `${passengers} ركاب`;
  const luggage = !ar ? `${bags} bag${bags === 1 ? "" : "s"}` : bags === 0 ? "بدون حقائب" : bags === 1 ? "حقيبة واحدة" : bags === 2 ? "حقيبتان" : `${bags} حقائب`;
  const days = driver.days === 1 ? T("1 day", "يوم واحد", ar) : driver.days === 2 ? T("2 days", "يومان", ar) : T(`${driver.days} days`, `${driver.days} أيام`, ar);

  if (layout === "timeline") {
    // The same date and time a self-drive stop shows.
    const moment = (date: string, time: string) => (
      <>
        <bdi dir="ltr">{date}</bdi>
        <span aria-hidden="true" className="text-mk-ink-400">·</span>
        <bdi>{timeLabel(time, ar)}</bdi>
      </>
    );
    const price = (amount: number) => <Money size={12}>{num(amount)}</Money>;
    const start = trip.stops[0];
    const finish = hourly && start ? endOf(start.date, start.time, trip.hours ?? 0) : null;
    return (
      <div className="flex flex-col">
        {hourly && start && finish ? (
          // By the hour: when and where it starts, and when it ends.
          <>
            <TimelineStop first last={false} label={T("Pick-up", "الانطلاق", ar)} title={moment(start.date, start.time)} caption={<bdi>{start.from}</bdi>} end={price(start.amount)} />
            <TimelineStop first={false} last label={T("Ends", "الانتهاء", ar)} title={moment(finish.date, finish.time)} />
          </>
        ) : (
          trip.stops.map((s, i) => (
            <TimelineStop
              key={`${s.date}-${s.time}-${i}`}
              first={i === 0}
              last={i === trip.stops.length - 1}
              label={`${T(`Destination ${i + 1}`, `الوجهة ${i + 1}`, ar)} · ${s.km === null ? T("distance not set", "المسافة غير محددة", ar) : km(s.km, ar)}`}
              title={moment(s.date, s.time)}
              caption={route(s)}
              end={price(s.amount)}
            />
          ))
        )}
        <TimelineFact
          icon={hourly ? Clock : Route}
          label={hourly ? T("By the hour", "بالساعة", ar) : T("By destination", "بالوجهة", ar)}
          value={hourly ? tripCount(trip, ar) : [tripCount(trip, ar), days, ...(totalKm > 0 ? [km(totalKm, ar)] : [])].join(" · ")}
          caption={`${people} · ${luggage}`}
        />
        {warning && <div className="mt-2">{warning}</div>}
      </div>
    );
  }

  // "card": a section of a white card (the contract page), written like that card's other sections: grey labels over values on the
  // card itself, rows divided by hairlines, no boxes of another colour.
  if (layout === "card") {
    const cell = (label: React.ReactNode, value: React.ReactNode) => (
      <div className="min-w-0">
        <dt className="mk-caption text-mk-ink-500">{label}</dt>
        <dd className="mk-body-sm m-0 text-mk-ink-900">{value}</dd>
      </div>
    );
    return (
      <div className="flex flex-col gap-4">
        <dl className="grid grid-cols-2 gap-x-6 gap-y-4">
          {cell(hourly ? T("By the hour", "بالساعة", ar) : T("By destination", "بالوجهة", ar), hourly ? tripCount(trip, ar) : `${tripCount(trip, ar)} · ${days}`)}
          {!hourly && cell(T("Estimated distance", "المسافة التقديرية", ar), totalKm > 0 ? km(totalKm, ar) : "—")}
          {cell(T(CATEGORY_LABEL[trip.vehicleClass].en, CATEGORY_LABEL[trip.vehicleClass].ar, ar), `${people} · ${luggage}`)}
        </dl>
        <ol className="m-0 list-none divide-y divide-mk-border border-t border-mk-border p-0">
          {trip.stops.map((s, i) => (
            <li key={`${s.date}-${s.time}-${i}`} className="flex items-center justify-between gap-4 py-3 last:pb-0">
              <div className="min-w-0">
                <p className="mk-caption text-mk-ink-500">
                  {hourly ? T("Pick-up", "الانطلاق", ar) : T(`Destination ${i + 1}`, `الوجهة ${i + 1}`, ar)} · {when(s)}
                </p>
                <p className="mk-body-sm text-mk-ink-900">{route(s)}</p>
              </div>
              <span className="mk-body-sm shrink-0 whitespace-nowrap text-mk-ink-900">
                <Money size={12}>{num(s.amount)}</Money>
              </span>
            </li>
          ))}
        </ol>
        {warning}
      </div>
    );
  }

  if (layout === "tiles") {
    const tile = "mk-surface mk-card rounded-lg p-3";
    const factList: { icon: LucideIcon; label: string; value: string }[] = [
      {
        icon: hourly ? Clock : Route,
        label: hourly ? T("By the hour", "بالساعة", ar) : T("By destination", "بالوجهة", ar),
        value: hourly ? tripCount(trip, ar) : `${tripCount(trip, ar)} · ${days}`,
      },
      ...(hourly ? [] : [{ icon: Gauge, label: T("Estimated distance", "المسافة التقديرية", ar), value: totalKm > 0 ? km(totalKm, ar) : "—" }]),
      { icon: Users, label: T(CATEGORY_LABEL[trip.vehicleClass].en, CATEGORY_LABEL[trip.vehicleClass].ar, ar), value: `${people} · ${luggage}` },
    ];
    const factColumns = factList.length === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2";
    const facts = (className: (last: boolean) => string) =>
      factList.map((f, i) => <Tile key={f.label} {...f} className={className(i === factList.length - 1)} />);
    return (
      <div className="flex flex-col gap-2">
        {/* Phones: one white card, the facts divided by hairlines, like the car's condition. */}
        <div className="mk-surface mk-card overflow-hidden rounded-lg sm:hidden">
          <ul className="m-0 -mb-px -ms-px grid list-none grid-cols-2 p-0">
            {facts((last) => `border-b border-s border-mk-ink-100 p-3.5 ${last && factList.length % 2 ? "col-span-2" : ""}`)}
          </ul>
        </div>
        <ul className={`m-0 hidden list-none gap-2 p-0 sm:grid ${factColumns}`}>{facts(() => tile)}</ul>
        <ol className="m-0 flex list-none flex-col gap-2 p-0">
          {trip.stops.map((s, i) => (
            <Tile
              key={`${s.date}-${s.time}-${i}`}
              className={tile}
              icon={MapPin}
              label={
                <>
                  {hourly ? T("Pick-up", "الانطلاق", ar) : T(`Destination ${i + 1}`, `الوجهة ${i + 1}`, ar)} · {when(s)}
                </>
              }
              value={route(s)}
              end={
                <Badge variant="info" size="sm" className="shrink-0">
                  <Money size={12}>{num(s.amount)}</Money>
                </Badge>
              }
            />
          ))}
        </ol>
        {warning}
      </div>
    );
  }

  // "list": the office's request card, on the card's columns. The headings are said once, over the first destination; on a
  // narrow screen each destination is its route with the date and distance under it. No prices: that screen shows none.
  const headings = [
    hourly ? T("Pick-up point", "نقطة الانطلاق", ar) : T("Destination", "الوجهة", ar),
    T("Date and time", "التاريخ والوقت", ar),
    hourly ? T("Duration", "المدة", ar) : T("Distance", "المسافة", ar),
  ];
  return (
    <div className="flex flex-col gap-2">
      <div aria-hidden="true" className={`${CARD_COLUMNS} mk-caption text-mk-ink-500 max-xl:hidden`}>
        <span className="col-span-3">{headings[0]}</span>
        <span className="col-span-2">{headings[1]}</span>
        <span>{headings[2]}</span>
      </div>
      <ol className="m-0 flex list-none flex-col gap-2 p-0">
        {trip.stops.map((s, i) => {
          const moment = (
            <>
              <bdi dir="ltr">{shortDay(s.date)}</bdi> · {timeLabel(s.time, ar)}
              {hourly && ` ${T("to", "حتى", ar)} ${timeLabel(endOf(s.date, s.time, trip.hours ?? 0).time, ar)}`}
            </>
          );
          const length = hourly ? tripCount(trip, ar) : s.km === null ? T("Not set", "غير محددة", ar) : km(s.km, ar);
          return (
            <li key={`${s.date}-${s.time}-${i}`} className={`${CARD_COLUMNS} mk-body-sm items-baseline !gap-y-0.5 text-mk-ink-900`}>
              <div className="col-span-3 flex min-w-0 items-baseline gap-2">
                {!hourly && trip.stops.length > 1 && <span className="mk-caption w-3 shrink-0 text-mk-ink-500">{i + 1}</span>}
                <span className="min-w-0">{route(s)}</span>
              </div>
              <span className="col-span-2 max-xl:mk-caption max-xl:text-mk-ink-500">{moment}</span>
              <span className="max-xl:mk-caption max-xl:text-mk-ink-500">{length}</span>
            </li>
          );
        })}
      </ol>
      {allowance(false)}
    </div>
  );
}

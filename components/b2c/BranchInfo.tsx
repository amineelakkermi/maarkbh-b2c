"use client";

import Link from "next/link";
import { Building2, Clock, MapPin, Phone } from "lucide-react";
import { Button } from "@/components/ui";
import { OfficeMark, OfficeRating } from "@/components/b2c/OfficeMark";
import type { Branch } from "@/lib/data";
import { OFFICES, officeHours, type OfficeKey } from "@/lib/b2c/data";
import { clock12 } from "@/lib/time";

const T = (en: string, ar: string, isAr: boolean) => (isAr ? ar : en);

const DAY_LABEL = [
  { en: "Sunday", ar: "الأحد" },
  { en: "Monday", ar: "الاثنين" },
  { en: "Tuesday", ar: "الثلاثاء" },
  { en: "Wednesday", ar: "الأربعاء" },
  { en: "Thursday", ar: "الخميس" },
  { en: "Friday", ar: "الجمعة" },
  { en: "Saturday", ar: "السبت" },
];

/** One weekday's hours as the screen shows them: HH:mm times, or closed. */
type DayHours = { day: number; open: string; close: string; closed?: boolean };

/** Consecutive days that share the same hours (or are all closed), as one range each. */
function openingGroups(hours: DayHours[]) {
  const groups: { from: number; to: number; open: string; close: string; closed?: boolean }[] = [];
  for (const h of hours) {
    const last = groups[groups.length - 1];
    if (last && !!last.closed === !!h.closed && (h.closed || (last.open === h.open && last.close === h.close))) last.to = h.day;
    else groups.push({ from: h.day, to: h.day, open: h.open, close: h.close, closed: h.closed });
  }
  return groups;
}

/** The week to show: the branch's own hours when its office set them (per day, or the same every day), else the illustrative office hours. */
function weekFor(key: OfficeKey, branch?: Branch | null): DayHours[] {
  if (branch?.weekly?.length) return [...branch.weekly].sort((a, b) => a.day - b.day);
  if (branch?.hoursFrom && branch.hoursTo) return [0, 1, 2, 3, 4, 5, 6].map((day) => ({ day, open: branch.hoursFrom, close: branch.hoursTo }));
  const pad = (n: number) => `${String(n).padStart(2, "0")}:00`;
  return officeHours(key).map((h) => ({ day: h.day, open: pad(h.open), close: pad(h.close) }));
}

/** "HH:mm" as 12h text, with Arabic ص / م in the Arabic screen. */
function clockText(t: string, ar: boolean) {
  const x = clock12(t);
  return ar ? x.replace(" AM", " ص").replace(" PM", " م") : x;
}

/** The week's hours as short lines for a header: consecutive days with the same hours folded into one range ("Sun – Thu", "9:00 AM – 11:00 PM"). */
export function hoursSummary(key: OfficeKey, branch: Branch | null | undefined, ar: boolean): { days: string; time: string }[] {
  return openingGroups(weekFor(key, branch)).map((g) => ({
    days: g.from === g.to ? DAY_LABEL[g.from][ar ? "ar" : "en"] : `${DAY_LABEL[g.from][ar ? "ar" : "en"]} – ${DAY_LABEL[g.to][ar ? "ar" : "en"]}`,
    time: g.closed ? T("Closed", "مغلق", ar) : `${clockText(g.open, ar)} – ${clockText(g.close, ar)}`,
  }));
}

/** Whether the office is open right now, from its week: "Open until 11:00 PM", "Opens at 9:00 AM", or "Closed today". */
export function openStatus(key: OfficeKey, branch: Branch | null | undefined, ar: boolean, now = new Date()): { open: boolean; text: string } {
  const today = weekFor(key, branch).find((d) => d.day === now.getDay());
  if (!today || today.closed) return { open: false, text: T("Closed today", "مغلق اليوم", ar) };
  const minutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
  const at = now.getHours() * 60 + now.getMinutes();
  if (at < minutes(today.open)) return { open: false, text: T(`Opens at ${clockText(today.open, false)}`, `يفتح ${clockText(today.open, true)}`, ar) };
  if (at >= minutes(today.close)) return { open: false, text: T("Closed now", "مغلق الآن", ar) };
  return { open: true, text: T(`Open until ${clockText(today.close, false)}`, `مفتوح حتى ${clockText(today.close, true)}`, ar) };
}

/** The branch as the vehicle screen shows it: its logo, name and rating, a directions button (no map) and its weekly opening hours
 *  (consecutive days with the same hours folded together). Shared by the vehicle screen and the contract screen. */
export function BranchInfo({ office: key, ar, branch, returnBranch, fleetHref }: { office: OfficeKey; ar: boolean; /** The office's own page: when given, the logo and the name open it. */ fleetHref?: string; /** The office branch the car is picked up at (offices that run branches): its name and address under the office. */ branch?: Branch | null; /** The office branch the customer chose to return the car at: shown under the pick-up branch, with its address, hours and directions. */ returnBranch?: Branch | null }) {
  const office = OFFICES[key];
  return (
    <div className="flex flex-col gap-4 p-4">
      <div className="flex items-start gap-3">
        {fleetHref ? (
          <Link href={fleetHref} aria-label={T(`${office.en} fleet`, `أسطول ${office.ar}`, ar)} className="shrink-0 no-underline">
            <OfficeMark office={key} size={40} />
          </Link>
        ) : (
          <OfficeMark office={key} size={40} />
        )}
        <div className="min-w-0 flex-1">
          <p className="flex flex-col items-start gap-1">
            <span className="font-medium text-mk-ink-900">
              {fleetHref ? <Link href={fleetHref} className="text-inherit no-underline hover:text-mk-blue-600">{T(office.en, office.ar, ar)}</Link> : T(office.en, office.ar, ar)}
            </span>
            <OfficeRating office={key} showCount />
          </p>
        </div>
        {/* Opens the route to the branch in Google Maps (from the customer's own location there), inline with the name. */}
        <a
          href={`https://www.google.com/maps/dir/?api=1&destination=${office.lat},${office.lng}`}
          target="_blank"
          rel="noopener noreferrer"
          className="shrink-0 no-underline"
        >
          <Button variant="outline" size="xs" type="button">
            {T("Get directions", "عرض الاتجاهات", ar)}
          </Button>
        </a>
      </div>
      {/* The branch the car is picked up at: its own full-width line, under the office row. */}
      {branch && (
        <p className="mk-body-sm flex items-start gap-2 text-mk-ink-900">
          <MapPin size={16} className="mt-0.5 shrink-0 text-mk-blue-500" aria-hidden="true" />
          <span>
            {T(branch.name, branch.nameAr, ar)} · {T(branch.address, branch.addressAr, ar)}
          </span>
        </p>
      )}
      <div>
        <h3 className="mk-label mb-2 flex items-center gap-2 text-mk-ink-900">
          <Clock size={16} className="text-mk-blue-500" aria-hidden="true" />
          {T("Opening hours", "مواعيد عمل المكتب", ar)}
        </h3>
        <ul className="mk-body-sm flex flex-col divide-y divide-mk-border">
          {openingGroups(weekFor(key, branch)).map((g) => (
            <li key={g.from} className="flex items-center justify-between gap-3 py-2 first:pt-0 last:pb-0">
              <span className="text-mk-ink-900">
                {g.from === g.to
                  ? DAY_LABEL[g.from][ar ? "ar" : "en"]
                  : `${DAY_LABEL[g.from][ar ? "ar" : "en"]} – ${DAY_LABEL[g.to][ar ? "ar" : "en"]}`}
              </span>
              <span className="text-mk-ink-600" dir="ltr">
                {g.closed ? T("Closed", "مغلق", ar) : `${clockText(g.open, ar)} – ${clockText(g.close, ar)}`}
              </span>
            </li>
          ))}
        </ul>
      </div>
      {returnBranch && (
        <div className="flex flex-col gap-2 border-t border-mk-border pt-4">
          <h3 className="mk-label flex items-center gap-2 text-mk-ink-900">
            <Building2 size={16} className="text-mk-blue-500" aria-hidden="true" />
            {T("Return branch", "فرع الإرجاع", ar)}
          </h3>
          <div className="flex items-start gap-3">
            <div className="mk-body-sm min-w-0 flex-1">
              <p className="font-medium text-mk-ink-900">{T(returnBranch.name, returnBranch.nameAr, ar)}</p>
              <p className="mt-2 flex items-start gap-2 text-mk-ink-900">
                <MapPin size={16} className="mt-0.5 shrink-0 text-mk-blue-500" aria-hidden="true" />
                {T(returnBranch.address, returnBranch.addressAr, ar)}
              </p>
              <p className="mt-2 flex items-center gap-2 text-mk-ink-900">
                <Clock size={16} className="shrink-0 text-mk-blue-500" aria-hidden="true" />
                <span dir="ltr">
                  {clock12(returnBranch.hoursFrom)} – {clock12(returnBranch.hoursTo)}
                </span>
              </p>
              <p className="mt-2 flex items-center gap-2 text-mk-ink-900">
                <Phone size={16} className="shrink-0 text-mk-blue-500" aria-hidden="true" />
                <span dir="ltr">{returnBranch.phone}</span>
              </p>
            </div>
            <a
              href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(returnBranch.address)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="shrink-0 no-underline"
            >
              <Button variant="outline" size="xs" type="button">
                {T("Get directions", "عرض الاتجاهات", ar)}
              </Button>
            </a>
          </div>
        </div>
      )}
    </div>
  );
}

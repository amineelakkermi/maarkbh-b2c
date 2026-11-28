"use client";

import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";

/** One row of the profile's lists (contracts, requests): the car's picture, its name with the reference and the trip under it, the price,
 *  the status with its notes, and the actions at the end. With `href` the whole row opens that page (the title link is stretched over
 *  it) and the actions sit above that link. `below` is extra content under the row, across its whole width. One component, so the
 *  lists cannot drift apart. */
export function AccountRow({
  img,
  leading,
  title,
  href,
  meta,
  trip,
  price,
  status,
  notes,
  reason,
  actions,
  below,
}: {
  img?: string;
  /** Something other than a car picture at the start (an icon tile), for rows that are not about a car. */
  leading?: ReactNode;
  title: ReactNode;
  href?: string;
  /** The line under the title: the reference, and the office when there is one. */
  meta: ReactNode;
  /** The trip in one line: the dates and how many days. */
  trip?: ReactNode;
  price: ReactNode;
  /** The status badge. */
  status: ReactNode;
  /** What the row says about itself under its status (a refund, a rating, what to do next): in the status column on a wide screen, in a line of
   *  its own under the row on a phone, where a long note would otherwise swell the column and squeeze the car's details. */
  notes?: ReactNode;
  /** Why a closed row ended: its own column between the car and the price (under the trip on a phone). */
  reason?: ReactNode;
  actions?: ReactNode;
  below?: ReactNode;
}) {
  return (
    <li className="relative flex flex-col gap-3 rounded-md px-2 py-3.5 max-md:gap-2 max-md:py-3 after:absolute after:inset-x-2 after:bottom-0 after:h-px after:bg-mk-ink-100 last:after:hidden">
      <div className="flex items-center gap-4">
        {/* The car's picture, from its listing (none when the catalogue no longer has it). */}
        <div className="hidden h-14 w-24 shrink-0 items-center justify-center sm:flex">
          {leading ?? (img && <Image src={img} alt="" width={240} height={120} unoptimized className="max-h-full w-auto max-w-full object-contain" />)}
        </div>
        <div className={`grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)_auto] items-start gap-x-4 md:items-center gap-y-2 md:gap-y-2 ${reason ? "md:grid-cols-[minmax(0,1fr)_13rem_11rem_9rem]" : "md:grid-cols-[minmax(0,1fr)_11rem_9rem]"} md:gap-x-6`}>
          <div className="min-w-0 col-start-1 row-start-1 md:row-span-1">
            {href ? (
              <Link
                href={href}
                className="mk-label block truncate text-mk-ink-900 no-underline after:absolute after:inset-0 hover:underline focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-mk-blue-500"
              >
                {title}
              </Link>
            ) : (
              <div className="mk-label truncate text-mk-ink-900">{title}</div>
            )}
            <div className="mk-caption mt-1 flex flex-wrap items-center gap-x-2 text-mk-ink-500">{meta}</div>
            {trip && <div className="mk-caption mt-0.5 text-mk-ink-500">{trip}</div>}
          </div>
          {reason && <div className="col-span-2 row-start-3 min-w-0 md:col-span-1 md:col-start-2 md:row-span-1 md:row-start-1">{reason}</div>}
          <div className={`col-start-2 row-start-1 text-end ${reason ? "md:col-start-4" : "md:col-start-3"}`}>{price}</div>
          <div className={`col-start-1 row-start-2 flex min-w-0 flex-row flex-wrap items-center self-center gap-x-2 gap-y-1 md:row-start-1 md:flex-col md:items-start md:gap-1 ${reason ? "md:col-start-3" : "md:col-start-2"}`}>{status}{notes && <div className="flex flex-col items-start gap-1">{notes}</div>}</div>
          {/* Phones: the actions menu sits right under the price, on the same end edge. */}
          {actions && <div className="relative z-10 col-start-2 row-start-2 flex items-center justify-end gap-1 self-center md:hidden">{actions}</div>}
        </div>
        {/* Only when there are actions: an empty box would still take the row's gap and push the content off the end edge. */}
        {actions && <div className="relative z-10 hidden shrink-0 items-center gap-1 md:flex">{actions}</div>}
      </div>
      {below && <div className="flex flex-col gap-3">{below}</div>}
    </li>
  );
}

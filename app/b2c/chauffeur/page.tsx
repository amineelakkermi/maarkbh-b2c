"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAdmin } from "@/contexts/AdminContext";
import { ChauffeurSearchBar } from "@/components/b2c/ChauffeurSearchBar";
import { CITIES } from "@/lib/b2c/data";
import { CHAUFFEUR_HREF, chauffeurQuery, parseChauffeurQuery } from "@/lib/b2c/chauffeur";

const T = (en: string, ar: string, isAr: boolean) => (isAr ? ar : en);

/** The "car with a driver" service's own page: its search form (one moment and a route, by service type) and, below it, the results (the offices that
 *  offer the service, with their vehicle classes and prices). For now the results only confirm the trip the form produced. */
function ChauffeurResults() {
  const { dir } = useAdmin();
  const ar = dir === "rtl";
  const router = useRouter();
  const params = useSearchParams();
  const trip = parseChauffeurQuery(params);
  const [values, setValues] = useState(trip);
  const searched = params.toString() !== "";
  const place = CITIES.find((c) => c.value === trip.place);
  const service =
    trip.kind === "airport"
      ? trip.direction === "from"
        ? T("From the airport", "من المطار", ar)
        : T("To the airport", "إلى المطار", ar)
      : trip.kind === "city"
        ? T("By destination", "بالوجهة", ar)
        : T(`By the hour · ${trip.hours} hours`, `بالساعة · ${trip.hours} ساعات`, ar);
  const rows: [string, string][] = [
    [T("Service", "الخدمة", ar), service],
    [trip.kind === "airport" ? T("Airport", "المطار", ar) : T("City", "المدينة", ar), place ? T(place.en, place.ar, ar) : "—"],
    [T("From", "من", ar), trip.from || "—"],
    ...(trip.kind === "city" ? ([[T("To", "إلى", ar), trip.to || "—"]] as [string, string][]) : []),
    [T("Date & time", "التاريخ والوقت", ar), trip.date ? `${trip.date} · ${trip.time}` : "—"],
    [T("Passengers", "الركاب", ar), trip.passengers],
    [T("Bags", "الحقائب", ar), trip.bags],
  ];
  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-32 md:px-8">
      <h1 className="mk-display-responsive text-mk-ink-900">{T("Cars with a driver", "سيارات بسائق", ar)}</h1>
      <p className="mk-body-responsive mt-2 text-mk-ink-600">
        {T("Airport transfers, rides by destination, or a driver by the hour.", "توصيل من وإلى المطار، رحلات بالوجهة، أو سائق بالساعة.", ar)}
      </p>
      <div className="mt-8">
        <ChauffeurSearchBar
          values={values}
          onChange={(patch) => setValues((p) => ({ ...p, ...patch }))}
          onSearch={() => router.push(`${CHAUFFEUR_HREF}?${chauffeurQuery(values).toString()}`)}
          ar={ar}
        />
      </div>
      {searched && (
        <section className="mx-auto mt-10 w-full max-w-3xl">
          <p className="mk-body-sm text-mk-ink-600">
            {T("The offices that offer this service, with their vehicle classes and prices, will be listed here.", "ستُعرض هنا المكاتب التي تقدّم الخدمة مع فئات المركبات والأسعار.", ar)}
          </p>
          <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-6 gap-y-3 rounded-xl border border-mk-ink-200 p-5">
            {rows.map(([k, v]) => (
              <div key={k} className="contents">
                <dt className="mk-body-sm text-mk-ink-500">{k}</dt>
                <dd className="mk-body-sm m-0 font-medium text-mk-ink-900">{v}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}
    </main>
  );
}

export default function ChauffeurPage() {
  return (
    <Suspense>
      <ChauffeurResults />
    </Suspense>
  );
}

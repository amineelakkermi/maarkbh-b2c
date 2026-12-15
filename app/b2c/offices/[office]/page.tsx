"use client";

import { Suspense, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { Building2, CalendarCheck, CalendarClock, CarFront, Clock, MapPin, SlidersVertical } from "lucide-react";
import { toggleFavorite, useFavorites } from "@/lib/b2c/favorites";
import { useAdmin } from "@/contexts/AdminContext";
import { AlertBanner, Badge, Button, Card, Chip, Drawer, DrawerFooter, DrawerHeader, EmptyState, Select } from "@/components/ui";
import { hoursSummary, openStatus } from "@/components/b2c/BranchInfo";
import { CarCard } from "@/components/b2c/CarCard";
import { CarCarousel } from "@/components/b2c/CarCarousel";
import { filterChipOutline, Group } from "@/components/b2c/CarFilters";
import { DetailHeader } from "@/components/b2c/DetailHeader";
import { BackButton } from "@/components/b2c/BackNav";
import { Footer } from "@/components/b2c/Footer";
import { OfficeMark, OfficeRating } from "@/components/b2c/OfficeMark";
import { searchQuery } from "@/components/b2c/SearchBar";
import { useDefaultTrip } from "@/components/b2c/useDefaultTrip";
import {
  branchHref,
  branchOfListing,
  CARS,
  CATEGORY_LABEL,
  handoverFromParams,
  inCity,
  listingReturnsAt,
  modelKey,
  officeVariants,
  OFFICES,
  useCatalogue,
  type Category,
  type OfficeKey,
  driverDailyFee,
  tripDays,
} from "@/lib/b2c/data";
import { billedDays, searchCount, useChauffeurSearch } from "@/lib/b2c/chauffeur-trip";
import { ApiOfficePage } from "./api-office";

const T = (en: string, ar: string, isAr: boolean) => (isAr ? ar : en);

type Sort = "recommended" | "priceAsc" | "priceDesc";

/** The page's "now", cached on first read so the client snapshot stays stable across renders. */
let nowSnapshot: Date | null = null;

/** One office's page, laid out like a profile: its logo and name on top (rating, city, directions, hours), and under it the fleet with its
 *  filters (category, sort). With dates in the URL it lists what is available for them, priced for the trip; without, the fleet to browse. */
function OfficePage() {
  useCatalogue(); // the catalogue follows the fleet (incl. listings saved from the fleet screen)
  const { dir } = useAdmin();
  const ar = dir === "rtl";
  const { office } = useParams<{ office: string }>();
  const params = useSearchParams();
  const favorites = useFavorites();
  const [category, setCategory] = useState<"all" | Category>("all");
  const [model, setModel] = useState<string>("all");
  const [sort, setSort] = useState<Sort>("recommended");
  const [filtersOpen, setFiltersOpen] = useState(false);
  // The time is read after mounting, so the server's page and the browser's agree.
  const now = useSyncExternalStore(
    () => () => {},
    () => (nowSnapshot ??= new Date()),
    () => null,
  );

  const trip = useDefaultTrip({
    city: params.get("city") ?? "riyadh",
    pickup: params.get("pickup") ?? "",
    dropoff: params.get("dropoff") ?? "",
    pickupTime: params.get("pickupTime") ?? "",
    dropoffTime: params.get("dropoffTime") ?? "",
    returnCity: params.get("returnCity") ?? undefined,
    near: params.get("near") ?? undefined,
    driver: params.get("driver") ?? undefined,
  });
  const hasDates = Boolean(params.get("pickup") && params.get("dropoff"));
  const chauffeur = useChauffeurSearch(trip);
  const days = hasDates ? billedDays(chauffeur, tripDays(trip.pickup, trip.dropoff)) : null;
  const dateLabel = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString(ar ? "ar-SA-u-nu-latn" : "en-GB", { day: "numeric", month: "short", calendar: "gregory" });
  const carried = { ...trip, ...handoverFromParams((k) => params.get(k)) };
  const backToSearch = `/b2c/search?${searchQuery(trip).toString()}`;

  const key = office as OfficeKey;
  const o = OFFICES[key];

  if (!o) {
    return (
      <div className="mk-b2b-page mk-glow-page isolate min-h-screen bg-mk-bg">
        <DetailHeader search={trip} />
        <main className="mx-auto w-full max-w-3xl px-4 pb-16 pt-32 md:px-6">
          <Card hover={false} className="!border-transparent !p-0">
            <EmptyState
              icon={Building2}
              tone="blue"
              title={T("This office isn't available", "هذا المكتب غير متاح", ar)}
              action={
                <Link href={backToSearch}>
                  <Button variant="secondary" size="sm">{T("Back to results", "العودة إلى النتائج", ar)}</Button>
                </Link>
              }
            />
          </Card>
        </main>
        <Footer homeHref="/b2c" />
      </div>
    );
  }

  // The office's cars in the searched city, one card per model (its other years and paints are on the branch screen).
  // One card per model. With dates the page has two lists: what the searched city can offer for them (priced for the trip), then the office's other cars (also priced for the trip). Without dates it is the whole fleet to browse.
  const all = [...new Map(CARS.filter((c) => c.office === key).map((c) => [modelKey(c), c])).values()];
  // With dates, a car on rent until after the pick-up is not free for them: it goes to "Available soon", with when it comes back.
  const pickupAt = hasDates && trip.pickup ? new Date(`${trip.pickup}T${trip.pickupTime || "10:00"}:00`) : null;
  const returnsOf = (c: (typeof all)[number]) => listingReturnsAt(c.id);
  const inTown = all.filter((c) => inCity(c, trip.city));
  const here = pickupAt ? inTown.filter((c) => { const r = returnsOf(c); return !r || r <= pickupAt; }) : inTown;
  const soon = pickupAt
    ? inTown.filter((c) => { const r = returnsOf(c); return r && r > pickupAt; }).sort((a, b) => returnsOf(a)!.getTime() - returnsOf(b)!.getTime())
    : [];
  const rest = all.filter((c) => !inCity(c, trip.city));
  const fleet = all;
  // Every vehicle the office has: each model counts all its years and paints (a card is one model).
  const totalVehicles = all.reduce((n, c) => n + officeVariants(c).length, 0);
  const branch = branchOfListing({ office: key, city: (here[0] ?? all[0])?.city });
  const status = now ? openStatus(key, branch, ar, now) : null;
  const categories = [...new Set(all.map((c) => c.category))];
  // The models this office has (one entry each), for the model filter.
  const modelOptions = all.map((c) => ({ key: modelKey(c), label: T(c.nameEn, c.nameAr, ar) }));
  const refine = (list: typeof all) =>
    list
      .filter((c) => category === "all" || c.category === category)
      .filter((c) => model === "all" || modelKey(c) === model)
      .sort((a, b) => (sort === "priceAsc" ? a.perDay - b.perDay : sort === "priceDesc" ? b.perDay - a.perDay : 0));
  const sections = hasDates
    ? [
        { id: "dates", icon: CalendarCheck, title: T("Available for your dates", "المتاح في تواريخك", ar), note: `${dateLabel(trip.pickup)} – ${dateLabel(trip.dropoff)}`, cars: refine(here), priced: true, empty: T("Nothing from this office is available in this city for these dates.", "لا شيء متاح من هذا المكتب في هذه المدينة لهذه التواريخ.", ar) },
        { id: "rest", icon: CarFront, title: T("Fleet", "الأسطول", ar), note: "", cars: refine(rest), priced: true, empty: "" },
        ...(soon.length ? [{ id: "soon", icon: Clock, title: T("Available soon", "تتوفر قريبًا", ar), note: T("The soonest first", "الأقرب أولاً", ar), cars: refine(soon), priced: true, empty: "" }] : []),
      ]
    : [{ id: "all", icon: CarFront, title: T("Fleet", "الأسطول", ar), note: T("Add dates in the search to see prices for your trip", "أضف التواريخ في البحث لترى أسعار رحلتك", ar), cars: refine(all), priced: false, empty: "" }];
  const anyShown = sections.some((x) => x.cars.length > 0);
  const filterCount = (category !== "all" ? 1 : 0) + (model !== "all" ? 1 : 0) + (sort !== "recommended" ? 1 : 0);
  const clearFilters = () => { setCategory("all"); setModel("all"); setSort("recommended"); };
  const comesBack = (c: (typeof all)[number]) => {
    const r = returnsOf(c);
    if (!r) return "";
    const loc = ar ? "ar-SA-u-nu-latn" : "en-GB";
    return `${r.toLocaleDateString(loc, { weekday: "short", day: "numeric", month: "short", calendar: "gregory" })} ${r.toLocaleTimeString(loc, { hour: "numeric", minute: "2-digit" })}`;
  };
  // Opens the search form in the header (its dates and city) so they can be changed without leaving the page.
  const editDates = () => window.dispatchEvent(new Event("mk-open-search"));
  const renderCard = (c: (typeof all)[number], priced: boolean, variant = false, soonList = false) => {
    const card = (
      <CarCard
        car={c}
        ar={ar}
        days={priced ? (days ?? undefined) : undefined}
        driverFee={trip.driver === "1" ? (driverDailyFee(c) ?? 0) : 0}
        periodLabel={chauffeur ? searchCount(chauffeur, ar) : undefined}
        saved={favorites.includes(c.id)}
        onToggleSaved={() => toggleFavorite(c.id)}
        badge="condition"
        showFeatures
        showOffice={false}
        showPlate
        // The second line holds the model, colour and plate; seats and gearbox are on the car's page.
        hideSeats
        hideGearbox
        variantFacts={variant}
        bookLabel={T("Book vehicle", "حجز المركبة", ar)}
        href={branchHref(modelKey(c), c.id, carried)}
      />
    );
    return soonList ? (
      <div className="flex w-full flex-col gap-2">
        <Badge variant="warning" className="self-start">
          {T("Available from", "متاحة من", ar)} <bdi dir="ltr">{comesBack(c)}</bdi>
        </Badge>
        {card}
      </div>
    ) : (
      card
    );
  };

  // The sort and category chips: stacked in the drawer on small screens, on one line above the cars on desktop. One tap picks a value,
  // tapping "All" clears it (the same chips as the search results' filters).
  const sortChips = (
    [
      ["recommended", T("Recommended", "الموصى بها", ar)],
      ["priceAsc", T("Price: low to high", "السعر: الأقل أولاً", ar)],
      ["priceDesc", T("Price: high to low", "السعر: الأعلى أولاً", ar)],
    ] as [Sort, string][]
  ).map(([k, label]) => (
    <Chip key={k} size="sm" active={sort === k} onClick={() => setSort(k)} aria-pressed={sort === k} className={filterChipOutline(sort === k)}>
      {label}
    </Chip>
  ));
  const categoryChips = (
    <>
      <Chip size="sm" active={category === "all"} onClick={() => setCategory("all")} aria-pressed={category === "all"} className={filterChipOutline(category === "all")}>
        {T("All", "الكل", ar)}
      </Chip>
      {categories.map((c) => (
        <Chip key={c} size="sm" active={category === c} onClick={() => setCategory(category === c ? "all" : c)} aria-pressed={category === c} className={filterChipOutline(category === c)}>
          {T(CATEGORY_LABEL[c].en, CATEGORY_LABEL[c].ar, ar)}
        </Chip>
      ))}
    </>
  );
  const modelChips = (
    <>
      <Chip size="sm" active={model === "all"} onClick={() => setModel("all")} aria-pressed={model === "all"} className={filterChipOutline(model === "all")}>
        {T("All", "الكل", ar)}
      </Chip>
      {modelOptions.map((m) => (
        <Chip key={m.key} size="sm" active={model === m.key} onClick={() => setModel(model === m.key ? "all" : m.key)} aria-pressed={model === m.key} className={filterChipOutline(model === m.key)}>
          {m.label}
        </Chip>
      ))}
    </>
  );
  const filterGroups = (
    <>
      <Group title={T("Sort", "الترتيب", ar)}>{sortChips}</Group>
      <Group title={T("Category", "الفئة", ar)}>{categoryChips}</Group>
      <Group title={T("Model", "الموديل", ar)}>{modelChips}</Group>
    </>
  );

  return (
    <div className="mk-b2b-page mk-glow-page isolate min-h-screen bg-mk-bg">
      <DetailHeader search={trip} />

      {/* The profile: logo, name, the facts under it and the office's actions, on the page's own background. */}
      <section className="relative border-b border-mk-ink-200 lg:border-b-0">
        <div aria-hidden="true" className="mk-page-glow pointer-events-none fixed inset-x-0 top-0 -z-10" />
        <div className="relative z-10 mx-auto w-full max-w-7xl px-4 pb-8 pt-24 md:px-6 xl:pt-28">
          {/* Out of the flow (at the start edge), so it does not take a row of its own above the logo. */}
          <div className="absolute start-4 top-24 md:start-6 xl:top-28">
            <BackButton href={backToSearch} ar={ar} label={T("Back to search results", "العودة إلى نتائج البحث", ar)} />
          </div>
          {/* The filters button at the other edge, level with the back button (as in the offices page header). */}
          <div className="absolute end-4 top-24 md:end-6 xl:top-28">
            <button
              type="button"
              onClick={() => setFiltersOpen(true)}
              aria-label={T("Filter", "تصفية", ar)}
              title={T("Filter", "تصفية", ar)}
              className="relative flex h-10 w-10 cursor-pointer items-center justify-center rounded-full mk-round-btn transition-colors lg:hidden"
            >
              <SlidersVertical size={18} aria-hidden="true" />
              {filterCount > 0 && <span className="absolute -end-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-mk-danger px-1 pt-px text-[11px] font-medium leading-none text-white">{filterCount}</span>}
            </button>
          </div>
          <div className="flex flex-col items-center gap-4 text-center">
            {/* Who the office is: logo, name, rating, and where it is with how many cars it has. */}
            <div className="flex flex-col items-center gap-2">
              <OfficeMark office={key} size={72} className="mb-1 !rounded-full ring-4 ring-white/70 shadow-lg sm:hidden" />
              <OfficeMark office={key} size={96} className="mb-1 !rounded-full ring-4 ring-white/70 shadow-lg max-sm:hidden" />
              <h1 className="mk-h2-responsive max-sm:!text-[length:var(--fs-h4)] max-sm:!leading-[var(--lh-h4)] text-pretty text-mk-ink-900">{T(o.en, o.ar, ar)}</h1>
              <p className="mk-body-sm flex items-center justify-center text-mk-ink-600">
                <OfficeRating office={key} showCount />
              </p>
              <p className="mk-body-sm flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-mk-ink-600">
                {/* The place opens the route to the office in the map. */}
                <a
                  href={`https://www.google.com/maps/dir/?api=1&destination=${o.lat},${o.lng}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={T("Get directions", "عرض الاتجاهات", ar)}
                  className="inline-flex cursor-pointer items-center gap-2 text-inherit no-underline transition-colors duration-base ease-standard hover:text-mk-blue-600 hover:underline"
                >
                  <MapPin size={14} aria-hidden="true" />
                  {T(o.cityEn, o.cityAr, ar)}
                </a>
                <span className="inline-flex items-center gap-2">
                  <CarFront size={14} aria-hidden="true" />
                  {totalVehicles === 1 ? T("1 car", "سيارة واحدة", ar) : T(`${totalVehicles} cars`, `${totalVehicles} سيارات`, ar)}
                </span>
                {/* Today's status, as a badge, with the place and the fleet. */}
                {status && (
                  <Badge variant={status.open ? "success" : "neutral"} className="gap-2">
                    <Clock size={14} aria-hidden="true" />
                    {status.text}
                  </Badge>
                )}
              </p>
            </div>

            <div aria-hidden="true" className="h-px w-full max-w-md bg-mk-ink-200" />

            {/* The week's hours, inline (straight in the header, no button to open them). */}
            <ul className="mk-caption flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-mk-ink-500">
              {hoursSummary(key, branch, ar).map((h) => (
                <li key={h.days}>
                  {h.days} <bdi dir="ltr" className="font-medium text-mk-ink-900">{h.time}</bdi>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Under it: the fleet and its filters. */}
      <main className="relative z-10 mx-auto w-full max-w-7xl px-4 pb-16 pt-6 md:px-6">
        <div className="flex flex-col gap-4">
          {/* Filters on one line above the cars (desktop), as dropdowns; small screens use the drawer behind the button in the header. */}
          <div className="hidden flex-wrap items-end gap-3 border-t border-mk-ink-200 pt-4 lg:flex">
            <div className="w-56">
              <Select label={T("Sort", "الترتيب", ar)} value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
                <option value="recommended">{T("Recommended", "الموصى بها", ar)}</option>
                <option value="priceAsc">{T("Price: low to high", "السعر: الأقل أولاً", ar)}</option>
                <option value="priceDesc">{T("Price: high to low", "السعر: الأعلى أولاً", ar)}</option>
              </Select>
            </div>
            <div className="w-56">
              <Select label={T("Category", "الفئة", ar)} value={category} onChange={(e) => setCategory(e.target.value as "all" | Category)}>
                <option value="all">{T("All categories", "كل الفئات", ar)}</option>
                {categories.map((c) => (
                  <option key={c} value={c}>{T(CATEGORY_LABEL[c].en, CATEGORY_LABEL[c].ar, ar)}</option>
                ))}
              </Select>
            </div>
            <div className="w-56">
              <Select label={T("Model", "الموديل", ar)} value={model} onChange={(e) => setModel(e.target.value)}>
                <option value="all">{T("All models", "كل الموديلات", ar)}</option>
                {modelOptions.map((m) => (
                  <option key={m.key} value={m.key}>{m.label}</option>
                ))}
              </Select>
            </div>
            {filterCount > 0 && (
              <Button
                variant="tonal"
                size="md"
                className="ms-auto !rounded-pill !border !border-mk-danger/40 !bg-transparent !text-mk-danger hover:!bg-mk-danger/10"
                onClick={clearFilters}
              >
                {T("Remove all", "إزالة الكل", ar)}
              </Button>
            )}
          </div>

          {!anyShown && (
            <Card hover={false} className="!border-transparent !p-0">
              <EmptyState
                icon={CarFront}
                tone="blue"
                title={fleet.length === 0 ? T("This office has no cars listed", "لا توجد سيارات لهذا المكتب", ar) : T("No cars in this category", "لا توجد سيارات في هذه الفئة", ar)}
                action={
                  fleet.length === 0 ? (
                    <Link href={backToSearch}>
                      <Button variant="secondary" size="sm">{T("Back to results", "العودة إلى النتائج", ar)}</Button>
                    </Link>
                  ) : (
                    <Button variant="secondary" size="sm" onClick={() => setCategory("all")}>{T("Show all", "عرض الكل", ar)}</Button>
                  )
                }
              />
            </Card>
          )}

          {anyShown &&
            sections.map((sec) =>
              sec.cars.length === 0 && !sec.empty ? null : (
                <section key={sec.id} aria-label={sec.title} className="flex flex-col gap-3">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 pt-2">
                    <h2 className="mk-card-title flex items-center gap-2 text-mk-ink-900">
                      <span>{sec.title}</span> <span className="font-normal text-mk-ink-500">· {sec.note ? sec.cars.length : totalVehicles}</span>
                    </h2>
                    {/* With nothing to show, the dates are told inside the notice below instead. */}
                    {sec.note && !(sec.cars.length === 0 && sec.empty) && <p className="mk-body-sm text-mk-ink-500"><bdi dir="ltr">{sec.note}</bdi></p>}
                  </div>
                  {sec.cars.length === 0 ? (
                    // Nothing for these dates: the design system's info banner.
                    <div className="[&>div]:!mb-0 [&>div>div:last-child]:!self-end">
                      <AlertBanner
                        id={`office-${key}-no-dates`}
                        kind="info"
                        variant="tonal"
                        smallTitle
                        dismissible={false}
                        allowPermanentDismiss={false}
                        // The message and the dates on one line, with the way out beside them.
                        title={`${sec.empty.replace(/\.$/, "")}: ${sec.note}`}
                        action={
                          <Button variant="primary" size="sm" type="button" onClick={editDates} className="gap-2">
                            <CalendarClock size={14} aria-hidden="true" /> {T("Edit", "تعديل", ar)}
                          </Button>
                        }
                      />
                    </div>
                  ) : (
                    <>
                      {/* A model the office holds in several years and paints is one row: a carousel of its cars, like the offices page. */}
                      {sec.cars.some((c) => officeVariants(c).length === 1) && (
                        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                          {sec.cars.filter((c) => officeVariants(c).length === 1).map((c) => (
                            <li key={c.id} className="flex [&>*]:w-full">
                              {renderCard(c, sec.priced, false, sec.id === "soon")}
                            </li>
                          ))}
                        </ul>
                      )}
                      {sec.cars.filter((c) => officeVariants(c).length > 1).map((c, i) => (
                        // A divider and room above every model row that follows something (the single-card grid, or the model row before it).
                        <div key={c.id} className={`flex flex-col ${i > 0 || sec.cars.some((x) => officeVariants(x).length === 1) ? "mt-6 border-t border-mk-ink-200 pt-8" : ""}`}>
                          <h3 className="mk-body font-semibold text-mk-ink-900">
                            {T(c.nameEn, c.nameAr, ar)} <span className="font-normal text-mk-ink-500">· {officeVariants(c).length}</span>
                          </h3>
                          <CarCarousel
                            items={officeVariants(c)}
                            keyOf={(v) => v.id}
                            labelOf={(v) => `${T(v.nameEn, v.nameAr, ar)} ${v.year}`}
                            ariaLabel={T(c.nameEn, c.nameAr, ar)}
                            className="-mt-3"
                            compact
                            renderItem={(v) => renderCard(v, sec.priced, true, sec.id === "soon")}
                          />
                        </div>
                      ))}
                    </>
                  )}
                </section>
              ),
            )}
        </div>
      </main>

      <Drawer open={filtersOpen} onClose={() => setFiltersOpen(false)}>
        <DrawerHeader title={T("Filter", "تصفية", ar)} onClose={() => setFiltersOpen(false)} />
        <div className="flex-1">
          {filterGroups}
        </div>
        <DrawerFooter className="mk-surface sticky bottom-0 z-10 mt-auto !pb-1">
          {filterCount > 0 && (
            <Button variant="tonal" size="lg" className="shrink-0 !rounded-pill !border !border-mk-danger/40 !bg-transparent !text-mk-danger hover:!bg-mk-danger/10" onClick={clearFilters}>
              {T("Remove", "إزالة", ar)}
            </Button>
          )}
          <Button size="lg" className="flex-1" onClick={() => setFiltersOpen(false)}>
            {T("Show cars", "عرض السيارات", ar)}
          </Button>
        </DrawerFooter>
      </Drawer>
      <Footer homeHref="/b2c" />
    </div>
  );
}

/** "{tenantId}-{branchId}" is an API-backed branch (linked from the vehicle
 *  detail's branch card); a plain key is a mock-catalogue office. */
function OfficeSwitch() {
  const { office } = useParams<{ office: string }>();
  const m = /^(\d+)-(\d+)$/.exec(office ?? "");
  if (m) return <ApiOfficePage tenantId={Number(m[1])} branchId={Number(m[2])} />;
  return <OfficePage />;
}

export default function OfficeRoute() {
  return (
    <Suspense>
      <OfficeSwitch />
    </Suspense>
  );
}

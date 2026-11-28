"use client";

import { Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import {
  CarFront,
  ArrowUpDown,
  Check,
  SlidersVertical,
} from "lucide-react";
import { toggleFavorite, useFavorites } from "@/lib/b2c/favorites";
import { useAdmin } from "@/contexts/AdminContext";
import {
  Button,
  Card,
  Chip,
  Drawer,
  DrawerFooter,
  DrawerHeader,
  EmptyState,
} from "@/components/ui";
import { DropdownPortal } from "@/components/ui/DropdownPortal";
import { useDropdownPlacement } from "@/components/ui/useDropdownPlacement";
import { announceDropdownOpen, useDropdownCoordinator } from "@/components/ui/useDropdownCoordinator";
import { DetailHeader } from "@/components/b2c/DetailHeader";
import { Footer } from "@/components/b2c/Footer";
import { CarCard } from "@/components/b2c/CarCard";
import { filterChipOutline, Group } from "@/components/b2c/CarFilters";
import { CarCarousel } from "@/components/b2c/CarCarousel";
import { OfficeMark, OfficeRating } from "@/components/b2c/OfficeMark";
import { useDefaultTrip } from "@/components/b2c/useDefaultTrip";
import { searchQuery } from "@/components/b2c/SearchBar";
import { PageHeading } from "@/components/b2c/PageHeading";
import { listingFleetFile } from "@/lib/b2c/fleet";
import {
  useCatalogue,
  OFFICES,
  officeVariants,
  modelYears,
  VARIANT_SEP,
  type Listing,
  type OfficeKey,
  CITIES,
  branchHref,
  carColor,
  PRICE_BANDS,
  countBranches,
  distanceKm,
  handoverFromParams,
  carOffersDriver,
  driverDailyFee,
  findGroup,
  inCity,
  listingPoint,
  modelKey,
  TRANSMISSION_LABEL,
  tripDays,
} from "@/lib/b2c/data";
import { billedDays, searchCount, useChauffeurSearch } from "@/lib/b2c/chauffeur-trip";

const T = (en: string, ar: string, isAr: boolean) => (isAr ? ar : en);

/** How much each counts when the branches are ranked (they add up to 1): the price most, then how near the office is, then the car's condition. */
const RANK_WEIGHTS = { price: 0.5, distance: 0.3, condition: 0.2 };
/** The condition as a score (lower is better), on the same 0–1 scale as the normalised price and distance. */
/** From the customer's own location the nearest office comes first: distance counts most. */
const NEAR_WEIGHTS = { price: 0.25, distance: 0.55, condition: 0.2 };
const CONDITION_SCORE = { excellent: 0, good: 0.5, fair: 1 } as const;

/** A price band in words, with the currency: "Under 150 SAR", "150 – 249 SAR", "400+ SAR". */
function bandLabel(b: (typeof PRICE_BANDS)[number], ar: boolean) {
  if (b.min === 0) return T(`Under ${b.max} SAR`, `أقل من ${b.max} ريال`, ar);
  if (b.max === null) return T(`${b.min}+ SAR`, `${b.min} ريال فأكثر`, ar);
  return T(`${b.min} – ${b.max - 1} SAR`, `${b.min} - ${b.max - 1} ريال`, ar);
}

/** One office: its name, rating and distance, and under it the same full-bleed carousel of its cars as the landing page. */
function OfficeRow({ office, km, ar, cars, renderCard, hint, pageHref, divided = false }: { /** A divider and room above (every row after the first), as between the model rows on the office page. */ divided?: boolean; /** The office's own page (its details and whole fleet). */ pageHref: string; office: OfficeKey; km: number | null; ar: boolean; cars: Listing[]; renderCard: (c: Listing) => ReactNode; hint?: string }) {
  const o = OFFICES[office];
  return (
    <section aria-label={T(o.en, o.ar, ar)} className={`flex flex-col ${divided ? "mt-6 border-t border-mk-ink-200 pt-8" : ""}`}>
      <div className="flex items-center gap-3">
        {/* The logo and the name open the office's page (its details and whole fleet). */}
        <Link href={pageHref} aria-label={T(`${o.en} fleet`, `أسطول ${o.ar}`, ar)} className="shrink-0 no-underline">
          <OfficeMark office={office} size={36} />
        </Link>
        <div className="min-w-0 flex-1">
          <h2 className="mk-body truncate !font-semibold text-mk-ink-900">
            <Link href={pageHref} className="text-inherit no-underline transition-colors duration-base ease-standard hover:text-mk-blue-600">{T(o.en, o.ar, ar)}</Link>
          </h2>
          <p className="mk-caption mt-0.5 flex flex-wrap items-center gap-x-2 text-mk-ink-500">
            <OfficeRating office={office} />
            {km !== null && <span>· {T(`${km.toFixed(1)} km away`, `يبعد ${km.toFixed(1)} كم`, ar)}</span>}
          </p>
        </div>
      </div>
      {cars.length === 1 ? (
        // One car: nothing to swipe, so it is shown at exactly the size of a carousel's centre card (86vw on a phone, scaled 1.04 by the depth effect).
        // On a phone it sits in the middle like the centre card of the other rows; from sm up it is at the start edge (the right in Arabic), in line with the office's title, without the row around it.
        <div className="mx-auto mt-6 flex w-[89.4vw] max-w-full sm:mx-0 sm:w-[calc((30vw+2rem)*1.04)] xl:w-[calc((18vw+2rem)*1.04)] [&>*]:w-full">{renderCard(cars[0])}</div>
      ) : (
      <CarCarousel
        items={cars}
        keyOf={(c) => c.id}
        labelOf={(c) => T(c.nameEn, c.nameAr, ar)}
        ariaLabel={T(o.en, o.ar, ar)}
        hint={hint}
        className="-mt-3"
        compact
        renderItem={renderCard}
      />
      )}
    </section>
  );
}

/** The sort button with its options in a dropdown (same panel as the other menus: portaled, flips near the bottom, closes on outside click / Esc). */
function SortMenu({ ar, value, options, onChange }: { ar: boolean; value: OfficeSort; options: [OfficeSort, string][]; onChange: (v: OfficeSort) => void }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const { style } = useDropdownPlacement(open, rootRef, panelRef, "end");
  const instanceId = useDropdownCoordinator(open, () => setOpen(false));
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!rootRef.current?.contains(t) && !panelRef.current?.contains(t)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  return (
    <div ref={rootRef} className="relative flex">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => {
          setOpen(!open);
          if (!open) announceDropdownOpen(instanceId);
        }}
        className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full mk-round-btn transition-colors"
        aria-label={T("Sort", "ترتيب", ar)}
        title={T("Sort", "ترتيب", ar)}
      >
        <ArrowUpDown size={18} aria-hidden="true" />
      </button>
      <DropdownPortal>
        <div ref={panelRef} role="menu" style={style} className={`z-[250] w-max min-w-56 max-w-[calc(100vw-1rem)] overflow-hidden rounded-lg mk-surface mk-shadow-menu mk-menu-motion ${open ? "open" : ""}`}>
          <div className="py-1">
            {options.map(([k, label]) => (
              <button
                key={k}
                type="button"
                role="menuitemradio"
                aria-checked={value === k}
                onClick={() => {
                  onChange(k);
                  setOpen(false);
                }}
                className={`mk-label-muted flex w-full cursor-pointer items-center justify-between gap-3 border-0 bg-transparent px-4 py-[9px] text-start transition-colors md:hover:bg-mk-ink-50 focus-visible:bg-mk-ink-50 focus-visible:outline-none ${value === k ? "font-semibold text-mk-ink-900" : "text-mk-ink-800"}`}
              >
                {label}
                {/* The check's slot is always there, so the menu keeps one width whichever option is picked. */}
                <span className="flex size-4 shrink-0 items-center justify-center" aria-hidden="true">
                  {value === k && <Check size={16} className="text-mk-blue-500" />}
                </span>
              </button>
            ))}
          </div>
        </div>
      </DropdownPortal>
    </div>
  );
}

type OfficeSort = "recommended" | "priceAsc" | "priceDesc" | "nearest" | "rating";

function CarDetails() {
  useCatalogue(); // the catalogue follows the fleet (incl. listings saved from the fleet screen)
  const { dir } = useAdmin();
  const ar = dir === "rtl";
  // The branch picked on the map (its card is highlighted and scrolled to) or on a card.
  const { id } = useParams<{ id: string }>();
  const params = useSearchParams();

  const favorites = useFavorites();
  // The three filters of a model's page: model year, colour and price band ("all" = no filter).
  const [yearF, setYearF] = useState("all");
  const [colorF, setColorF] = useState("all");
  const [priceF, setPriceF] = useState("all");
  const [officeF, setOfficeF] = useState<OfficeKey[]>([]);
  const [ratingF, setRatingF] = useState(0); // minimum office rating (0 = any)
  const [sort, setSort] = useState<OfficeSort>("recommended");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const found = findGroup(id);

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
  const chauffeur = useChauffeurSearch(trip);
  const days = billedDays(chauffeur, tripDays(trip.pickup, trip.dropoff));
  // The customer's location is where they are when they searched from it, else the searched city (or airport): distances are measured from it.
  const [nearLat, nearLng] = (trip.near ?? "").split(",").map(Number);
  const origin = Number.isFinite(nearLat) && Number.isFinite(nearLng) && trip.near ? { lat: nearLat, lng: nearLng } : CITIES.find((c) => c.value === trip.city);

  // Only the searched city's branches: a car can't be rented from an office in another city.
  // With delivery chosen on the results page, only the branches that deliver — as there. Their distance and fee are worked out on
  // the branch's own screen, once one is chosen.
  const handover = handoverFromParams((k) => params.get(k));
  const group = found
    ? {
        ...found,
        // Each office's car of this model comes with its other years and paints (see officeVariants).
        cars: found.cars
          .filter(
            (c) =>
              inCity(c, trip.city) &&
              (trip.driver !== "1" || carOffersDriver(c)) &&
              ((!handover.deliver && !handover.ret) ||
                c.services.includes("delivery")),
          )
          .flatMap((c) => officeVariants(c)),
      }
    : null;
  const carried = { ...trip, ...handover };

  if (!group || group.cars.length === 0) {
    return (
      <div className="mk-b2b-page mk-glow-page isolate min-h-screen bg-mk-bg">
        <DetailHeader search={trip} />
        <main className="mx-auto w-full max-w-3xl px-4 pb-16 pt-32 md:px-6">
          <Card hover={false} className="!border-transparent !p-0">
            <EmptyState
              icon={CarFront}
              tone="blue"
              title={
                found
                  ? T(
                      "This car isn't available in your city",
                      "هذه السيارة غير متاحة في مدينتك",
                      ar,
                    )
                  : T(
                      "This car is no longer available",
                      "هذه السيارة غير متاحة",
                      ar,
                    )
              }
              action={
                <Link href="/b2c/search">
                  <Button variant="secondary" size="sm">
                    {T("Back to results", "العودة إلى النتائج", ar)}
                  </Button>
                </Link>
              }
            />
          </Card>
        </main>
        <Footer homeHref="/b2c" />
      </div>
    );
  }

  const car = group.cars[0]; // cheapest listing — stands for the model (name, category, seats…)
  const name = T(car.nameEn, car.nameAr, ar);
  const branchTotal = countBranches(group.cars.filter((c) => !c.id.includes(VARIANT_SEP)));
  // What every car on this page shares is said once beside the branches, not on each card; what differs stays on the cards.
  const sharedSeats = new Set(group.cars.map((c) => c.seats)).size === 1 ? group.cars[0].seats : null;
  const sharedGearbox = new Set(group.cars.map((c) => c.transmission)).size === 1 ? group.cars[0].transmission : null;

  // The branches are listed by price, by how near the office is and by the car's condition: each is scored on the three (the cheapest, the
  // nearest and the best condition score best), the price counting for most, and the best score comes first. Without a known city the
  // distance drops out and the other two share its weight.
  const kmOf = (c: (typeof group.cars)[number]) =>
    origin ? distanceKm(origin.lat, origin.lng, listingPoint(c).lat, listingPoint(c).lng) : 0;
  const prices = group.cars.map((c) => c.perDay);
  const kms = group.cars.map(kmOf);
  const norm = (v: number, all: number[]) => {
    const lo = Math.min(...all);
    const hi = Math.max(...all);
    return hi === lo ? 0 : (v - lo) / (hi - lo);
  };
  const conditionScore = (c: (typeof group.cars)[number]) => CONDITION_SCORE[listingFleetFile(c).overall];
  const score = (c: (typeof group.cars)[number]) => {
    // Without a known city the distance drops out and its weight goes to the other two.
    const w = trip.near && origin ? NEAR_WEIGHTS : origin ? RANK_WEIGHTS : { price: RANK_WEIGHTS.price + RANK_WEIGHTS.distance / 2, distance: 0, condition: RANK_WEIGHTS.condition + RANK_WEIGHTS.distance / 2 };
    return w.price * norm(c.perDay, prices) + w.distance * norm(kmOf(c), kms) + w.condition * conditionScore(c);
  };
  const years = modelYears();
  const colors = [...new Map(group.cars.map((c) => [carColor(c).ar, carColor(c)])).values()];
  const band = PRICE_BANDS.find((b) => b.key === priceF);
  const matches = (c: (typeof group.cars)[number]) =>
    (yearF === "all" || String(c.year) === yearF) &&
    (colorF === "all" || carColor(c).ar === colorF) &&
    (officeF.length === 0 || officeF.includes(c.office)) &&
    OFFICES[c.office].rating >= ratingF &&
    (!band || (c.perDay >= band.min && (band.max === null || c.perDay < band.max)));
  const shown = group.cars.filter(matches).sort((a, b) => score(a) - score(b) || a.perDay - b.perDay || kmOf(a) - kmOf(b));

  // The cars grouped by office: the offices in the order of their best car, each with its cars (already ranked) in a row.
  const offices: { office: OfficeKey; km: number | null; cars: typeof shown }[] = [];
  for (const c of shown) {
    let o = offices.find((x) => x.office === c.office);
    if (!o) offices.push((o = { office: c.office, km: null, cars: [] }));
    o.cars.push(c);
    if (origin) o.km = Math.min(o.km ?? Infinity, kmOf(c));
  }
  // The office's own listing leads its row; its other years and paints follow.
  for (const o of offices) o.cars.sort((a, b) => Number(a.id.includes(VARIANT_SEP)) - Number(b.id.includes(VARIANT_SEP)));
  // The sort the customer picked orders the offices (the default keeps the ranking above).
  const bestPrice = (o: (typeof offices)[number]) => Math.min(...o.cars.map((c) => c.perDay));
  if (sort === "priceAsc") offices.sort((a, b) => bestPrice(a) - bestPrice(b));
  else if (sort === "priceDesc") offices.sort((a, b) => bestPrice(b) - bestPrice(a));
  else if (sort === "nearest") offices.sort((a, b) => (a.km ?? Infinity) - (b.km ?? Infinity));
  else if (sort === "rating") offices.sort((a, b) => OFFICES[b.office].rating - OFFICES[a.office].rating);
  const sortOptions: [OfficeSort, string][] = [
    ["recommended", T("Recommended", "الموصى بها", ar)],
    ["priceAsc", T("Price: low to high", "السعر: الأقل أولاً", ar)],
    ["priceDesc", T("Price: high to low", "السعر: الأعلى أولاً", ar)],
    ...(origin ? ([["nearest", T("Nearest first", "الأقرب أولاً", ar)]] as [OfficeSort, string][]) : []),
    ["rating", T("Top rated", "الأعلى تقييماً", ar)],
  ];
  const filterCount = [yearF, colorF, priceF].filter((v) => v !== "all").length + (officeF.length > 0 ? 1 : 0) + (ratingF > 0 ? 1 : 0);
  const officeKeys = [...new Set(group.cars.map((c) => c.office))];
  const chip = (label: string, active: boolean, onClick: () => void, dot?: string) => (
    <Chip key={label} size="sm" active={active} onClick={onClick} aria-pressed={active} className={filterChipOutline(active)}>
      {dot && <span aria-hidden="true" className="me-1.5 inline-block size-3 shrink-0 rounded-full align-middle" style={{ backgroundColor: dot }} />}
      {label}
    </Chip>
  );
  const clearFilters = () => { setYearF("all"); setColorF("all"); setPriceF("all"); setOfficeF([]); setRatingF(0); };

  return (
    <div className="mk-b2b-page mk-glow-page mk-glow-page--header isolate min-h-screen overflow-x-clip bg-mk-bg">
      <DetailHeader search={trip} />

      <section className="relative">
        <div
          aria-hidden="true"
          className="mk-page-glow mk-page-glow--header mk-page-glow--clear pointer-events-none absolute inset-x-0 top-0 -z-10"
        />
        <div className="relative z-10 mx-auto w-full max-w-7xl px-4 pb-6 pt-24 md:px-6 xl:pt-28">
          <PageHeading
            ar={ar}
            crumbs={[
              { label: T("Search results", "نتائج البحث", ar), href: `/b2c/search?${searchQuery(trip).toString()}` },
              { label: name },
            ]}
            back={{ href: `/b2c/search?${searchQuery(trip).toString()}`, label: T("Back to search results", "العودة إلى نتائج البحث", ar) }}
            title={name}
            facts={[
              branchTotal === 1 ? T("Available at 1 branch", "متوفرة في فرع واحد", ar) : T(`Available at ${branchTotal} branches`, `متوفرة في ${branchTotal} فروع`, ar),
              sharedSeats !== null && `${sharedSeats} ${T("seats", "مقاعد", ar)}`,
              sharedGearbox && T(TRANSMISSION_LABEL[sharedGearbox].en, TRANSMISSION_LABEL[sharedGearbox].ar, ar),
            ]}
            // Filter and sort: the same round glass buttons as the search results; each opens its own panel.
            actions={
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => setFiltersOpen(true)}
                  aria-label={T("Filter", "تصفية", ar)}
                  title={T("Filter", "تصفية", ar)}
                  className="relative flex h-10 w-10 cursor-pointer items-center justify-center rounded-full mk-round-btn transition-colors"
                >
                  <SlidersVertical size={18} aria-hidden="true" />
                  {filterCount > 0 && <span className="absolute -end-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-mk-danger px-1 pt-px text-[11px] font-medium leading-none text-white">{filterCount}</span>}
                </button>
                <div className="hidden md:flex">
                  <SortMenu ar={ar} value={sort} options={sortOptions} onChange={setSort} />
                </div>
              </div>
            }
          />
        </div>
      </section>

      <main className="relative z-10 mx-auto w-full max-w-7xl px-4 pb-16 md:px-6">
        <div className="grid items-start gap-4">
          <div className="flex min-w-0 flex-col gap-4">
            <section
              aria-label={T("Available offices", "المكاتب المتوفرة", ar)}
              className="flex flex-col gap-3"
            >
              {shown.length === 0 && (
                <Card hover={false} className="!border-transparent !p-0">
                  <EmptyState
                    icon={CarFront}
                    tone="blue"
                    title={T("No offices match these filters", "لا توجد مكاتب تطابق هذه الفلاتر", ar)}
                    action={
                      <Button variant="secondary" size="sm" onClick={clearFilters}>
                        {T("Clear filters", "مسح الفلاتر", ar)}
                      </Button>
                    }
                  />
                </Card>
              )}
              <div className="flex flex-col">
                {offices.map((o, i) => (
                  <OfficeRow
                    key={o.office}
                    divided={i > 0}
                    office={o.office}
                    pageHref={`/b2c/offices/${o.office}?${searchQuery(trip).toString()}`}
                    km={o.km}
                    ar={ar}
                    cars={o.cars}
                    renderCard={(c) => (
                      <CarCard
                        car={c}
                        ar={ar}
                        days={days ?? undefined}
                        driverFee={trip.driver === "1" ? (driverDailyFee(c) ?? 0) : 0}
                        periodLabel={chauffeur ? searchCount(chauffeur, ar) : undefined}
                        saved={favorites.includes(c.id)} // this branch's listing: hearting one branch must not save the others
                        onToggleSaved={() => toggleFavorite(c.id)}
                        badge="condition"
                        showFeatures
                        showOffice={false}
        showPlate
                        hideSeats={sharedSeats !== null}
                        hideGearbox={sharedGearbox !== null}
                        variantFacts
                        bookLabel={T("Book vehicle", "حجز المركبة", ar)}
                        href={branchHref(modelKey(c), c.id, carried)}
                      />
                    )}
                  />
                ))}
              </div>
            </section>
          </div>

        </div>
      </main>

      <Drawer open={filtersOpen} onClose={() => setFiltersOpen(false)}>
        <DrawerHeader title={T("Filter", "تصفية", ar)} onClose={() => setFiltersOpen(false)} />
        <div className="flex-1">
          <div className="border-b border-mk-border md:hidden">
            <Group title={T("Sort by", "الترتيب", ar)}>
              {sortOptions.map(([k, label]) => chip(label, sort === k, () => setSort(k)))}
            </Group>
          </div>
          {/* The same chips as the search results' filters: one tap picks a value, tapping "All" (or the chosen one again) clears it. */}
          <Group title={T("Office", "المكتب", ar)}>
            {chip(T("All", "الكل", ar), officeF.length === 0, () => setOfficeF([]))}
            {officeKeys.map((k) => chip(T(OFFICES[k].en, OFFICES[k].ar, ar), officeF.includes(k), () => setOfficeF(officeF.includes(k) ? officeF.filter((x) => x !== k) : [...officeF, k])))}
          </Group>
          <Group title={T("Office rating", "تقييم المكتب", ar)}>
            {chip(T("All", "الكل", ar), ratingF === 0, () => setRatingF(0))}
            {[4.5, 4.0].map((r) => chip(T(`${r}+ stars`, `${r}+ نجوم`, ar), ratingF === r, () => setRatingF(ratingF === r ? 0 : r)))}
          </Group>
          <Group title={T("Model year", "سنة الصنع", ar)}>
            {chip(T("All", "الكل", ar), yearF === "all", () => setYearF("all"))}
            {years.map((y) => chip(String(y), yearF === String(y), () => setYearF(yearF === String(y) ? "all" : String(y))))}
          </Group>
          <Group title={T("Colour", "اللون", ar)}>
            {chip(T("All", "الكل", ar), colorF === "all", () => setColorF("all"))}
            {colors.map((c) => chip(T(c.en, c.ar, ar), colorF === c.ar, () => setColorF(colorF === c.ar ? "all" : c.ar), c.hex))}
          </Group>
          <Group title={T("Price per day", "السعر لليوم", ar)}>
            {chip(T("All", "الكل", ar), priceF === "all", () => setPriceF("all"))}
            {PRICE_BANDS.map((pb) => chip(bandLabel(pb, ar), priceF === pb.key, () => setPriceF(priceF === pb.key ? "all" : pb.key)))}
          </Group>
        </div>
        <DrawerFooter className="mk-surface sticky bottom-0 z-10 mt-auto !pb-1">
          {filterCount > 0 && (
            <Button variant="tonal" size="lg" className="shrink-0 !rounded-pill !border !border-mk-danger/40 !bg-transparent !text-mk-danger hover:!bg-mk-danger/10" onClick={clearFilters}>
              {T("Remove", "إزالة", ar)}
            </Button>
          )}
          <Button size="lg" className="flex-1" onClick={() => setFiltersOpen(false)}>
            {T(`Show ${offices.length} offices`, `عرض ${offices.length} مكتب`, ar)}
          </Button>
        </DrawerFooter>
      </Drawer>

      <Footer homeHref="/b2c" />
    </div>
  );
}

export default function B2CCarDetailsPage() {
  return (
    <Suspense fallback={null}>
      <CarDetails />
    </Suspense>
  );
}

"use client";

/* API-backed office fleet page (guide §3.12) —
 * `GET /api/offices/{tenantId}/{branchId}/vehicles`. Routed here when the
 * [office] segment is "{tenantId}-{branchId}" (linked from the API vehicle
 * detail's branch card). Contract gaps: no office profile, rating or hours —
 * the branch name/location resolve through the documented offices search
 * when the branch sits in the searched area. */

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Building2,
  CalendarCheck,
  CarFront,
  LoaderCircle,
  MapPin,
  RotateCcw,
  SlidersVertical,
} from "lucide-react";
import { useAdmin } from "@/contexts/AdminContext";
import {
  Badge,
  Button,
  Card,
  Chip,
  Drawer,
  DrawerFooter,
  DrawerHeader,
  EmptyState,
  Select,
} from "@/components/ui";
import { CarCard } from "@/components/b2c/CarCard";
import { filterChipOutline, Group } from "@/components/b2c/CarFilters";
import { DetailHeader } from "@/components/b2c/DetailHeader";
import { BackButton } from "@/components/b2c/BackNav";
import { Footer } from "@/components/b2c/Footer";
import { useDefaultTrip } from "@/components/b2c/useDefaultTrip";
import type { SearchValues } from "@/components/b2c/SearchBar";
import { toggleFavorite, useFavorites } from "@/lib/b2c/favorites";
import { isApiAbortError, isApiHttpError } from "@/lib/b2c/api";
import type { VehicleDetail } from "@/lib/b2c/vehicles";
import {
  CATEGORY_LABEL,
  branchHref,
  handoverFromParams,
  modelKey,
  searchHref,
  type Category,
} from "@/lib/b2c/data";
import {
  fetchOfficeFleet,
  useAreaOffices,
  vehicleDetailToListing,
} from "../../search/search-api";

const T = (en: string, ar: string, isAr: boolean) => (isAr ? ar : en);

type Sort = "recommended" | "priceAsc" | "priceDesc";

type FleetState =
  | { status: "loading" }
  | { status: "error"; kind: "rateLimited" | "unavailable" }
  | { status: "ok"; items: VehicleDetail[] };

export function ApiOfficePage({
  tenantId,
  branchId,
}: {
  tenantId: number;
  branchId: number;
}) {
  const { dir } = useAdmin();
  const ar = dir === "rtl";
  const params = useSearchParams();
  const favorites = useFavorites();
  const [category, setCategory] = useState<"all" | Category>("all");
  const [model, setModel] = useState<string>("all");
  const [sort, setSort] = useState<Sort>("recommended");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [state, setState] = useState<FleetState>({ status: "loading" });
  const [nonce, setNonce] = useState(0);
  const seq = useRef(0);

  const fromParams = (): SearchValues => ({
    city: params.get("city") ?? "riyadh",
    pickup: params.get("pickup") ?? "",
    dropoff: params.get("dropoff") ?? "",
    pickupTime: params.get("pickupTime") ?? "",
    dropoffTime: params.get("dropoffTime") ?? "",
    returnCity: params.get("returnCity") ?? undefined,
    near: params.get("near") ?? undefined,
    placeId: params.get("placeId") ?? undefined,
    placeType: params.get("placeType") ?? undefined,
    returnPlaceId: params.get("returnPlaceId") ?? undefined,
    returnPlaceNameEn: params.get("returnPlaceNameEn") ?? undefined,
    returnPlaceNameAr: params.get("returnPlaceNameAr") ?? undefined,
  });
  const trip = useDefaultTrip(fromParams());
  const linkTrip = { ...trip, ...handoverFromParams((k) => params.get(k)) };
  const backToSearch = searchHref(linkTrip);

  // Dates are required by the contract (400 B2C.DatesRequired without them) —
  // the fetch waits for the trip to carry dates (useDefaultTrip fills them).
  const pickupAt = trip.pickup ? `${trip.pickup}T${trip.pickupTime}:00+03:00` : "";
  const returnAt = trip.dropoff ? `${trip.dropoff}T${trip.dropoffTime}:00+03:00` : "";

  useEffect(() => {
    if (!pickupAt || !returnAt) return;
    const id = ++seq.current;
    const ctrl = new AbortController();
    void fetchOfficeFleet(tenantId, branchId, { pickupAt, returnAt }, ctrl.signal)
      .then((items) => {
        if (id !== seq.current || ctrl.signal.aborted) return;
        setState({ status: "ok", items });
      })
      .catch((err) => {
        if (id !== seq.current || isApiAbortError(err) || ctrl.signal.aborted) return;
        const kind = isApiHttpError(err) && err.status === 429 ? "rateLimited" : "unavailable";
        setState({ status: "error", kind });
      });
    return () => ctrl.abort();
  }, [tenantId, branchId, pickupAt, returnAt, nonce]);

  // The branch's name and coordinates come from the documented offices
  // search for the searched area (no dedicated office-profile endpoint).
  const areaOffices = useAreaOffices({
    enabled: state.status === "ok",
    search: trip,
    activeCity: trip.city || "riyadh",
  });
  const office = areaOffices.items.find(
    (i) => i.tenantId === tenantId && i.branchId === branchId,
  );
  const officeName = office
    ? T(office.nameEn, office.nameAr, ar)
    : T(`Office ${tenantId} · Branch ${branchId}`, `المكتب ${tenantId} · الفرع ${branchId}`, ar);

  if (state.status !== "ok") {
    return (
      <div className="mk-b2b-page mk-glow-page isolate min-h-screen bg-mk-bg">
        <DetailHeader search={trip} />
        <main className="mx-auto w-full max-w-3xl px-4 pb-16 pt-32 md:px-6">
          <Card hover={false} className="!border-transparent !p-0">
            {state.status === "loading" ? (
              <div className="flex items-center justify-center gap-3 p-8 text-mk-ink-500">
                <LoaderCircle size={18} className="animate-spin" aria-hidden="true" />
                <span className="mk-body-sm">
                  {T("Loading the fleet…", "جارٍ تحميل الأسطول…", ar)}
                </span>
              </div>
            ) : (
              <EmptyState
                icon={Building2}
                tone="blue"
                title={T("Couldn't load this office", "تعذّر تحميل هذا المكتب", ar)}
                description={
                  state.kind === "rateLimited"
                    ? T(
                        "Too many requests — wait a moment and try again.",
                        "طلبات كثيرة — انتظر لحظة وحاول مجدداً.",
                        ar,
                      )
                    : T(
                        "The service isn't reachable right now. Please try again.",
                        "الخدمة غير متاحة الآن. حاول مرة أخرى.",
                        ar,
                      )
                }
                action={
                  <Button variant="outline" size="sm" onClick={() => setNonce((n) => n + 1)}>
                    <RotateCcw size={14} aria-hidden="true" /> {T("Try again", "إعادة المحاولة", ar)}
                  </Button>
                }
              />
            )}
          </Card>
        </main>
        <Footer homeHref="/b2c" />
      </div>
    );
  }

  const rows = state.items;
  const available = rows.filter((r) => r.isAvailableForDates !== false);
  const unavailable = rows.filter((r) => r.isAvailableForDates === false);
  const categories = [
    ...new Set(
      rows
        .map((r) => r.category.toLowerCase() as Category)
        .filter((c) => c in CATEGORY_LABEL),
    ),
  ];
  const modelOptions = [
    ...new Map(rows.map((r) => [`${r.makeNameEn} ${r.nameEn}`.trim(), r])).values(),
  ].map((r) => ({ key: modelKey(vehicleDetailToListing(r)), label: T(`${r.makeNameEn} ${r.nameEn}`.trim(), `${r.makeNameAr} ${r.nameAr}`.trim(), ar) }));

  const refine = (list: VehicleDetail[]) =>
    list
      .filter((r) => category === "all" || r.category.toLowerCase() === category)
      .filter((r) => model === "all" || modelKey(vehicleDetailToListing(r)) === model)
      .sort((a, b) =>
        sort === "priceAsc" ? a.dailyRate - b.dailyRate : sort === "priceDesc" ? b.dailyRate - a.dailyRate : 0,
      );
  const shownAvail = refine(available);
  const shownUnavailable = refine(unavailable);
  const anyShown = shownAvail.length + shownUnavailable.length > 0;
  const filterCount =
    (category !== "all" ? 1 : 0) + (model !== "all" ? 1 : 0) + (sort !== "recommended" ? 1 : 0);
  const clearFilters = () => {
    setCategory("all");
    setModel("all");
    setSort("recommended");
  };
  const days = available[0]?.billedDays ?? rows[0]?.billedDays ?? undefined;

  const renderRow = (r: VehicleDetail, unavailableRow: boolean) => {
    const listing = vehicleDetailToListing(r);
    const card = (
      <CarCard
        car={listing}
        ar={ar}
        days={r.billedDays ?? days}
        tripTotal={r.tripTotalFrom ?? undefined}
        saved={favorites.includes(listing.id)}
        onToggleSaved={() => toggleFavorite(listing.id)}
        badge="tag"
        showFeatures
        showOffice={false}
        bookLabel={T("Book vehicle", "حجز المركبة", ar)}
        href={branchHref(modelKey(listing), `${r.tenantId}-${r.vehicleId}`, linkTrip)}
      />
    );
    return unavailableRow ? (
      <div className="flex w-full flex-col gap-2">
        <Badge variant="warning" className="self-start">
          {T("Not available for these dates", "غير متاحة لهذه التواريخ", ar)}
        </Badge>
        {card}
      </div>
    ) : (
      card
    );
  };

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

  return (
    <div className="mk-b2b-page mk-glow-page isolate min-h-screen bg-mk-bg">
      <DetailHeader search={trip} />

      {/* The branch header: what the contract carries — name (via the area
          offices search), directions and the vehicle count. */}
      <section className="relative border-b border-mk-ink-200 lg:border-b-0">
        <div aria-hidden="true" className="mk-page-glow pointer-events-none fixed inset-x-0 top-0 -z-10" />
        <div className="relative z-10 mx-auto w-full max-w-7xl px-4 pb-8 pt-24 md:px-6 xl:pt-28">
          <div className="absolute start-4 top-24 md:start-6 xl:top-28">
            <BackButton href={backToSearch} ar={ar} label={T("Back to search results", "العودة إلى نتائج البحث", ar)} />
          </div>
          <div className="absolute end-4 top-24 md:end-6 xl:top-28">
            <button
              type="button"
              onClick={() => setFiltersOpen(true)}
              aria-label={T("Filter", "تصفية", ar)}
              title={T("Filter", "تصفية", ar)}
              className="relative flex h-10 w-10 cursor-pointer items-center justify-center rounded-full mk-round-btn transition-colors lg:hidden"
            >
              <SlidersVertical size={18} aria-hidden="true" />
              {filterCount > 0 && (
                <span className="absolute -end-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-mk-danger px-1 pt-px text-[11px] font-medium leading-none text-white">
                  {filterCount}
                </span>
              )}
            </button>
          </div>
          <div className="flex flex-col items-center gap-4 text-center">
            <div className="flex flex-col items-center gap-2">
              <span className="mb-1 flex h-[72px] w-[72px] items-center justify-center rounded-full bg-mk-blue-100 text-mk-blue-700 shadow-lg ring-4 ring-white/70">
                <Building2 size={32} aria-hidden="true" />
              </span>
              <h1 className="mk-h2-responsive max-sm:!text-[length:var(--fs-h4)] max-sm:!leading-[var(--lh-h4)] text-pretty text-mk-ink-900">
                {officeName}
              </h1>
              <p className="mk-body-sm flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-mk-ink-600">
                {office && (
                  <a
                    href={`https://www.google.com/maps/dir/?api=1&destination=${office.lat},${office.lng}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={T("Get directions", "عرض الاتجاهات", ar)}
                    className="inline-flex cursor-pointer items-center gap-2 text-inherit no-underline transition-colors duration-base ease-standard hover:text-mk-blue-600 hover:underline"
                  >
                    <MapPin size={14} aria-hidden="true" />
                    {T("Get directions", "عرض الاتجاهات", ar)}
                  </a>
                )}
                <span className="inline-flex items-center gap-2">
                  <CarFront size={14} aria-hidden="true" />
                  {rows.length === 1 ? T("1 car", "سيارة واحدة", ar) : T(`${rows.length} cars`, `${rows.length} سيارات`, ar)}
                </span>
                {office?.distanceKm != null && (
                  <Badge variant="neutral" className="gap-2">
                    {T(`${office.distanceKm.toFixed(1)} km away`, `يبعد ${office.distanceKm.toFixed(1)} كم`, ar)}
                  </Badge>
                )}
              </p>
            </div>
          </div>
        </div>
      </section>

      <main className="relative z-10 mx-auto w-full max-w-7xl px-4 pb-16 pt-6 md:px-6">
        <div className="flex flex-col gap-4">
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
                title={rows.length === 0 ? T("This office has no cars listed", "لا توجد سيارات لهذا المكتب", ar) : T("No cars in this category", "لا توجد سيارات في هذه الفئة", ar)}
                action={
                  rows.length === 0 ? (
                    <Link href={backToSearch}>
                      <Button variant="secondary" size="sm">{T("Back to results", "العودة إلى النتائج", ar)}</Button>
                    </Link>
                  ) : (
                    <Button variant="secondary" size="sm" onClick={clearFilters}>{T("Show all", "عرض الكل", ar)}</Button>
                  )
                }
              />
            </Card>
          )}

          {shownAvail.length > 0 && (
            <section aria-label={T("Available for your dates", "المتاح في تواريخك", ar)} className="flex flex-col gap-3">
              <h2 className="mk-card-title flex items-center gap-2 pt-2 text-mk-ink-900">
                <CalendarCheck size={16} className="text-mk-blue-500" aria-hidden="true" />
                {T("Available for your dates", "المتاح في تواريخك", ar)}
                <span className="font-normal text-mk-ink-500">· {shownAvail.length}</span>
              </h2>
              <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {shownAvail.map((r) => (
                  <li key={`${r.tenantId}-${r.vehicleId}`} className="flex [&>*]:w-full">
                    {renderRow(r, false)}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {shownUnavailable.length > 0 && (
            <section aria-label={T("Not available for these dates", "غير متاحة لهذه التواريخ", ar)} className="flex flex-col gap-3">
              <h2 className="mk-card-title flex items-center gap-2 pt-2 text-mk-ink-900">
                <CarFront size={16} className="text-mk-ink-500" aria-hidden="true" />
                {T("Not available for these dates", "غير متاحة لهذه التواريخ", ar)}
                <span className="font-normal text-mk-ink-500">· {shownUnavailable.length}</span>
              </h2>
              <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {shownUnavailable.map((r) => (
                  <li key={`${r.tenantId}-${r.vehicleId}`} className="flex [&>*]:w-full">
                    {renderRow(r, true)}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </main>

      <Drawer open={filtersOpen} onClose={() => setFiltersOpen(false)}>
        <DrawerHeader title={T("Filter", "تصفية", ar)} onClose={() => setFiltersOpen(false)} />
        <div className="flex-1">
          <Group title={T("Sort", "الترتيب", ar)}>{sortChips}</Group>
          <Group title={T("Category", "الفئة", ar)}>{categoryChips}</Group>
          <Group title={T("Model", "الموديل", ar)}>{modelChips}</Group>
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

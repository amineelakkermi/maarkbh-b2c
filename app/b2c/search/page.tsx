"use client";

import {
  apiFavoriteKey,
  savedKeysOf,
  toggleFavorite,
  toggleModelFavorite,
  useFavorites,
} from "@/lib/b2c/favorites";
import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  CircleAlert,
  FunnelX,
  LoaderCircle,
  RotateCcw,
  SlidersVertical,
  X,
} from "lucide-react";
import { useAdmin } from "@/contexts/AdminContext";
import { Button, Card, Chip, EmptyState } from "@/components/ui";
import { CarCard } from "@/components/b2c/CarCard";
import { PageHeading } from "@/components/b2c/PageHeading";
import {
  activeFilterCount,
  activeFilterTags,
  CarFiltersDrawer,
  CarFiltersPanel,
  filterChipOutline,
  matchesFilters,
  NO_FILTERS,
  PRICE_MAX,
  PRICE_MIN,
  type CarFilterState,
} from "@/components/b2c/CarFilters";
import { ReceiveBar } from "@/components/b2c/ReceiveBar";
import { Footer } from "@/components/b2c/Footer";
import { useDefaultTrip } from "@/components/b2c/useDefaultTrip";
import { SearchHeader } from "@/components/b2c/SearchHeader";
import { ChauffeurSearchModal } from "@/components/b2c/ChauffeurSearchModal";
import { useScrollMemory } from "@/lib/use-scroll-memory";
import { searchQuery, type SearchValues } from "@/components/b2c/SearchBar";
import {
  CARS,
  useCatalogue,
  CITIES,
  officesHref,
  branchHref,
  groupByModel,
  inCity,
  carAllowsCityReturn,
  carOffersDriver,
  driverDailyFee,
  type Listing,
  cityReturnFee,
  countBranches,
  OFFICES,
  type OfficeKey,
  tripDays,
} from "@/lib/b2c/data";
import { billedDays, searchCount, useChauffeurSearch } from "@/lib/b2c/chauffeur-trip";
import {
  apiGroupKey,
  apiGroupToListing,
  useAreaOffices,
  useVehicleSearch,
} from "./search-api";
import type { VehicleSearchGroup } from "@/lib/b2c/vehicles";

const T = (en: string, ar: string, isAr: boolean) => (isAr ? ar : en);

type Sort = "recommended" | "priceAsc" | "priceDesc";

/** The classes a driver search can ask for. */
const VEHICLE_CLASSES = ["sedan", "suv", "luxury"] as const;

const LEAVES_RESULTS = /^\/b2c\/(cars|offices)\//;

function SearchResults() {
  useCatalogue(); // the catalogue follows the fleet (incl. listings saved from the fleet screen)
  const { dir } = useAdmin();
  const ar = dir === "rtl";
  const router = useRouter();
  const params = useSearchParams();
  // Coming back from a car or an office (back button, breadcrumb) lands where the list was left.
  useScrollMemory("/b2c/search", LEAVES_RESULTS);

  const fromParams = (): SearchValues => ({
    city: params.get("city") ?? "riyadh",
    pickup: params.get("pickup") ?? "",
    dropoff: params.get("dropoff") ?? "",
    pickupTime: params.get("pickupTime") ?? "",
    dropoffTime: params.get("dropoffTime") ?? "",
    returnCity: params.get("returnCity") ?? undefined,
    near: params.get("near") ?? undefined,
    driver: params.get("driver") ?? undefined,
    vclass: params.get("vclass") ?? undefined,
    pax: params.get("pax") ?? undefined,
    placeId: params.get("placeId") ?? undefined,
    placeType: params.get("placeType") ?? undefined,
    placeNameEn: params.get("placeNameEn") ?? undefined,
    placeNameAr: params.get("placeNameAr") ?? undefined,
    returnPlaceId: params.get("returnPlaceId") ?? undefined,
    returnPlaceNameEn: params.get("returnPlaceNameEn") ?? undefined,
    returnPlaceNameAr: params.get("returnPlaceNameAr") ?? undefined,
  });
  const [picked, setSearch] = useState<SearchValues>(fromParams);
  const search = useDefaultTrip(picked); // no dates in the URL → 2-day rental from today
  // ?office=<key> (from a partner / car-card link) opens with that office's tab selected.
  const officeParam = params.get("office");
  // The searched city (committed with Search): only that city's offices and cars exist for the customer.
  const activeCity = params.get("city") ?? "riyadh";
  // Returning in another city: only offices that offer it are listed, and their fee is added to the price.
  const returnCityKey = CITIES.some((c) => c.value === params.get("returnCity")) ? params.get("returnCity") : null;
  const offersReturn = (c: Listing) => !returnCityKey || carAllowsCityReturn(c, returnCityKey);
  // "With a driver" (?driver=1): only offices that have drivers are listed, and the driver's daily fee is added to each car's rate.
  const withDriver = params.get("driver") === "1";
  // The driver takes one seat: the car must still seat the passengers asked for.
  const passengers = Number(params.get("pax")) || 0;
  const offersDriver = (c: Listing) => !withDriver || (carOffersDriver(c) && c.seats - 1 >= passengers);
  // The vehicle class asked for in the driver search opens as the chosen class (it can be changed in the filters).
  const askedClass = withDriver ? VEHICLE_CLASSES.find((c) => c === params.get("vclass")) : undefined;
  const driverFeeOf = (c: Listing) => (withDriver ? (driverDailyFee(c) ?? 0) : 0);
  const rateOf = (c: Listing) => c.perDay + driverFeeOf(c);
  const [rawFilters, setFilters] = useState<CarFilterState>(() => ({
    ...NO_FILTERS,
    category: askedClass ?? "all",
    // ?interBranch=1 (from the home search) opens with "return to any branch" ticked.
    services: params.get("interBranch") === "1" ? ["interBranch"] : [],
    // The office tab is a mock-catalogue filter — only seeded for the
    // with-driver flow, which still runs on CARS. Self-drive results come
    // from the API, where office filtering has no documented mapping.
    offices:
      withDriver &&
      officeParam &&
      officeParam in OFFICES &&
      CARS.some((c) => c.office === officeParam && inCity(c, activeCity))
        ? [officeParam as OfficeKey]
        : [],
  }));
  // A new search on this page (the address changes): the form follows it, and so does the class asked for.
  const paramKey = params.toString();
  const [syncedKey, setSyncedKey] = useState(paramKey);
  if (syncedKey !== paramKey) {
    setSyncedKey(paramKey);
    setSearch(fromParams());
    if (askedClass) setFilters((f) => ({ ...f, category: askedClass }));
  }
  // Returning in another city replaces the return leg, so what only fits a return in the pick-up city is switched off: collection from the
  // customer's spot and returning at another branch of the same office.
  const filters: CarFilterState = returnCityKey
    ? {
        ...rawFilters,
        returnAtPin: false,
        collectPin: null,
        collectAddress: "",
        services: rawFilters.services.filter((s) => s !== "interBranch"),
      }
    : rawFilters;
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [chauffeurEditOpen, setChauffeurEditOpen] = useState(false);
  const [sort, setSort] = useState<Sort>("recommended");
  const saved = useFavorites();

  function runSearch() {
    // A new city means other offices and another map: drop the office picks and the pinned spot (the typed address stays).
    if (search.city !== activeCity)
      setFilters((f) => ({ ...f, offices: [], branches: [], deliveryPin: null }));
    router.replace(`/b2c/search?${searchQuery(search).toString()}`, {
      scroll: false,
    });
  }

  /* Self-drive results come from the documented search API; the with-driver
   * flow has no API and stays on the mock catalogue. */
  const apiSearch = useVehicleSearch({
    enabled: !withDriver && Boolean(search.pickup && search.dropoff && activeCity),
    search,
    filters,
    sort,
    activeCity,
    priceBounds: { min: PRICE_MIN, max: PRICE_MAX },
  });
  // The documented offices picker (§3.9): branches in the searched area, whose
  // ids feed tenantIds/branchIds on the vehicle search.
  const areaOffices = useAreaOffices({
    enabled: !withDriver && Boolean(activeCity),
    search,
    activeCity,
  });
  const branchNames = Object.fromEntries(
    areaOffices.items.map((i) => [
      `${i.tenantId}-${i.branchId}`,
      T(i.nameEn, i.nameAr, ar),
    ]),
  );
  const apiGroups = apiSearch.result.items
    .map((g) => ({ key: apiGroupKey(g), best: apiGroupToListing(g), raw: g }))
    // `makes` is the only filter with no server field — it still applies locally.
    .filter(({ best }) => filters.makes.length === 0 || filters.makes.includes(best.make));

  // Delivery narrows the results to cars whose office offers it. How far it is — and so the fee — is worked out once a car
  // is chosen (on its screens), so nothing is priced or filtered by distance here.
  const shown = withDriver
    ? CARS.filter(
        (c) =>
          inCity(c, activeCity) &&
          offersReturn(c) &&
          offersDriver(c) &&
          matchesFilters(c, filters) &&
          ((!filters.deliveryMode && !filters.returnAtPin) ||
            c.services.includes("delivery")),
      ).sort((a, b) =>
        sort === "priceAsc"
          ? rateOf(a) - rateOf(b)
          : sort === "priceDesc"
            ? rateOf(b) - rateOf(a)
            : 0,
      )
    : [];
  // How many branches "return to any branch" would leave, under the other filters as they are now.
  const interBranchCount = withDriver
    ? countBranches(
        CARS.filter(
          (c) =>
            inCity(c, activeCity) &&
            offersReturn(c) &&
            offersDriver(c) &&
            matchesFilters(c, { ...filters, services: [...new Set([...filters.services, "interBranch" as const])] }) &&
            ((!filters.deliveryMode && !filters.returnAtPin) || c.services.includes("delivery")),
        ),
      )
    : undefined;
  const chauffeur = useChauffeurSearch(search);
  const days = billedDays(chauffeur, tripDays(search.pickup, search.dropoff));
  // One card per car model: the branches that list it are counted on the card and listed on its details page.
  // Distances are from the delivery spot when one is chosen, else from the searched city's centre.
  const groups: Array<{ key: string; cars: Listing[]; best: Listing; raw?: VehicleSearchGroup }> = withDriver
    ? groupByModel(shown)
        .map((g) => ({
          ...g,
          // The card is the model, priced from its cheapest office ("starts from"); the offices page lists each one.
          best: g.cars.reduce((a, b) => (rateOf(b) < rateOf(a) ? b : a)),
        }))
        .sort((a, b) =>
          sort === "priceAsc"
            ? rateOf(a.best) - rateOf(b.best)
            : sort === "priceDesc"
              ? rateOf(b.best) - rateOf(a.best)
              : 0,
        )
    : apiGroups.map((g) => ({ key: g.key, cars: [g.best], best: g.best, raw: g.raw }));
  // The heading shows the server's count; client-side `makes` filtering counts what it leaves.
  const shownCount = withDriver
    ? groups.length
    : apiSearch.state.status === "ok" && filters.makes.length === 0
      ? apiSearch.result.totalCount
      : groups.length;
  const extraFilters = activeFilterCount(filters);
  const filtersActive = JSON.stringify(filters) !== JSON.stringify(NO_FILTERS);
  const resetFilters = () => setFilters(NO_FILTERS);
  const city = CITIES.find((c) => c.value === activeCity);
  // API places with no local city row (place-N) keep their backend names.
  const cityEn = city?.en ?? params.get("placeNameEn") ?? "";
  const cityAr = city?.ar ?? params.get("placeNameAr") ?? cityEn;
  const returnCity = CITIES.find((c) => c.value === params.get("returnCity")) ??
    (params.get("returnPlaceNameEn")
      ? { en: params.get("returnPlaceNameEn")!, ar: params.get("returnPlaceNameAr") ?? params.get("returnPlaceNameEn")! }
      : undefined);
  const deliveryPlace = {
    lat: city?.lat ?? 24.7136,
    lng: city?.lng ?? 46.6753,
    radiusKm: city?.radiusKm,
    label: city ? T(city.en, city.ar, ar) : cityEn,
  };
  const toggleSaved = (key: string) => toggleModelFavorite(saved, key);

  // The sort sits at the top of the filters panel (sidebar and drawer).
  const sortControl = (
    <>
      {(
        [
          ["recommended", T("Recommended", "الموصى بها", ar)],
          ["priceAsc", T("Price: low to high", "السعر: الأقل أولاً", ar)],
          ["priceDesc", T("Price: high to low", "السعر: الأعلى أولاً", ar)],
        ] as [Sort, string][]
      ).map(([k, label]) => (
        <Chip key={k} size="sm" active={sort === k} onClick={() => setSort(k)} aria-pressed={sort === k} className={filterChipOutline(sort === k)}>
          {label}
        </Chip>
      ))}
    </>
  );

  // The documented area offices picker (§3.9): real tenantId/branchId pairs
  // feed tenantIds/branchIds on the vehicle search — no mock mapping involved.
  const officesControl =
    !withDriver && areaOffices.items.length > 0 ? (
      <>
        {areaOffices.items.map((o) => {
          const id = `${o.tenantId}-${o.branchId}`;
          const on = filters.branches.includes(id);
          return (
            <Chip
              key={id}
              size="sm"
              active={on}
              aria-pressed={on}
              className={filterChipOutline(on)}
              onClick={() =>
                setFilters((f) => ({
                  ...f,
                  branches: on ? f.branches.filter((b) => b !== id) : [...f.branches, id],
                }))
              }
            >
              {T(o.nameEn, o.nameAr, ar)}
              {o.distanceKm != null ? ` · ${o.distanceKm.toFixed(1)} ${T("km", "كم", ar)}` : ""}
            </Chip>
          );
        })}
      </>
    ) : undefined;

  // The delivery & pickup service is a filter: it sits in the filters panel (sidebar and drawer).
  const deliveryControl = (
    <ReceiveBar
      delivering={filters.deliveryMode}
      onDeliveringChange={(deliveryMode) =>
        setFilters((f) => ({ ...f, deliveryMode }))
      }
      address={filters.deliveryAddress}
      onAddressChange={(deliveryAddress) =>
        setFilters((f) => ({ ...f, deliveryAddress }))
      }
      pin={filters.deliveryPin}
      onPinChange={(deliveryPin) => setFilters((f) => ({ ...f, deliveryPin }))}
      returnLocked={Boolean(returnCityKey)}
      returnAtPin={filters.returnAtPin}
      onReturnChange={(returnAtPin) =>
        setFilters((f) => ({
          ...f,
          returnAtPin,
          ...(returnAtPin ? {} : { collectPin: null, collectAddress: "" }),
        }))
      }
      collectPin={filters.collectPin}
      onCollectPinChange={(collectPin) =>
        setFilters((f) => ({ ...f, collectPin }))
      }
      collectAddress={filters.collectAddress}
      onCollectAddressChange={(collectAddress) =>
        setFilters((f) => ({ ...f, collectAddress }))
      }
      center={deliveryPlace}
      radiusKm={deliveryPlace.radiusKm}
      cityLabel={deliveryPlace.label}
      ar={ar}
    />
  );

  return (
    <div className="mk-b2b-page mk-glow-page mk-glow-page--header isolate min-h-screen bg-mk-bg">
      <SearchHeader
        fluid
        values={search}
        onChange={(patch) => setSearch((p) => ({ ...p, ...patch }))}
        onSearch={runSearch}
        onEdit={withDriver ? () => setChauffeurEditOpen(true) : undefined}
      />

      {/* Title banner. The glow is the same fading page-top layer the car screens use, so it never ends in a hard edge. */}
      <section className="relative">
        <div
          aria-hidden="true"
          className="mk-page-glow mk-page-glow--header mk-page-glow--clear pointer-events-none absolute inset-x-0 top-0 -z-10"
        />
        <div className="relative z-10 w-full px-4 pb-6 pt-24 md:px-6 md:pb-4 xl:px-10 xl:pt-28">
          {/* One heading whatever office is picked, so switching offices doesn't change (or move) the header. No back arrow: the logo in the
              header leads home. */}
          <PageHeading
            ar={ar}
            crumbs={[
              { label: T("Home", "الرئيسية", ar), href: "/b2c" },
              { label: T("Search results", "نتائج البحث", ar) },
            ]}
            title={withDriver
                ? T(
                    `${groups.length} ${groups.length === 1 ? "car" : "cars"} with a driver ${city?.airport || city?.station ? "at" : "in"} ${city?.en ?? ""}`,
                    `${groups.length} ${groups.length >= 2 && groups.length <= 10 ? "مركبات" : "مركبة"} بسائق في ${city?.ar ?? ""}`,
                    ar,
                  )
                : (city?.airport || city?.station)
                ? T(
                    `${shownCount} cars at ${city.en}`,
                    `${shownCount} سيارات في ${city.ar}`,
                    ar,
                  )
                : T(
                    `${shownCount} cars in ${cityEn}`,
                    `${shownCount} سيارات في ${cityAr}`,
                    ar,
                  )}
            // What every price below already includes.
            facts={[
              withDriver && T("Prices include the driver's fee", "الأسعار شاملة أجرة السائق", ar),
              returnCity && T(`Includes the return fee in ${returnCity.en}`, `شاملة رسوم الإرجاع في ${returnCity.ar}`, ar),
            ]}
            actions={
              // The same round glass button as the back / share / save buttons; the count of chosen filters rides on its corner.
              <button
                type="button"
                onClick={() => setFiltersOpen(true)}
                aria-label={T("Filters", "تصفية", ar)}
                title={T("Filters", "تصفية", ar)}
                className="relative flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full mk-round-btn transition-colors lg:hidden"
              >
                <SlidersVertical size={18} />
                {extraFilters > 0 && (
                  <span className="absolute -end-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-mk-danger px-1 pt-px text-[11px] font-medium leading-none text-white">
                    {extraFilters}
                  </span>
                )}
              </button>
            }
          />
          {/* One office picked in the filters: a button into its own page (its details and whole fleet). */}
          {filters.offices.length === 1 && (
            <Link href={`/b2c/offices/${filters.offices[0]}?${searchQuery(search).toString()}`} className="mt-3 inline-flex no-underline">
              <Button variant="outline" size="sm">
                {T(`View ${OFFICES[filters.offices[0]].en} fleet`, `عرض أسطول ${OFFICES[filters.offices[0]].ar}`, ar)}
              </Button>
            </Link>
          )}
        </div>
      </section>

      <main className="relative z-10 w-full px-4 pb-16 md:px-6 md:pt-6 xl:px-10">
        <div className="grid items-start gap-4 lg:grid-cols-[17.5rem_minmax(0,1fr)] lg:gap-x-6 xl:gap-x-10">
          {/* Filters column (desktop); small screens use the drawer. */}
          <aside className="mk-scrollbar-none hidden lg:sticky lg:top-[var(--mk-sticky-top,112px)] lg:block lg:max-h-[calc(100vh-var(--mk-sticky-top,112px)-1rem)] lg:overflow-y-auto lg:transition-[top] lg:duration-slow lg:ease-standard">
            {/* The filters sit straight on the page: no card fill. */}
            <div>
              <div className="mb-4 flex h-10 items-center justify-between">
                <h2 className="mk-card-title text-mk-ink-900">
                  {T("Filter cars", "تصفية السيارات", ar)}
                </h2>
                {/* Outline-tonal pill, the same 32px height as the tabs themselves, and the row is 32px too so its title lines up with the tab pills beside it; hidden (not removed) when nothing is selected so the row keeps its height. */}
                <Button
                  variant="tonal"
                  size="sm"
                  tabIndex={filtersActive ? 0 : -1}
                  aria-hidden={!filtersActive}
                  className={`!h-10 !rounded-pill !border !border-mk-danger/40 !bg-transparent !text-mk-danger-600 hover:!bg-mk-danger/10 ${filtersActive ? "" : "invisible"}`}
                  onClick={resetFilters}
                >
                  <RotateCcw size={14} aria-hidden="true" /> {T("Remove all", "إزالة الكل", ar)}
                </Button>
              </div>
              <CarFiltersPanel
                value={filters}
                onChange={setFilters}
                ar={ar}
                delivery={deliveryControl}
                sort={sortControl}
                offices={officesControl}
                interBranchCount={returnCityKey ? undefined : interBranchCount}
                hideInterBranch={Boolean(returnCityKey)}
                withDriver={withDriver}
              />
            </div>
          </aside>

          {/* One 16px rhythm (gap-4) between the sidebar, the offices row and the car cards. */}
          <div className="flex min-w-0 flex-col gap-4">
            {/* One row: the filters button (the office tabs were removed — offices are compared on the car page). */}
            {activeFilterTags(filters, ar, branchNames).length > 0 && (
            <div className="flex items-center gap-3 md:justify-between">
              {/* One removable tag per chosen filter, above the cars. */}
              <div className="flex flex-1 flex-wrap items-center gap-2">
                {activeFilterTags(filters, ar, branchNames).map((tag) => (
                  <Button key={tag.key} variant="secondary" size="sm" className="!rounded-pill" onClick={() => setFilters((f) => ({ ...f, ...tag.clear }))}>
                    <X size={14} aria-hidden="true" /> {tag.label}
                  </Button>
                ))}
              </div>
            </div>
            )}

            {!withDriver && apiSearch.state.status === "error" ? (
              <Card hover={false} className="!border-transparent !p-0">
                <EmptyState
                  icon={CircleAlert}
                  tone="blue"
                  title={T("Couldn't load the cars", "تعذّر تحميل السيارات", ar)}
                  description={
                    apiSearch.state.kind === "rateLimited"
                      ? T(
                          "Too many searches — wait a moment and try again.",
                          "عمليات بحث كثيرة — انتظر لحظة وحاول مجدداً.",
                          ar,
                        )
                      : apiSearch.state.kind === "invalid"
                        ? T(
                            "Some search options aren't accepted — adjust the dates or the place.",
                            "بعض خيارات البحث غير مقبولة — عدّل التواريخ أو المكان.",
                            ar,
                          )
                        : T(
                            "The search service isn't reachable right now. Please try again.",
                            "خدمة البحث غير متاحة الآن. حاول مرة أخرى.",
                            ar,
                          )
                  }
                  action={
                    <Button variant="outline" size="sm" onClick={apiSearch.retry}>
                      <RotateCcw size={14} aria-hidden="true" /> {T("Try again", "إعادة المحاولة", ar)}
                    </Button>
                  }
                />
              </Card>
            ) : groups.length > 0 ? (
              <>
                {!withDriver && apiSearch.state.status === "loading" && (
                  <p className="mk-caption flex items-center gap-2 text-mk-ink-500">
                    <LoaderCircle size={14} className="animate-spin" aria-hidden="true" />
                    {T("Updating results…", "جارٍ تحديث النتائج…", ar)}
                  </p>
                )}
              <ul className="grid auto-rows-fr grid-cols-1 gap-4 md:grid-cols-2 2xl:grid-cols-3 min-[1800px]:grid-cols-4">
                {groups.map(({ key, cars, best, raw }) => (
                  <li key={key} className="flex">
                    <div className="flex w-full">
                      <CarCard
                        car={best}
                        ar={ar}
                        days={raw?.billedDays ?? days ?? undefined}
                        tripTotal={raw?.tripTotalFrom ?? undefined}
                        returnFee={returnCityKey && !raw ? (cityReturnFee(best, returnCityKey) ?? 0) : 0}
                        driverFee={driverFeeOf(best)}
                        periodLabel={chauffeur ? searchCount(chauffeur, ar) : undefined}
                        branches={raw ? raw.branchCount : countBranches(cars)}
                                        // The group heart saves the documented sample vehicle (§3.13).
                                        saved={
                                          raw
                                            ? saved.includes(apiFavoriteKey(raw.sampleTenantId, raw.sampleVehicleId))
                                            : savedKeysOf(saved, key).length > 0
                                        }
                        onToggleSaved={() =>
                          raw
                            ? toggleFavorite(apiFavoriteKey(raw.sampleTenantId, raw.sampleVehicleId))
                            : toggleSaved(key)
                        }
                        showOffice={false}
                        modelCars={cars}
                        badge="tag"
                        priceFrom
                        href={raw
                          ? // API groups deep-link the sample listing's detail (guide: sampleTenantId/sampleVehicleId).
                            branchHref(key, `${raw.sampleTenantId}-${raw.sampleVehicleId}`, {
                              ...search,
                              deliver: filters.deliveryMode,
                              pin: filters.deliveryPin,
                              ret: filters.returnAtPin,
                              addr: filters.deliveryAddress,
                              cpin: filters.collectPin,
                              caddr: filters.collectAddress,
                            })
                          : officesHref(key, {
                              ...search,
                              deliver: filters.deliveryMode,
                              pin: filters.deliveryPin,
                              ret: filters.returnAtPin,
                              addr: filters.deliveryAddress,
                              cpin: filters.collectPin,
                              caddr: filters.collectAddress,
                            })}
                      />
                    </div>
                  </li>
                ))}
              </ul>
              </>
            ) : !withDriver && apiSearch.state.status === "loading" ? (
              <Card hover={false} className="!border-transparent !p-8">
                <div className="flex items-center justify-center gap-3 text-mk-ink-500">
                  <LoaderCircle size={18} className="animate-spin" aria-hidden="true" />
                  <span className="mk-body-sm">{T("Searching cars…", "جارٍ البحث عن السيارات…", ar)}</span>
                </div>
              </Card>
            ) : (
              <Card hover={false} className="!border-transparent !p-0">
                <EmptyState
                  icon={FunnelX}
                  tone="blue"
                  title={T(
                    "No cars match these filters",
                    "لا توجد سيارات تطابق هذه الفلاتر",
                    ar,
                  )}
                  description={
                    returnCityKey
                      ? T(
                          "No office here lets you return the car in that city. Try another city, or return it where you pick it up.",
                          "لا يوجد مكتب هنا يسمح بإرجاع السيارة في تلك المدينة. جرّب مدينة أخرى أو أرجعها حيث استلمتها.",
                          ar,
                        )
                      : filters.deliveryMode
                      ? T(
                          "No office here delivers these cars. Try collecting from the office, or other filters.",
                          "لا يوجد مكتب يوصّل هذه السيارات هنا. جرّب الاستلام من المكتب أو فلاتر أخرى.",
                          ar,
                        )
                      : T(
                          "Try fewer filters or a wider price range.",
                          "جرّب فلاتر أقل أو نطاق سعر أوسع.",
                          ar,
                        )
                  }
                  action={
                    filtersActive ? (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={resetFilters}
                      >
                        {T("Remove all", "إزالة الكل", ar)}
                      </Button>
                    ) : undefined
                  }
                />
              </Card>
            )}
          </div>
        </div>
      </main>

      <CarFiltersDrawer
        open={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        value={filters}
        onChange={setFilters}
        resultCount={groups.length}
        ar={ar}
        delivery={deliveryControl}
        sort={sortControl}
        offices={officesControl}
        interBranchCount={returnCityKey ? undefined : interBranchCount}
        hideInterBranch={Boolean(returnCityKey)}
        withDriver={withDriver}
      />

      <ChauffeurSearchModal
        open={chauffeurEditOpen}
        onClose={() => setChauffeurEditOpen(false)}
        ar={ar}
        initial={{ place: search.city, date: search.pickup, time: search.pickupTime }}
      />

      <Footer homeHref="/b2c" />
    </div>
  );
}

export default function B2CSearchPage() {
  return (
    <Suspense fallback={null}>
      <SearchResults />
    </Suspense>
  );
}

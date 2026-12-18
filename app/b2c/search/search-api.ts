"use client";

/* Vehicle search wiring for the results page — builds the documented
 * POST /api/vehicles/search request from the committed SearchValues + filter
 * state, and adapts response groups onto the existing Listing/Card pipeline.
 * The chauffeur (?driver=1) flow has no documented API — it stays on mocks. */

import { useEffect, useRef, useState } from "react";
// Relative imports: this file is covered by the node:test compile
// (tsconfig.test.json), where the `@/` alias has no runtime meaning.
import { isApiAbortError, isApiHttpError } from "../../../lib/b2c/api";
import { suggestPlaces, type PlaceType } from "../../../lib/b2c/locations";
import {
  getOfficeVehicles,
  searchOffices,
  type OfficeSearchItem,
} from "../../../lib/b2c/offices";
import {
  searchVehicles,
  type VehicleDetail,
  type VehicleSearchGroup,
  type VehicleSearchRequest,
  type VehicleSearchSort,
} from "../../../lib/b2c/vehicles";
import {
  baseCity,
  CITIES,
  modelKey,
  TAGS,
  type Category,
  type Listing,
  type Make,
  type OfficeKey,
  type Transmission,
} from "../../../lib/b2c/data";
import type { CarFilterState } from "../../../components/b2c/CarFilters";
import type { SearchValues } from "../../../components/b2c/SearchBar";

const FALLBACK_IMG = "/assets/cars/camry_cutout.webp";
const SEARCH_PAGE_SIZE = 50;
const DEBOUNCE_MS = 350;
/** Page-by-page fetch cap — bounds the sequential paging below. */
const MAX_PAGES = 4;

type SearchPlace = Pick<VehicleSearchRequest, "placeId" | "placeType" | "lat" | "lng">;

/** Pick-up place: API placeId+placeType when the typeahead supplied them, else
 *  the customer's own coordinates (use-my-location), else the city centre —
 *  the contract's documented lat/lng alternative. */
export function resolvePickupPlace(search: SearchValues, activeCity: string): SearchPlace {
  const placeId = Number(search.placeId);
  if (search.placeId && search.placeType && Number.isFinite(placeId)) {
    return { placeId, placeType: search.placeType as PlaceType, lat: null, lng: null };
  }
  if (search.near) {
    const [lat, lng] = search.near.split(",").map(Number);
    if (Number.isFinite(lat) && Number.isFinite(lng)) {
      return { placeId: null, placeType: null, lat, lng };
    }
  }
  const city = CITIES.find((c) => c.value === baseCity(activeCity));
  return { placeId: null, placeType: null, lat: city?.lat ?? null, lng: city?.lng ?? null };
}

/** returnPlaceId: captured at pick time, else resolved through the documented
 *  locations suggest (exact name match) — the contract takes no coordinates
 *  for the return place, so an unresolved city sends null. */
export async function resolveReturnPlaceId(
  search: SearchValues,
  signal?: AbortSignal,
): Promise<number | null> {
  if (!search.returnCity) return null;
  const captured = Number(search.returnPlaceId);
  if (search.returnPlaceId && Number.isFinite(captured)) return captured;
  const city = CITIES.find((c) => c.value === baseCity(search.returnCity ?? ""));
  if (!city) return null;
  try {
    const items = await suggestPlaces({
      q: city.en,
      limit: 5,
      placeTypes: ["City"],
      signal,
    });
    const hit = items.find(
      (i) => i.nameEn.toLowerCase() === city.en.toLowerCase() || i.nameAr === city.ar,
    );
    return hit?.placeId ?? null;
  } catch {
    return null;
  }
}

/** pickupPlaceId for `POST /api/requests`: the id captured when the pick-up
 *  place came from the typeahead, else resolved through the documented
 *  locations suggest (exact city-name match — same rule as the return place).
 *  The requests contract has no lat/lng alternative, so an unresolved pick-up
 *  city returns null and the caller must block rather than invent an id. */
export async function resolvePickupPlaceId(
  search: SearchValues,
  signal?: AbortSignal,
): Promise<number | null> {
  const captured = Number(search.placeId);
  if (search.placeId && Number.isFinite(captured)) return captured;
  const city = CITIES.find((c) => c.value === baseCity(search.city || ""));
  if (!city) return null;
  try {
    const items = await suggestPlaces({
      q: city.en,
      limit: 5,
      placeTypes: ["City"],
      signal,
    });
    const hit = items.find(
      (i) => i.nameEn.toLowerCase() === city.en.toLowerCase() || i.nameAr === city.ar,
    );
    return hit?.placeId ?? null;
  } catch {
    return null;
  }
}

/** Documented category map (guide §3.8): sedan is a bodyType, not a category. */
const CATEGORY_TO_API: Record<
  Exclude<CarFilterState["category"], "all">,
  { category?: string; bodyType?: string }
> = {
  economy: { category: "Economy" },
  suv: { category: "Suv" },
  luxury: { category: "Luxury" },
  sedan: { bodyType: "Sedan" },
};

const TRANSMISSION_TO_API: Record<Exclude<CarFilterState["transmission"], "any">, string> = {
  automatic: "Automatic",
  manual: "Manual",
};

export function buildVehicleSearchRequest(input: {
  search: SearchValues;
  filters: CarFilterState;
  sort: VehicleSearchSort;
  place: SearchPlace;
  returnPlaceId: number | null;
  /** Slider bounds — sent to the page by CarFilters (kept out of this file so it stays test-compilable). */
  priceBounds: { min: number; max: number };
}): VehicleSearchRequest {
  const { search, filters: f, sort, place, returnPlaceId, priceBounds } = input;
  const cls = f.category === "all" ? {} : CATEGORY_TO_API[f.category];
  // The area offices picker carries real "tenantId-branchId" ids — the
  // documented tenantIds/branchIds filter fields.
  const branchSel = f.branches
    .map((id) => id.split("-").map(Number))
    .filter(([t, b]) => Number.isFinite(t) && Number.isFinite(b));
  return {
    ...place,
    returnPlaceId,
    pickupAt: `${search.pickup}T${search.pickupTime}:00+03:00`,
    returnAt: `${search.dropoff}T${search.dropoffTime}:00+03:00`,
    minDailyRate: f.priceRange[0] > priceBounds.min ? f.priceRange[0] : null,
    maxDailyRate: f.priceRange[1] < priceBounds.max ? f.priceRange[1] : null,
    transmission: f.transmission === "any" ? null : TRANSMISSION_TO_API[f.transmission],
    // Passengers only exist on the chauffeur flow, which never reaches this API.
    seats: null,
    category: cls.category ?? null,
    bodyType: cls.bodyType ?? null,
    minYear: f.years.length ? Math.min(...f.years) : null,
    maxYear: f.years.length ? Math.max(...f.years) : null,
    requiresDelivery: f.deliveryMode || f.services.includes("delivery") ? true : null,
    requiresUnlimitedKm: f.services.includes("unlimitedKm") ? true : null,
    requiresExtraInsurance:
      f.insurance === "comprehensive" ? true : f.insurance === "basic" ? false : null,
    requiresOtherBranchDropOff: f.services.includes("interBranch") ? true : null,
    requiresInterCityDropOff: search.returnCity ? true : null,
    requiresChildSeat: f.services.includes("childSeat") ? true : null,
    requiresGps: f.services.includes("gps") ? true : null,
    // Mock office keys (f.offices) have no documented mapping — only the API
    // picker's real branch ids are sent.
    tenantIds: branchSel.length ? [...new Set(branchSel.map(([t]) => t))] : null,
    branchIds: branchSel.length ? branchSel.map(([, b]) => b) : null,
    // Guide: "recommended" resolves to nearest when origin coords exist, else priceAsc.
    sort: sort === "recommended" ? (place.lat != null && place.lng != null ? "nearest" : "priceAsc") : sort,
    pageNumber: 1,
    pageSize: SEARCH_PAGE_SIZE,
  };
}

/* ---------------------------------------------------------------------------
 * Response → existing card pipeline
 * -------------------------------------------------------------------------*/

const API_CATEGORY: Record<string, Category> = {
  Economy: "economy",
  Suv: "suv",
  Luxury: "luxury",
  Sedan: "sedan",
};

function tagOf(g: VehicleSearchGroup) {
  if (g.autoAcceptRequests) return TAGS.instant;
  if (g.year >= new Date().getFullYear()) return TAGS.newModel;
  if (g.offersUnlimitedKm) return TAGS.unlimited;
  if (g.category === "Luxury") return TAGS.premium;
  return TAGS.popular;
}

/** One API group as the group's representative listing for CarCard. `office`
 *  has no meaning in the group DTO — cards render with showOffice=false and
 *  the sample* ids deep-link to a real listing instead. */
export function apiGroupToListing(g: VehicleSearchGroup): Listing {
  const services: Listing["services"] = [];
  if (g.offersChildSeat) services.push("childSeat");
  if (g.offersGps) services.push("gps");
  if (g.offersUnlimitedKm) services.push("unlimitedKm");
  if (g.offersDelivery) services.push("delivery");
  if (g.allowsOtherBranchDropOff) services.push("interBranch");
  return {
    id: `api-${g.sampleTenantId}-${g.sampleVehicleId}`,
    category: API_CATEGORY[g.category] ?? "sedan",
    office: "" as OfficeKey,
    make: g.makeCode.toLowerCase() as Make,
    nameEn: `${g.makeNameEn} ${g.nameEn}`.trim(),
    nameAr: `${g.makeNameAr} ${g.nameAr}`.trim(),
    year: g.year,
    img: g.photoUrls[0] ?? FALLBACK_IMG,
    seats: g.seats,
    transmission: g.transmission.toLowerCase() as Transmission,
    insurance: "basic",
    services,
    tag: tagOf(g),
    perDay: g.dailyRateFrom,
    otherBranchFee: g.otherBranchDropOffFee ?? undefined,
    extraInsuranceFee: g.extraInsuranceFee ?? undefined,
    unlimitedKmFee: g.unlimitedKmFee ?? undefined,
    autoAccept: g.autoAcceptRequests,
  };
}

/** Model-group key — same scheme as the mock catalogue's (drives href + favourites). */
export const apiGroupKey = (g: VehicleSearchGroup) =>
  modelKey({ nameEn: `${g.makeNameEn} ${g.nameEn}`.trim() });

/** A vehicle detail / office-fleet row (same listing fields, §3.11–3.12) as a
 *  card model — the detail counterpart of {@link apiGroupToListing}. */
export function vehicleDetailToListing(v: VehicleDetail): Listing {
  const services: Listing["services"] = [];
  if (v.offersChildSeat) services.push("childSeat");
  if (v.offersGps) services.push("gps");
  if (v.offersUnlimitedKm) services.push("unlimitedKm");
  if (v.offersDelivery) services.push("delivery");
  if (v.allowsOtherBranchDropOff) services.push("interBranch");
  return {
    id: `api-${v.tenantId}-${v.vehicleId}`,
    category: API_CATEGORY[v.category] ?? "sedan",
    office: "" as OfficeKey,
    make: v.makeCode.toLowerCase() as Make,
    nameEn: `${v.makeNameEn} ${v.nameEn}`.trim(),
    nameAr: `${v.makeNameAr} ${v.nameAr}`.trim(),
    year: v.year,
    img: v.photoUrls[0] ?? FALLBACK_IMG,
    seats: v.seats,
    transmission: v.transmission.toLowerCase() as Transmission,
    insurance: "basic",
    services,
    tag: v.autoAcceptRequests
      ? TAGS.instant
      : v.year >= new Date().getFullYear()
        ? TAGS.newModel
        : v.offersUnlimitedKm
          ? TAGS.unlimited
          : v.category === "Luxury"
            ? TAGS.premium
            : TAGS.popular,
    perDay: v.dailyRate,
    otherBranchFee: v.otherBranchDropOffFee ?? undefined,
    extraInsuranceFee: v.extraInsuranceFee ?? undefined,
    unlimitedKmFee: v.unlimitedKmFee ?? undefined,
    autoAccept: v.autoAcceptRequests,
  };
}

/* ---------------------------------------------------------------------------
 * Fetch state
 * -------------------------------------------------------------------------*/

export type VehicleSearchState =
  | { status: "loading" }
  | { status: "error"; kind: "rateLimited" | "invalid" | "unavailable" }
  | { status: "ok" };

export function useVehicleSearch(input: {
  enabled: boolean;
  search: SearchValues;
  filters: CarFilterState;
  sort: VehicleSearchSort;
  activeCity: string;
  priceBounds: { min: number; max: number };
}) {
  const { enabled, search, filters, sort, activeCity, priceBounds } = input;
  const [state, setState] = useState<VehicleSearchState>({ status: "loading" });
  const [result, setResult] = useState<{ items: VehicleSearchGroup[]; totalCount: number }>({
    items: [],
    totalCount: 0,
  });
  const [nonce, setNonce] = useState(0);
  const seq = useRef(0);

  const reqKey = JSON.stringify({
    city: activeCity,
    near: search.near,
    placeId: search.placeId,
    placeType: search.placeType,
    returnCity: search.returnCity,
    returnPlaceId: search.returnPlaceId,
    pickup: search.pickup,
    pickupTime: search.pickupTime,
    dropoff: search.dropoff,
    dropoffTime: search.dropoffTime,
    filters,
    sort,
  });

  useEffect(() => {
    if (!enabled) return;
    const id = ++seq.current;
    const ctrl = new AbortController();
    const timer = setTimeout(() => {
      setState({ status: "loading" });
      void (async () => {
        try {
          const place = resolvePickupPlace(search, activeCity);
          const returnPlaceId = await resolveReturnPlaceId(search, ctrl.signal);
          const request = buildVehicleSearchRequest({ search, filters, sort, place, returnPlaceId, priceBounds });
          // Page through the result set: the UI has no pager, so additional
          // pages are fetched and merged (bounded by MAX_PAGES).
          const items: VehicleSearchGroup[] = [];
          let totalCount = 0;
          let page: typeof request.pageNumber = 1;
          let res = await searchVehicles(request, { signal: ctrl.signal });
          while (true) {
            items.push(...(res.data?.items ?? []));
            totalCount = res.data?.totalCount ?? 0;
            if (!res.data?.hasNextPage || page >= MAX_PAGES || id !== seq.current) break;
            page += 1;
            res = await searchVehicles({ ...request, pageNumber: page }, { signal: ctrl.signal });
          }
          if (id !== seq.current) return;
          setResult({ items, totalCount });
          setState({ status: "ok" });
        } catch (err) {
          if (id !== seq.current || isApiAbortError(err) || ctrl.signal.aborted) return;
          const kind: "rateLimited" | "invalid" | "unavailable" = isApiHttpError(err)
            ? err.status === 429
              ? "rateLimited"
              : err.status === 422
                ? "invalid"
                : "unavailable"
            : "unavailable";
          setState({ status: "error", kind });
        }
      })();
    }, DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, reqKey, nonce]);

  return { state, result, retry: () => setNonce((n) => n + 1) };
}

/* ---------------------------------------------------------------------------
 * Area offices picker (§3.9) + detail/office pages
 * -------------------------------------------------------------------------*/

/** `POST /api/offices/search` for the pick-up place — feeds the results-page
 *  offices picker and lets detail/office pages resolve a real branch name
 *  (the detail contract carries tenantId/branchId only). */
export function useAreaOffices(input: {
  enabled: boolean;
  search: SearchValues;
  activeCity: string;
}) {
  const { enabled, search, activeCity } = input;
  const [items, setItems] = useState<OfficeSearchItem[]>([]);
  const [loaded, setLoaded] = useState(false);

  const reqKey = JSON.stringify({
    city: activeCity,
    near: search.near,
    placeId: search.placeId,
    placeType: search.placeType,
  });

  useEffect(() => {
    if (!enabled) return;
    const ctrl = new AbortController();
    const timer = setTimeout(() => {
      const place = resolvePickupPlace(search, activeCity);
      void searchOffices({ ...place, pageNumber: 1, pageSize: SEARCH_PAGE_SIZE }, { signal: ctrl.signal })
        .then((res) => {
          if (ctrl.signal.aborted) return;
          setItems(res.data?.items ?? []);
          setLoaded(true);
        })
        .catch((err) => {
          if (!ctrl.signal.aborted && !isApiAbortError(err)) {
            setItems([]);
            setLoaded(true);
          }
        });
    }, DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, reqKey]);

  return { items, loaded };
}

/** `GET /api/offices/{tenantId}/{branchId}/vehicles` — paged like the vehicle
 *  search; subsequent pages are fetched sequentially and merged. */
export async function fetchOfficeFleet(
  tenantId: number,
  branchId: number,
  dates: { pickupAt: string; returnAt: string },
  signal?: AbortSignal,
): Promise<VehicleDetail[]> {
  const items: VehicleDetail[] = [];
  let page = 1;
  while (true) {
    const res = await getOfficeVehicles(tenantId, branchId, {
      ...dates,
      pageNumber: page,
      pageSize: SEARCH_PAGE_SIZE,
      signal,
    });
    items.push(...(res.data?.items ?? []));
    if (!res.data?.hasNextPage || page >= MAX_PAGES) break;
    page += 1;
  }
  return items;
}

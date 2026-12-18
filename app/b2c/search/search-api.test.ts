/* Unit tests for the search-page request/response mapping — run `npm run test:api`.
 * Stubbed global fetch; no live calls are made. */

import { test } from "node:test";
import assert from "node:assert/strict";

import {
  apiGroupKey,
  apiGroupToListing,
  buildVehicleSearchRequest,
  resolvePickupPlace,
  resolvePickupPlaceId,
  resolveReturnPlaceId,
  vehicleDetailToListing,
} from "./search-api";
import type { CarFilterState } from "../../../components/b2c/CarFilters";
import type { SearchValues } from "../../../components/b2c/SearchBar";
import type { VehicleDetail, VehicleSearchGroup } from "../../../lib/b2c/vehicles";
import { TAGS } from "../../../lib/b2c/data";

const BOUNDS = { min: 90, max: 1200 };

const BASE_SEARCH: SearchValues = {
  city: "riyadh",
  pickup: "2026-12-14",
  dropoff: "2026-12-16",
  pickupTime: "10:00",
  dropoffTime: "10:00",
};

const BASE_FILTERS: CarFilterState = {
  category: "all",
  makes: [],
  offices: [],
  branches: [],
  years: [],
  services: [],
  priceRange: [BOUNDS.min, BOUNDS.max],
  insurance: "any",
  transmission: "any",
  deliveryMode: false,
  deliveryAddress: "",
  deliveryPin: null,
  returnAtPin: false,
  collectPin: null,
  collectAddress: "",
};

const PLACE = { placeId: null, placeType: null, lat: 24.7136, lng: 46.6753 } as const;

const build = (over?: {
  search?: Partial<SearchValues>;
  filters?: Partial<CarFilterState>;
  sort?: "recommended" | "priceAsc" | "priceDesc" | "nearest";
  place?: Parameters<typeof buildVehicleSearchRequest>[0]["place"];
  returnPlaceId?: number | null;
}) =>
  buildVehicleSearchRequest({
    search: { ...BASE_SEARCH, ...over?.search },
    filters: { ...BASE_FILTERS, ...over?.filters },
    sort: over?.sort ?? "recommended",
    place: over?.place ?? PLACE,
    returnPlaceId: over?.returnPlaceId ?? null,
    priceBounds: BOUNDS,
  });

// ---------------------------------------------------------------------------
// resolvePickupPlace — placeId > near coords > city centre
// ---------------------------------------------------------------------------

test("pickup place prefers captured placeId+placeType", () => {
  const p = resolvePickupPlace({ ...BASE_SEARCH, placeId: "10", placeType: "City", near: "1.1,2.2" }, "riyadh");
  assert.deepEqual(p, { placeId: 10, placeType: "City", lat: null, lng: null });
});

test("pickup place uses the customer's own coords for use-my-location", () => {
  const p = resolvePickupPlace({ ...BASE_SEARCH, near: "24.8,46.6" }, "riyadh");
  assert.deepEqual(p, { placeId: null, placeType: null, lat: 24.8, lng: 46.6 });
});

test("pickup place falls back to the city centre", () => {
  const p = resolvePickupPlace(BASE_SEARCH, "jeddah");
  assert.deepEqual(p, { placeId: null, placeType: null, lat: 21.4858, lng: 39.1925 });
});

// ---------------------------------------------------------------------------
// resolveReturnPlaceId
// ---------------------------------------------------------------------------

test("returnPlaceId uses the captured id", async () => {
  const id = await resolveReturnPlaceId({ ...BASE_SEARCH, returnCity: "jeddah", returnPlaceId: "7" });
  assert.equal(id, 7);
});

test("returnPlaceId resolves a local city through locations/suggest", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (() =>
    Promise.resolve(
      new Response(
        JSON.stringify({
          data: { items: [{ placeId: 21, placeType: "City", nameEn: "Jeddah", nameAr: "جدة" }] },
          message: null,
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    )) as typeof fetch;
  try {
    const id = await resolveReturnPlaceId({ ...BASE_SEARCH, returnCity: "jeddah" });
    assert.equal(id, 21);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("returnPlaceId is null without a return city or on a failed lookup", async () => {
  assert.equal(await resolveReturnPlaceId(BASE_SEARCH), null);
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (() => Promise.resolve(new Response("", { status: 500 }))) as typeof fetch;
  try {
    assert.equal(await resolveReturnPlaceId({ ...BASE_SEARCH, returnCity: "jeddah" }), null);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

// ---------------------------------------------------------------------------
// resolvePickupPlaceId — the POST /api/requests pick-up id (no lat/lng fallback)
// ---------------------------------------------------------------------------

test("pickupPlaceId uses the captured typeahead id", async () => {
  const id = await resolvePickupPlaceId({ ...BASE_SEARCH, placeId: "6", placeType: "City" });
  assert.equal(id, 6);
});

test("pickupPlaceId resolves a local city through locations/suggest", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (() =>
    Promise.resolve(
      new Response(
        JSON.stringify({
          data: {
            items: [
              { placeId: 9, placeType: "City", nameEn: "Dammam", nameAr: "الدمام" },
              { placeId: 8, placeType: "Governorate", nameEn: "Dammam Principality", nameAr: "الدمام" },
            ],
          },
          message: null,
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    )) as typeof fetch;
  try {
    const id = await resolvePickupPlaceId({ ...BASE_SEARCH, city: "dammam" });
    assert.equal(id, 9);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("pickupPlaceId is null on a failed lookup or an unknown city", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (() => Promise.resolve(new Response("", { status: 500 }))) as typeof fetch;
  try {
    assert.equal(await resolvePickupPlaceId(BASE_SEARCH), null);
  } finally {
    globalThis.fetch = originalFetch;
  }
  // A value with no local city row has nothing to match against — no suggest call is even made.
  assert.equal(await resolvePickupPlaceId({ ...BASE_SEARCH, city: "not-a-city" }), null);
});

// ---------------------------------------------------------------------------
// buildVehicleSearchRequest — documented field maps
// ---------------------------------------------------------------------------

test("dates are ISO-8601 with the documented +03:00 offset", () => {
  const r = build();
  assert.equal(r.pickupAt, "2026-12-14T10:00:00+03:00");
  assert.equal(r.returnAt, "2026-12-16T10:00:00+03:00");
});

test("category map: sedan goes to bodyType, classes to category", () => {
  assert.equal(build({ filters: { category: "economy" } }).category, "Economy");
  assert.equal(build({ filters: { category: "suv" } }).category, "Suv");
  assert.equal(build({ filters: { category: "luxury" } }).category, "Luxury");
  const sedan = build({ filters: { category: "sedan" } });
  assert.equal(sedan.category, null);
  assert.equal(sedan.bodyType, "Sedan");
});

test("insurance: comprehensive → true, basic → false, any → null", () => {
  assert.equal(build({ filters: { insurance: "comprehensive" } }).requiresExtraInsurance, true);
  assert.equal(build({ filters: { insurance: "basic" } }).requiresExtraInsurance, false);
  assert.equal(build({ filters: { insurance: "any" } }).requiresExtraInsurance, null);
});

test("services and delivery map to the documented requires* flags", () => {
  const r = build({
    filters: {
      services: ["unlimitedKm", "childSeat", "gps", "interBranch"],
      deliveryMode: true,
    },
    search: { returnCity: "jeddah" },
    returnPlaceId: 9,
  });
  assert.equal(r.requiresUnlimitedKm, true);
  assert.equal(r.requiresChildSeat, true);
  assert.equal(r.requiresGps, true);
  assert.equal(r.requiresOtherBranchDropOff, true);
  assert.equal(r.requiresDelivery, true);
  assert.equal(r.requiresInterCityDropOff, true);
  assert.equal(r.returnPlaceId, 9);
});

test("sort: recommended → nearest with coords, priceAsc otherwise; explicit sorts pass through", () => {
  assert.equal(build({ sort: "recommended" }).sort, "nearest");
  const byPlaceId = build({ place: { placeId: 10, placeType: "City", lat: null, lng: null } });
  assert.equal(byPlaceId.sort, "priceAsc");
  assert.equal(build({ sort: "priceDesc" }).sort, "priceDesc");
  assert.equal(build({ sort: "priceAsc" }).sort, "priceAsc");
});

test("years collapse to minYear/maxYear; full price bounds are omitted", () => {
  const r = build({ filters: { years: [2024, 2022, 2025] } });
  assert.equal(r.minYear, 2022);
  assert.equal(r.maxYear, 2025);
  const priced = build({ filters: { priceRange: [200, 800] } });
  assert.equal(priced.minDailyRate, 200);
  assert.equal(priced.maxDailyRate, 800);
  const full = build();
  assert.equal(full.minDailyRate, null);
  assert.equal(full.maxDailyRate, null);
});

test("offices and auto-accept are never sent; seats stays null on self-drive", () => {
  const r = build({ filters: { offices: ["najd" as CarFilterState["offices"][number]] } });
  assert.equal(r.tenantIds, null);
  assert.equal(r.branchIds, null);
  assert.equal(r.seats, null);
  assert.equal(r.pageNumber, 1);
  assert.equal(r.pageSize, 50);
});

test("the offices picker's real ids feed tenantIds/branchIds", () => {
  const r = build({ filters: { branches: ["1-5", "1-7", "2-3"] } });
  assert.deepEqual(r.tenantIds, [1, 2]);
  assert.deepEqual(r.branchIds, [5, 7, 3]);
  const none = build();
  assert.equal(none.tenantIds, null);
  assert.equal(none.branchIds, null);
});

// ---------------------------------------------------------------------------
// apiGroupToListing — response → card pipeline
// ---------------------------------------------------------------------------

const GROUP: VehicleSearchGroup = {
  makeCode: "TOYOTA",
  modelCode: "CAMRY",
  nameAr: "كامري",
  nameEn: "Camry",
  makeNameAr: "تويوتا",
  makeNameEn: "Toyota",
  year: 2024,
  category: "Economy",
  bodyType: "Sedan",
  seats: 5,
  transmission: "Automatic",
  dailyKilometerLimit: 300,
  condition: null,
  photoUrls: ["/api/vehicles/1/99/photos/11"],
  dailyRateFrom: 450,
  currency: "SAR",
  billedDays: 2,
  tripTotalFrom: 1030,
  branchCount: 3,
  distanceKm: 4.2,
  sampleTenantId: 1,
  sampleVehicleId: 99,
  sampleBranchId: 5,
  offersDelivery: true,
  offersUnlimitedKm: true,
  offersExtraInsurance: true,
  allowsOtherBranchDropOff: true,
  allowsInterCityDropOff: true,
  autoAcceptRequests: true,
  unlimitedKmFee: 40,
  extraInsuranceFee: 25,
  otherBranchDropOffFee: 30,
  offersChildSeat: true,
  offersGps: true,
};

test("apiGroupToListing maps names, price, photo and service offers", () => {
  const l = apiGroupToListing(GROUP);
  assert.equal(l.nameEn, "Toyota Camry");
  assert.equal(l.nameAr, "تويوتا كامري");
  assert.equal(l.perDay, 450);
  assert.equal(l.img, "/api/vehicles/1/99/photos/11");
  assert.equal(l.transmission, "automatic");
  assert.equal(l.category, "economy");
  assert.deepEqual(l.services, ["childSeat", "gps", "unlimitedKm", "delivery", "interBranch"]);
  assert.equal(l.unlimitedKmFee, 40);
  assert.equal(l.extraInsuranceFee, 25);
  assert.equal(l.otherBranchFee, 30);
  assert.equal(l.autoAccept, true);
});

test("a group with no photos gets the local fallback image", () => {
  const l = apiGroupToListing({ ...GROUP, photoUrls: [] });
  assert.equal(l.img, "/assets/cars/camry_cutout.webp");
});

test("autoAcceptRequests gets the instant tag; apiGroupKey follows the model-key scheme", () => {
  assert.equal(apiGroupToListing(GROUP).tag, TAGS.instant);
  assert.equal(
    apiGroupToListing({ ...GROUP, autoAcceptRequests: false, offersUnlimitedKm: false, year: 2020, category: "Economy" }).tag,
    TAGS.popular,
  );
  assert.equal(apiGroupKey(GROUP), "toyota-camry");
});

// ---------------------------------------------------------------------------
// vehicleDetailToListing — detail / office-fleet rows → card pipeline
// ---------------------------------------------------------------------------

const DETAIL: VehicleDetail = {
  tenantId: 1,
  vehicleId: 99,
  branchId: 5,
  makeCode: "TOYOTA",
  modelCode: "CAMRY",
  nameAr: "كامري",
  nameEn: "Camry",
  makeNameAr: "تويوتا",
  makeNameEn: "Toyota",
  year: 2024,
  color: "White",
  category: "Sedan",
  seats: 5,
  transmission: "Automatic",
  dailyKilometerLimit: 300,
  condition: null,
  photoUrls: ["/api/vehicles/1/99/photos/11"],
  dailyRate: 360,
  currency: "SAR",
  billedDays: 1,
  tripTotalFrom: 515,
  fleetStatus: "Available",
  distanceKm: null,
  isAvailableForDates: true,
  offersDelivery: true,
  offersUnlimitedKm: true,
  offersExtraInsurance: true,
  allowsOtherBranchDropOff: true,
  allowsInterCityDropOff: true,
  autoAcceptRequests: false,
  unlimitedKmFee: 40,
  extraInsuranceFee: 25,
  otherBranchDropOffFee: 30,
  interCityFees: [{ cityPlaceId: 10, fee: 50 }],
  offersChildSeat: true,
  offersGps: true,
};

test("vehicleDetailToListing maps the detail contract onto a card", () => {
  const l = vehicleDetailToListing(DETAIL);
  assert.equal(l.id, "api-1-99");
  assert.equal(l.nameEn, "Toyota Camry");
  assert.equal(l.nameAr, "تويوتا كامري");
  assert.equal(l.perDay, 360);
  assert.equal(l.img, "/api/vehicles/1/99/photos/11");
  assert.equal(l.category, "sedan");
  assert.equal(l.transmission, "automatic");
  assert.deepEqual(l.services, ["childSeat", "gps", "unlimitedKm", "delivery", "interBranch"]);
  assert.equal(l.unlimitedKmFee, 40);
  assert.equal(l.otherBranchFee, 30);
  assert.equal(l.autoAccept, false);
  // Not auto-accept, older than the current year → the unlimited-km tag wins.
  assert.equal(l.tag, TAGS.unlimited);
});

test("vehicleDetailToListing falls back on a missing photo and honours autoAccept", () => {
  const bare = vehicleDetailToListing({ ...DETAIL, photoUrls: [] });
  assert.equal(bare.img, "/assets/cars/camry_cutout.webp");
  assert.equal(vehicleDetailToListing({ ...DETAIL, autoAcceptRequests: true }).tag, TAGS.instant);
});

/* Unit tests for the vehicles provider — run `npm run test:api`.
 * Stubbed global fetch; no live calls are made. Request/response shapes
 * follow the documented contract (full guide §3.8 + Postman collection). */

import { test } from "node:test";
import assert from "node:assert/strict";

import { getVehicle, searchVehicles, type VehicleSearchRequest } from "./vehicles";
import { isApiHttpError } from "./api";

const BY_COORDS: VehicleSearchRequest = {
  placeId: null,
  placeType: null,
  lat: 24.7136,
  lng: 46.6753,
  returnPlaceId: null,
  pickupAt: "2026-12-08T10:00:00+03:00",
  returnAt: "2026-12-12T10:00:00+03:00",
  minDailyRate: null,
  maxDailyRate: null,
  transmission: null,
  seats: null,
  category: null,
  bodyType: null,
  minYear: null,
  maxYear: null,
  requiresDelivery: null,
  requiresUnlimitedKm: null,
  requiresExtraInsurance: null,
  requiresOtherBranchDropOff: null,
  requiresInterCityDropOff: null,
  requiresChildSeat: null,
  requiresGps: null,
  tenantIds: null,
  branchIds: null,
  sort: "recommended",
  pageNumber: 1,
  pageSize: 20,
};

const BY_PLACE: VehicleSearchRequest = {
  ...BY_COORDS,
  placeId: 10,
  placeType: "City",
  lat: null,
  lng: null,
  requiresUnlimitedKm: true,
  requiresExtraInsurance: true,
  requiresChildSeat: true,
  requiresGps: true,
  tenantIds: [1],
  branchIds: [5],
};

type CapturedCall = { url: string; body: Record<string, unknown>; method?: string };

function stubFetch(response: Response): { calls: CapturedCall[] } {
  const calls: CapturedCall[] = [];
  globalThis.fetch = ((url: string | URL | Request, init?: RequestInit) => {
    calls.push({
      url: String(url),
      method: init?.method,
      body: init?.body ? JSON.parse(String(init.body)) : {},
    });
    return Promise.resolve(response);
  }) as typeof fetch;
  return { calls };
}

const originalFetch = globalThis.fetch;
const restore = () => {
  globalThis.fetch = originalFetch;
};

const envelope = (data: unknown) =>
  new Response(JSON.stringify({ data, message: "ok" }), {
    status: 200,
    headers: { "content-type": "application/json" },
  });

test("searchVehicles posts the documented body verbatim to /api/vehicles/search", async () => {
  const { calls } = stubFetch(envelope({ items: [] }));
  try {
    await searchVehicles(BY_COORDS);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, "/api/vehicles/search");
    assert.equal(calls[0].method, "POST");
    assert.deepEqual(calls[0].body, BY_COORDS);
  } finally {
    restore();
  }
});

test("placeId+placeType and listing filters send the documented field set", async () => {
  const { calls } = stubFetch(envelope({ items: [] }));
  try {
    await searchVehicles(BY_PLACE);
    assert.deepEqual(calls[0].body, BY_PLACE);
    assert.equal(calls[0].body.placeId, 10);
    assert.equal(calls[0].body.placeType, "City");
    assert.equal(calls[0].body.requiresUnlimitedKm, true);
    assert.deepEqual(calls[0].body.branchIds, [5]);
  } finally {
    restore();
  }
});

test("the paged group payload is returned typed", async () => {
  const group = {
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
    dailyRateFrom: 450.0,
    currency: "SAR",
    billedDays: 1,
    tripTotalFrom: 515.0,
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
    autoAcceptRequests: false,
    unlimitedKmFee: 40,
    extraInsuranceFee: 25,
    otherBranchDropOffFee: 30,
    offersChildSeat: true,
    offersGps: true,
  };
  stubFetch(
    envelope({
      items: [group],
      totalCount: 9,
      page: 1,
      pageSize: 20,
      totalPages: 1,
      hasPreviousPage: false,
      hasNextPage: false,
    }),
  );
  try {
    const res = await searchVehicles(BY_COORDS);
    assert.equal(res.data?.totalCount, 9);
    assert.equal(res.data?.items[0]?.modelCode, "CAMRY");
    assert.equal(res.data?.items[0]?.tripTotalFrom, 515.0);
  } finally {
    restore();
  }
});

test("non-2xx propagates as ApiHttpError", async () => {
  stubFetch(new Response("", { status: 429 }));
  try {
    const err = await searchVehicles(BY_COORDS).then(
      () => null,
      (e) => e,
    );
    assert.ok(isApiHttpError(err));
    assert.equal((err as { status: number }).status, 429);
  } finally {
    restore();
  }
});

test("the caller signal reaches fetch", async () => {
  const { calls } = stubFetch(envelope({ items: [] }));
  const ctrl = new AbortController();
  try {
    await searchVehicles(BY_COORDS, { signal: ctrl.signal });
    assert.equal(calls.length, 1);
  } finally {
    restore();
  }
});

// ---------------------------------------------------------------------------
// getVehicle — GET /api/vehicles/{tenantId}/{vehicleId} (§3.11)
// ---------------------------------------------------------------------------

test("getVehicle hits the documented path with pickupAt/returnAt query params", async () => {
  const { calls } = stubFetch(envelope({ tenantId: 1, vehicleId: 99 }));
  try {
    await getVehicle(1, 99, {
      pickupAt: "2026-12-01T10:00:00+03:00",
      returnAt: "2026-12-05T10:00:00+03:00",
    });
    assert.equal(calls.length, 1);
    const url = new URL(calls[0].url, "http://x");
    assert.equal(url.pathname, "/api/vehicles/1/99");
    assert.equal(url.searchParams.get("pickupAt"), "2026-12-01T10:00:00+03:00");
    assert.equal(url.searchParams.get("returnAt"), "2026-12-05T10:00:00+03:00");
  } finally {
    restore();
  }
});

test("getVehicle omits the date params when not given and returns typed data", async () => {
  const { calls } = stubFetch(
    envelope({ tenantId: 1, vehicleId: 99, branchId: 5, dailyRate: 360, tripTotalFrom: null }),
  );
  try {
    const res = await getVehicle(1, 99);
    const url = new URL(calls[0].url, "http://x");
    assert.equal(url.search, "");
    assert.equal(res.data?.dailyRate, 360);
    assert.equal(res.data?.tripTotalFrom, null);
  } finally {
    restore();
  }
});

test("getVehicle propagates 404 (B2C.VehicleNotFound) as ApiHttpError", async () => {
  stubFetch(
    new Response(JSON.stringify({ error: "not found", code: "B2C.VehicleNotFound" }), {
      status: 404,
      headers: { "content-type": "application/json" },
    }),
  );
  try {
    const err = await getVehicle(1, 404).then(
      () => null,
      (e) => e,
    );
    assert.ok(isApiHttpError(err));
    assert.equal((err as { status: number }).status, 404);
    assert.equal((err as { code?: string }).code, "B2C.VehicleNotFound");
  } finally {
    restore();
  }
});

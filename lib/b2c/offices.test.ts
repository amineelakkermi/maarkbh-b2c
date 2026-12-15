/* Unit tests for the offices provider — run `npm run test:api`.
 * Stubbed global fetch; no live calls are made. */

import { test } from "node:test";
import assert from "node:assert/strict";

import { getOfficeVehicles, searchOffices, type OfficeSearchRequest } from "./offices";
import { isApiHttpError } from "./api";

const BY_PLACE: OfficeSearchRequest = {
  placeId: 10,
  placeType: "City",
  lat: null,
  lng: null,
  pageNumber: 1,
  pageSize: 50,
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

test("searchOffices posts the documented body to /api/offices/search", async () => {
  const { calls } = stubFetch(envelope({ items: [] }));
  try {
    await searchOffices(BY_PLACE);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, "/api/offices/search");
    assert.equal(calls[0].method, "POST");
    assert.deepEqual(calls[0].body, BY_PLACE);
  } finally {
    restore();
  }
});

test("the paged envelope data is returned typed", async () => {
  const item = {
    tenantId: 1,
    branchId: 5,
    nameAr: "نجد — العليا",
    nameEn: "Najd — Olaya",
    cityPlaceId: 10,
    lat: 24.69,
    lng: 46.68,
    distanceKm: 2.1,
  };
  stubFetch(
    envelope({
      items: [item],
      totalCount: 1,
      page: 1,
      pageSize: 50,
      totalPages: 1,
      hasPreviousPage: false,
      hasNextPage: false,
    }),
  );
  try {
    const res = await searchOffices(BY_PLACE);
    assert.equal(res.data?.totalCount, 1);
    assert.deepEqual(res.data?.items, [item]);
  } finally {
    restore();
  }
});

test("non-2xx propagates as ApiHttpError", async () => {
  stubFetch(new Response("", { status: 429 }));
  try {
    const err = await searchOffices(BY_PLACE).then(
      () => null,
      (e) => e,
    );
    assert.ok(isApiHttpError(err));
    assert.equal((err as { status: number }).status, 429);
  } finally {
    restore();
  }
});

// ---------------------------------------------------------------------------
// getOfficeVehicles — GET /api/offices/{tenantId}/{branchId}/vehicles (§3.12)
// ---------------------------------------------------------------------------

test("getOfficeVehicles sends dates and paging as documented query params", async () => {
  const { calls } = stubFetch(envelope({ items: [], totalCount: 0 }));
  try {
    await getOfficeVehicles(1, 5, {
      pickupAt: "2026-12-01T10:00:00+03:00",
      returnAt: "2026-12-05T10:00:00+03:00",
      pageNumber: 2,
      pageSize: 20,
    });
    assert.equal(calls.length, 1);
    const url = new URL(calls[0].url, "http://x");
    assert.equal(url.pathname, "/api/offices/1/5/vehicles");
    assert.equal(url.searchParams.get("pickupAt"), "2026-12-01T10:00:00+03:00");
    assert.equal(url.searchParams.get("returnAt"), "2026-12-05T10:00:00+03:00");
    assert.equal(url.searchParams.get("pageNumber"), "2");
    assert.equal(url.searchParams.get("pageSize"), "20");
  } finally {
    restore();
  }
});

test("getOfficeVehicles returns the paged vehicle rows typed", async () => {
  stubFetch(
    envelope({
      items: [{ tenantId: 1, vehicleId: 99, branchId: 5, dailyRate: 360 }],
      totalCount: 1,
      page: 1,
      pageSize: 50,
      totalPages: 1,
      hasPreviousPage: false,
      hasNextPage: false,
    }),
  );
  try {
    const res = await getOfficeVehicles(1, 5, {
      pickupAt: "2026-12-01T10:00:00+03:00",
      returnAt: "2026-12-05T10:00:00+03:00",
    });
    assert.equal(res.data?.totalCount, 1);
    assert.equal(res.data?.items[0]?.vehicleId, 99);
  } finally {
    restore();
  }
});

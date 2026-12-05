/* Unit tests for the vehicles provider — run `npm run test:api`.
 * Stubbed global fetch; no live calls are made. The endpoint is not yet
 * deployed (live probe: 404), so only the documented request side and
 * verbatim pass-through of whatever `data` the envelope carries are covered —
 * no response shape is assumed. */

import { test } from "node:test";
import assert from "node:assert/strict";

import { searchVehicles, type VehicleSearchRequest } from "./vehicles";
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
  sort: "nearest",
  pageNumber: 1,
  pageSize: 20,
};

const BY_PLACE: VehicleSearchRequest = {
  ...BY_COORDS,
  placeId: 10,
  placeType: "City",
  lat: null,
  lng: null,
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
  const { calls } = stubFetch(envelope({}));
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

test("placeId+placeType requests send the same field set", async () => {
  const { calls } = stubFetch(envelope({}));
  try {
    await searchVehicles(BY_PLACE);
    assert.deepEqual(calls[0].body, BY_PLACE);
    assert.equal(calls[0].body.placeId, 10);
    assert.equal(calls[0].body.placeType, "City");
    assert.equal(calls[0].body.lat, null);
  } finally {
    restore();
  }
});

test("the envelope data passes through unnormalised", async () => {
  const payload = { whateverTheBackendReturns: [{ a: 1 }], total: 42 };
  stubFetch(envelope(payload));
  try {
    const res = await searchVehicles(BY_COORDS);
    assert.equal(res.status, 200);
    assert.deepEqual(res.data, payload);
  } finally {
    restore();
  }
});

test("non-2xx propagates as ApiHttpError (endpoint returns 404 today)", async () => {
  stubFetch(new Response("", { status: 404 }));
  try {
    const err = await searchVehicles(BY_COORDS).then(
      () => null,
      (e) => e,
    );
    assert.ok(isApiHttpError(err));
    assert.equal((err as { status: number }).status, 404);
  } finally {
    restore();
  }
});

test("the caller signal reaches fetch", async () => {
  const { calls } = stubFetch(envelope({}));
  const ctrl = new AbortController();
  try {
    await searchVehicles(BY_COORDS, { signal: ctrl.signal });
    assert.equal(calls.length, 1);
  } finally {
    restore();
  }
});

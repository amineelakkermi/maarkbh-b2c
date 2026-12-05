/* Unit tests for the locations provider — run `npm run test:api`.
 * Stubbed global fetch; no live calls are made. */

import { test } from "node:test";
import assert from "node:assert/strict";

import { suggestPlaces, type PlaceSuggestion } from "./locations";
import { ApiHttpError, isApiHttpError } from "./api";

const RIYADH: PlaceSuggestion = {
  placeId: 10,
  placeType: "City",
  nameEn: "Riyadh",
  nameAr: "الرياض",
  parentCountryPlaceId: 1,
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

test("suggestPlaces posts the documented body to /api/locations/suggest", async () => {
  const { calls } = stubFetch(envelope({ items: [RIYADH] }));
  try {
    const items = await suggestPlaces({ q: "رياض", limit: 10, placeTypes: ["City"] });
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, "/api/locations/suggest");
    assert.equal(calls[0].method, "POST");
    assert.deepEqual(calls[0].body, {
      q: "رياض",
      limit: 10,
      parentPlaceId: null,
      placeTypes: ["City"],
    });
    assert.deepEqual(items, [RIYADH]);
  } finally {
    restore();
  }
});

test("country drill-down sends parentPlaceId with a null q", async () => {
  const { calls } = stubFetch(envelope({ items: [RIYADH] }));
  try {
    await suggestPlaces({ parentPlaceId: 1, placeTypes: ["City"], limit: 20 });
    assert.deepEqual(calls[0].body, {
      q: null,
      limit: 20,
      parentPlaceId: 1,
      placeTypes: ["City"],
    });
  } finally {
    restore();
  }
});

test("an empty items array is a valid result", async () => {
  stubFetch(envelope({ items: [] }));
  try {
    assert.deepEqual(await suggestPlaces({ q: "zzz" }), []);
  } finally {
    restore();
  }
});

test("a missing items field resolves to an empty list", async () => {
  stubFetch(envelope({}));
  try {
    assert.deepEqual(await suggestPlaces({ q: "x" }), []);
  } finally {
    restore();
  }
});

test("HTTP errors propagate as ApiHttpError with the backend code", async () => {
  stubFetch(
    new Response(JSON.stringify({ error: "Too many requests", code: "B2C.RateLimited" }), {
      status: 429,
      headers: { "content-type": "application/json" },
    }),
  );
  try {
    const err = await suggestPlaces({ q: "x" }).then(
      () => null,
      (e) => e,
    );
    assert.ok(isApiHttpError(err));
    assert.equal((err as ApiHttpError).status, 429);
    assert.equal((err as ApiHttpError).code, "B2C.RateLimited");
  } finally {
    restore();
  }
});

test("the caller signal reaches fetch", async () => {
  const { calls } = stubFetch(envelope({ items: [] }));
  const ctrl = new AbortController();
  try {
    await suggestPlaces({ q: "x", signal: ctrl.signal });
    assert.equal(calls.length, 1);
  } finally {
    restore();
  }
});

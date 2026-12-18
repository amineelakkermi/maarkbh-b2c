/* Favorites unit tests — guest localStorage, authed API routing and the
 * guest→account merge (§3.13). A minimal `window`/`localStorage` shim stands
 * in for the browser; global fetch is stubbed — no live calls are made. */

import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";

import {
  apiFavoriteKey,
  clearFavorites,
  currentFavorites,
  parseApiFavoriteKey,
  syncFavorites,
  toggleFavorite,
} from "./favorites";

const CUSTOMER_KEY = "mk-b2c-customer";
const BACKEND_CUSTOMER = JSON.stringify({ mobile: "500000000", backend: true });

// --- window / storage shim --------------------------------------------------

let store: Map<string, string>;

function installStorage() {
  store = new Map();
  const localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, String(v)),
    removeItem: (k: string) => void store.delete(k),
  };
  Object.defineProperty(globalThis, "window", {
    value: {
      localStorage,
      dispatchEvent: () => true,
      addEventListener: () => {},
      removeEventListener: () => {},
    },
    configurable: true,
    writable: true,
  });
}

const signInBackend = () => store.set(CUSTOMER_KEY, BACKEND_CUSTOMER);
const signOut = () => store.delete(CUSTOMER_KEY);

// --- fetch stub (queue of scripted responses) --------------------------------

type Call = { url: string; init: RequestInit };

const envelope = (data: unknown) =>
  new Response(JSON.stringify({ data, message: null }), {
    status: 200,
    headers: { "content-type": "application/json" },
  });

function queueFetch(...bodies: (Response | (() => Response))[]) {
  const calls: Call[] = [];
  let i = 0;
  const original = globalThis.fetch;
  globalThis.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
    calls.push({ url: String(input), init: init ?? {} });
    const body = bodies[Math.min(i++, bodies.length - 1)];
    const res = typeof body === "function" ? body() : body;
    return Promise.resolve(res.clone());
  }) as typeof fetch;
  return { calls, restore: () => void (globalThis.fetch = original) };
}

const notFound = () =>
  new Response(JSON.stringify({ error: "x", code: "B2C.X" }), {
    status: 500,
    headers: { "content-type": "application/json" },
  });

beforeEach(() => {
  installStorage();
  signOut();
  clearFavorites(); // resets local + the remote mirror
});

// --- key helpers ------------------------------------------------------------

test("apiFavoriteKey/parseApiFavoriteKey roundtrip; mock keys are rejected", () => {
  assert.equal(apiFavoriteKey(1, 99), "api-1-99");
  assert.deepEqual(parseApiFavoriteKey("api-1-99"), { tenantId: 1, vehicleId: 99 });
  assert.equal(parseApiFavoriteKey("najd-camry-1"), null);
  assert.equal(parseApiFavoriteKey("api-x-1"), null);
});

// --- guest behaviour --------------------------------------------------------

test("guest toggle adds and removes api-* keys in localStorage without duplicates", () => {
  assert.equal(toggleFavorite("api-1-99"), true);
  assert.equal(toggleFavorite("api-2-50"), true);
  assert.deepEqual(JSON.parse(store.get("mk-b2c-favorites")!), ["api-2-50", "api-1-99"]);
  assert.equal(toggleFavorite("api-1-99"), false);
  assert.deepEqual(currentFavorites(), ["api-2-50"]);
  // re-save — still exactly one entry
  toggleFavorite("api-2-50");
  toggleFavorite("api-2-50");
  assert.deepEqual(currentFavorites(), ["api-2-50"]);
});

test("guest mock keys still work alongside api keys", () => {
  toggleFavorite("najd-camry-1");
  toggleFavorite("api-1-99");
  assert.deepEqual(currentFavorites(), ["api-1-99", "najd-camry-1"]);
});

// --- authenticated toggling ---------------------------------------------------

test("a backend session writes favorites through the API, optimistically", () => {
  signInBackend();
  const { calls, restore } = queueFetch(
    envelope({ tenantId: 1, vehicleId: 99, savedKey: "1:99", createdAt: "2026-12-01T18:00:00Z" }),
    new Response(null, { status: 204 }),
  );
  try {
    assert.equal(toggleFavorite("api-1-99"), true);
    assert.deepEqual(currentFavorites(), ["api-1-99"]);
    assert.equal(calls[0].url, "/api/favorites");
    assert.equal(calls[0].init.method, "POST");
    assert.deepEqual(JSON.parse(String(calls[0].init.body)), { tenantId: 1, vehicleId: 99 });

    assert.equal(toggleFavorite("api-1-99"), false);
    assert.deepEqual(currentFavorites(), []);
    assert.equal(calls[1].url, "/api/favorites/1/99");
    assert.equal(calls[1].init.method, "DELETE");
  } finally {
    restore();
  }
});

test("a failed authed write reverts the optimistic state", async () => {
  signInBackend();
  const { restore } = queueFetch(notFound, notFound);
  try {
    toggleFavorite("api-1-99");
    await new Promise((r) => setTimeout(r, 0)); // let the rejected promise settle
    assert.deepEqual(currentFavorites(), []);
    // And nothing landed in the guest store.
    assert.equal(store.get("mk-b2c-favorites"), undefined);
  } finally {
    restore();
  }
});

// --- useSyncExternalStore snapshot stability ---------------------------------

test("currentFavorites returns the same reference until a source changes", () => {
  signInBackend();
  const { restore } = queueFetch(
    envelope({ tenantId: 1, vehicleId: 99, savedKey: "1:99", createdAt: "x" }),
    new Response(null, { status: 204 }),
  );
  try {
    // Merged remote+local list: identical reads must reuse one array —
    // a fresh literal each call loops useSyncExternalStore forever.
    toggleFavorite("api-1-99");
    const a = currentFavorites();
    assert.deepEqual(a, ["api-1-99"]);
    assert.equal(currentFavorites(), a);
    assert.equal(currentFavorites(), a);

    // A real change yields a new reference, which is stable again afterwards.
    toggleFavorite("api-1-99");
    const b = currentFavorites();
    assert.notEqual(b, a);
    assert.deepEqual(b, []);
    assert.equal(currentFavorites(), b);
  } finally {
    restore();
  }
});

// --- guest → account merge ---------------------------------------------------

test("sync pushes missing guest vehicles, merges, and clears only synced keys", async () => {
  store.set("mk-b2c-favorites", JSON.stringify(["api-1-99", "api-2-50", "najd-camry-1"]));
  signInBackend();
  const { calls, restore } = queueFetch(
    envelope({ items: [{ tenantId: 1, vehicleId: 99, savedKey: "1:99", createdAt: "2026-12-01T18:00:00Z" }] }),
    envelope({ tenantId: 2, vehicleId: 50, savedKey: "2:50", createdAt: "2026-12-02T18:00:00Z" }),
    envelope({
      items: [
        { tenantId: 1, vehicleId: 99, savedKey: "1:99", createdAt: "2026-12-01T18:00:00Z" },
        { tenantId: 2, vehicleId: 50, savedKey: "2:50", createdAt: "2026-12-02T18:00:00Z" },
      ],
    }),
  );
  try {
    await syncFavorites("u-1");
    // GET, one POST for the missing api-2-50, then the refresh GET.
    assert.equal(calls.length, 3);
    assert.equal(calls[1].init.method, "POST");
    assert.deepEqual(JSON.parse(String(calls[1].init.body)), { tenantId: 2, vehicleId: 50 });
    // Synced api keys left the guest store; the mock key stayed.
    assert.deepEqual(JSON.parse(store.get("mk-b2c-favorites")!), ["najd-camry-1"]);
    // Merged view: the account list plus the local mock key, no duplicates.
    assert.deepEqual(currentFavorites(), ["api-1-99", "api-2-50", "najd-camry-1"]);

    // Same mark again — no new requests.
    await syncFavorites("u-1");
    assert.equal(calls.length, 3);
  } finally {
    restore();
  }
});

test("a failed push keeps that guest key locally (nothing silently dropped)", async () => {
  store.set("mk-b2c-favorites", JSON.stringify(["api-1-99", "api-2-50"]));
  signInBackend();
  const { restore } = queueFetch(
    envelope({ items: [] }),
    notFound, // POST api-1-99 fails
    envelope({ tenantId: 2, vehicleId: 50, savedKey: "2:50", createdAt: "x" }),
    envelope({ items: [{ tenantId: 2, vehicleId: 50, savedKey: "2:50", createdAt: "x" }] }),
  );
  try {
    await syncFavorites("u-2");
    // api-1-99 stays in the guest store; api-2-50 synced.
    assert.deepEqual(JSON.parse(store.get("mk-b2c-favorites")!), ["api-1-99"]);
    // Both still appear (the failed one via the guest list).
    assert.deepEqual(currentFavorites(), ["api-2-50", "api-1-99"]);
  } finally {
    restore();
  }
});

test("a failing list call leaves the guest store untouched", async () => {
  store.set("mk-b2c-favorites", JSON.stringify(["api-1-99"]));
  signInBackend();
  const { restore } = queueFetch(notFound);
  try {
    await syncFavorites("u-3").catch(() => {});
    assert.deepEqual(JSON.parse(store.get("mk-b2c-favorites")!), ["api-1-99"]);
    assert.deepEqual(currentFavorites(), ["api-1-99"]);
  } finally {
    restore();
  }
});

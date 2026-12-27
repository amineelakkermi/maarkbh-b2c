
/* Unit tests for the contracts API client + route allowlist/auth — stubbed
 * global fetch; no live calls are made. Run `npm run test:api`. */

import { test } from "node:test";
import assert from "node:assert/strict";

import { getCustomerContract, getCustomerContracts } from "./contracts-api";
import { matchB2cRoute } from "./api/allowed-routes";
import { requiresCustomerAuth } from "./api/authenticated-routes";

const envelope = (data: unknown) =>
  new Response(JSON.stringify({ data, message: "ok" }), {
    status: 200,
    headers: { "content-type": "application/json" },
  });

type CapturedCall = { url: string; method?: string; body: string };

function stubFetch(response: Response): { calls: CapturedCall[] } {
  const calls: CapturedCall[] = [];
  globalThis.fetch = ((url: string | URL | Request, init?: RequestInit) => {
    calls.push({
      url: String(url),
      method: init?.method,
      body: init?.body ? String(init.body) : "",
    });
    return Promise.resolve(response.clone());
  }) as typeof fetch;
  return { calls };
}

const originalFetch = globalThis.fetch;
const restore = () => {
  globalThis.fetch = originalFetch;
};

test("allowlist permits the documented contracts routes (GET only)", () => {
  assert.equal(matchB2cRoute("/api/contracts", "GET"), null);
  assert.equal(matchB2cRoute("/api/contracts/12", "GET"), null);
});

test("allowlist rejects undocumented contracts shapes", () => {
  assert.equal(matchB2cRoute("/api/contracts", "POST")?.kind, "method-not-allowed");
  assert.equal(matchB2cRoute("/api/contracts/12", "POST")?.kind, "method-not-allowed");
  assert.equal(matchB2cRoute("/api/contracts/abc", "GET")?.kind, "unknown-path");
  assert.equal(matchB2cRoute("/api/contracts/12/cancel", "POST")?.kind, "unknown-path");
});

test("both contracts routes require the customer session", () => {
  assert.equal(requiresCustomerAuth("/api/contracts"), true);
  assert.equal(requiresCustomerAuth("/api/contracts/12"), true);
});

test("getCustomerContracts reads /api/contracts with paging params", async () => {
  const { calls } = stubFetch(envelope({ items: [{ bookingRequestId: 9 }] }));
  try {
    const res = await getCustomerContracts({ pageNumber: 2, pageSize: 10 });
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, "/api/contracts?pageNumber=2&pageSize=10");
    assert.equal(calls[0].method, "GET");
    assert.equal(res.data?.items?.[0]?.bookingRequestId, 9);
  } finally {
    restore();
  }
});

test("getCustomerContract keys the detail by bookingRequestId", async () => {
  const { calls } = stubFetch(envelope({ bookingRequestId: 12, status: "Active" }));
  try {
    const res = await getCustomerContract(12);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, "/api/contracts/12");
    assert.equal(calls[0].method, "GET");
    assert.equal(res.data?.bookingRequestId, 12);
  } finally {
    restore();
  }
});

test("client-side validation rejects invalid bookingRequestIds before any fetch", async () => {
  const { calls } = stubFetch(envelope({}));
  try {
    await assert.rejects(() => getCustomerContract(0), TypeError);
    await assert.rejects(() => getCustomerContract(-3), TypeError);
    await assert.rejects(() => getCustomerContract(1.5), TypeError);
    await assert.rejects(() => getCustomerContract("4" as unknown as number), TypeError);
    assert.equal(calls.length, 0);
  } finally {
    restore();
  }
});

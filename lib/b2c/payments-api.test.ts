
/* Unit tests for the payments API client — stubbed global fetch; no live
 * calls are made. Run `npm run test:api`. */

import { test } from "node:test";
import assert from "node:assert/strict";

import { createPayment, getPayment } from "./payments-api";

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

test("createPayment posts { bookingRequestId } to /api/b2c/payments", async () => {
  const { calls } = stubFetch(envelope({ id: 77 }));
  try {
    const res = await createPayment({ bookingRequestId: 42 });
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, "/api/b2c/payments");
    assert.equal(calls[0].method, "POST");
    assert.deepEqual(JSON.parse(calls[0].body), { bookingRequestId: 42 });
    assert.deepEqual(res.data, { id: 77 });
  } finally {
    restore();
  }
});

test("getPayment reads /api/b2c/payments/{id}", async () => {
  const { calls } = stubFetch(envelope({ id: 12, status: "Initiated" }));
  try {
    const res = await getPayment(12);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, "/api/b2c/payments/12");
    assert.equal(calls[0].method, "GET");
    assert.equal(res.data?.id, 12);
  } finally {
    restore();
  }
});

test("client-side validation rejects invalid ids before any fetch", async () => {
  const { calls } = stubFetch(envelope({}));
  try {
    await assert.rejects(() => createPayment({ bookingRequestId: 0 }), TypeError);
    await assert.rejects(() => createPayment({ bookingRequestId: -3 }), TypeError);
    await assert.rejects(() => createPayment({ bookingRequestId: 1.5 }), TypeError);
    await assert.rejects(() => getPayment(0), TypeError);
    await assert.rejects(() => getPayment(-1), TypeError);
    await assert.rejects(() => getPayment(2.5), TypeError);
    assert.equal(calls.length, 0);
  } finally {
    restore();
  }
});

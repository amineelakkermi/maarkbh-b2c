
/* Unit tests for the payments BFF routes — id validation, sanitized
 * forwarding, Bearer wiring — run `npm run test:api`.
 * Injected/stubbed fetch — no live calls are made. */

import { test } from "node:test";
import assert from "node:assert/strict";

import { confirmPayment, createPayment, getPayment } from "./payments-forward";
import { POST as collectionPOST } from "../../../app/api/b2c/payments/route";
import { GET as detailGET } from "../../../app/api/b2c/payments/[id]/route";
import { POST as confirmPOST } from "../../../app/api/b2c/payments/[id]/confirm/route";
import { matchB2cRoute } from "./allowed-routes";
import {
  getB2cSessionStore,
  type B2cCustomerSession,
} from "../auth/session-store";
import { B2C_SESSION_COOKIE } from "../auth/cookies";

const BACKEND = "http://backend.test";
const ORIGIN = "http://app.local";

const savedEnv = process.env.B2C_BACKEND_URL;
process.env.B2C_BACKEND_URL = BACKEND;
process.on("exit", () => {
  if (savedEnv === undefined) delete process.env.B2C_BACKEND_URL;
  else process.env.B2C_BACKEND_URL = savedEnv;
});

const store = getB2cSessionStore();

const future = (ms: number) => Date.now() + ms;
const makeSession = (
  partial: Partial<B2cCustomerSession> = {},
): B2cCustomerSession => ({
  accessToken: "at-1",
  refreshToken: "rt-1",
  accessExpiresAt: future(30 * 60_000),
  refreshExpiresAt: future(7 * 24 * 60 * 60_000),
  accountId: 7,
  isProfileComplete: true,
  createdAt: Date.now(),
  ...partial,
});

type CapturedCall = { url: string; headers: Headers; body: string };

/* The forwarder ships the body as raw bytes (ArrayBuffer) — decode for
 * assertions. */
const bodyText = (body: BodyInit | null | undefined): string =>
  body == null
    ? ""
    : typeof body === "string"
      ? body
      : body instanceof ArrayBuffer
        ? new TextDecoder().decode(body)
        : String(body);

function stubFetch(
  impl?: (call: CapturedCall) => Response | Promise<Response>,
) {
  const calls: CapturedCall[] = [];
  const fetchImpl: typeof fetch = (url, init) => {
    const call: CapturedCall = {
      url: String(url),
      headers: new Headers(init?.headers),
      body: bodyText(init?.body),
    };
    calls.push(call);
    return Promise.resolve(
      impl ? impl(call) : Response.json({ data: null }),
    );
  };
  return { fetchImpl, calls };
}

const postPayments = (body: string, cookie?: string): Request =>
  new Request(`${ORIGIN}/api/b2c/payments`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(cookie ? { cookie } : {}),
    },
    body,
  });

const getReq = (id: string, cookie?: string): Request =>
  new Request(`${ORIGIN}/api/b2c/payments/${id}`, {
    headers: cookie ? { cookie } : {},
  });

const detailCtx = (id: string) => ({ params: Promise.resolve({ id }) });

// --- allowlist --------------------------------------------------------------

test("allowlist permits the documented payments routes", () => {
  assert.equal(matchB2cRoute("/api/b2c/payments", "POST"), null);
  assert.equal(matchB2cRoute("/api/b2c/payments/12", "GET"), null);
  assert.equal(matchB2cRoute("/api/b2c/payments/12/confirm", "POST"), null);
});

test("allowlist rejects undocumented payments shapes", () => {
  assert.equal(
    matchB2cRoute("/api/b2c/payments", "GET")?.kind,
    "method-not-allowed",
  );
  assert.equal(
    matchB2cRoute("/api/b2c/payments/12", "POST")?.kind,
    "method-not-allowed",
  );
  assert.equal(matchB2cRoute("/api/b2c/payments/abc", "GET")?.kind, "unknown-path");
  assert.equal(
    matchB2cRoute("/api/b2c/payments/12/refund", "POST")?.kind,
    "unknown-path",
  );
  assert.equal(
    matchB2cRoute("/api/b2c/payments/12/confirm", "GET")?.kind,
    "method-not-allowed",
  );
  assert.equal(
    matchB2cRoute("/api/b2c/payments/abc/confirm", "POST")?.kind,
    "unknown-path",
  );
});

// --- route wiring -------------------------------------------------------------

test("the route handlers wire to the BFF logic", async () => {
  // GET + confirm POST are the lib function itself; POST is a thin delegate.
  assert.equal(detailGET, getPayment);
  assert.equal(confirmPOST, confirmPayment);
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (() =>
    Promise.resolve(Response.json({ data: null }))) as typeof fetch;
  try {
    const res = await collectionPOST(
      postPayments(JSON.stringify({ bookingRequestId: 1 })),
    );
    assert.equal(res.status, 200);
    // …and the delegate applies the same validation.
    const bad = await collectionPOST(postPayments("not json"));
    assert.equal(bad.status, 400);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

// --- POST /api/b2c/payments ---------------------------------------------------

test("a valid create body is forwarded — rebuilt, byte-clean", async () => {
  const { fetchImpl, calls } = stubFetch(() =>
    Response.json({ data: { id: 77 } }),
  );
  const res = await createPayment(
    postPayments(JSON.stringify({ bookingRequestId: 42 })),
    fetchImpl,
  );
  assert.equal(res.status, 200);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, `${BACKEND}/api/b2c/payments`);
  assert.deepEqual(JSON.parse(calls[0].body), { bookingRequestId: 42 });
  assert.equal(calls[0].headers.get("content-type"), "application/json");
});

test("extra fields (amount, currency, customer, status…) are rejected before forwarding", async () => {
  const { fetchImpl, calls } = stubFetch();
  const res = await createPayment(
    postPayments(
      JSON.stringify({
        bookingRequestId: 42,
        amount: 500,
        currency: "SAR",
        customerId: 9,
        status: "Paid",
      }),
    ),
    fetchImpl,
  );
  assert.equal(res.status, 400);
  assert.equal(
    ((await res.json()) as { code?: string }).code,
    "B2C.Payments.InvalidBookingRequestId",
  );
  assert.equal(calls.length, 0);
});

test("missing/non-integer bookingRequestId values are rejected before forwarding", async () => {
  const { fetchImpl, calls } = stubFetch();
  for (const body of [
    JSON.stringify({}),
    JSON.stringify({ bookingRequestId: 0 }),
    JSON.stringify({ bookingRequestId: -2 }),
    JSON.stringify({ bookingRequestId: 1.5 }),
    JSON.stringify({ bookingRequestId: "42" }),
    "42",
    "null",
  ]) {
    const res = await createPayment(postPayments(body), fetchImpl);
    assert.equal(res.status, 400, body);
    assert.equal(
      ((await res.json()) as { code?: string }).code,
      "B2C.Payments.InvalidBookingRequestId",
      body,
    );
  }
  assert.equal(calls.length, 0);
});

test("a non-JSON body is rejected 400", async () => {
  const { fetchImpl, calls } = stubFetch();
  const res = await createPayment(postPayments("not json"), fetchImpl);
  assert.equal(res.status, 400);
  assert.equal(
    ((await res.json()) as { code?: string }).code,
    "B2C.Payments.InvalidBody",
  );
  assert.equal(calls.length, 0);
});

// --- GET /api/b2c/payments/{id} -------------------------------------------------

test("a valid payment id is forwarded to the backend path", async () => {
  const { fetchImpl, calls } = stubFetch(() =>
    Response.json({ data: { id: 12 } }),
  );
  const res = await getPayment(getReq("12"), detailCtx("12"), fetchImpl);
  assert.equal(res.status, 200);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, `${BACKEND}/api/b2c/payments/12`);
});

test("non-integer payment ids are rejected before forwarding", async () => {
  const { fetchImpl, calls } = stubFetch();
  for (const id of ["abc", "0", "-3", "1.5"]) {
    const res = await getPayment(getReq(id), detailCtx(id), fetchImpl);
    assert.equal(res.status, 400, id);
    assert.equal(
      ((await res.json()) as { code?: string }).code,
      "B2C.Payments.InvalidPaymentId",
      id,
    );
  }
  assert.equal(calls.length, 0);
});

// --- POST /api/b2c/payments/{id}/confirm ----------------------------------------

test("a valid confirm id is forwarded — POST, no body", async () => {
  const { fetchImpl, calls } = stubFetch(() =>
    Response.json({ data: { id: 12, status: "paid" } }),
  );
  const res = await confirmPayment(
    new Request(`${ORIGIN}/api/b2c/payments/12/confirm`, { method: "POST" }),
    detailCtx("12"),
    fetchImpl,
  );
  assert.equal(res.status, 200);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, `${BACKEND}/api/b2c/payments/12/confirm`);
  assert.equal(calls[0].body, "");
});

test("non-integer confirm ids are rejected before forwarding", async () => {
  const { fetchImpl, calls } = stubFetch();
  for (const id of ["abc", "0", "-3", "1.5"]) {
    const res = await confirmPayment(
      new Request(`${ORIGIN}/api/b2c/payments/${id}/confirm`, { method: "POST" }),
      detailCtx(id),
      fetchImpl,
    );
    assert.equal(res.status, 400, id);
    assert.equal(
      ((await res.json()) as { code?: string }).code,
      "B2C.Payments.InvalidPaymentId",
      id,
    );
  }
  assert.equal(calls.length, 0);
});

test("confirm attaches Bearer from the live customer session", async () => {
  const sessionId = await store.create(makeSession());
  const { fetchImpl, calls } = stubFetch();
  const res = await confirmPayment(
    new Request(`${ORIGIN}/api/b2c/payments/7/confirm`, {
      method: "POST",
      headers: { cookie: `${B2C_SESSION_COOKIE}=${sessionId}` },
    }),
    detailCtx("7"),
    fetchImpl,
  );
  assert.equal(res.status, 200);
  assert.equal(calls[0].headers.get("authorization"), "Bearer at-1");
});

// --- Bearer wiring --------------------------------------------------------------

test("a live customer session attaches Bearer to the forwarded call", async () => {
  const sessionId = await store.create(makeSession());
  const { fetchImpl, calls } = stubFetch();
  const res = await createPayment(
    postPayments(
      JSON.stringify({ bookingRequestId: 9 }),
      `${B2C_SESSION_COOKIE}=${sessionId}`,
    ),
    fetchImpl,
  );
  assert.equal(res.status, 200);
  assert.equal(calls[0].headers.get("authorization"), "Bearer at-1");
});

test("without a session the request still forwards — with no Authorization", async () => {
  const { fetchImpl, calls } = stubFetch();
  const res = await createPayment(
    postPayments(JSON.stringify({ bookingRequestId: 9 })),
    fetchImpl,
  );
  assert.equal(res.status, 200);
  assert.equal(calls[0].headers.get("authorization"), null);
});

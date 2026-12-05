/* Unit tests for the authenticated forwarding path — session resolution,
 * Bearer injection, and transparent refresh — run `npm run test:api`.
 * Injected fetch — no live calls are made. Sessions are seeded directly into
 * the real store; the cookie only ever carries the opaque id. */

import { test } from "node:test";
import assert from "node:assert/strict";

import { forwardB2cRequest } from "./forward";
import {
  getB2cSessionStore,
  type B2cCustomerSession,
} from "../auth/session-store";
import { B2C_SESSION_COOKIE } from "../auth/cookies";
import type { B2CAuthTokensDto } from "../auth/tokens";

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
const futureIso = (ms: number) => new Date(future(ms)).toISOString();

function makeSession(
  partial: Partial<B2cCustomerSession> = {},
): B2cCustomerSession {
  return {
    accessToken: "at-1",
    refreshToken: "rt-1",
    accessExpiresAt: future(30 * 60_000),
    refreshExpiresAt: future(7 * 24 * 60 * 60_000),
    accountId: 7,
    isProfileComplete: true,
    createdAt: Date.now(),
    ...partial,
  };
}

const ROTATED: B2CAuthTokensDto = {
  accessToken: "at-2",
  refreshToken: "rt-2",
  accessExpiresAt: futureIso(30 * 60_000),
  refreshExpiresAt: futureIso(7 * 24 * 60 * 60_000),
  isProfileComplete: true,
  accountId: 7,
};

async function seed(partial: Partial<B2cCustomerSession> = {}) {
  const session = makeSession(partial);
  const id = await store.create(session);
  return { id, session };
}

type CapturedCall = { url: string; headers: Headers };

function stubFetch(
  impl: (call: CapturedCall) => Response | Promise<Response>,
) {
  const calls: CapturedCall[] = [];
  const fetchImpl: typeof fetch = (url, init) => {
    const call = { url: String(url), headers: new Headers(init?.headers) };
    calls.push(call);
    return Promise.resolve(impl(call));
  };
  return { fetchImpl, calls };
}

const authedReq = (
  path: string,
  sessionId: string,
  init?: RequestInit,
): Request =>
  new Request(`${ORIGIN}${path}`, {
    ...init,
    headers: { cookie: `${B2C_SESSION_COOKIE}=${sessionId}`, ...init?.headers },
  });

const clearedCookie = (res: Response): boolean =>
  res.headers
    .getSetCookie()
    .some((v) => v.startsWith(`${B2C_SESSION_COOKIE}=`) && /Max-Age=0/.test(v));

const refreshCalls = (calls: CapturedCall[]) =>
  calls.filter((c) => c.url === `${BACKEND}/api/auth/refresh`);
const meCalls = (calls: CapturedCall[]) =>
  calls.filter((c) => c.url === `${BACKEND}/api/me`);

// ---------------------------------------------------------------------------
// Bearer injection
// ---------------------------------------------------------------------------

test("authenticated request carries the session's Bearer token", async () => {
  const { id } = await seed();
  const { fetchImpl, calls } = stubFetch(() =>
    Response.json({ data: { id: 7 } }),
  );
  const res = await forwardB2cRequest(authedReq("/api/me", id), undefined, fetchImpl);
  assert.equal(res.status, 200);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].headers.get("authorization"), "Bearer at-1");
  assert.equal(res.headers.get("cache-control"), "no-store");
});

test("public endpoints never receive the customer token — even signed in", async () => {
  const { id } = await seed();
  const { fetchImpl, calls } = stubFetch(() => Response.json({ data: [] }));
  await forwardB2cRequest(
    authedReq("/api/locations/suggest", id, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ q: "x" }),
    }),
    undefined,
    fetchImpl,
  );
  assert.equal(calls.length, 1);
  assert.equal(calls[0].headers.get("authorization"), null);
});

test("a browser-supplied Authorization header can never reach the backend", async () => {
  const { id } = await seed();
  const { fetchImpl, calls } = stubFetch(() => Response.json({ data: {} }));
  await forwardB2cRequest(
    authedReq("/api/me", id, { headers: { authorization: "Bearer forged" } }),
    undefined,
    fetchImpl,
  );
  assert.equal(calls[0].headers.get("authorization"), "Bearer at-1");

  await forwardB2cRequest(
    authedReq("/api/locations/suggest", id, {
      method: "POST",
      headers: { authorization: "Bearer forged", "content-type": "application/json" },
      body: "{}",
    }),
    undefined,
    fetchImpl,
  );
  assert.equal(calls[1].headers.get("authorization"), null);
});

test("no session on an auth route forwards bare — backend decides", async () => {
  const { fetchImpl, calls } = stubFetch(() =>
    Response.json({ error: "no", code: "B2C.Unauthorized" }, { status: 401 }),
  );
  const res = await forwardB2cRequest(
    new Request(`${ORIGIN}/api/me`),
    undefined,
    fetchImpl,
  );
  assert.equal(res.status, 401);
  assert.deepEqual(await res.json(), { error: "no", code: "B2C.Unauthorized" });
  assert.equal(calls[0].headers.get("authorization"), null);
  assert.equal(refreshCalls(calls).length, 0);
  assert.equal(clearedCookie(res), false);
});

// ---------------------------------------------------------------------------
// Refresh — proactive (expired access) and reactive (backend 401)
// ---------------------------------------------------------------------------

test("expired access token refreshes before the call and updates the session", async () => {
  const { id, session } = await seed({ accessExpiresAt: Date.now() - 1 });
  const { fetchImpl, calls } = stubFetch((call) => {
    if (call.url.endsWith("/api/auth/refresh")) {
      return Response.json({ data: ROTATED, message: null });
    }
    return Response.json({ data: { id: 7 } });
  });
  const res = await forwardB2cRequest(authedReq("/api/me", id), undefined, fetchImpl);
  assert.equal(res.status, 200);

  // refresh ran first — a direct backend call, no Bearer, not via the forward path
  assert.equal(calls.length, 2);
  assert.equal(calls[0].url, `${BACKEND}/api/auth/refresh`);
  assert.equal(refreshCalls(calls)[0].headers.get("authorization"), null);
  assert.equal(meCalls(calls)[0].headers.get("authorization"), "Bearer at-2");

  const stored = await store.get(id);
  assert.equal(stored?.accessToken, "at-2");
  assert.equal(stored?.refreshToken, "rt-2");
  assert.equal(stored?.createdAt, session.createdAt); // same session, rotated tokens
});

test("access within the refresh-skew window also refreshes", async () => {
  const { id } = await seed({ accessExpiresAt: future(10_000) }); // < 30s skew
  const { fetchImpl, calls } = stubFetch((call) =>
    call.url.endsWith("/api/auth/refresh")
      ? Response.json({ data: ROTATED })
      : Response.json({ data: {} }),
  );
  await forwardB2cRequest(authedReq("/api/me", id), undefined, fetchImpl);
  assert.equal(refreshCalls(calls).length, 1);
});

test("backend 401 refreshes once and retries the original call once", async () => {
  const { id } = await seed();
  let me = 0;
  const { fetchImpl, calls } = stubFetch((call) => {
    if (call.url.endsWith("/api/me")) {
      me += 1;
      return me === 1
        ? Response.json({ error: "x", code: "B2C.Unauthorized" }, { status: 401 })
        : Response.json({ data: { ok: true } });
    }
    return Response.json({ data: ROTATED });
  });
  const res = await forwardB2cRequest(authedReq("/api/me", id), undefined, fetchImpl);
  assert.equal(res.status, 200);
  assert.equal(calls.length, 3); // me → refresh → me — no third attempt
  assert.equal(meCalls(calls).length, 2);
  assert.equal(meCalls(calls)[1].headers.get("authorization"), "Bearer at-2");
});

test("a 401 on the retried call kills the session and clears the cookie", async () => {
  const { id } = await seed();
  const { fetchImpl, calls } = stubFetch((call) =>
    call.url.endsWith("/api/me")
      ? Response.json({ error: "x", code: "B2C.Unauthorized" }, { status: 401 })
      : Response.json({ data: ROTATED }),
  );
  const res = await forwardB2cRequest(authedReq("/api/me", id), undefined, fetchImpl);
  assert.equal(res.status, 401);
  assert.equal(calls.length, 3);
  assert.equal(await store.get(id), null);
  assert.equal(clearedCookie(res), true);
});

// ---------------------------------------------------------------------------
// Refresh failures
// ---------------------------------------------------------------------------

test("failed refresh (expired access path) ends the session: 401 + cleared cookie", async () => {
  const { id } = await seed({ accessExpiresAt: Date.now() - 1 });
  const { fetchImpl, calls } = stubFetch(() =>
    Response.json(
      { error: "expired", code: "B2C.InvalidRefreshToken" },
      { status: 401 },
    ),
  );
  const res = await forwardB2cRequest(authedReq("/api/me", id), undefined, fetchImpl);
  assert.equal(res.status, 401);
  assert.deepEqual(await res.json(), {
    error: "Session expired — sign in again",
    code: "B2C.SessionExpired",
  });
  assert.equal(calls.length, 1); // refresh only — the original call never fires
  assert.equal(refreshCalls(calls).length, 1);
  assert.equal(await store.get(id), null);
  assert.equal(clearedCookie(res), true);
});

test("failed refresh (backend-401 path) returns the verbatim 401 + cleared cookie", async () => {
  const { id } = await seed(); // fresh access — backend still 401s, refresh 401s
  const { fetchImpl, calls } = stubFetch((call) =>
    call.url.endsWith("/api/me")
      ? Response.json({ error: "dead", code: "B2C.Unauthorized" }, { status: 401 })
      : Response.json({ error: "gone", code: "B2C.InvalidRefreshToken" }, { status: 401 }),
  );
  const res = await forwardB2cRequest(authedReq("/api/me", id), undefined, fetchImpl);
  assert.equal(res.status, 401);
  assert.deepEqual(await res.json(), { error: "dead", code: "B2C.Unauthorized" });
  assert.equal(calls.length, 2); // me → refresh — no retry after a failed refresh
  assert.equal(await store.get(id), null);
  assert.equal(clearedCookie(res), true);
});

test("a malformed refresh response is handled safely — session deleted", async () => {
  for (const badBody of ["{ not json", { data: { accessToken: "partial" } }]) {
    const { id } = await seed({ accessExpiresAt: Date.now() - 1 });
    const { fetchImpl } = stubFetch(() =>
      typeof badBody === "string"
        ? new Response(badBody, { status: 200 })
        : Response.json(badBody),
    );
    const res = await forwardB2cRequest(authedReq("/api/me", id), undefined, fetchImpl);
    assert.equal(res.status, 401);
    assert.equal(await store.get(id), null);
    assert.equal(clearedCookie(res), true);
  }
});

test("a refresh-dead session is already evicted — bare forward, cookie scrubbed", async () => {
  const { id } = await seed({
    accessExpiresAt: Date.now() - 1,
    refreshExpiresAt: Date.now() - 1,
  });
  const { fetchImpl, calls } = stubFetch(() =>
    Response.json({ error: "no", code: "B2C.Unauthorized" }, { status: 401 }),
  );
  const res = await forwardB2cRequest(authedReq("/api/me", id), undefined, fetchImpl);
  assert.equal(res.status, 401);
  // the store evicted it before any refresh — the call goes bare to the backend
  assert.equal(calls.length, 1);
  assert.equal(refreshCalls(calls).length, 0);
  assert.equal(meCalls(calls)[0].headers.get("authorization"), null);
  assert.equal(await store.get(id), null);
  assert.equal(clearedCookie(res), true);
});

test("a forged/unknown session cookie forwards bare and gets scrubbed", async () => {
  const forged = globalThis.crypto.randomUUID();
  const { fetchImpl, calls } = stubFetch(() =>
    Response.json({ error: "no", code: "B2C.Unauthorized" }, { status: 401 }),
  );
  const res = await forwardB2cRequest(authedReq("/api/me", forged), undefined, fetchImpl);
  assert.equal(res.status, 401);
  assert.equal(meCalls(calls)[0].headers.get("authorization"), null);
  assert.equal(clearedCookie(res), true);
});

test("public routes never trigger a refresh — even on a 401", async () => {
  const { id } = await seed();
  const { fetchImpl, calls } = stubFetch(() =>
    Response.json({ error: "x", code: "B2C.Unauthorized" }, { status: 401 }),
  );
  const res = await forwardB2cRequest(
    authedReq("/api/locations/suggest", id, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{}",
    }),
    undefined,
    fetchImpl,
  );
  assert.equal(res.status, 401);
  assert.equal(calls.length, 1);
  assert.equal(refreshCalls(calls).length, 0);
});

// ---------------------------------------------------------------------------
// Concurrency
// ---------------------------------------------------------------------------

test("concurrent auth calls share one refresh", async () => {
  const { id } = await seed({ accessExpiresAt: Date.now() - 1 });
  let refreshed = 0;
  const { fetchImpl, calls } = stubFetch((call) => {
    if (call.url.endsWith("/api/auth/refresh")) {
      refreshed += 1;
      return Response.json({ data: ROTATED });
    }
    return Response.json({ data: { ok: true } });
  });
  const [a, b] = await Promise.all([
    forwardB2cRequest(authedReq("/api/me", id), undefined, fetchImpl),
    forwardB2cRequest(authedReq("/api/me", id), undefined, fetchImpl),
  ]);
  assert.equal(a.status, 200);
  assert.equal(b.status, 200);
  assert.equal(refreshed, 1);
  assert.equal(meCalls(calls).length, 2);
});

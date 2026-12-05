/* Unit tests for the OTP verify interception — run `npm run test:api`.
 * Injected fetch/store/cookie seams — no live calls are made. */

import { test } from "node:test";
import assert from "node:assert/strict";

import { verifyB2cOtp, type OtpVerifyDeps } from "./otp-verify";
import {
  getB2cSessionStore,
  isB2cSessionId,
  type B2cSessionStore,
} from "./session-store";
import { B2C_SESSION_COOKIE } from "./cookies";
import type { B2CAuthTokensDto } from "./tokens";

const BACKEND = "http://backend.test";
const ORIGIN = "http://app.local";

// getB2cBackendUrl() reads process.env.B2C_BACKEND_URL lazily — set it for the
// whole suite and restore afterwards.
const savedEnv = process.env.B2C_BACKEND_URL;
process.env.B2C_BACKEND_URL = BACKEND;
process.on("exit", () => {
  if (savedEnv === undefined) delete process.env.B2C_BACKEND_URL;
  else process.env.B2C_BACKEND_URL = savedEnv;
});

const store = getB2cSessionStore();

const future = (ms: number) => new Date(Date.now() + ms).toISOString();

const TOKENS: B2CAuthTokensDto = {
  accessToken: "at-secret",
  refreshToken: "rt-secret",
  accessExpiresAt: future(30 * 60_000),
  refreshExpiresAt: future(7 * 24 * 60 * 60_000),
  isProfileComplete: true,
  accountId: 42,
};

type CapturedCall = {
  url: string;
  headers: Headers;
  body: string;
};

function stubFetch(status: number, body: unknown): { fetchImpl: typeof fetch; calls: CapturedCall[] } {
  const calls: CapturedCall[] = [];
  const fetchImpl: typeof fetch = (url, init) => {
    calls.push({
      url: String(url),
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : new TextDecoder().decode(init?.body as ArrayBuffer),
    });
    return Promise.resolve(
      typeof body === "string"
        ? new Response(body, { status, headers: { "content-type": "text/plain" } })
        : Response.json(body, { status }),
    );
  };
  return { fetchImpl, calls };
}

const verifyReq = (
  body: unknown = { mobile: "0500000001", code: "1111" },
  headers: Record<string, string> = {},
): Request =>
  new Request(`${ORIGIN}/api/auth/otp/verify`, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });

const sessionIdFromCookie = (res: Response): string | null => {
  const raw = res.headers
    .getSetCookie()
    .find((v) => v.startsWith(`${B2C_SESSION_COOKIE}=`));
  if (!raw) return null;
  const value = raw.split(";")[0].split("=").slice(1).join("=");
  return decodeURIComponent(value);
};

// ---------------------------------------------------------------------------
// Success path
// ---------------------------------------------------------------------------

test("successful verify creates a server-side session with the token pair", async () => {
  const { fetchImpl, calls } = stubFetch(200, { data: TOKENS, message: "ok" });
  const res = await verifyB2cOtp(verifyReq(), { fetchImpl });
  assert.equal(res.status, 200);
  assert.equal(calls[0].url, `${BACKEND}/api/auth/otp/verify`);

  const id = sessionIdFromCookie(res);
  assert.ok(id && isB2cSessionId(id));
  const session = await store.get(id);
  assert.ok(session);
  assert.equal(session.accessToken, "at-secret");
  assert.equal(session.refreshToken, "rt-secret");
  assert.equal(session.accountId, 42);
});

test("response body carries only safe fields — no tokens, no session id", async () => {
  const { fetchImpl } = stubFetch(200, { data: TOKENS, message: "ok" });
  const res = await verifyB2cOtp(verifyReq(), { fetchImpl });
  const id = sessionIdFromCookie(res);
  assert.ok(id);
  const body = await res.text();

  const data = (JSON.parse(body) as { data: Record<string, unknown> }).data;
  assert.deepEqual(Object.keys(data).sort(), [
    "accessExpiresAt",
    "accountId",
    "isProfileComplete",
  ]);
  assert.equal(data.accountId, 42);
  assert.equal(data.isProfileComplete, true);
  assert.equal(data.accessExpiresAt, TOKENS.accessExpiresAt);

  assert.equal(body.includes("at-secret"), false);
  assert.equal(body.includes("rt-secret"), false);
  assert.equal(body.includes("accessToken"), false);
  assert.equal(body.includes("refreshToken"), false);
  assert.equal(body.includes(id), false);
});

test("success response issues an HttpOnly SameSite=Lax cookie and no-store caching", async () => {
  const { fetchImpl } = stubFetch(200, { data: TOKENS, message: null });
  const res = await verifyB2cOtp(verifyReq(), { fetchImpl });
  const cookie = res.headers.getSetCookie()[0];
  assert.match(cookie, /HttpOnly/);
  assert.match(cookie, /SameSite=Lax/);
  assert.match(cookie, /Path=\//);
  assert.match(cookie, /Max-Age=\d{6,}/); // ~7 days in seconds
  assert.equal(res.headers.get("cache-control"), "no-store");
});

// ---------------------------------------------------------------------------
// Forwarded request shape
// ---------------------------------------------------------------------------

test("only the documented fields reach the backend — stray fields dropped", async () => {
  const { fetchImpl, calls } = stubFetch(200, { data: TOKENS, message: null });
  await verifyB2cOtp(
    verifyReq({ mobile: "0500000001", code: "1111", sessionId: "spoof", extra: 1 }),
    { fetchImpl },
  );
  assert.deepEqual(JSON.parse(calls[0].body), {
    mobile: "0500000001",
    code: "1111",
  });
});

test("a client-supplied Authorization header is never propagated", async () => {
  const { fetchImpl, calls } = stubFetch(200, { data: TOKENS, message: null });
  await verifyB2cOtp(verifyReq(undefined, { authorization: "Bearer forged" }), {
    fetchImpl,
  });
  assert.equal(calls[0].headers.get("authorization"), null);
});

// ---------------------------------------------------------------------------
// Backend / request failures
// ---------------------------------------------------------------------------

test("backend verification errors forward verbatim — no session, no cookie", async () => {
  const { fetchImpl } = stubFetch(400, { error: "locked", code: "B2C.OtpLocked" });
  const res = await verifyB2cOtp(verifyReq(), { fetchImpl });
  assert.equal(res.status, 400);
  assert.deepEqual(await res.json(), { error: "locked", code: "B2C.OtpLocked" });
  assert.equal(res.headers.getSetCookie().length, 0);
  assert.equal(res.headers.get("cache-control"), "no-store");
});

test("malformed request bodies are rejected before any backend call", async () => {
  let called = 0;
  const fetchImpl: typeof fetch = () => {
    called += 1;
    return Promise.resolve(Response.json({}));
  };
  for (const req of [
    verifyReq({ mobile: "0500000001" }),
    verifyReq({ code: "1111", mobile: 123 }),
    verifyReq("not-json{{{"),
  ]) {
    const res = await verifyB2cOtp(req, { fetchImpl });
    assert.equal(res.status, 400);
    assert.equal((await res.json() as { code: string }).code, "B2C.InvalidOtpRequest");
  }
  assert.equal(called, 0);
});

test("2xx with an invalid token payload creates no session and no cookie", async () => {
  for (const body of [
    { data: { accessToken: "partial" } },
    { data: null },
    { somethingElse: true },
  ]) {
    const { fetchImpl } = stubFetch(200, body);
    const res = await verifyB2cOtp(verifyReq(), { fetchImpl });
    assert.equal(res.status, 502);
    assert.equal((await res.json() as { code: string }).code, "B2C.MalformedAuthResponse");
    assert.equal(res.headers.getSetCookie().length, 0);
  }
  const { fetchImpl } = stubFetch(200, "definitely not json");
  const res = await verifyB2cOtp(verifyReq(), { fetchImpl });
  assert.equal(res.status, 502);
  assert.equal(res.headers.getSetCookie().length, 0);
});

test("a refresh token that is already dead creates no session", async () => {
  const { fetchImpl } = stubFetch(200, {
    data: { ...TOKENS, refreshExpiresAt: new Date(0).toISOString() },
    message: null,
  });
  const res = await verifyB2cOtp(verifyReq(), { fetchImpl });
  assert.equal(res.status, 502);
  assert.equal(res.headers.getSetCookie().length, 0);
});

// ---------------------------------------------------------------------------
// Session-store failures
// ---------------------------------------------------------------------------

test("session creation failure issues no cookie and returns 500", async () => {
  const failing: B2cSessionStore = {
    create: () => Promise.reject(new Error("store down")),
    get: () => Promise.resolve(null),
    update: () => Promise.resolve(false),
    delete: () => Promise.resolve(),
  };
  const { fetchImpl } = stubFetch(200, { data: TOKENS, message: null });
  const res = await verifyB2cOtp(verifyReq(), { fetchImpl, store: failing });
  assert.equal(res.status, 500);
  assert.equal((await res.json() as { code: string }).code, "B2C.SessionUnavailable");
  assert.equal(res.headers.getSetCookie().length, 0);
});

test("cookie issuance failure deletes the freshly created session", async () => {
  const created: string[] = [];
  const deleted: string[] = [];
  const tracking: B2cSessionStore = {
    create: () => {
      const id = globalThis.crypto.randomUUID();
      created.push(id);
      return Promise.resolve(id);
    },
    get: () => Promise.resolve(null),
    update: () => Promise.resolve(true),
    delete: (id: string) => {
      deleted.push(id);
      return Promise.resolve();
    },
  };
  const deps: OtpVerifyDeps = {
    fetchImpl: stubFetch(200, { data: TOKENS, message: null }).fetchImpl,
    store: tracking,
    setCookie: () => {
      throw new Error("headers immutable");
    },
  };
  const res = await verifyB2cOtp(verifyReq(), deps);
  assert.equal(res.status, 500);
  assert.equal(created.length, 1);
  assert.deepEqual(deleted, created);
  assert.equal(res.headers.getSetCookie().length, 0);
});

// ---------------------------------------------------------------------------
// Concurrency
// ---------------------------------------------------------------------------

test("concurrent verifies create independent sessions", async () => {
  const { fetchImpl } = stubFetch(200, { data: TOKENS, message: null });
  const [a, b] = await Promise.all([
    verifyB2cOtp(verifyReq(), { fetchImpl }),
    verifyB2cOtp(verifyReq(), { fetchImpl }),
  ]);
  const idA = sessionIdFromCookie(a);
  const idB = sessionIdFromCookie(b);
  assert.ok(idA && idB);
  assert.notEqual(idA, idB);
  assert.ok(await store.get(idA));
  assert.ok(await store.get(idB));
});

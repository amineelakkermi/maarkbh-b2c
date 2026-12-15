/* Unit tests for the mobile-change verify-new interception — `npm run test:api`.
 * Injected fetch/store seams — no live calls are made. */

import { test } from "node:test";
import assert from "node:assert/strict";

import {
  verifyMobileOtpNewIntercept,
  type VerifyMobileNewDeps,
} from "./mobile-verify-new";
import {
  getB2cSessionStore,
  sessionFromTokens,
} from "./session-store";
import {
  B2C_SESSION_COOKIE,
  buildB2cSessionCookie,
} from "./cookies";
import type { B2CAuthTokensDto } from "./tokens";

const BACKEND = "http://backend.test";
const ORIGIN = "http://app.local";

const savedEnv = process.env.B2C_BACKEND_URL;
process.env.B2C_BACKEND_URL = BACKEND;
process.on("exit", () => {
  if (savedEnv === undefined) delete process.env.B2C_BACKEND_URL;
  else process.env.B2C_BACKEND_URL = savedEnv;
});

const store = getB2cSessionStore();

const future = (ms: number) => new Date(Date.now() + ms).toISOString();

const OLD_TOKENS: B2CAuthTokensDto = {
  accessToken: "at-old",
  refreshToken: "rt-old",
  accessExpiresAt: future(30 * 60_000),
  refreshExpiresAt: future(7 * 24 * 60 * 60_000),
  isProfileComplete: true,
  accountId: 42,
};

/** The verify-new `data` — a token pair + the new mobile, no isProfileComplete. */
const NEW_TOKENS = {
  mobileE164: "966544444444",
  accessToken: "at-new",
  refreshToken: "rt-new",
  accessExpiresAt: future(30 * 60_000),
  refreshExpiresAt: future(7 * 24 * 60 * 60_000),
  accountId: 42,
};

type CapturedCall = { url: string; headers: Headers; body: string };

function stubFetch(status: number, body: unknown) {
  const calls: CapturedCall[] = [];
  const fetchImpl: typeof fetch = (url, init) => {
    calls.push({
      url: String(url),
      headers: new Headers(init?.headers),
      body:
        typeof init?.body === "string"
          ? init.body
          : new TextDecoder().decode(init?.body as ArrayBuffer),
    });
    return Promise.resolve(
      typeof body === "string"
        ? new Response(body, {
            status,
            headers: { "content-type": "text/plain" },
          })
        : Response.json(body, { status }),
    );
  };
  return { fetchImpl, calls };
}

/** Seeds a live session and returns the request with its cookie on it. */
async function seededReq(
  body: unknown = {
    mobileChangeTicket: "tk-1",
    newMobile: "0544444444",
    code: "2222",
  },
  headers: Record<string, string> = {},
): Promise<{ req: Request; sessionId: string }> {
  const sessionId = await store.create(sessionFromTokens(OLD_TOKENS));
  const req = new Request(`${ORIGIN}/api/me/mobile/otp/verify-new`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      cookie: buildB2cSessionCookie(sessionId, 3600).split(";")[0],
      ...headers,
    },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
  return { req, sessionId };
}

const clearCookie = (res: Response) =>
  res.headers
    .getSetCookie()
    .some((v) => v.startsWith(`${B2C_SESSION_COOKIE}=;`) && /Max-Age=0/.test(v));

// ---------------------------------------------------------------------------

test("success rotates the stored session to the new token pair", async () => {
  const { fetchImpl, calls } = stubFetch(200, { data: NEW_TOKENS });
  const { req, sessionId } = await seededReq();
  const deps: VerifyMobileNewDeps = { fetchImpl };

  const res = await verifyMobileOtpNewIntercept(req, deps);
  assert.equal(res.status, 200);
  assert.equal(calls[0].url, `${BACKEND}/api/me/mobile/otp/verify-new`);
  assert.equal(calls[0].headers.get("authorization"), `Bearer ${OLD_TOKENS.accessToken}`);
  assert.deepEqual(JSON.parse(calls[0].body), {
    mobileChangeTicket: "tk-1",
    newMobile: "0544444444",
    code: "2222",
  });

  const session = await store.get(sessionId);
  assert.ok(session);
  assert.equal(session.accessToken, "at-new");
  assert.equal(session.refreshToken, "rt-new");
  // Profile-completeness survives — the verify-new DTO doesn't carry it.
  assert.equal(session.isProfileComplete, true);
});

test("the response carries only safe fields — no tokens, no ticket, no session id", async () => {
  const { fetchImpl } = stubFetch(200, { data: NEW_TOKENS });
  const { req, sessionId } = await seededReq();
  const res = await verifyMobileOtpNewIntercept(req, { fetchImpl });
  const body = await res.text();
  const data = (JSON.parse(body) as { data: Record<string, unknown> }).data;

  assert.deepEqual(Object.keys(data).sort(), [
    "accessExpiresAt",
    "accountId",
    "mobileE164",
  ]);
  for (const secret of ["at-new", "rt-new", "accessToken", "refreshToken", "tk-1", "mobileChangeTicket", sessionId]) {
    assert.equal(body.includes(secret), false, `leaked ${secret}`);
  }
});

test("no session cookie → 401 + cookie clear, no upstream call", async () => {
  let called = 0;
  const fetchImpl: typeof fetch = () => {
    called += 1;
    return Promise.resolve(Response.json({}));
  };
  const req = new Request(`${ORIGIN}/api/me/mobile/otp/verify-new`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ mobileChangeTicket: "t", newMobile: "051", code: "1" }),
  });
  const res = await verifyMobileOtpNewIntercept(req, { fetchImpl });
  assert.equal(res.status, 401);
  assert.equal(clearCookie(res), true);
  assert.equal(called, 0);
});

test("missing documented fields are rejected before forwarding", async () => {
  let called = 0;
  const fetchImpl: typeof fetch = () => {
    called += 1;
    return Promise.resolve(Response.json({}));
  };
  const { req } = await seededReq({ mobileChangeTicket: "tk-1" });
  const res = await verifyMobileOtpNewIntercept(req, { fetchImpl });
  assert.equal(res.status, 400);
  assert.equal((await res.json() as { code: string }).code, "B2C.InvalidOtpRequest");
  assert.equal(called, 0);
});

test("a client-supplied Authorization header is never propagated", async () => {
  const { fetchImpl, calls } = stubFetch(200, { data: NEW_TOKENS });
  const { req } = await seededReq(undefined, { authorization: "Bearer forged" });
  await verifyMobileOtpNewIntercept(req, { fetchImpl });
  assert.equal(calls[0].headers.get("authorization"), `Bearer ${OLD_TOKENS.accessToken}`);
});

test("backend errors forward verbatim — session untouched", async () => {
  const { fetchImpl } = stubFetch(400, {
    error: "bad ticket",
    code: "B2C.MobileChangeTicketInvalid",
  });
  const { req, sessionId } = await seededReq();
  const res = await verifyMobileOtpNewIntercept(req, { fetchImpl });
  assert.equal(res.status, 400);
  assert.deepEqual(await res.json(), {
    error: "bad ticket",
    code: "B2C.MobileChangeTicketInvalid",
  });
  const session = await store.get(sessionId);
  assert.equal(session?.accessToken, "at-old");
});

test("a malformed 2xx is a 502 — the session keeps its old tokens", async () => {
  const { fetchImpl } = stubFetch(200, { data: { mobileE164: "x" } });
  const { req, sessionId } = await seededReq();
  const res = await verifyMobileOtpNewIntercept(req, { fetchImpl });
  assert.equal(res.status, 502);
  assert.equal(
    (await res.json() as { code: string }).code,
    "B2C.MalformedAuthResponse",
  );
  const session = await store.get(sessionId);
  assert.equal(session?.accessToken, "at-old");
});

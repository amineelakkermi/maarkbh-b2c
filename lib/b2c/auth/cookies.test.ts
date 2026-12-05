/* Unit tests for the B2C session cookie helpers — run `npm run test:api`.
 * NODE_ENV is flipped inside tests to exercise the production-only Secure
 * flag and restored afterwards. */

import { test } from "node:test";
import assert from "node:assert/strict";

import {
  B2C_SESSION_COOKIE,
  buildB2cSessionClearCookie,
  buildB2cSessionCookie,
  b2cSessionCookieMaxAge,
  clearB2cSessionCookie,
  readB2cSessionId,
  setB2cSessionCookie,
} from "./cookies";
import type { B2cCustomerSession } from "./session-store";

const ID = globalThis.crypto.randomUUID();
const req = (headers: Record<string, string> = {}) =>
  new Request("http://app.local/api/me", { headers });

const savedEnv = process.env.NODE_ENV;
// NODE_ENV is typed read-only on ProcessEnv — assign through a loose alias.
const env = process.env as Record<string, string | undefined>;
function withEnv(value: string | undefined, fn: () => void) {
  env.NODE_ENV = value;
  try {
    fn();
  } finally {
    env.NODE_ENV = savedEnv;
  }
}

// ---------------------------------------------------------------------------
// buildB2cSessionCookie / buildB2cSessionClearCookie
// ---------------------------------------------------------------------------

test("session cookie is HttpOnly, SameSite=Lax, Path=/ with the given Max-Age", () => {
  withEnv(undefined, () => {
    const c = buildB2cSessionCookie(ID, 300);
    assert.match(c, new RegExp(`^${B2C_SESSION_COOKIE}=${ID}`));
    assert.match(c, /Path=\//);
    assert.match(c, /HttpOnly/);
    assert.match(c, /SameSite=Lax/);
    assert.match(c, /Max-Age=300/);
    assert.doesNotMatch(c, /Secure/);
  });
});

test("session cookie gains Secure only in production", () => {
  withEnv("production", () => {
    assert.match(buildB2cSessionCookie(ID, 300), /Secure/);
    assert.match(buildB2cSessionClearCookie(), /Secure/);
  });
});

test("clear cookie expires the session cookie (Max-Age=0)", () => {
  const c = buildB2cSessionClearCookie();
  assert.match(c, new RegExp(`^${B2C_SESSION_COOKIE}=;`));
  assert.match(c, /Max-Age=0/);
  assert.match(c, /HttpOnly/);
});

// ---------------------------------------------------------------------------
// readB2cSessionId
// ---------------------------------------------------------------------------

test("readB2cSessionId returns the id when the cookie is present", () => {
  assert.equal(
    readB2cSessionId(req({ cookie: `${B2C_SESSION_COOKIE}=${ID}` })),
    ID,
  );
});

test("readB2cSessionId finds our cookie among others", () => {
  assert.equal(
    readB2cSessionId(
      req({ cookie: `theme=dark; ${B2C_SESSION_COOKIE}=${ID}; mk_session=other` }),
    ),
    ID,
  );
});

test("readB2cSessionId decodes URI-encoded values", () => {
  assert.equal(
    readB2cSessionId(req({ cookie: `${B2C_SESSION_COOKIE}=${encodeURIComponent(ID)}` })),
    ID,
  );
});

test("readB2cSessionId rejects missing, foreign, or malformed values", () => {
  assert.equal(readB2cSessionId(req()), null);
  assert.equal(readB2cSessionId(req({ cookie: "" })), null);
  assert.equal(
    readB2cSessionId(req({ cookie: `${B2C_SESSION_COOKIE}=not-a-uuid` })),
    null,
  );
  // the B2B cookie name never resolves as a B2C session
  assert.equal(
    readB2cSessionId(req({ cookie: `mk_session=${ID}` })),
    null,
  );
});

// ---------------------------------------------------------------------------
// set/clear on a Response
// ---------------------------------------------------------------------------

test("setB2cSessionCookie appends a Set-Cookie header", () => {
  const res = new Response("ok");
  setB2cSessionCookie(res, ID, 120);
  const cookies = res.headers.getSetCookie();
  assert.equal(cookies.length, 1);
  assert.match(cookies[0], new RegExp(`^${B2C_SESSION_COOKIE}=${ID}`));
});

test("clearB2cSessionCookie appends the expiring cookie alongside others", () => {
  const res = new Response("ok");
  setB2cSessionCookie(res, ID, 120);
  clearB2cSessionCookie(res);
  const cookies = res.headers.getSetCookie();
  assert.equal(cookies.length, 2);
  assert.match(cookies[1], /Max-Age=0/);
});

// ---------------------------------------------------------------------------
// b2cSessionCookieMaxAge
// ---------------------------------------------------------------------------

test("cookie lifetime tracks the refresh token's remaining life", () => {
  const session: B2cCustomerSession = {
    accessToken: "at",
    refreshToken: "rt",
    accessExpiresAt: Date.now() + 60_000,
    refreshExpiresAt: Date.now() + 300_000,
    accountId: 1,
    isProfileComplete: true,
    createdAt: Date.now(),
  };
  const maxAge = b2cSessionCookieMaxAge(session);
  assert.ok(maxAge === 300 || maxAge === 301, `expected ~300s, got ${maxAge}`);
  assert.equal(
    b2cSessionCookieMaxAge({ ...session, refreshExpiresAt: Date.now() - 1 }),
    0,
  );
});

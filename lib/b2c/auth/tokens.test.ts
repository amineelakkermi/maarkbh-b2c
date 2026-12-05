/* Unit tests for the B2C token types + expiry helpers — run `npm run test:api`. */

import { test } from "node:test";
import assert from "node:assert/strict";

import {
  B2C_REFRESH_SKEW_MS,
  isB2cAuthTokens,
  isExpired,
  parseExpiryMs,
  secondsUntil,
} from "./tokens";

const VALID_DTO = {
  accessToken: "at",
  refreshToken: "rt",
  accessExpiresAt: "2030-01-01T00:00:00Z",
  refreshExpiresAt: "2030-02-01T00:00:00Z",
  isProfileComplete: true,
  accountId: 7,
};

// ---------------------------------------------------------------------------
// isB2cAuthTokens
// ---------------------------------------------------------------------------

test("isB2cAuthTokens accepts the documented verify/refresh shape", () => {
  assert.equal(isB2cAuthTokens(VALID_DTO), true);
});

test("isB2cAuthTokens rejects non-objects and incomplete shapes", () => {
  assert.equal(isB2cAuthTokens(null), false);
  assert.equal(isB2cAuthTokens("token"), false);
  assert.equal(isB2cAuthTokens({ ...VALID_DTO, accessToken: "" }), false);
  const missing = { ...VALID_DTO } as Record<string, unknown>;
  delete missing.accessToken;
  assert.equal(isB2cAuthTokens(missing), false);
  assert.equal(
    isB2cAuthTokens({ ...VALID_DTO, refreshExpiresAt: 123 }),
    false,
  );
});

// ---------------------------------------------------------------------------
// parseExpiryMs
// ---------------------------------------------------------------------------

test("parseExpiryMs parses ISO-8601 into epoch ms", () => {
  const iso = "2030-01-01T00:00:00.000Z";
  assert.equal(parseExpiryMs(iso), Date.parse(iso));
});

test("parseExpiryMs returns null for absent or unparseable values", () => {
  assert.equal(parseExpiryMs(null), null);
  assert.equal(parseExpiryMs(undefined), null);
  assert.equal(parseExpiryMs(""), null);
  assert.equal(parseExpiryMs("not-a-date"), null);
});

// ---------------------------------------------------------------------------
// isExpired
// ---------------------------------------------------------------------------

test("isExpired is true for past, false for future", () => {
  assert.equal(isExpired(Date.now() - 1), true);
  assert.equal(isExpired(Date.now() + 60_000), false);
});

test("isExpired fails closed on null", () => {
  assert.equal(isExpired(null), true);
});

test("isExpired applies the skew window", () => {
  const almostPast = Date.now() + 10_000;
  assert.equal(isExpired(almostPast, 30_000), true);
  assert.equal(isExpired(almostPast, 5_000), false);
});

// ---------------------------------------------------------------------------
// secondsUntil
// ---------------------------------------------------------------------------

test("secondsUntil returns whole seconds left, 0 for past or null", () => {
  const s = secondsUntil(Date.now() + 65_000);
  assert.ok(s === 65 || s === 66, `expected ~65s, got ${s}`);
  assert.equal(secondsUntil(Date.now() - 1), 0);
  assert.equal(secondsUntil(null), 0);
});

test("refresh skew constant is exported for reference", () => {
  assert.equal(B2C_REFRESH_SKEW_MS, 30_000);
});

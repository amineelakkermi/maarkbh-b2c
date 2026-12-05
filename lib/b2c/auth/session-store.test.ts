/* Unit tests for the B2C customer session store — run `npm run test:api`.
 * The store is a globalThis Map; each test uses freshly created sessions so
 * nothing depends on execution order. */

import { test } from "node:test";
import assert from "node:assert/strict";

import {
  getB2cSessionStore,
  isB2cSessionId,
  sessionFromTokens,
  type B2cCustomerSession,
} from "./session-store";
import type { B2CAuthTokensDto } from "./tokens";

const store = getB2cSessionStore();

const HOUR_MS = 60 * 60 * 1000;
const inMs = (ms: number) => Date.now() + ms;

function session(partial: Partial<B2cCustomerSession> = {}): B2cCustomerSession {
  return {
    accessToken: "at",
    refreshToken: "rt",
    accessExpiresAt: inMs(30 * 60 * 1000),
    refreshExpiresAt: inMs(7 * 24 * HOUR_MS),
    accountId: 7,
    isProfileComplete: true,
    createdAt: Date.now(),
    ...partial,
  };
}

// ---------------------------------------------------------------------------
// isB2cSessionId
// ---------------------------------------------------------------------------

test("isB2cSessionId accepts v4 UUIDs and rejects anything else", () => {
  assert.equal(isB2cSessionId(globalThis.crypto.randomUUID()), true);
  for (const bad of [
    "",
    "abc",
    "550e8400-e29b-41d4-a716-44665544000", // truncated
    "550e8400-e29b-11d4-a716-446655440000", // v1, not v4
    "550e8400-e29b-41d4-a716-446655440000;x=1",
    "../etc/passwd",
    42,
    null,
    undefined,
  ]) {
    assert.equal(isB2cSessionId(bad), false, String(bad));
  }
});

// ---------------------------------------------------------------------------
// create / get
// ---------------------------------------------------------------------------

test("create returns a valid session id and get returns the stored session", async () => {
  const id = await store.create(session());
  assert.equal(isB2cSessionId(id), true);
  const stored = await store.get(id);
  assert.ok(stored);
  assert.equal(stored.accountId, 7);
  assert.equal(stored.accessToken, "at");
});

test("get returns null for unknown, malformed, or non-string ids", async () => {
  for (const id of [
    globalThis.crypto.randomUUID(),
    "not-a-uuid",
    "",
    "../../../x",
  ]) {
    assert.equal(await store.get(id), null, id);
  }
});

test("get evicts and returns null once the refresh expiry has passed", async () => {
  const id = await store.create(session({ refreshExpiresAt: Date.now() - 1 }));
  assert.equal(await store.get(id), null);
  // second read still null — it was deleted, not just filtered
  assert.equal(await store.get(id), null);
});

// ---------------------------------------------------------------------------
// update / delete
// ---------------------------------------------------------------------------

test("update replaces the stored session (token rotation)", async () => {
  const id = await store.create(session());
  const rotated = session({ accessToken: "at2", refreshToken: "rt2" });
  assert.equal(await store.update(id, rotated), true);
  const stored = await store.get(id);
  assert.equal(stored?.accessToken, "at2");
  assert.equal(stored?.refreshToken, "rt2");
});

test("update is false for unknown or malformed ids", async () => {
  assert.equal(await store.update(globalThis.crypto.randomUUID(), session()), false);
  assert.equal(await store.update("bogus", session()), false);
});

test("delete removes the session; malformed ids are a no-op", async () => {
  const id = await store.create(session());
  await store.delete(id);
  assert.equal(await store.get(id), null);
  await store.delete("bogus");
  await store.delete("");
});

// ---------------------------------------------------------------------------
// sessionFromTokens
// ---------------------------------------------------------------------------

test("sessionFromTokens maps the DTO and parses ISO expiries to epoch ms", () => {
  const dto: B2CAuthTokensDto = {
    accessToken: "at",
    refreshToken: "rt",
    accessExpiresAt: "2030-01-01T00:00:00.000Z",
    refreshExpiresAt: "2030-02-01T00:00:00.000Z",
    isProfileComplete: false,
    accountId: 9,
  };
  const s = sessionFromTokens(dto);
  assert.equal(s.accessExpiresAt, Date.parse(dto.accessExpiresAt));
  assert.equal(s.refreshExpiresAt, Date.parse(dto.refreshExpiresAt));
  assert.equal(s.isProfileComplete, false);
  assert.equal(s.accountId, 9);
});

test("sessionFromTokens fails closed when an expiry cannot be parsed", async () => {
  const dto: B2CAuthTokensDto = {
    accessToken: "at",
    refreshToken: "rt",
    accessExpiresAt: "soon",
    refreshExpiresAt: "",
    isProfileComplete: true,
    accountId: 1,
  };
  const s = sessionFromTokens(dto);
  assert.equal(s.refreshExpiresAt, 0);
  // a session that can't be time-bounded must never persist
  const id = await store.create(s);
  assert.equal(await store.get(id), null);
});

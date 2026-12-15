/* Unit tests for the DELETE /api/me interception — `npm run test:api`.
 * Injected fetch/store seams — no live calls are made. */

import { test } from "node:test";
import assert from "node:assert/strict";

import { deleteB2cAccount } from "./me-delete";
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

const TOKENS: B2CAuthTokensDto = {
  accessToken: "at-secret",
  refreshToken: "rt-secret",
  accessExpiresAt: future(30 * 60_000),
  refreshExpiresAt: future(7 * 24 * 60 * 60_000),
  isProfileComplete: true,
  accountId: 42,
};

async function seededDelete(): Promise<{ req: Request; sessionId: string }> {
  const sessionId = await store.create(sessionFromTokens(TOKENS));
  const req = new Request(`${ORIGIN}/api/me`, {
    method: "DELETE",
    headers: {
      cookie: buildB2cSessionCookie(sessionId, 3600).split(";")[0],
    },
  });
  return { req, sessionId };
}

const clearCookie = (res: Response) =>
  res.headers
    .getSetCookie()
    .some((v) => v.startsWith(`${B2C_SESSION_COOKIE}=;`) && /Max-Age=0/.test(v));

// ---------------------------------------------------------------------------

test("a successful delete ends the server session and clears the cookie", async () => {
  const calls: { url: string; headers: Headers }[] = [];
  const fetchImpl: typeof fetch = (url, init) => {
    calls.push({ url: String(url), headers: new Headers(init?.headers) });
    return Promise.resolve(Response.json({ data: { deleted: true } }));
  };
  const { req, sessionId } = await seededDelete();
  const res = await deleteB2cAccount(req, { fetchImpl });

  assert.equal(res.status, 200);
  assert.equal(calls[0].url, `${BACKEND}/api/me`);
  assert.equal(calls[0].headers.get("authorization"), `Bearer ${TOKENS.accessToken}`);
  // The backend's success body forwards verbatim.
  assert.deepEqual(await res.json(), { data: { deleted: true } });
  const session = await store.get(sessionId);
  assert.equal(session, null);
  assert.equal(clearCookie(res), true);
});

test("a blocked delete forwards verbatim — session + cookie survive", async () => {
  const fetchImpl: typeof fetch = () =>
    Promise.resolve(
      Response.json(
        { error: "open contract", code: "B2C.AccountDeleteBlocked.InProgressContract" },
        { status: 400 },
      ),
    );
  const { req, sessionId } = await seededDelete();
  const res = await deleteB2cAccount(req, { fetchImpl });

  assert.equal(res.status, 400);
  assert.equal(
    (await res.json() as { code: string }).code,
    "B2C.AccountDeleteBlocked.InProgressContract",
  );
  const session = await store.get(sessionId);
  assert.ok(session);
  assert.equal(session.accessToken, "at-secret");
  assert.equal(clearCookie(res), false);
});

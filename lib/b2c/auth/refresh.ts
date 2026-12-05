/* Server-side customer token refresh — SERVER-SIDE ONLY.
 * Calls `POST /api/auth/refresh` on the B2C backend directly — never through
 * the public forwarding flow — and rotates the stored session in place (the
 * opaque cookie id stays the same, so nothing reaches the browser).
 *
 * One failure ends the session: dead refresh token, non-2xx, network error,
 * malformed payload, or a session that vanished mid-refresh all delete the
 * stored entry — the caller then clears the cookie. Single-flight per
 * session id: concurrent forwards share one backend refresh call.
 */

import { getB2cBackendUrl } from "../api/env";
import {
  getB2cSessionStore,
  sessionFromTokens,
  type B2cCustomerSession,
} from "./session-store";
import { isB2cAuthTokens, isExpired } from "./tokens";

/** Mirrors B2C_FORWARD_TIMEOUT_MS — kept local to avoid a forward.ts cycle. */
const B2C_REFRESH_TIMEOUT_MS = 30_000;

const inFlight = new Map<string, Promise<B2cCustomerSession | null>>();

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

/** Attempts one backend refresh for the session; null on any failure
 *  (the session is then already deleted). */
export function refreshCustomerSession(
  sessionId: string,
  current: B2cCustomerSession,
  fetchImpl: typeof fetch = fetch,
): Promise<B2cCustomerSession | null> {
  const pending = inFlight.get(sessionId);
  if (pending) return pending;
  const task = doRefresh(sessionId, current, fetchImpl).finally(() =>
    inFlight.delete(sessionId),
  );
  inFlight.set(sessionId, task);
  return task;
}

async function doRefresh(
  sessionId: string,
  current: B2cCustomerSession,
  fetchImpl: typeof fetch,
): Promise<B2cCustomerSession | null> {
  const store = getB2cSessionStore();
  const fail = async (): Promise<null> => {
    await store.delete(sessionId);
    return null;
  };

  // A dead refresh token means a dead session — skip the backend call.
  if (isExpired(current.refreshExpiresAt)) return fail();

  let upstream: Response;
  try {
    upstream = await fetchImpl(`${getB2cBackendUrl()}/api/auth/refresh`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ refreshToken: current.refreshToken }),
      signal: AbortSignal.timeout(B2C_REFRESH_TIMEOUT_MS),
      cache: "no-store",
      redirect: "manual",
    });
  } catch {
    return fail();
  }
  if (!upstream.ok) return fail();

  let json: unknown;
  try {
    json = await upstream.json();
  } catch {
    return fail();
  }
  const data = isRecord(json) && "data" in json ? json.data : json;
  if (!isB2cAuthTokens(data)) return fail();

  const next = sessionFromTokens(data, current.createdAt);
  if (isExpired(next.refreshExpiresAt)) return fail();
  if (!(await store.update(sessionId, next))) return fail();
  return next;
}

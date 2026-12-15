/* DELETE /api/me interception — SERVER-SIDE ONLY, for the dedicated
 * app/api/me/route.ts handler.
 *
 * The forwarder attaches the session Bearer and relays the verdict; a
 * successful delete additionally ends the server session and expires the
 * cookie in the same response, so the client doesn't have to sign out
 * separately. Errors (B2C.AccountDeleteBlocked.*) forward verbatim with the
 * session intact.
 */

import { forwardB2cRequest } from "../api/forward";
import {
  getB2cSessionStore,
  type B2cSessionStore,
} from "./session-store";
import {
  clearB2cSessionCookie,
  readB2cSessionId,
} from "./cookies";

/** Test seams — production calls use the defaults. */
export interface MeDeleteDeps {
  fetchImpl?: typeof fetch;
  store?: B2cSessionStore;
}

/** Forwards DELETE /api/me; on a 2xx the stored session is deleted and the
 *  response carries the cookie-clearing Set-Cookie. */
export async function deleteB2cAccount(
  request: Request,
  deps: MeDeleteDeps = {},
): Promise<Response> {
  const fetchImpl = deps.fetchImpl ?? fetch;
  const store = deps.store ?? getB2cSessionStore();

  const response = await forwardB2cRequest(request, undefined, fetchImpl);
  if (!response.ok) return response;

  const sessionId = readB2cSessionId(request);
  if (sessionId) await store.delete(sessionId).catch(() => {});
  clearB2cSessionCookie(response);
  return response;
}

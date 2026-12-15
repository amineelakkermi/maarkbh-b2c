/* Mobile-change verify-new interception — SERVER-SIDE ONLY, for the dedicated
 * app/api/me/mobile/otp/verify-new route handler.
 *
 * Same job as ./otp-verify.ts but for an EXISTING session: the verify-new
 * response carries a fresh token pair ("replace session tokens"), so the
 * stored session under the current cookie id is rotated with them — the
 * opaque id (and therefore the cookie) stays. The browser only ever sees the
 * safe fields; tokens and the ticket never appear in a response body.
 */

import {
  forwardableHeaders,
  forwardB2cRequest,
} from "../api/forward";
import {
  getB2cSessionStore,
  sessionFromTokens,
  type B2cSessionStore,
} from "./session-store";
import { isExpired, parseExpiryMs } from "./tokens";
import {
  b2cSessionCookieMaxAge,
  clearB2cSessionCookie,
  readB2cSessionId,
  setB2cSessionCookie,
} from "./cookies";

const NO_STORE = { "cache-control": "no-store" };

const jsonError = (error: string, code: string, status: number): Response =>
  Response.json({ error, code }, { status, headers: NO_STORE });

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

/** The verify-new `data` payload — a token pair plus the new mobile; unlike
 *  otp/verify it carries no `isProfileComplete`. */
interface MobileChangeTokens {
  mobileE164?: string;
  accessToken: string;
  refreshToken: string;
  accessExpiresAt: string;
  refreshExpiresAt: string;
  accountId: number;
}

const isMobileChangeTokens = (v: unknown): v is MobileChangeTokens => {
  if (!isRecord(v)) return false;
  return (
    typeof v.accessToken === "string" &&
    v.accessToken !== "" &&
    typeof v.refreshToken === "string" &&
    v.refreshToken !== "" &&
    typeof v.accessExpiresAt === "string" &&
    typeof v.refreshExpiresAt === "string" &&
    typeof v.accountId === "number"
  );
};

/** Test seams — production calls use the defaults. */
export interface VerifyMobileNewDeps {
  fetchImpl?: typeof fetch;
  store?: B2cSessionStore;
  setCookie?: typeof setB2cSessionCookie;
}

/** Forwards the documented verify-new body with the session Bearer; on
 *  success rotates the stored session to the returned token pair. */
export async function verifyMobileOtpNewIntercept(
  request: Request,
  deps: VerifyMobileNewDeps = {},
): Promise<Response> {
  const fetchImpl = deps.fetchImpl ?? fetch;
  const store = deps.store ?? getB2cSessionStore();
  const setCookie = deps.setCookie ?? setB2cSessionCookie;

  // The endpoint is Bearer-protected: without the session cookie the backend
  // would only 401 — fail fast, identically to the forwarder's dead-session reply.
  const sessionId = readB2cSessionId(request);
  if (!sessionId) {
    const res = jsonError(
      "Session expired — sign in again",
      "B2C.SessionExpired",
      401,
    );
    clearB2cSessionCookie(res);
    return res;
  }

  // Only the documented fields reach the backend — a stray Authorization,
  // cookie override, or extra property never propagates.
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return jsonError(
      "Expected a JSON body with mobileChangeTicket, newMobile and code",
      "B2C.InvalidOtpRequest",
      400,
    );
  }
  const pick = (k: string) =>
    isRecord(payload) && typeof payload[k] === "string"
      ? (payload[k] as string)
      : "";
  const mobileChangeTicket = pick("mobileChangeTicket");
  const newMobile = pick("newMobile");
  const code = pick("code");
  if (!mobileChangeTicket || !newMobile || !code) {
    return jsonError(
      "mobileChangeTicket, newMobile and code are required",
      "B2C.InvalidOtpRequest",
      400,
    );
  }

  const headers = forwardableHeaders(request);
  headers.delete("authorization"); // Bearer comes only from the server session
  headers.set("content-type", "application/json");
  // The session cookie feeds only readB2cSessionId on this synthetic request —
  // FORWARDED_REQUEST_HEADERS drops it before the upstream call.
  const cookie = request.headers.get("cookie");
  if (cookie) headers.set("cookie", cookie);
  const upstream = await forwardB2cRequest(
    new Request(request.url, {
      method: "POST",
      headers,
      body: JSON.stringify({ mobileChangeTicket, newMobile, code }),
    }),
    undefined,
    fetchImpl,
  );

  const text = await upstream.text();
  if (!upstream.ok) {
    const h = new Headers(upstream.headers);
    h.set("cache-control", "no-store");
    return new Response(text, { status: upstream.status, headers: h });
  }

  const malformed = () =>
    jsonError(
      "Unexpected response from the verification service",
      "B2C.MalformedAuthResponse",
      502,
    );

  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return malformed();
  }
  const data = isRecord(json) && "data" in json ? json.data : json;
  const message =
    isRecord(json) && typeof json.message === "string" ? json.message : null;
  if (!isMobileChangeTokens(data)) return malformed();

  const refreshMs = parseExpiryMs(data.refreshExpiresAt);
  if (isExpired(refreshMs)) return malformed();

  // Rotate the stored session to the new token pair, keeping its creation
  // stamp and profile-completeness (the mobile-change DTO omits it).
  const prev = await store.get(sessionId);
  const session = sessionFromTokens(
    { ...data, isProfileComplete: prev?.isProfileComplete ?? true },
    prev?.createdAt,
  );
  const updated = await store.update(sessionId, session);
  if (!updated) {
    // The stored session died mid-flight — fall back to a fresh one so the
    // customer isn't signed out by a successful change.
    try {
      const id = await store.create(session);
      const res = Response.json(
        {
          data: {
            mobileE164: data.mobileE164,
            accountId: data.accountId,
            accessExpiresAt: data.accessExpiresAt,
          },
          message,
        },
        { status: upstream.status, headers: NO_STORE },
      );
      setCookie(res, id, b2cSessionCookieMaxAge(session));
      return res;
    } catch {
      return jsonError(
        "Could not update the session",
        "B2C.SessionUnavailable",
        500,
      );
    }
  }

  return Response.json(
    {
      data: {
        mobileE164: data.mobileE164,
        accountId: data.accountId,
        accessExpiresAt: data.accessExpiresAt,
      },
      message,
    },
    { status: upstream.status, headers: NO_STORE },
  );
}

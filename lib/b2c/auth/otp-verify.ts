/* OTP verify interception — SERVER-SIDE ONLY, for the dedicated
 * app/api/auth/otp/verify route handler.
 *
 * This is the one place customer tokens cross into the server session: the
 * documented `{ mobile, code }` body is forwarded to the backend, and on
 * success the token pair is stored server-side under a fresh opaque session
 * ID. The browser gets only the `mk_b2c_session` cookie plus the non-secret
 * fields — tokens and the session ID never appear in a response body.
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
import { isB2cAuthTokens, isExpired } from "./tokens";
import {
  b2cSessionCookieMaxAge,
  setB2cSessionCookie,
} from "./cookies";

const NO_STORE = { "cache-control": "no-store" };

const jsonError = (error: string, code: string, status: number): Response =>
  Response.json({ error, code }, { status, headers: NO_STORE });

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

/** Test seams — production calls use the defaults. */
export interface OtpVerifyDeps {
  fetchImpl?: typeof fetch;
  store?: B2cSessionStore;
  setCookie?: typeof setB2cSessionCookie;
}

/** Forwards the OTP verify body to the backend; on success creates the
 *  server-side session and issues the session cookie. */
export async function verifyB2cOtp(
  request: Request,
  deps: OtpVerifyDeps = {},
): Promise<Response> {
  const fetchImpl = deps.fetchImpl ?? fetch;
  const store = deps.store ?? getB2cSessionStore();
  const setCookie = deps.setCookie ?? setB2cSessionCookie;

  // Only the documented fields are accepted — a client-supplied session id,
  // Authorization header, or stray properties never reach the backend.
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return jsonError(
      "Expected a JSON body with mobile and code",
      "B2C.InvalidOtpRequest",
      400,
    );
  }
  const mobile =
    isRecord(payload) && typeof payload.mobile === "string"
      ? payload.mobile
      : "";
  const code =
    isRecord(payload) && typeof payload.code === "string"
      ? payload.code
      : "";
  if (!mobile || !code) {
    return jsonError(
      "mobile and code are required",
      "B2C.InvalidOtpRequest",
      400,
    );
  }

  const headers = forwardableHeaders(request);
  headers.delete("authorization"); // anonymous endpoint — a client Bearer never propagates
  headers.set("content-type", "application/json");
  const upstream = await forwardB2cRequest(
    new Request(request.url, {
      method: "POST",
      headers,
      body: JSON.stringify({ mobile, code }),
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

  // On a 2xx the contract guarantees the token DTO; anything else — malformed
  // JSON, a partial payload, an already-dead refresh token — is a 502, never
  // a session and never a token-bearing body.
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
  if (!isB2cAuthTokens(data)) return malformed();

  const session = sessionFromTokens(data);
  if (isExpired(session.refreshExpiresAt)) return malformed();

  let sessionId: string;
  try {
    sessionId = await store.create(session);
  } catch {
    return jsonError("Could not create a session", "B2C.SessionUnavailable", 500);
  }

  const res = Response.json(
    {
      data: {
        accountId: data.accountId,
        isProfileComplete: data.isProfileComplete,
        accessExpiresAt: data.accessExpiresAt,
      },
      message,
    },
    { status: upstream.status, headers: NO_STORE },
  );
  try {
    setCookie(res, sessionId, b2cSessionCookieMaxAge(session));
  } catch {
    // the orphaned session must not linger without its cookie
    await store.delete(sessionId).catch(() => {});
    return jsonError(
      "Could not establish a session",
      "B2C.SessionUnavailable",
      500,
    );
  }
  return res;
}

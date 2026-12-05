/* The B2C customer session cookie — SERVER-SIDE ONLY.
 * Carries only an opaque session ID; tokens never leave the server (see
 * ./session-store.ts). Standard Request/Response so the helpers stay
 * unit-testable without Next (same style as ../api/forward.ts).
 */

import { secondsUntil } from "./tokens";
import { isB2cSessionId, type B2cCustomerSession } from "./session-store";

/** Customer session cookie name — deliberately distinct from the B2B app's `mk_session`. */
export const B2C_SESSION_COOKIE = "mk_b2c_session";

const isProd = () => process.env.NODE_ENV === "production";

/** The Set-Cookie value for the session cookie. `maxAgeSeconds` is clamped
 *  to ≥ 0; a 0 makes the cookie session-scoped-not-persistent in some
 *  browsers, so callers should only set it while the refresh token lives. */
export function buildB2cSessionCookie(
  sessionId: string,
  maxAgeSeconds: number,
): string {
  const attrs = [
    `${B2C_SESSION_COOKIE}=${encodeURIComponent(sessionId)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${Math.max(0, Math.floor(maxAgeSeconds))}`,
  ];
  if (isProd()) attrs.push("Secure");
  return attrs.join("; ");
}

/** The expiring Set-Cookie value used on logout / dead-session cleanup. */
export function buildB2cSessionClearCookie(): string {
  const attrs = [
    `${B2C_SESSION_COOKIE}=`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    "Max-Age=0",
  ];
  if (isProd()) attrs.push("Secure");
  return attrs.join("; ");
}

/** Max-Age for the cookie — the refresh token's remaining life, which bounds
 *  the whole session. 0 means the session is already over: don't persist it. */
export function b2cSessionCookieMaxAge(session: B2cCustomerSession): number {
  return secondsUntil(session.refreshExpiresAt);
}

/** The validated session ID from the request's Cookie header.
 *  `null` when the cookie is absent, malformed, or holds a foreign value. */
export function readB2cSessionId(request: Request): string | null {
  const header = request.headers.get("cookie");
  if (!header) return null;
  for (const part of header.split(";")) {
    const eq = part.indexOf("=");
    if (eq === -1) continue;
    if (part.slice(0, eq).trim() !== B2C_SESSION_COOKIE) continue;
    let value = part.slice(eq + 1).trim();
    try {
      value = decodeURIComponent(value);
    } catch {
      /* keep the raw value — the id check below still applies */
    }
    return isB2cSessionId(value) ? value : null;
  }
  return null;
}

/** Attaches the session cookie to a response (`append` preserves other
 *  Set-Cookie headers already on it). */
export function setB2cSessionCookie(
  response: Response,
  sessionId: string,
  maxAgeSeconds: number,
): void {
  response.headers.append(
    "Set-Cookie",
    buildB2cSessionCookie(sessionId, maxAgeSeconds),
  );
}

/** Expires the session cookie on a response (logout / dead session). */
export function clearB2cSessionCookie(response: Response): void {
  response.headers.append("Set-Cookie", buildB2cSessionClearCookie());
}

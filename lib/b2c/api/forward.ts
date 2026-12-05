/* B2C backend forwarding — SERVER-SIDE ONLY, for the `/api/*` route handlers.
 * Paths are gated by the documented-route allowlist (./allowed-routes.ts);
 * header pass-through is whitelisted. On customer-auth routes
 * (./authenticated-routes.ts) the `mk_b2c_session` cookie is resolved and
 * `Authorization: Bearer` is set server-side — a browser-supplied
 * Authorization header is never forwarded anywhere.
 * Standard Request/Response so the layer is unit-testable
 * (./forward.test.ts, ./forward-auth.test.ts).
 */

import { ApiConfigError } from "./errors";
import { getB2cBackendUrl } from "./env";
import { matchB2cRoute } from "./allowed-routes";
import { requiresCustomerAuth } from "./authenticated-routes";
import {
  clearB2cSessionCookie,
  readB2cSessionId,
} from "../auth/cookies";
import { getB2cSessionStore } from "../auth/session-store";
import { B2C_REFRESH_SKEW_MS, isExpired } from "../auth/tokens";
import { refreshCustomerSession } from "../auth/refresh";

/** Server-side timeout for the forwarded call (the browser has its own). */
export const B2C_FORWARD_TIMEOUT_MS = 30_000;

/** Request headers forwarded to the backend verbatim; everything else is
 *  dropped — `Authorization` included: only the server session may set it. */
export const FORWARDED_REQUEST_HEADERS = [
  "content-type",
  "accept",
  "accept-language",
] as const;

/** Response headers forwarded back to the browser verbatim. */
export const FORWARDED_RESPONSE_HEADERS = ["content-type"] as const;

/** Backend URL for a forwarded request: `${B2C_BACKEND_URL}${pathname}${search}`. */
export function buildBackendUrl(pathname: string, search = ""): string {
  return `${getB2cBackendUrl()}${pathname}${search}`;
}

/** Copies whitelisted headers from the incoming request for the backend call. */
export function forwardableHeaders(request: Request): Headers {
  const headers = new Headers();
  for (const name of FORWARDED_REQUEST_HEADERS) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  return headers;
}

/** Consistent `{ error, code }` rejection — same shape the client parses. */
const jsonError = (error: string, code: string, status: number): Response =>
  Response.json({ error, code }, { status });

/** One upstream call + verbatim downstream relay (status, content-type, body). */
async function callBackend(
  backendUrl: string,
  method: string,
  headers: Headers,
  body: ArrayBuffer | undefined,
  fetchImpl: typeof fetch,
): Promise<Response> {
  let response: Response;
  try {
    response = await fetchImpl(backendUrl, {
      method,
      headers,
      body: body && body.byteLength > 0 ? body : undefined,
      signal: AbortSignal.timeout(B2C_FORWARD_TIMEOUT_MS),
      cache: "no-store",
      redirect: "manual",
    });
  } catch (err) {
    const name = err instanceof Error ? err.name : "";
    if (name === "TimeoutError" || name === "AbortError") {
      return jsonError("B2C backend request timed out", "B2C.BackendTimeout", 504);
    }
    return jsonError("B2C backend unreachable", "B2C.BackendUnreachable", 502);
  }

  const text = await response.text();
  const resHeaders = new Headers();
  for (const name of FORWARDED_RESPONSE_HEADERS) {
    const value = response.headers.get(name);
    if (value) resHeaders.set(name, value);
  }

  if (!text) return new Response(null, { status: response.status });
  return new Response(text, { status: response.status, headers: resHeaders });
}

/** 401 for a refresh that can't recover — the session is already deleted. */
const expiredSessionResponse = (): Response => {
  const res = Response.json(
    { error: "Session expired — sign in again", code: "B2C.SessionExpired" },
    { status: 401, headers: { "cache-control": "no-store" } },
  );
  clearB2cSessionCookie(res);
  return res;
};

/**
 * Forwards an incoming `/api/*` request to the B2C backend and relays the
 * response (status, content-type, body) verbatim. Unknown paths get
 * `404 B2C.RouteNotFound`, wrong methods `405 B2C.MethodNotAllowed`.
 * `backendPath` overrides the forwarded path (e.g. "/health").
 *
 * On customer-auth routes the session cookie is resolved and Bearer is
 * attached; an expiring access token is refreshed transparently first, and a
 * backend 401 triggers one refresh + one retry — never more.
 */
export async function forwardB2cRequest(
  request: Request,
  backendPath?: string,
  fetchImpl: typeof fetch = fetch,
): Promise<Response> {
  const { pathname, search } = new URL(request.url);

  const rejection = matchB2cRoute(pathname, request.method);
  if (rejection?.kind === "unknown-path") {
    return jsonError(
      `Unknown B2C API route: ${request.method} ${pathname}`,
      "B2C.RouteNotFound",
      404,
    );
  }
  if (rejection?.kind === "method-not-allowed") {
    return jsonError(
      `Method ${request.method} is not allowed on ${pathname}`,
      "B2C.MethodNotAllowed",
      405,
    );
  }

  let backendUrl: string;
  try {
    backendUrl = buildBackendUrl(backendPath ?? pathname, search);
  } catch (err) {
    if (err instanceof ApiConfigError) {
      return jsonError(err.message, "B2C.BackendNotConfigured", 500);
    }
    throw err;
  }

  const hasBody = request.method !== "GET" && request.method !== "HEAD";
  // Raw bytes keep every content-type intact (JSON, multipart, …).
  const body = hasBody ? await request.arrayBuffer() : undefined;
  const headers = forwardableHeaders(request);

  if (!requiresCustomerAuth(pathname)) {
    return callBackend(backendUrl, request.method, headers, body, fetchImpl);
  }

  // --- customer-auth path: Bearer comes only from the server session ---
  const sessionId = readB2cSessionId(request);
  const store = getB2cSessionStore();
  let session = sessionId ? await store.get(sessionId) : null;

  // Access token dead or dying → refresh before the call ever leaves.
  if (session && sessionId && isExpired(session.accessExpiresAt, B2C_REFRESH_SKEW_MS)) {
    session = await refreshCustomerSession(sessionId, session, fetchImpl);
    if (!session) return expiredSessionResponse();
  }
  if (session) headers.set("authorization", `Bearer ${session.accessToken}`);

  let response = await callBackend(backendUrl, request.method, headers, body, fetchImpl);
  response.headers.set("cache-control", "no-store");

  // A cookie id with no live session (evicted, forged, already dead) is
  // useless — scrub it on the way out regardless of the backend's verdict.
  if (sessionId && !session) {
    clearB2cSessionCookie(response);
    return response;
  }

  // A 401 on a live session means the backend rejected the token anyway —
  // refresh once, retry once, and give up if either fails.
  if (session && sessionId && response.status === 401) {
    const refreshed = await refreshCustomerSession(sessionId, session, fetchImpl);
    if (!refreshed) {
      clearB2cSessionCookie(response); // session already deleted by refresh
      return response;
    }
    headers.set("authorization", `Bearer ${refreshed.accessToken}`);
    response = await callBackend(backendUrl, request.method, headers, body, fetchImpl);
    response.headers.set("cache-control", "no-store");
    if (response.status === 401) {
      // a fresh token still rejected — the session is unrecoverable
      await store.delete(sessionId);
      clearB2cSessionCookie(response);
    }
  }
  return response;
}

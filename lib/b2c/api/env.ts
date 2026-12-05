/* B2C backend URL resolution — SERVER-SIDE ONLY.
 * The browser never sees the backend host: only `/api/*` route handlers
 * forward to it (./forward.ts). Deliberately NOT `NEXT_PUBLIC_`. Resolved
 * lazily at request time so the app builds/runs without it — see `.env.example`.
 */

import { ApiConfigError } from "./errors";

/** Name of the server-only environment variable carrying the B2C backend base URL. */
export const B2C_BACKEND_URL_ENV = "B2C_BACKEND_URL";

/** Validated B2C backend base URL without trailing slash.
 * @throws {ApiConfigError} when missing, empty, or not absolute http(s). */
export function getB2cBackendUrl(): string {
  const raw = process.env.B2C_BACKEND_URL;

  if (raw === undefined || raw.trim() === "") {
    throw new ApiConfigError(
      `Missing ${B2C_BACKEND_URL_ENV}. Set it in .env.local (see .env.example), ` +
        `e.g. ${B2C_BACKEND_URL_ENV}=https://your-b2c-backend-host`,
    );
  }

  const value = raw.trim();
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new ApiConfigError(
      `Invalid ${B2C_BACKEND_URL_ENV}="${value}": expected an absolute URL such as https://api.example.com`,
    );
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new ApiConfigError(
      `Invalid ${B2C_BACKEND_URL_ENV}="${value}": only http:// and https:// base URLs are supported`,
    );
  }

  return value.replace(/\/+$/, "");
}

/** `true` when a syntactically valid backend URL is configured. */
export function isB2cBackendConfigured(): boolean {
  try {
    getB2cBackendUrl();
    return true;
  } catch {
    return false;
  }
}

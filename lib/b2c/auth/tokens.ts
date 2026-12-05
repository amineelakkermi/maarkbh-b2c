/* B2C customer auth token shapes + expiry helpers — SERVER-SIDE ONLY.
 * Types follow the verified contract (docs/api/b2c-week1-week2-api-guide.md):
 * otp/verify and auth/refresh return the same B2CAuthTokensDto. No refresh
 * logic lives here — only the parsing/validation the session layer needs.
 */

/** Token bundle returned by `POST /api/auth/otp/verify` (and `/api/auth/refresh`). */
export interface B2CAuthTokensDto {
  accessToken: string;
  refreshToken: string;
  /** ISO-8601 expiry of the access token. */
  accessExpiresAt: string;
  /** ISO-8601 expiry of the refresh token — bounds the session's whole life. */
  refreshExpiresAt: string;
  isProfileComplete: boolean;
  accountId: number;
}

/** Access tokens are treated as expired this early so a nearly-dead token
 *  never reaches the backend mid-request. */
export const B2C_REFRESH_SKEW_MS = 30_000;

/** Narrows an unwrapped `data` payload to the token DTO (verify/refresh responses). */
export function isB2cAuthTokens(value: unknown): value is B2CAuthTokensDto {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.accessToken === "string" &&
    v.accessToken !== "" &&
    typeof v.refreshToken === "string" &&
    v.refreshToken !== "" &&
    typeof v.accessExpiresAt === "string" &&
    typeof v.refreshExpiresAt === "string" &&
    typeof v.accountId === "number" &&
    typeof v.isProfileComplete === "boolean"
  );
}

/** ISO-8601 timestamp → epoch ms; `null` when absent or unparseable. */
export function parseExpiryMs(value: string | null | undefined): number | null {
  if (!value) return null;
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? ms : null;
}

/** `true` when the expiry is null (fail-closed) or within `skewMs` of now. */
export function isExpired(expiresAtMs: number | null, skewMs = 0): boolean {
  return expiresAtMs === null || expiresAtMs - skewMs <= Date.now();
}

/** Whole seconds until `expiresAtMs`; 0 when null or already past. */
export function secondsUntil(expiresAtMs: number | null): number {
  if (expiresAtMs === null) return 0;
  return Math.max(0, Math.ceil((expiresAtMs - Date.now()) / 1000));
}

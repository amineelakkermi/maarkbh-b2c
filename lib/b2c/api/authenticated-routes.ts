/* Backend routes that require the customer Bearer token — per the guide's
 * "Requires Authorization" / Bearer-customer notes: `/api/me` (week 1+2) and
 * favorites (§3.13 — "Auth | Bearer customer"). Everything else on the
 * allowlist is anonymous (OTP, register, refresh, locations, vehicles,
 * offices, health). Keep this in sync with
 * docs/api/b2c-week1-week2-api-guide.md — NOT with the allowlist. */

const CUSTOMER_AUTH_PATHS: RegExp[] = [
  /^\/api\/me$/i,
  /^\/api\/me\/license$/i,
  /^\/api\/me\/mobile\/otp\/(send-current|verify-current|send-new|verify-new)$/i,
  /^\/api\/favorites$/i,
  /^\/api\/favorites\/\d+\/\d+$/i,
];

export const requiresCustomerAuth = (pathname: string): boolean =>
  CUSTOMER_AUTH_PATHS.some((re) => re.test(pathname));

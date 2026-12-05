/* Backend routes that require the customer Bearer token — per the verified
 * Week 1+2 guide ("Requires Authorization" notes): only `/api/me` today.
 * Everything else on the allowlist is anonymous (OTP, register, refresh,
 * locations, vehicles, offices, health). Keep this in sync with
 * docs/api/b2c-week1-week2-api-guide.md — NOT with the allowlist. */

const CUSTOMER_AUTH_PATHS = new Set(["/api/me"]);

export const requiresCustomerAuth = (pathname: string): boolean =>
  CUSTOMER_AUTH_PATHS.has(pathname);

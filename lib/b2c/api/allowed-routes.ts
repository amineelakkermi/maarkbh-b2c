/* B2C backend route allowlist — server-side gate for the `/api` catch-all.
 * Only documented B2C endpoints (API guide + Postman) may be forwarded;
 * extend by adding one `{ path, methods }` entry.
 */

import type { HttpMethod } from "./types";

/** One permitted backend route: path pattern + allowed HTTP methods. */
export interface AllowedB2cRoute {
  readonly path: RegExp;
  readonly methods: readonly HttpMethod[];
}

export const B2C_ALLOWED_ROUTES: readonly AllowedB2cRoute[] = [
  // Diagnostics — /api/health maps to the backend's root /health endpoint.
  { path: /^\/api\/health$/, methods: ["GET"] },

  // Auth / OTP flow — registration, login-by-OTP, token refresh.
  { path: /^\/api\/auth\/otp\/channels$/, methods: ["GET"] },
  { path: /^\/api\/auth\/otp\/send$/, methods: ["POST"] },
  { path: /^\/api\/auth\/otp\/verify$/, methods: ["POST"] },
  { path: /^\/api\/auth\/register$/, methods: ["POST"] },
  { path: /^\/api\/auth\/register\/license$/, methods: ["POST"] },
  { path: /^\/api\/auth\/refresh$/, methods: ["POST"] },

  // Profile (Bearer-protected on the backend; we only forward).
  { path: /^\/api\/me$/, methods: ["GET", "PUT"] },

  // Locations.
  { path: /^\/api\/locations\/suggest$/, methods: ["POST"] },

  // Vehicles — search + detail (numeric tenant/vehicle segments).
  { path: /^\/api\/vehicles\/search$/, methods: ["POST"] },
  { path: /^\/api\/vehicles\/\d+\/\d+$/, methods: ["GET"] },

  // Offices — branch vehicle inventory.
  { path: /^\/api\/offices\/\d+\/\d+\/vehicles$/, methods: ["GET"] },
];

export type RouteRejection =
  | { readonly kind: "unknown-path" }
  | { readonly kind: "method-not-allowed"; readonly allowedMethods: readonly HttpMethod[] };

/** `null` when `pathname` + `method` are permitted, else the rejection kind. */
export function matchB2cRoute(pathname: string, method: string): RouteRejection | null {
  const p = pathname.toLowerCase();
  const m = method.toUpperCase();

  let sawPath = false;
  let allowedMethods: readonly HttpMethod[] = [];
  for (const route of B2C_ALLOWED_ROUTES) {
    if (!route.path.test(p)) continue;
    sawPath = true;
    if (route.methods.includes(m as HttpMethod)) return null;
    allowedMethods = route.methods;
  }
  return sawPath
    ? { kind: "method-not-allowed", allowedMethods }
    : { kind: "unknown-path" };
}

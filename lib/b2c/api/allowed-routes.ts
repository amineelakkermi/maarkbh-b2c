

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

  // Profile, license photo, mobile-change OTP, account delete (§3.4–3.6 —
  // all Bearer-customer). verify-new is intercepted by a dedicated route
  // (its response carries new tokens) and DELETE /me by another (its success
  // ends the session) — both shadow the catch-all for their path/method.
  { path: /^\/api\/me$/, methods: ["GET", "PUT", "DELETE"] },
  { path: /^\/api\/me\/license$/, methods: ["POST"] },
  { path: /^\/api\/me\/mobile\/otp\/send-current$/, methods: ["POST"] },
  { path: /^\/api\/me\/mobile\/otp\/verify-current$/, methods: ["POST"] },
  { path: /^\/api\/me\/mobile\/otp\/send-new$/, methods: ["POST"] },
  { path: /^\/api\/me\/mobile\/otp\/verify-new$/, methods: ["POST"] },

  // Favorites (§3.13) — Bearer customer.
  { path: /^\/api\/favorites$/, methods: ["GET", "POST"] },
  { path: /^\/api\/favorites\/\d+\/\d+$/, methods: ["DELETE"] },


  // Customer Requests — all endpoints require Bearer customer.
  { path: /^\/api\/requests$/, methods: ["GET", "POST"] },
  { path: /^\/api\/requests\/\d+$/, methods: ["GET"] },
  { path: /^\/api\/requests\/\d+\/cancel$/, methods: ["POST"] },
  { path: /^\/api\/requests\/\d+\/proposal\/accept$/, methods: ["POST"] },
  { path: /^\/api\/requests\/\d+\/proposal\/decline$/, methods: ["POST"] },

  // Customer Contracts — Bearer customer; the detail key is a booking-request
  // id (int64), not a contract id.
  { path: /^\/api\/contracts$/, methods: ["GET"] },
  { path: /^\/api\/contracts\/\d+$/, methods: ["GET"] },

  // Payments — create by booking-request id, read by payment id, confirm
  // after the Moyasar return. Bearer customer; the dedicated routes also
  // validate ids before forwarding.
  { path: /^\/api\/b2c\/payments$/, methods: ["POST"] },
  { path: /^\/api\/b2c\/payments\/\d+$/, methods: ["GET"] },
  { path: /^\/api\/b2c\/payments\/\d+\/confirm$/, methods: ["POST"] },


  // Locations.
  { path: /^\/api\/locations\/suggest$/, methods: ["POST"] },

  // Vehicles — search + detail + photo bytes (numeric tenant/vehicle/file).
  { path: /^\/api\/vehicles\/search$/, methods: ["POST"] },
  { path: /^\/api\/vehicles\/\d+\/\d+$/, methods: ["GET"] },
  { path: /^\/api\/vehicles\/\d+\/\d+\/photos\/\d+$/, methods: ["GET"] },

  // Offices — area picker (search sidebar) + branch vehicle inventory.
  { path: /^\/api\/offices\/search$/, methods: ["POST"] },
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

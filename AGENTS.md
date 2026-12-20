# Maarkbh — working notes

Next.js 16 (Turbopack) + React 19 + TypeScript + Tailwind 4 prototype. Domain
state is still mock: in-memory module stores + localStorage/sessionStorage
(`lib/tajeer.ts` fetch calls are commented out stubs). A real backend
transport layer now exists: `app/api/*` route handlers forward allowlisted
requests to the B2C backend (`B2C_BACKEND_URL`) — see "B2C API transport"
below. Customer auth is not implemented yet; OTP/session remain mock-backed.

## Surfaces

- `app/b2c/` — consumer marketplace; `/` redirects to `/b2c`.
- B2B, admin (`app/(admin)`) and employee (`app/employee`) apps were removed;
  so were the staff login and the admin/employee-only libs and components.
- `app/design-system/` (design reference) and `app/splash/` (coming-soon
  page) remain.
- `components/b2c/` consumer components · `components/shared/` cross-surface
  components · `components/ui/` design system

Note: the customer↔office live demo is gone with the employee app — new
booking requests now stay in "sent" state (seeded mock requests still show
the other states).

### Backend API Integration Rules

- Integrate only backend endpoints that currently exist and are documented.
- Do not invent, assume, or implement substitutes for missing backend endpoints.
- Do not create frontend API routes that imitate missing backend endpoints.
- Keep frontend-side infrastructure limited to what is technically necessary for secure API communication and session management.
- When a required endpoint or contract is missing, document the limitation instead of making assumptions.

## B2C data layer

All B2C data access lives in `lib/b2c/` (mock providers today — swap targets for
the real API):

| Module | Fronts for |
|---|---|
| `data.ts` | vehicle catalogue, offices/branches, cities, pricing, links |
| `fleet.ts` | per-listing vehicle file (photos, condition) |
| `policies.ts` | extras, delivery/return fees, rental policies |
| `requests.ts` | booking requests + simulated branch routing |
| `contracts.ts` | customer contracts derived from requests |
| `session.ts` | auth/session (`mobileTaken` = mock availability check) |
| `customer.ts` | profile form schema + validation |
| `otp.ts` | OTP provider (mock: any complete, unexpired code passes) |
| `payments.ts` | payment methods + mock gateway charge |
| `reviews.ts` / `notifications.ts` / `favorites.ts` | reviews, derived notifications, saved cars |
| `chauffeur.ts` / `chauffeur-trip.ts` | chauffeur search + priced trip |
| `locations.ts` | location typeahead — **real** API (`/locations/suggest`) |
| `vehicles.ts` | vehicle search/detail — **real** API (`/vehicles/search`, `/vehicles/{t}/{v}`) |
| `offices.ts` | office search + branch fleet — **real** API (`/offices/search`, `/offices/{t}/{b}/vehicles`) |
| `models.ts` | domain-model type barrel (`@/lib/b2c/models`) |
| `services.ts` | service-boundary facade grouping the providers above |

## B2C API transport

HTTP goes through `lib/b2c/api/` only (never fetch in components): the browser
calls same-origin `/api/*`, and `app/api/[...path]/route.ts` +
`app/api/health/route.ts` forward allowlisted routes verbatim to
`$B2C_BACKEND_URL` (server-only env — see `.env.example`). `allowed-routes.ts`
already covers the auth endpoints (`/auth/otp/*`, `/auth/register`,
`/auth/refresh`, `/me`). Services pass backend paths without the `/api`
prefix; `{ data, message }` envelopes are unwrapped and backend `code` errors
are preserved on `ApiHttpError`. Customer auth is cookie-based: the dedicated
`app/api/auth/otp/verify` handler stores the token pair server-side
(`lib/b2c/auth/` — session store + opaque `mk_b2c_session` cookie) and the
forwarder attaches Bearer + transparently refreshes on authenticated routes
(`authenticated-routes.ts`; `/api/me` today). Tokens never reach the browser;
a client-supplied `Authorization` is never forwarded. The session store is
per-process memory in dev, and a shared Upstash-REST store in production —
`getB2cSessionStore()` picks it when `KV_REST_API_*` or
`UPSTASH_REDIS_REST_*` env pairs exist (serverless instances share nothing
else). Details: `lib/b2c/api/README.md`, tests via `npm run test:api`.

## B2B ↔ B2C boundaries

The B2C app talks **only** to the B2C API (`Maarkbh.B2C.API`). The separate
B2B repo (`../maarkbh-b2b`, read-only reference) hosts the Office app +
Super Admin and the Office API, where platform OTP channel settings
(`/api/admin/b2c/otp-channels`) live — never call those from here.
Architecture, endpoint contracts, and open questions:
`docs/architecture/B2B-B2C-INTEGRATION-CONTEXT.md`. Backend contract source
of truth: `docs/api/b2c-week1-week2-api-guide.md` (then the B2C Postman
collection in `docs/api/`).

Shared deps B2C transitively needs: `lib/data.ts` (fleet catalogue, BOOKINGS,
CLIENTS, OFFICE_NAME), `lib/handover.ts` (via requests), `lib/cancellation.ts`
(via policies), `lib/tajeer.ts`, `lib/contractSnapshots.ts`, `lib/officeProfile.ts`
(ContractPreview logo), `lib/hijri.ts`, `lib/time.ts`, `lib/maps.ts`,
`lib/landing-scroll.ts`, `lib/use-scroll-memory.ts`, `contexts/AdminContext.tsx`
(every page: dir/dark toggles).

## Verify

- `npm run lint` — B2C scope is clean; repo-wide pre-existing errors exist in
  `app/(admin)` and `docs|public/user-guide` (not B2C).
- `npx tsc --noEmit` — clean.
- `npm run build` — passes (if native-binary errors appear, `npm i` again — npm
  optional-deps bug for `lightningcss` / `@tailwindcss/oxide`).
- `npm start` then check `/b2c`, `/b2c/search`, `/b2c/login`, `/b2c/account`,
  `/b2c/chauffeur`, `/b2c/cars/<model>[/offices|/<listing>]`,
  `/b2c/offices/<office>`, `/b2c/contracts/<id>`.



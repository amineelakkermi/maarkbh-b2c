# B2B ↔ B2C Integration Context

Architecture context for Maarkbh's two frontends and two backends, written
before the B2C authentication phase. Verified by inspecting both repositories
on 2026-11-30 (updated same day against the refreshed Office API Postman
collection). Statements are marked **[verified]** (seen in code or the
contract docs in this repo), **[documented]** (in the API guide/Postman but
not implemented locally), or **[unconfirmed]** (needs a backend answer).

---

## 1. The two applications

| | Maarkbh B2B (`maarkbh-b2b`) | Maarkbh B2C (`maarkbh-b2c`, this repo) |
|---|---|---|
| Role | Office Management + Super Admin dashboards | Customer marketplace (`app/b2c`) |
| Backend | **Office API** — `Maarkbh.API` | **B2C API** — `Maarkbh.B2C.API` |
| Backend URL config | `NEXT_PUBLIC_API_URL`, code default `http://139.59.140.232` | `B2C_BACKEND_URL` (server-only), `.env.example` value `http://139.59.140.232:81` |
| Backend host | Same IP, **no port** | Same IP, **port 81** — a different host |
| Browser auth | OpenIddict `/connect/token` password grant → JWTs in a server-side session (`mk_session` httpOnly cookie) | None yet — mock session in `localStorage`; customer JWT arrives via OTP verify |
| Repo status | Read-only reference — **never modify** | Working repo |

The two backends are different ASP.NET hosts. The two frontends are different
Next.js apps. They do not share an API client, session mechanism, or
configuration; the B2C repo merely mirrors the B2B transport *conventions*
(same-origin `/api` forwarding, `Accept-Language` from `mk_dir`, `{ data,
message }` envelopes) — see `lib/b2c/api/README.md`.

## 2. Responsibility split

- **B2B** operates the platform: tenants (rental offices), staff, roles,
  contracts, fleet, and platform-level settings. Its **Super Admin** surface
  (`app/superadmin/` in the B2B repo) is the administrative interface for
  platform configuration, including B2C OTP channel settings **[documented]**.
- **B2C** is the customer app. It consumes the B2C Backend API for auth,
  profile, locations, vehicles and offices. It must never carry
  administrative functionality — no Super Admin UI lives here.

## 3. Office API vs B2C API

Two separate backends with separate auth realms:

| Concern | Office API (`Maarkbh.API`) | B2C API (`Maarkbh.B2C.API`) |
|---|---|---|
| Consumers | B2B frontend only | B2C frontend only |
| Auth | OpenIddict password grant, office/super-admin users | OTP → customer JWT (access + refresh) |
| Token | Office Admin JWT (tenant-scoped; **no `tenant_id` claim** = Super Admin) | B2C customer JWT (per-customer) |
| Admin endpoints | `/api/admin/…` — incl. the `/api/admin/b2c/*` platform surface (OTP channels, places backfill, vehicles rebuild) **[documented]** | `/api/auth/…`, `/api/me`, `/api/locations/…`, `/api/vehicles/…`, `/api/offices/…` |
| Docs in this repo | B2B `swagger.json`, `collection.json` ("Maarkbh API"), `docs/JWT-CLAIMS-DOCUMENTATION.md` | `docs/api/b2c-week1-week2-api-guide.md` (primary), `docs/api/b2c.postman_collection.json` |

**Rule: the B2C frontend never calls Office API endpoints** — specifically not
`GET/PUT /api/admin/b2c/otp-channels`, which requires an Office Admin JWT and
belongs to the Super Admin domain. The B2C `/api` allowlist
(`lib/b2c/api/allowed-routes.ts`) makes this structural: unknown paths are
rejected with `404 B2C.RouteNotFound` before ever reaching a backend.

## 4. Super Admin OTP settings — platform vs office scope **[documented, partially unverified]**

The Office API collection (`maarkbh-b2b/collection.json`, "Maarkbh API")
documents a `B2C OTP channels` group under the Super Admin endpoints:

- **Endpoints** (Office API, **SuperAdmin** JWT — "does not accept API keys"):  
  `GET /api/admin/b2c/otp-channels` · `PUT /api/admin/b2c/otp-channels`
- **GET returns** the platform state from Master: `channelMode`
  (`SmsOnly` | `WhatsAppOnly` | `CustomerChoice`), the enabled channels,
  `whatsAppConfigured` (bool — never secrets), and `testingMode` (Super Admin
  owned, not appsettings).
- **PUT body** `{ channelMode, testingMode }` — persisted on the Master table
  `b2c_otp_channel_settings`. `testingMode: true` → OTP `1111`, both SMS and
  WhatsApp dispatch skipped. Every `testingMode` change is logged as a
  warning with the user id.
- **Validation:** refuses `WhatsAppOnly` / `CustomerChoice` when WhatsApp
  credentials are not configured **on the Office host**
  (`B2C.WhatsAppNotConfigured`). Independently, the B2C host checks *its own*
  WhatsApp config — `CustomerChoice` without WhatsApp there is served as SMS
  only.

### 4.1 Two OTP scopes — do not confuse

| | **Platform B2C OTP** (Super Admin) | **Office OTP** (tenant admin) |
|---|---|---|
| Endpoint | `GET/PUT /api/admin/b2c/otp-channels` | `PUT /api/tenant/settings/system` |
| Scope | Whole platform — the customer app's dispatch channel + testing mode | One office — its own OTP-ish policies |
| Fields | `channelMode`, `testingMode` (GET also exposes `whatsAppConfigured`, enabled channels) | `otpResendLimit`, `otpLockoutMinutes`, `otpValidityMinutes`, `smsEnabled` |
| Storage | Master `b2c_otp_channel_settings` | Tenant settings |
| Verified in B2B repo | **No** — see gap below | **Yes** — `app/(admin)/settings/page.tsx` + `TenantSystemSettingsRequest` in `lib/api-types.ts` call `tenantSettingsService.updateSystem` |

The office-level fields are **not** the customer-facing OTP channel config —
they must not be treated as the source of the B2C mode, and the B2C app reads
neither. (The B2C API guide lists the *customer* limits the B2C host enforces
itself: `expiresInSeconds`, `B2C.OtpDailyLimit`, `B2C.OtpLocked`, rate
limits — a third, server-side scope.)

### 4.2 The wider `/api/admin/b2c/*` platform surface **[documented]**

The same collection shows OTP channels are one part of an Office→Master→B2C
pipeline, all requiring SuperAdmin:

- `POST /api/admin/b2c/places/backfill` — reverse-geocodes Master
  `b2c_tenant_branches` (branch coords → the B2C location index behind
  `/api/locations/suggest`).
- `POST /api/admin/b2c/vehicles/rebuild` — upserts Master
  `b2c_published_vehicles` from tenant fleets (Week 3 backfill stub).
- Tenant vehicle create/update carries an optional `b2cListing` block
  (platform toggles/fees + `interCityFees`) synced to Master; tenant create
  copies branch coordinates to the B2C location index.

So the Office API both *writes* the B2C-facing Master tables and *serves* the
tenant apps, while the B2C API reads the Master data for customers.

### 4.3 Verified gap — implementation status

> The endpoints are now **[documented] in both** the Office API collection
> (above) and the B2C collection. However, the B2B repo inspected
> (`maarkbh-b2b`, commit `10c0877`) still contains **no implementation**: no
> `b2c/otp-channels` (or other `admin/b2c`) route under `app/api/admin/`, no
> service in `lib/api-services.ts`, no UI under `app/superadmin/`, and no
> `otp`/`b2c` entries in `swagger.json`.
>
> So: the contract is documented at the API level, but **the deployment
> status of these Office endpoints and the existence/location of the Super
> Admin UI remain unverified** — the B2B frontend either hasn't built it yet
> or it lives outside this checkout. Do not assume deployability from the
> collection alone. The B2C-side contract (`GET /api/auth/otp/channels`) is
> unaffected: documented, allowlisted, independent of the B2B gap.

## 5. How B2C reads the effective OTP config **[verified]**

`GET /api/auth/otp/channels` — anonymous bootstrap call on the B2C API:

- Returns `{ mode, channels, allowCustomerChoice }` (Postman description).
  Note the customer DTO uses `mode` while the admin GET uses `channelMode` —
  same concept, different field names across the two hosts.
- The B2C backend resolves the *effective* configuration (it caches the admin
  settings written by Super Admin on the Office side).
- Purpose per the Week 1+2 guide (hard rule #3): **UI labels only**. Postman
  adds: "hide channel picker unless `allowCustomerChoice`". See §10 — whether
  `CustomerChoice` exposes a picker at all is unclear since request DTOs take
  no `channel`.
- Already in the B2C allowlist: `allowed-routes.ts` line 19.

## 6. Authentication separation

| | Office Admin (B2B) | B2C Customer (this app) |
|---|---|---|
| Credentials | username + password → `POST /connect/token` (**form-urlencoded**, not JSON; `scope=offline_access` for a 7-day refresh token; access token 30 min) | Saudi mobile → `POST /api/auth/otp/send` → `POST /api/auth/otp/verify` |
| Token issuance | OpenIddict (`access_token`, `refresh_token`, `id_token`); refresh via `POST /api/auth/refresh-token` `{ refreshToken }` — note the **different path** from B2C's `/api/auth/refresh` | `B2CAuthTokensDto`: `accessToken`, `refreshToken`, `accessExpiresAt`, `refreshExpiresAt`, `isProfileComplete`, `accountId` |
| Storage (B2B impl.) | Server-side session store (`lib/session-store.ts` — Upstash Redis or in-memory `Map`) keyed by `mk_session` httpOnly cookie; `proxy.ts` middleware injects `x-mk-access-token` for route handlers | **Not implemented.** Guide only says: "store customer JWT separately from any office admin session". Token storage strategy is an open decision (§10). |
| Header | `Authorization: Bearer` injected server-side by B2B route handlers | `Authorization` forwarded transparently by `lib/b2c/api/forward.ts` when present (whitelisted header); nothing in this layer sets it yet |

The tokens are non-interchangeable: an Office Admin JWT authorizes
`/api/admin/*` on the Office host; a customer JWT authorizes `/api/me` etc. on
the B2C host. Never send one to the other host. (Seeded dev users per the
Office collection: SuperAdmin `admin@maarkbh.com`, tenant admin
`admin@demo.maarkbh.com` — B2C customers are OTP-only, no password.)

## 7. OTP request flow (B2C frontend → backend)

```text
Login/Register UI (app/b2c/login, CodeStep, BookingRequestModal, …)
   │  service calls — paths WITHOUT /api prefix
   ▼
b2cApiClient (lib/b2c/api/client.ts) — mounts on same-origin /api/*
   │  Accept-Language auto (mk_dir), {data,message} unwrap
   ▼
Next.js route handler app/api/[...path]/route.ts
   │  allowlist gate (404/405) · whitelisted headers only · verbatim body
   ▼
forwardB2cRequest (lib/b2c/api/forward.ts) — server-side
   │  30 s timeout · 502/504 on backend failure · no auth logic
   ▼
Maarkbh.B2C.API  (B2C_BACKEND_URL, e.g. http://139.59.140.232:81)
```

Documented call sequence (Week 1+2 guide §1):

- **Login:** `GET /api/auth/otp/channels` → `POST /api/auth/otp/send` `{ mobile }`
  → `POST /api/auth/otp/verify` `{ mobile, code }` → `GET /api/me` (Bearer).
  `otp/send` fails `B2C.NotRegistered` for unknown mobiles → switch to register.
- **Register:** optional `POST /api/auth/register/license` (multipart `file`,
  → `licenseAttachmentId`) → `POST /api/auth/register` (draft + OTP send) →
  `POST /api/auth/otp/verify` (creates the account) → `GET /api/me`.
- **Keep-alive:** `POST /api/auth/refresh` `{ refreshToken }` (no Bearer).
- **Profile:** `GET /api/me`; `PUT /api/me` only when `isProfileComplete` is false.

Hard rules from the guide:

1. `otp/send` **never creates an account**; `otp/verify` never creates one on
   the login path.
2. **No `channel` property** on `otp/send` or `register` — the backend picks
   the dispatch channel from the cached admin settings.
3. `channels` is fetched for UI labels, not submitted back.
4. Error contract: `{ error, code }`, branch on `code` (`B2C.NotRegistered`,
   `B2C.MobileAlreadyRegistered`, `B2C.OtpLocked`, `B2C.OtpDailyLimit`,
   `B2C.OtpChannelDisabled`, `B2C.WhatsAppNotConfigured`,
   `B2C.LicenseAttachmentInvalid`, `B2C.InvalidRefreshToken`,
   `B2C.RateLimited` on 429); 422 carries ASP.NET field errors.
5. Enums serialize as **strings** (`identityType`: `National | Residence |
   Visitor | Gulf`; `placeType`: `City | Governorate | Region | Country`).

All auth endpoints are already in the server-side allowlist
(`lib/b2c/api/allowed-routes.ts` lines 19–27): `/api/auth/otp/channels`,
`/otp/send`, `/otp/verify`, `/auth/register`, `/auth/register/license`,
`/auth/refresh`, `/api/me`.

## 8. Relevant files

### This repo (B2C)

| File | Role |
|---|---|
| `lib/b2c/api/client.ts` | `b2cApiClient` — the only place services issue HTTP; same-origin `/api` mount |
| `lib/b2c/api/forward.ts` | Server-side forwarder: allowlist gate, header whitelist (incl. `authorization`), verbatim relay |
| `lib/b2c/api/allowed-routes.ts` | `B2C_ALLOWED_ROUTES` — every documented B2C endpoint incl. all auth routes |
| `lib/b2c/api/env.ts` | `B2C_BACKEND_URL` resolution (server-only, lazy, validated) |
| `lib/b2c/api/errors.ts` | `ApiError` family; `ApiHttpError` keeps backend `code` + 422 `fieldErrors`; **401 has no special handling** |
| `lib/b2c/api/README.md` | Transport conventions + the "auth lands in a later phase" note |
| `app/api/[...path]/route.ts` | Catch-all → `forwardB2cRequest` |
| `app/api/health/route.ts` | `/api/health` → backend root `/health` |
| `lib/b2c/otp.ts` | **Mock** OTP provider (4-digit code, 5 min validity, 3 resends, 15 min lock) — the seam where the real send/verify plugs in |
| `lib/b2c/session.ts` | **Mock** customer session in `localStorage` (`mk-b2c-customer`); `mobileTaken`, `DEMO_ACCOUNT`; **no tokens** |
| `lib/b2c/customer.ts` | `CustomerForm` schema + `validateCustomer`; `normalizeMobile` → 9-digit `5XXXXXXXX`; `CustomerType` `saudi|resident|gcc|visitor` |
| `lib/b2c/locations.ts` | First **real** backend integration (`POST /api/locations/suggest`) |
| `lib/b2c/services.ts` | Service-boundary facade: `authService`, `otpService`, `locationsService`, … |
| `app/b2c/login/page.tsx` | Sign-in / register flow: mobile → code → details |
| `components/b2c/CodeStep.tsx` | Shared "enter the code" step (login, booking modal, phone change, inline sign-in); **WhatsApp copy is hardcoded** |
| `components/b2c/AuthSheet.tsx`, `InlineSignIn.tsx`, `BookingRequestModal.tsx`, `AccountSettings.tsx` | Other surfaces embedding `CodeStep` / sign-in |
| `contexts/AdminContext.tsx` | Vestigial admin context — B2C pages only use `dir` (→ `ar`) and dark toggle; also feeds `mk_dir` used for `Accept-Language` |
| `docs/api/b2c-week1-week2-api-guide.md` | **Primary verified contract** (auth, register, profile, locations) — prefer over Postman where they differ |
| `docs/api/b2c.postman_collection.json` / `.environment.json` | Endpoint-by-endpoint notes incl. OTP channels + TestingMode |
| `.env.example` | `B2C_BACKEND_URL` convention |

### B2B repo (read-only)

| File | Role |
|---|---|
| `lib/api-client.ts` | Browser client → same-origin `/api/*`; cookie session (`credentials: 'include'`); 401 → `/api/auth/refresh` → retry or force-logout; `Accept-Language` from `mk_dir` — the convention the B2C client mirrors |
| `app/api/_proxy.ts` | `forwardRequest` — shared route-handler forwarder to `NEXT_PUBLIC_API_URL` (Office API); the convention `lib/b2c/api/forward.ts` adapts (B2C's version adds allowlist + typed errors, and does NOT inject a token) |
| `app/api/auth/login/route.ts` | `/connect/token` passthrough → `setAuthCookies` |
| `app/api/admin/tenants/[[...path]]/route.ts` | Catch-all admin proxy pattern (Bearer from `x-mk-access-token`) — the shape a future `admin/b2c` route would follow |
| `lib/auth-cookies.ts` + `lib/session-store.ts` + `proxy.ts` | `mk_session` cookie → Redis/memory session → `x-mk-access-token` header injection |
| `contexts/AuthContext.tsx` | Office auth state; `AuthUser` claims incl. `tenant_id` (absent ⇒ Super Admin) |
| `app/superadmin/layout.tsx` | Super Admin gate: `decodedToken` must have **no** `tenant_id`/`tenantId` |
| `app/superadmin/` | Existing platform screens: `tenants` (+ per-tenant features/roles/users), `customer-warehouse`, `insurance-companies`, `vehicle-makes` |
| `lib/api-services.ts` | `adminTenantService`, `adminVehicleMakeService`, `adminInsuranceCompanyService`, `tenantSettingsService`, … — **no `admin/b2c` service exists** |
| `app/(admin)/settings/page.tsx` | Office-level tenant settings via `PUT /api/tenant/settings/system` — `otpResendLimit`/`otpLockoutMinutes`/`otpValidityMinutes`/`smsEnabled` are **office OTP scope**, not platform B2C config (see §4.1) |
| `collection.json` | "Maarkbh API" Office Postman collection — documents Auth (`/connect/token`, `/api/auth/refresh-token`), Tenant Settings, and the `/api/admin/b2c/*` groups (OTP channels, places backfill, vehicles rebuild). Gitignored in the B2B repo |
| `docs/JWT-CLAIMS-DOCUMENTATION.md` | Office JWT claims (`sub`, `name`, `full_name`, `oi_*`; `tenant_id` absent for Super Admin) |

## 9. Integration rules (binding for the auth phase)

1. **No Office API calls from B2C** — `/api/admin/*` is never added to
   `B2C_ALLOWED_ROUTES`; the allowlist is the structural guard.
2. **No `channel` field** in `otp/send` or `register` bodies.
3. **Customer JWT ≠ Office Admin JWT** — separate storage, separate host,
   never mixed. The B2B `mk_session` cookie scheme is a *reference
   implementation*, not a shared mechanism.
4. **No Super Admin UI in B2C** — OTP channel configuration is managed
   exclusively in B2B (wherever it lands there).
5. **Services only talk to `b2cApiClient`** — components never call it
   directly; DTOs live in the owning service module (`lib/b2c/*`), not in
   `lib/b2c/api/`.
6. **Contract source of truth:** `docs/api/b2c-week1-week2-api-guide.md`
   (written against the live backend checkout) > Postman collection > older
   week guides. A Postman endpoint is not proof of deployment.
7. Preserve backend error `code` verbatim to the UI — branch on `code`, not
   status or message text.
8. B2B repo stays untouched; no B2B auth/UI code is copied into B2C.

## 10. Open questions / needs backend confirmation

1. **Are `/api/admin/b2c/*` endpoints live on the deployed Office API, and
   where is the Super Admin UI for them?** Now documented in the Office API
   collection (OTP channels + places backfill + vehicles rebuild), but the
   B2B frontend still has zero implementation (no route, service, or UI) and
   `swagger.json` has no entries — deployment status and UI location are
   unverified.
2. **`CustomerChoice` dispatch + picker semantics.** Verified layers: the
   Office PUT refuses `WhatsAppOnly`/`CustomerChoice` when the **Office**
   host lacks WhatsApp credentials; the **B2C** host separately falls back
   to SMS-only under `CustomerChoice` when *it* lacks a WhatsApp provider.
   Still open: whether `allowCustomerChoice` is meant to surface a picker to
   the customer even though `send`/`register` accept no `channel` (guide:
   "UI labels only"), and whether the B2C host currently has WhatsApp
   configured.
3. **WhatsApp provider state** on the B2C host (`Integrations:WhatsApp:Provider
   =Meta`) — determines whether WhatsApp modes work at all. `CodeStep` copy
   currently hardcodes "WhatsApp" and must become channel-aware.
4. **Mobile format** for API calls: `normalizeMobile` yields `5XXXXXXXX`
   (9 digits); guide examples show `0500000001` (with leading 0); Postman env
   uses `966500000001` (country code). Confirm the canonical format —
   likely E.164 or `966…` — and who converts.
5. **Customer token storage** — undefined. Options: B2B-style server session
   + httpOnly cookie vs. client-side tokens. Guide mandates only separation
   from office sessions. Decide before implementing auth state.
6. **Mock-vs-backend OTP policy deltas** to reconcile when wiring the real
   provider: mock = 4-digit/5-min/3-resends/15-min-lock; backend = `expiresInSeconds`
   (300), 10 codes/day/mobile (`B2C.OtpDailyLimit`), `B2C.OtpLocked`, resend of
   a live code returns remaining TTL without a new dispatch, rate limits
   (`otp_send` 20/15 min/IP, `otp_verify` 10/15 min/IP).
7. **Missing module docs** referenced by the guide (`docs/modules/*`,
   `b2c-otp-channels-admin.md`, `b2c-week1/week2-frontend-api-guide.md`) are
   not in this repo — they live with the backend docs. Request copies if the
   auth phase needs them.
8. **`testingMode`** — whether the dev host (`…:81`) currently has it enabled
   (OTP `1111`, dispatch skipped). Determines whether real SMS/WhatsApp is
   testable in dev.

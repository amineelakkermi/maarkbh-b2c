# Maarkbh — working notes

Next.js 16 (Turbopack) + React 19 + TypeScript + Tailwind 4 prototype. All state
is mock: in-memory module stores + localStorage/sessionStorage. There is **no**
backend, no `app/api`, and no live `fetch` in app code (`lib/tajeer.ts` fetch
calls are commented out stubs).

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
| `models.ts` | domain-model type barrel (`@/lib/b2c/models`) |
| `services.ts` | service-boundary facade grouping the providers above |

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

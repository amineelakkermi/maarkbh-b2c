# Capture report — Maarkabh user guide

Status: **B2B captured (15 screens x desktop+mobile = 30 WebP files, all under 250 KB).** B2C is now built in the app (updated 2026-10-19) but not captured yet. Decisions from review: document the real username/password login; B2C shown as "قريباً" placeholders; PTI and Moyasar kept as text only.

## Findings that change the plan

1. **The app has no phone/OTP login.** `app/page.tsx` is username + password against mock `STAFF` in `lib/data.ts`. The guide copy (step 1, FAQ "no password", "OTP only") describes a product that does not exist here. See "Copy changes".
2. **There is no backend.** All data is client-side mock (`lib/data.ts`), so no `seed:guide` script is needed and no real PII can appear. Nothing to bypass for auth: sessions are `sessionStorage` keys (`mk_logged`, `mk_role`, `mk_username`), seeded by the capture script with the same keys `login()` writes. `storageState` can't be used because it does not persist sessionStorage.
3. **The app defaults to dark mode and ignores `prefers-color-scheme`.** Light is forced via `sessionStorage.mk_dark_mode = "false"`.
4. **B2C customer app now exists** (`app/b2c/*`, added after this report was first written): landing, search, vehicle page and listing, login/register, account, contract detail, booking requests with alternatives. Not captured yet.
5. `app/(admin)/*` is the owner panel; `app/employee/*` is the employee panel. Only `owner` (Owner role) uses `(admin)`; every other staff role lands in `/employee/today`.

## Tooling / auth / seed used

- `@playwright/test` added as devDependency; runs on **system Google Chrome** (`channel: "chrome"`), no browser download.
- Production build (`next build` + `next start -p 3100`) so no dev overlay.
- Sessions: `owner` = `abdullah.otaibi`, `employee` = `khalid.mansour` (both existing mock staff, no bypass code added to the app).
- Frozen clock: `2026-03-15T10:00+03:00`. Animations disabled. Fonts asserted loaded (400/600/700) or the test fails.
- Output: WebP q85 via `sharp`; desktop 1440x900 @2x capped at 1600w, mobile 390x844 @3x capped at 780w.

## Route map (guide step → real route)

| Step | Real route(s) | Role | Status |
|---|---|---|---|
| b2b-01 login | `/` (username + password; **no phone/OTP screens**) | none | **Captured** (pilot) |
| b2b-02 add vehicle | `/fleet` (re-exports `employee/cars`); button has no handler | owner | captured (list + details) |
| b2b-03 team | `/staff`, `/roles/new`, `/roles/[id]`, `/staff/[username]` | owner | captured |
| b2b-04 contract | `/employee/new-contract` (4 steps: customer+dates+vehicle, add-ons+handover, verification+payment, issue via Tajeer). Also `/new-contract` under (admin) | employee | captured |
| b2b-05 handover | `/employee/pickup` (also step 2 of new-contract) | employee | captured |
| b2b-06 GPS | `/fleet-map` | owner | **blocked** (no Maps key, collapsed layout) |
| b2b-07 return | `/employee/return`, `/late-returns` | employee/owner | captured |
| b2b-08 PTI | **No dedicated screen.** | — | Missing (text only) |
| b2b-09 blacklist | `/blacklist` (owner); warning on inquiry `/employee/customer/inquiry` and in new-contract | owner/employee | captured |
| b2b-10 finance | `/revenue`, `/bookings`, `/refunds`; Moyasar not referenced anywhere in `app/` | owner | captured (partial) |
| b2c-01…07 | `/b2c`, `/b2c/search`, `/b2c/cars/[id]`, `/b2c/login`, `/b2c/account`, `/b2c/contracts/[id]` | customer | **Built, not captured** (guide still shows "قريباً") |

## Captured (all light mode, mock data, desktop 1600w + mobile 780w)

| Step | Files (`screenshots/b2b/`) | Screen | Role |
|---|---|---|---|
| b2b-01 | `b2b-01-login-*` | Login (username + password) | none |
| b2b-02 | `b2b-02-fleet-list-a-*`, `b2b-02-vehicle-details-b-*` | Fleet list; vehicle details page (plate type, split Arabic plate, registration docs) | owner |
| b2b-03 | `b2b-03-team-a-*`, `b2b-03-add-employee-b-*` | Team list (Settings > Staff); "Add new employee" drawer | owner |
| b2b-04 | `b2b-04-contract-customer-vehicle-a-*`, `...-addons-handover-b-*`, `...-payment-c-*`, `...-review-issue-d-*` | The 4 wizard steps of `/employee/new-contract` | employee |
| b2b-05 | `b2b-05-handover-*` | Pickup/handover checklist + damage sketch (`/employee/pickup?id=MK-2419`) | employee |
| b2b-07 | `b2b-07-return-*` | Return with late-fee banner (`/employee/return?id=MK-2420`) | employee |
| b2b-09 | `b2b-09-blacklist-a-*`, `b2b-09-blacklist-inquiry-b-*` | Blacklist screen; network inquiry showing a blacklisted identity with warning | owner / employee |
| b2b-10 | `b2b-10-finance-a-*`, `b2b-10-contracts-dues-b-*` | Revenue dashboard; contracts list with amount per contract | owner / employee |

No real data appears: customers/staff/plates are the app's built-in fictional mocks and phones are already partially masked in the source data. The login placeholder text is the mock username `abdullah.otaibi` (a placeholder, not a value).

## Missing

- **All B2C steps (b2c-01…07):** the screens now exist but are not captured; the guide still renders "قريباً" frames and the "قيد التطوير" notice in `build.mjs`. Needs a capture pass and copy update.
- **b2b-01 OTP shot:** there is no OTP login screen.
- **b2b-02 "add vehicle form":** **resolved in app.** The "إضافة مركبة" button now opens the details page empty (`setAdding(true)` in `app/employee/cars/page.tsx`). The guide still uses the vehicle details page and the reworded step 2; it can be restored to a real "add vehicle" step and recaptured.
- **b2b-06 GPS map:** still blocked on a Google Maps key (`NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`, none in the repo): Maps shows its "for development purposes only" error. The collapsed-height issue is fixed in code (`calc(100dvh - 9rem)`). Not faked.
- **b2b-08 PTI:** no dedicated screen. Related, real UI exists: an alert "الفحص الدوري منتهي" with a "حجز فحص المركبة" action on `/employee/today`, and an expiry badge on fleet cards. Left as text per your decision; say the word if you want a shot of that alert.
- **b2b-10 "payments per contract":** closest real screens are captured (revenue, contract amounts). There is no per-contract dues/payments view.

## Copy changes (applied in `build.mjs`)

| Where | Original | Now | Why |
|---|---|---|---|
| B2B step 1 | phone + SMS OTP | username + password; owner creates accounts / resets passwords | Real login screen |
| FAQ password | "no password, OTP only" | reset by owner/authorized manager from Team & Roles | Same |
| Feature table | row "دخول برمز OTP" | row "أدوار وصلاحيات الموظفين" | OTP login doesn't exist |
| Step 2 | "إضافة مركبة … ثم احفظ" | "مراجعة بيانات المركبة" (open vehicle, review plate/docs, save) | "إضافة مركبة" button has no handler; only edit page exists |
| Fleet feature | "إضافة وتعديل المركبة … VIN، نوع الوقود، تكلفة تعبئة الوقود" | plate type/number in Arabic letters, registration docs, completeness bar, statuses | VIN, fuel type and full-fuel cost are not on the visible part of the details page in the capture; auto letter unification (أ/ا، ي/ى) is not verified in UI, so the claim was removed |
| Step 3 | "أضف رقم جوال … وحدّد صلاحياته" | Settings > Team > "إضافة موظف": name, username, mobile, ID, role, branch | Matches the drawer |
| Step 4 | "بيانات المستفيد والتأمين والمالية والسياسات" | the 4 real wizard steps | Matches `STEPS` in new-contract |
| Step 5 | "افحص حالتها ووثّق التسليم" | the real checklist items and "تأكيد التسليم" | Matches pickup screen |
| Step 7 | "أضفه إلى القائمة السوداء" | button is "الإبلاغ عن مستأجر" | Matches blacklist screen |
| Roles table | مدير المكتب / موظف / المدير العام للمنصة | مالك ومدير النظام / مدير فرع / موظف استقبال / محاسب | App has these 4 roles; Super Admin isn't in this repo |
| FAQ "who can add staff" | "مدير المكتب فقط" | owner or authorized manager | Login screen says so |
| B2C | unchanged text | unchanged, plus a visible "قيد التطوير" notice and "قريباً" frames | App now exists; copy and frames are stale until recaptured. OTP/Moyasar are intent, not verified |
| Finance | "الدفعات والمستحقات لكل عقد" | "الإيرادات والمبالغ لكل عقد" | No per-contract dues view exists |

Kept as text only, per your decision, and **not verifiable in the code**: Moyasar, Unifonic SMS, PTI coordination with inspection centers, GPS "real time" tracking.

## Guide build

- `node docs/user-guide/build.mjs` regenerates `index.html` from `manifest.json` (image markup is never hand-edited). Re-running `npm run guide:capture` produced byte-identical WebP files (verified by hashing all 30).
- Checked in Chrome at 1440 (light + dark) and 400px: no horizontal scroll (`scrollWidth == clientWidth`), all `<img>` have width/height/alt/`loading="lazy"`, Madani Arabic loaded.
- Font is referenced as `../../public/fonts/*.ttf` (the app's own files, not copied).
- Steps with no screenshot (GPS, PTI, and all of B2C) show a "قريباً" frame.
- Lightbox is a native `<dialog>`; Esc closes it.

## Resolved decisions (from review)

1. Login: document real username/password flow. Done.
2. B2C: keep Part 2 with "قريباً" frames. Done.
3. PTI / Moyasar: text only. Done.

## Still open

- GPS screenshot needs a Google Maps key and a look at the collapsed map layout on `/fleet-map`.
- The "إضافة مركبة" button and the add-vehicle flow don't exist yet.
- Deep links to `/employee/*` bounce to `/` on a hard refresh (auth guard runs before session restore).

## Added: five-step quick start (from your screenshot of the login carousel)

Text taken verbatim from `ONBOARDING_STEPS` in `app/page.tsx`, shown as a numbered list "خمس خطوات للبدء" at the start of the B2B step-by-step area. Not verifiable against the UI:
- **"قراءة العداد تلقائياً"**: the return screen (`/employee/return`) has a manual odometer input, so this is marketing copy for an automatic reading (telematics) the app doesn't do yet.
- **"التحكم بإغلاق المحرك عن بُعد"**: the fleet map has an engine toggle, but that map couldn't be captured (see Missing).

## Re-prioritised (per review): core = contracts, fleet, rental, office settings, pricing/policies, tracking

- New captures: `b2b-11` (Settings general + Branches) and `b2b-12` (Pricing: policies + add-on services), desktop + mobile. Total 38 WebP files.
- Guide order is now: fleet, contracts, handover/return, office settings, pricing & policies, GPS, then team, finance, PTI, and **blacklist / customer inquiry last** (short, no longer part of the step list).
- Step list is now 10 steps: login, office settings, pricing & policies, vehicle data, staff, contract, handover, tracking, return, PTI.
- "Discounts" tab of `/pricing` and "System" tab of `/settings` are not captured.

## Added: damage entry and damage list (b2b-07 b, c)

- `b2b-07-damage-entry-b-*`: on `/employee/return?id=MK-2420`, click a spot on the car sketch and the damage-type popup opens (small scratch, deep scratch, very deep scratch, bend in body, optional note and photo).
- `b2b-07-damage-list-c-*`: three markers added (one per type); the sketch shows them and the "3 علامة ضرر غير مسجّلة في محضر التسليم" warning appears.
- The **handover** screen (`/employee/pickup`) shows the sketch read-only (`disabled`); damage entry only exists on the return screen. The guide's "قائمة تسليم / مخطط الأضرار" copy was adjusted accordingly.
- On the 390px mobile capture the popup covers most of the small sketch (real app behavior).

## Update: GPS / map screenshots captured (b2b-06 a, b, c)

- `b2b-06-fleet-map-a-*` (fleet map with markers, status tabs and legend), `b2b-06-vehicle-controls-b-*` (selected car: data + control buttons), `b2b-06-garage-map-c-*` (garage map modal, "rented" filter, selected-car card with controls).
- The map bug that blocked this earlier is fixed in the app (fleet-map layout height, MapModal body height). The GPS "missing" entry above is superseded.
- Caveats: the project has **no Google Maps API key**, so Maps draws a "For development purposes only" watermark and its own "can't load correctly" dialog (the capture script dismisses the dialog with its OK button, the watermark stays). The capture also needs internet access for tiles, and tile/label rendering can differ slightly between runs, so these six files are not byte-identical between runs like the others. Re-run `guide:capture` after a real key is added to get clean maps.

### GPS shots revised
The first GPS set (the standalone `/fleet-map` page: empty side panel, map cut off on mobile) was replaced by shots of the garage-map modal (the reference look): `b2b-06-garage-map-a-*` (filter tabs, all markers), `b2b-06-vehicle-controls-b-*` (rented car card + controls), `b2b-06-available-vehicle-c-*` (available car, "notify customer" disabled). The `/fleet-map` page is no longer used in the guide.

### GPS shots, final set (b2b-06 a to e)
- Fleet map page (`/fleet-map`): `b2b-06-fleet-map-a-*` (desktop with a car selected, mobile full map) and `b2b-06-fleet-map-controls-b-*` (overdue car with controls).
- Garage map modal: `b2b-06-garage-map-c-*`, `b2b-06-vehicle-controls-d-*`, `b2b-06-available-vehicle-e-*`.
- Mobile fixes made in the app for `/fleet-map`: hint pill no longer overlaps the filter tabs; legend wraps and sits clear of the zoom buttons; the side panel is hidden on mobile until a car is selected (map uses the full height), then takes 60% with the control buttons first; the garage-map filter tabs scroll sideways on narrow screens.

## Blacklist removed; customer inquiry re-shot (b2b-09)
- All blacklist content was removed from the guide (why-choose tile, features table row, TOC entry, the blacklist screenshot). The `/blacklist` and blacklisted-inquiry captures were deleted.
- `b2b-09-customer-inquiry-*` replaces the old inquiry shot: search "أحمد", a verified customer selected. Mobile layout of the inquiry results was cramped (phone number wrapped to four lines, status badge overlapping the ID, "add to customer list" button overflowing), so `app/employee/customer/inquiry/page.tsx` was adjusted: result rows are a grid whose status/actions drop to their own row on mobile, and the quick-look header wraps.
- The `/b2b` landing page's "Why choose Maarkbh" bento still has a "Shared blacklist" tile (not touched).

## English guide + English screenshots
- The guide now has a full English version (`docs/user-guide/en.mjs` maps every Arabic text node to English; `build.mjs` renders one layout per language). The header language toggle fades the page out/in (450ms, same as the app's login toggle) and swaps direction, content and screenshots.
- `guide:capture` now captures every shot twice: Arabic (`*.webp`) and English (`*-en.webp`, app in LTR/English, `locale: en-US`). 96 files, all under 250 KB. Manifest entries carry `lang`, `alt_en`, `caption_en`. Use `GUIDE_LANGS=en` to re-shoot only English.
- To capture the English UI without clicking through toggles, the app now remembers the language for the session: `contexts/AdminContext.tsx` reads/writes `sessionStorage.mk_dir` (same mechanism as `mk_dark_mode`), so the choice also survives navigation and refresh.
- Settings (b2b-11) and pricing (b2b-12) shots were missing from `capture.config.ts` (lost in an earlier edit); restored.
- Still Arabic-only in the English guide: nothing in the text; screenshots of the login carousel etc. follow the app's own English strings.

## Dark screenshots + Western digits + features bento
- `guide:capture` now shoots every screen in 4 variants: {ar, en} x {light, dark} (`*-dark.webp` for dark; `GUIDE_THEMES=dark` re-shoots one theme). 184 files, all under 250 KB. The guide shows the light image on the light theme and the dark image on the dark theme (both languages), following the header theme toggle and `prefers-color-scheme`.
- Arabic shots use `locale: ar-SA-u-nu-latn` so numbers render as 0-9 (as in English). Three app spots hard-coded `"ar-SA"` (new-booking total, new-contract dates, fleet-map log time); they now use `"ar-SA-u-nu-latn"` too.
- "Key features" is now a bento grid (same tile surfaces as the why-choose section) instead of a table.

## Screenshot size optimization
- Output width lowered to desktop 1440 / mobile 600 (was 1600 / 780) and WebP quality 85 -> 75 with effort 6 (`WEBP` in `capture.config.ts`, used by `capture.spec.ts`). The 184 screenshots went from 13.6 MB to 7.0 MB per copy (docs and public), about 51% smaller; text stays crisp.
- `node docs/user-guide/optimize.mjs` re-encodes existing files with the current settings and updates `manifest.json` without a new capture (files re-encoded once from the previous WebP, so a fresh `guide:capture` gives slightly better quality at the same size).

## Design-system compliance of the guide
- Styles moved to `docs/user-guide/guide.css`. Palette, type scale, spacing, radius, shadow and motion tokens are **extracted from `app/globals.css` at build time** (`tokensFromGlobals` in `build.mjs`), so nothing is copied by hand and light/dark stay in sync with the app.
- The stylesheet has no hex/rgba colors and no raw px sizes: type uses `--fs-*`/`--lh-*`/`--fw-*`, spacing uses `--space-*`, borders `--stroke`, radii `--radius-*`, colors `--*` semantic tokens (alpha tints via `color-mix` with named `--alpha-*` tokens). The few guide-only values (control sizes, container widths, alphas, durations) are defined once as tokens in the `:root` block of `guide.css`.
- The only literal lengths left are the media-query breakpoints (Tailwind's 640 / 1024, which CSS variables can't express) and the print `@page` size. The layout collapse moved from 860px to the app's `lg` (1024px).
- JS reads durations/offsets from the tokens (`--dur-slow`, `--dur-lang`, scroll padding) instead of literals.
- Dead CSS (table, unused button/card variants) removed.


## Update 2026-10-19

- B2C app is built; guide B2C section is stale (see Missing).
- Fleet "add vehicle" now works; fleet-map height fixed (key still missing).
- B2C login/register success screen no longer says account pages are "coming soon"; it links to `/b2c/account`.
- Still not in the app: PTI screen, per-contract payments view, OTP login. `lib/tajeer.ts` has 12 `Not implemented` stubs (UI only, no real Tajeer issuance).

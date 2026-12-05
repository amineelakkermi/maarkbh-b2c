# B2C Week 1 + Week 2 — Step-by-step FE API guide

**Audience:** Next.js B2C app (`Maarkbh-frontend\maarkbh` `app/b2c`).  
**Scope:** APIs **as implemented** today on `Maarkbh.B2C.API` (auth, register, profile, locations). Not Week 3 vehicle search.  
**Verified against:** checkout `C:\D Drive\Work\HandelError\TFS\Maarkbh` controllers/DTOs (prefer this over older week guides if they still show a client `channel` on OTP/register).

**Module deep-dives:** [../modules/README.md](../modules/README.md).

---

## 0. Shared setup (do this once)

| Item | Value |
| --- | --- |
| Host | `Maarkbh.B2C.API` — **not** office `Maarkbh.API` |
| Local base | `https://localhost:7004` |
| Paths | `/api/...` (controllers sit under `api/`; **no** `/api/b2c` segment) |
| Envelope | `{ "data": …, "message": "…" }` |
| Language | `Accept-Language: ar` \| `en` |
| Errors | Body `{ "error": "…", "code": "B2C.…" }` (or 422 validation). Branch on **`code`** when present |
| Tokens | Store customer JWT separately from any office admin session |

**Health (optional first call):** `GET /health` — no auth.

**Enums** serialize as **strings** on this host (`JsonStringEnumConverter`).

---

## 1. Dependency map (what must succeed before what)

```text
[A] GET /api/auth/otp/channels
      │  (optional but recommended before login/register UI)
      ▼
┌─────┴──────────────────────────────────────────────┐
│ REGISTER (new mobile)                              │  LOGIN (existing only)
│  [B] optional POST /api/auth/register/license      │
│       → licenseAttachmentId                        │
│  [C] POST /api/auth/register  (needs B if used)    │
│       → draft + OTP sent                           │
│  [D] POST /api/auth/otp/verify                     │
│       → tokens; usually isProfileComplete=true     │
└────────────────────┬───────────────────────────────┘
                     │
      LOGIN path:    │
      [E] POST /api/auth/otp/send   ← fails B2C.NotRegistered if no account
      [D] POST /api/auth/otp/verify ← never creates account
                     │
                     ▼
[F] GET /api/me          ← requires Bearer from [D]
[G] PUT /api/me          ← only if profile incomplete (rare after register verify)
[H] POST /api/auth/refresh ← when access expired; body refreshToken (no Bearer)

LOCATIONS (Week 2) — independent of auth
[I] POST /api/locations/suggest   ← anonymous; needs office-pinned branches in Master
     Country pick → second suggest with parentPlaceId
     → store placeId + placeType for Week 3 search
```

**Hard rules**

1. **Login never creates an account.** `POST /auth/otp/send` → `B2C.NotRegistered` → open Register.  
2. **Register OTP verify** creates the account (and warehouse link). Do not call `PUT /me` unless `isProfileComplete` is false.  
3. **OTP channel is server-chosen.** Do **not** send `channel` on register or send (live DTOs are mobile-only). Use `GET /auth/otp/channels` for UI labels only.  
4. **Locations** do not need a token. Empty list means no published/pinned offices yet — not an auth bug.  
5. **License upload before register** if the form has a photo: register’s `licenseAttachmentId` must come from a successful `[B]`.

---

## 2. Flow A — First-time register


### Step A — Optional license image

`POST /api/auth/register/license`  
`multipart/form-data` field name: **`file`** (image). Max ~5 MB.

Success `data`:

```json
{ "licenseAttachmentId": 123, "contentType": "image/jpeg", "sizeBytes": 102400 }
```

Keep `licenseAttachmentId` for the register body. Expired/consumed id → `B2C.LicenseAttachmentInvalid` on register.

### Step A2 — Register (creates draft + sends OTP)

`POST /api/auth/register`

```json
{
  "mobile": "0500000001",
  "identityType": "National",
  "idNumber": "1000000001",
  "firstName": "أحمد",
  "lastName": "العلي",
  "fullNameEn": null,
  "birthDate": "1995-03-15",
  "hijriBirthDate": null,
  "email": null,
  "nationalityName": null,
  "passportNumber": null,
  "identityExpiryDate": null,
  "licenseExpiryDate": "2029-05-18",
  "licenseNumber": null,
  "licenseAttachmentId": null
}
```

| Live field | Notes |
| --- | --- |
| `identityType` | `National` \| `Residence` \| `Visitor` \| `Gulf` |
| `firstName` / `lastName` | Required (not a single `fullNameAr` on register) |
| `licenseExpiryDate` | Required |
| `email` | Required for non-`National` (validator) |
| **no `channel`** | Server picks OTP channel |

Success: `{ "data": { "expiresInSeconds": 300 }, "message": "…" }`. OTP is **never** in the response.

Typical errors: `B2C.MobileAlreadyRegistered` → Sign In; `B2C.MobileInvalid`; `B2C.LicenseAttachmentInvalid`; `B2C.WhatsAppNotConfigured`; `B2C.OtpLocked` / `B2C.OtpDailyLimit` / `B2C.OtpSendFailed`; **422**; **429**.

Details: [b2c-register.md](../modules/b2c-register.md).

### Step A3 — Verify OTP

`POST /api/auth/otp/verify`

```json
{ "mobile": "0500000001", "code": "1234" }
```

TestingMode (Super Admin): code **`1111`**, SMS/WhatsApp skipped.

Success `data` (`B2CAuthTokensDto`):

```json
{
  "accessToken": "…",
  "refreshToken": "…",
  "accessExpiresAt": "…",
  "refreshExpiresAt": "…",
  "isProfileComplete": true,
  "accountId": 1
}
```

Persist tokens. If `isProfileComplete === true`, **skip** profile completion form; call `GET /api/me` as source of truth (warehouse may already have names).

---

## 3. Flow B — Returning login

1. `POST /api/auth/otp/send` `{ "mobile": "0500000001" }` — **no channel field**.  
   - `B2C.NotRegistered` → Flow A.  
   - Success → show OTP; `expiresInSeconds` (resend while code still open returns remaining TTL without new SMS if still valid).  
2. `POST /api/auth/otp/verify` → same token shape as register.  
3. `GET /api/me` with `Authorization: Bearer {accessToken}`.

---

## 4. Flow C — Session keep-alive

When access JWT expires:

`POST /api/auth/refresh` `{ "refreshToken": "…" }` (no Bearer).

Replace stored access/refresh. Failure → full login again (`B2C.InvalidRefreshToken`).

---

## 5. Flow D — Profile

| Call | When |
| --- | --- |
| `GET /api/me` | After login/register verify; cold start with stored token |
| `PUT /api/me` | Only if `isProfileComplete` is false |

`PUT` body uses `fullNameAr` (not first/last). Completing identity links/creates warehouse customer once.

Unauthorized → clear tokens, go to login.

Module: [b2c-auth.md](../modules/b2c-auth.md) (profile section).

---

## 6. Flow E — Location suggest (Week 2)

Independent of login. Requires offices to have **pinned branches** synced to Master (backend Week 2).

### Typeahead

`POST /api/locations/suggest`

```json
{
  "q": "رياض",
  "limit": 10,
  "parentPlaceId": null,
  "placeTypes": null
}
```

### After user picks a Country

```json
{
  "q": null,
  "limit": 20,
  "parentPlaceId": 1,
  "placeTypes": ["City"]
}
```

(`parentPlaceId` alone is valid; `q` optional when parent set.)

### Item shape

```json
{
  "placeId": 10,
  "placeType": "City",
  "nameAr": "الرياض",
  "nameEn": "Riyadh",
  "parentCountryPlaceId": 1
}
```

**Place_Type** values: `City` \| `Governorate` \| `Region` \| `Country`.  
JSON: `placeType` / filter `placeTypes`. Do not use `kind`.

Store `placeId` + `placeType` + display name for Week 3 vehicle search. Do **not** call Google Places Autocomplete for this list.

Module: [b2c-locations.md](../modules/b2c-locations.md).

---

## 7. Rate limits (live policies)

| Policy | Typical routes | Limit (approx.) |
| --- | --- | --- |
| `otp_send` | register, license, otp/send | 20 / 15 min / IP |
| `otp_verify` | otp/verify | 10 / 15 min / IP |
| `auth_refresh` | refresh | 30 / 15 min / IP |
| `me` | GET/PUT me | 120 / 15 min |
| `locations_suggest` | locations/suggest | 60 / 1 min / IP |

**429** body includes `code`: `B2C.RateLimited`.

---

## 8. Screen checklist

| Screen | Calls (order) |
| --- | --- |
| Login | channels → otp/send → otp/verify → me |
| Create account | channels → (license) → register → otp/verify → me |
| Account / profile | me (Bearer); put me if incomplete |
| Home / search location | locations/suggest (± parentPlaceId) |
| Token expiry mid-session | refresh → retry; else login |

---

## 9. Related docs

| Doc | Role |
| --- | --- |
| [../modules/README.md](../modules/README.md) | Per-module API detail |
| [../b2c-week1-frontend-api-guide.md](../b2c-week1-frontend-api-guide.md) | Week 1 dump (may lag on `channel`) |
| [../b2c-week2-frontend-api-guide.md](../b2c-week2-frontend-api-guide.md) | Week 2 locations detail |
| [../b2c-otp-channels-admin.md](../modules/b2c-otp-channels-admin.md) | Super Admin office host |
| Checkout Postman | `postman/b2c.postman_collection.json` |

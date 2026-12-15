# Maarkbh B2C — Full frontend API guide (Weeks 1–4)

**Audience:** Next.js B2C (`app/b2c`) + office employee (`app/employee/requests`).  
**Purpose:** One master integration map — page-by-page UI flow, every live path, request/response shapes.  
**Sources consolidated:** week1–week2, account-edit, week3, listing-settings, listing-search enhancements, car-offices-detail (plan), week4, week4-SignalR, week4 backend/system design. Prefer **this guide + live controllers** if older dumps still show `/api/b2c/...` on customer vehicle/office routes.

---

## Table of contents

1. [Overview](#1-overview)
2. [Feature map by week](#2-feature-map-by-week)
3. [Customer UI flow (screen by screen)](#3-customer-ui-flow-screen-by-screen)
4. [Office UI flow (طلبات المنصة)](#4-office-ui-flow-طلبات-المنصة)
5. [SignalR](#5-signalr)
6. [Out of scope / not ready](#6-out-of-scope--not-ready)
7. [FE integration checklist](#7-fe-integration-checklist)
8. [Related docs](#8-related-docs)

---

## 1. Overview

### Hosts

| App | Host | Local sample | Auth |
| --- | --- | --- | --- |
| Customer B2C | **`Maarkbh.B2C.API`** | `https://localhost:7004` | Customer JWT (`Authorization: Bearer …`) |
| Office / employee | **`Maarkbh.API`** | (office API port) | Staff JWT + permissions |

Store customer tokens **separately** from any office admin session.

### Path rules (locked)

| Rule | Detail |
| --- | --- |
| Customer paths | `/api/...` — **no** `/api/b2c` prefix |
| Live vehicles / offices | `POST /api/vehicles/search`, `GET /api/vehicles/{tenantId}/{vehicleId}`, `GET /api/offices/{tenantId}/{branchId}/vehicles`, `POST /api/offices/search` |
| Customer booking | `/api/requests…` (not `/api/b2c/requests`) |
| Office booking inbox | `/api/b2c-requests…` on **office** host (name is intentional; not a customer `/api/b2c` prefix) |
| Stale docs | Any `GET /api/b2c/vehicles/...` or `GET /api/b2c/offices/...` → use non-prefixed paths above |

### Shared HTTP conventions (B2C host)

| Item | Value |
| --- | --- |
| Success envelope | `{ "data": …, "message": "…" }` (often `message: null`) |
| Errors | `{ "error": "…", "code": "B2C.…" }` — branch on **`code`** when present; 422 validation |
| Language | `Accept-Language: ar` \| `en` |
| JSON | camelCase; B2C enums often **strings** (`JsonStringEnumConverter`) |
| Photos | `photoUrls` are **relative** — prefix with B2C host |
| Health | `GET /health` — no auth |

**Office vehicle admin** (`GET/POST /api/vehicles` on office host) is **not** wrapped in `{ data }` (create → `{ "id" }`; update → **204**). Office vehicle enums are often **numbers**.

### Poll vs SignalR (Week 4)

| Mechanism | Role |
| --- | --- |
| **REST** | Source of truth |
| **SignalR** | Acceleration nudge only (`bookingUpdated`) |
| **Poll** | Required while wait modal / office waiting tab is open (dual-host: push on one host does **not** reach the other) |

Timing constants (align FE mock): offer **60s**, proposal **120s**, payment hold **20 min** (pay UI = Week 5).

---

## 2. Feature map by week

| Week / slice | What FE uses | Host |
| --- | --- | --- |
| **1** Auth / register / me | OTP channels, register (+ license), login OTP, verify, refresh, `GET/PUT /me` | B2C |
| **1.5** OTP channels | `GET /api/auth/otp/channels` (UI labels); server picks channel — **no** `channel` on send/register | B2C (+ Super Admin on office for channel config) |
| **2** Locations | `POST /api/locations/suggest` (anonymous) | B2C |
| **3** Search / detail / office cars | `POST /api/vehicles/search`, `GET /api/vehicles/{t}/{v}`, `GET /api/offices/{t}/{b}/vehicles` | B2C |
| **Listing settings** | Admin `b2cListing` on office `POST /api/vehicles`; search filters + card chips | Office + B2C |
| **Listing search enhancements** | Child seat/GPS filters, offices picker, favorites, `billedDays` / `tripTotalFrom`, `sort=recommended` | B2C (+ office `b2cListing`) |
| **Account edit** | Save profile, change-mobile OTP, delete account | B2C |
| **4** Booking requests | Customer `POST/GET /api/requests*`; office `GET/POST /api/b2c-requests*`; SignalR hubs | B2C + Office |
| **Planned** Model → offices | `POST /api/vehicles/model-offices` + enriched detail | **Not live** |
| **5** Pay | Moyasar / hold release / contract create | **Not this guide** |
| **6** My contracts / debts | — | **Not this guide** |

---

## 3. Customer UI flow (screen by screen)

Order matches the product path: auth → location → search → (optional offices) → detail → send request → wait / approved.

UI screenshots (Week 4): `media/b2c-week4-ui-01-search.png` → `02-model-offices` → `03–05 detail` → `06-active-contract` → `07-waiting` → `08-approved-pay`.

### 3.1 Login — تسجيل الدخول

| | |
| --- | --- |
| **Route (typical)** | `app/b2c` login |
| **Auth** | None until verify |

| Step | Method + path | Body / notes |
| --- | --- | --- |
| 0 (optional) | `GET /api/auth/otp/channels` | UI labels only |
| 1 | `POST /api/auth/otp/send` | `{ "mobile": "0500000001" }` — **no `channel`** |
| 2 | `POST /api/auth/otp/verify` | `{ "mobile": "…", "code": "1234" }` |
| 3 | `GET /api/me` | Bearer from verify |

**Send success `data`:** `{ "expiresInSeconds": 300 }` (OTP never in response).  
**Verify success `data`:**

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

| Error `code` | FE |
| --- | --- |
| `B2C.NotRegistered` | Open Create account |
| `B2C.OtpLocked` / `OtpDailyLimit` / `OtpSendFailed` | Show message / retry later |
| `B2C.WhatsAppNotConfigured` | Channel misconfigured |
| **429** `B2C.RateLimited` | Back off |

TestingMode (Super Admin): code **`1111`**.

---

### 3.2 Create account — إنشاء حساب

| Step | Method + path | Notes |
| --- | --- | --- |
| 0 | `GET /api/auth/otp/channels` | Optional |
| 1 | `POST /api/auth/register/license` | multipart field **`file`**; ≤ ~5 MB |
| 2 | `POST /api/auth/register` | Creates draft + sends OTP |
| 3 | `POST /api/auth/otp/verify` | Creates account; returns tokens |
| 4 | `GET /api/me` | Source of truth |

**License success:**

```json
{ "licenseAttachmentId": 123, "contentType": "image/jpeg", "sizeBytes": 102400 }
```

**Register body (sample):**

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

| Field | Notes |
| --- | --- |
| `identityType` | `National` \| `Residence` \| `Visitor` \| `Gulf` |
| `firstName` / `lastName` | Required (not single `fullNameAr` on register) |
| `licenseExpiryDate` | Required |
| `email` | Required for non-`National` |
| **no `channel`** | Server picks OTP channel |

**Hard rules:** Login never creates an account. Register verify usually sets `isProfileComplete=true` — skip profile form unless false. Do not send client `channel` on register/send.

Typical errors: `B2C.MobileAlreadyRegistered` → Sign In; `B2C.MobileInvalid`; `B2C.LicenseAttachmentInvalid`; OTP lock/limit; **422**; **429**.

---

### 3.3 Session keep-alive

`POST /api/auth/refresh` — **no Bearer**; body `{ "refreshToken": "…" }`.  
Replace tokens. Failure `B2C.InvalidRefreshToken` → full login.

---

### 3.4 Account / profile — حسابي (load + Save Changes)

| Route | `app/b2c/account` (+ `CustomerDataFields`, `AccountSettings`) |
| Auth | Bearer on every call |

| Call | When |
| --- | --- |
| `GET /api/me` | Cold start / after login |
| `POST /api/me/license` | New license photo (multipart `file`) — **not** anonymous register license |
| `PUT /api/me` | Save Changes |

**GET `data` (sample):**

```json
{
  "accountId": 42,
  "mobileE164": "966544444444",
  "displayName": "kkk sss",
  "isProfileComplete": true,
  "warehouseCustomerId": 1001,
  "identityType": "National",
  "idNumber": "1234567891",
  "firstName": "kkk",
  "lastName": "sss",
  "fullNameAr": "kkk sss",
  "fullNameEn": null,
  "email": null,
  "address": null,
  "birthDate": "1981-12-02",
  "hijriBirthDate": "14021205",
  "licenseNumber": null,
  "licenseExpiryDate": "2027-02-25",
  "identityExpiryDate": null,
  "passportNumber": null,
  "nationalityName": null,
  "licenseAttachmentId": null,
  "isNetworkBlacklisted": false
}
```

**PUT body (prefer first/last):**

```json
{
  "identityType": "National",
  "idNumber": "1234567891",
  "firstName": "kkk",
  "lastName": "sss",
  "fullNameAr": null,
  "fullNameEn": null,
  "displayName": "kkk sss",
  "email": null,
  "address": null,
  "birthDate": "1981-12-02",
  "isHijriBirthDate": true,
  "hijriBirthDate": "14021205",
  "passportNumber": null,
  "licenseNumber": null,
  "licenseExpiryDate": "2027-02-25",
  "licenseIssuePlace": null,
  "identityExpiryDate": null,
  "nationalityName": null,
  "licenseAttachmentId": 99
}
```

Success: same shape as GET. Mobile is **not** updated here.

Incomplete profile (rare after register): `PUT /api/me` until `isProfileComplete` is true (older flow used `fullNameAr`).

---

### 3.5 Change mobile — تغيير الجوال (`ChangePhoneModal`)

Purpose-scoped OTP — **do not** use `POST /api/auth/otp/send|verify`.

| Step | Call | Body |
| --- | --- | --- |
| 1a | `POST /api/me/mobile/otp/send-current` | `{}` |
| 1b | `POST /api/me/mobile/otp/verify-current` | `{ "code": "1111" }` → `mobileChangeTicket` |
| 2 | `POST /api/me/mobile/otp/send-new` | `{ "mobileChangeTicket", "newMobile" }` |
| 3 | `POST /api/me/mobile/otp/verify-new` | ticket + `newMobile` + `code` → **new tokens** |

**Send response `data`:** `{ "expiresInSeconds", "resendsRemaining", "maskedMobile", "channel": "WhatsApp" }`  
**Verify-current `data`:** `{ "mobileChangeTicket", "ticketExpiresInSeconds": 900 }`  
**Verify-new `data`:** `{ "mobileE164", "accessToken", "refreshToken", "accessExpiresAt", "refreshExpiresAt", "accountId" }`

Replace session tokens + mobile; other sessions signed out. Errors: `B2C.MobileInvalid`, `MobileUnchanged`, `MobileAlreadyUsed`, `MobileChangeTicketInvalid`, OTP codes.

---

### 3.6 Delete account

`DELETE /api/me` — no body. Success `{ "data": { "deleted": true } }`.

| `code` | Meaning |
| --- | --- |
| `B2C.AccountDeleteBlocked.InProgressContract` | B2C `Paid`/`Active` or warehouse open contracts |
| `B2C.AccountDeleteBlocked.OpenDebt` | Outstanding debt |

On success: clear tokens → home.

---

### 3.7 Home / location pick — اختيار الموقع (Week 2)

| Route | Search bar / home |
| Auth | Anonymous |
| API | `POST /api/locations/suggest` |

**Typeahead:**

```json
{ "q": "رياض", "limit": 10, "parentPlaceId": null, "placeTypes": null }
```

**After Country pick:**

```json
{ "q": null, "limit": 20, "parentPlaceId": 1, "placeTypes": ["City"] }
```

**Item:**

```json
{
  "placeId": 10,
  "placeType": "City",
  "nameAr": "الرياض",
  "nameEn": "Riyadh",
  "parentCountryPlaceId": 1
}
```

`placeType`: `City` \| `Governorate` \| `Region` \| `Country`. Store `placeId` + `placeType` for search. Empty list = no pinned offices yet — not an auth bug. Do **not** use Google Places for this list.

---

### 3.8 Search results — نتائج البحث / البحث عن سيارة

| AR / EN | بحث / Search listing |
| --- | --- |
| **Screenshot** | `media/b2c-week4-ui-01-search.png` · also `media/b2c-vehicle-listing-search-ui.png` |
| **Route** | `/b2c/search?...` |
| **Auth** | Anonymous |
| **API** | `POST /api/vehicles/search` |

**Before search:** place (`placeId`+`placeType`) **or** `lat`/`lng`; `pickupAt` / `returnAt` ISO with offset (e.g. `2026-12-01T10:00:00+03:00`).

**Full request (active contract — listing + enhancements):**

```json
{
  "placeId": 10,
  "placeType": "City",
  "lat": null,
  "lng": null,
  "returnPlaceId": null,
  "pickupAt": "2026-12-03T10:00:00+03:00",
  "returnAt": "2026-12-04T10:00:00+03:00",
  "minDailyRate": 90,
  "maxDailyRate": 1200,
  "transmission": "Automatic",
  "seats": null,
  "category": "Economy",
  "bodyType": null,
  "minYear": 2024,
  "maxYear": 2025,
  "requiresDelivery": false,
  "requiresUnlimitedKm": true,
  "requiresExtraInsurance": true,
  "requiresOtherBranchDropOff": false,
  "requiresInterCityDropOff": false,
  "requiresChildSeat": true,
  "requiresGps": true,
  "tenantIds": null,
  "branchIds": [5, 12],
  "sort": "recommended",
  "pageNumber": 1,
  "pageSize": 20
}
```

| UI control | Body field |
| --- | --- |
| Year from/to | `minYear` / `maxYear` |
| Home delivery | `requiresDelivery` |
| Unlimited km | `requiresUnlimitedKm` |
| Comprehensive (extra) insurance | `requiresExtraInsurance` |
| Return other branch / city | `requiresOtherBranchDropOff` / `requiresInterCityDropOff` (+ `returnPlaceId`) |
| Child seat / GPS | `requiresChildSeat` / `requiresGps` |
| Office dropdowns | `tenantIds` / `branchIds` (max 50) after offices search |
| Price slider | `minDailyRate` / `maxDailyRate` |
| Sort recommended / low / high | `recommended` \| `priceAsc` \| `priceDesc` |
| Category pills | See map below — **not** lowercase FE slugs as-is |
| Auto-accept | **Do not** send as filter; badge only on response |

**Category map**

| FE pill | Send |
| --- | --- |
| economy | `"category": "Economy"` |
| suv | `"category": "Suv"` |
| luxury | `"category": "Luxury"` |
| sedan | `"bodyType": "Sedan"` |

**Insurance map:** `any` → omit; `basic` → `requiresExtraInsurance: false` or omit; `comprehensive` → `true` (add-on filter, not policy catalog).  
**Transmission:** FE `automatic` → API `"Automatic"`.  
**Sort `recommended`:** → nearest if origin coords else `priceAsc`.

**Response `data` (group item sample):**

```json
{
  "items": [
    {
      "makeCode": "TOYOTA",
      "modelCode": "CAMRY",
      "nameAr": "كامري",
      "nameEn": "Camry",
      "makeNameAr": "تويوتا",
      "makeNameEn": "Toyota",
      "year": 2024,
      "category": "Economy",
      "bodyType": "Sedan",
      "seats": 5,
      "transmission": "Automatic",
      "dailyKilometerLimit": 300,
      "condition": null,
      "photoUrls": ["/api/vehicles/1/99/photos/11"],
      "dailyRateFrom": 450.0,
      "currency": "SAR",
      "billedDays": 1,
      "tripTotalFrom": 515.0,
      "branchCount": 3,
      "distanceKm": 4.2,
      "sampleTenantId": 1,
      "sampleVehicleId": 99,
      "sampleBranchId": 5,
      "offersDelivery": true,
      "offersUnlimitedKm": true,
      "offersExtraInsurance": true,
      "allowsOtherBranchDropOff": true,
      "allowsInterCityDropOff": true,
      "autoAcceptRequests": false,
      "unlimitedKmFee": 40,
      "extraInsuranceFee": 25,
      "otherBranchDropOffFee": 30,
      "offersChildSeat": true,
      "offersGps": true
    }
  ],
  "totalCount": 9,
  "page": 1,
  "pageSize": 20,
  "totalPages": 1,
  "hasPreviousPage": false,
  "hasNextPage": false
}
```

| Bind | From |
| --- | --- |
| “N cars in city” | `totalCount` (not page length) |
| Starts from | `dailyRateFrom` + `currency` |
| Trip total / days | **`tripTotalFrom` / `billedDays`** (prefer over local math) |
| Instant badge | `autoAcceptRequests` |
| “New” badge | FE heuristic `year >= currentYear` |
| “Most requested” | **Not on API** — omit |
| Deep link | `sampleTenantId` / `sampleVehicleId` / `sampleBranchId` + keep `makeCode`/`modelCode` for offices page |

`billedDays` = `max(1, ceil(hours/24))`. `tripTotalFrom` = rate × days + selected fee filters (unlimited/extra × days; other-branch once; inter-city once when applicable).

Errors: **422** bad place/dates; **429** rate limit. Empty `items` = empty state, not error.

---

### 3.9 Offices picker (sidebar) — مكاتب في المنطقة

| Auth | Anonymous |
| API | `POST /api/offices/search` |

```json
{
  "placeId": 10,
  "placeType": "City",
  "lat": null,
  "lng": null,
  "pageNumber": 1,
  "pageSize": 50
}
```

```json
{
  "data": {
    "items": [
      {
        "tenantId": 1,
        "branchId": 5,
        "nameAr": "نجد — العليا",
        "nameEn": "Najd — Olaya",
        "cityPlaceId": 10,
        "lat": 24.69,
        "lng": 46.68,
        "distanceKm": 2.1
      }
    ],
    "totalCount": 1,
    "page": 1,
    "pageSize": 50,
    "totalPages": 1,
    "hasPreviousPage": false,
    "hasNextPage": false
  },
  "message": null
}
```

Wire selected ids → `tenantIds` / `branchIds` on vehicle search.

---

### 3.10 Model → offices list — مكاتب تعرض هذا الموديل

| AR / EN | مكاتب السيارة / Offices for model |
| --- | --- |
| **Screenshot** | `media/b2c-week4-ui-02-model-offices.png` |
| **Route example** | `/b2c/cars/toyota-camry/offices?city=…&pickup=…` |
| **Status** | **`POST /api/vehicles/model-offices` — proposed / not implemented** |

**Until live:** keep FE mocks shaped like the [car-offices guide](b2c-car-offices-detail-api-guide.md); or deep-link from search with `sampleTenantId`/`sampleVehicleId` straight to detail. Slug in URL is cosmetic — persist `makeCode`/`modelCode` + trip dates.

---

### 3.11 Vehicle detail — تفاصيل المركبة / حجز المركبة

| Screenshots | `media/b2c-week4-ui-03-vehicle-detail.png`, `04-detail-services`, `05-detail-policies-similar` |
| --- | --- |
| **Route example** | `/b2c/cars/.../...` |
| **Auth** | Anonymous (favorites need Bearer) |
| **Live API** | `GET /api/vehicles/{tenantId}/{vehicleId}?pickupAt=&returnAt=` |

**Live response `data` (current contract):**

```json
{
  "tenantId": 1,
  "vehicleId": 99,
  "branchId": 5,
  "makeCode": "TOYOTA",
  "modelCode": "CAMRY",
  "nameAr": "كامري",
  "nameEn": "Camry",
  "makeNameAr": "تويوتا",
  "makeNameEn": "Toyota",
  "year": 2024,
  "color": "White",
  "category": "Sedan",
  "seats": 5,
  "transmission": "Automatic",
  "dailyKilometerLimit": 300,
  "condition": null,
  "photoUrls": ["/api/vehicles/1/99/photos/11"],
  "dailyRate": 360.0,
  "currency": "SAR",
  "billedDays": 1,
  "tripTotalFrom": 515.0,
  "fleetStatus": "Available",
  "distanceKm": null,
  "isAvailableForDates": true,
  "offersDelivery": true,
  "offersUnlimitedKm": true,
  "offersExtraInsurance": true,
  "allowsOtherBranchDropOff": true,
  "allowsInterCityDropOff": true,
  "autoAcceptRequests": false,
  "unlimitedKmFee": 40,
  "extraInsuranceFee": 25,
  "otherBranchDropOffFee": 30,
  "interCityFees": [{ "cityPlaceId": 10, "fee": 50 }],
  "offersChildSeat": true,
  "offersGps": true
}
```

(`billedDays` / `tripTotalFrom` null if dates omitted.)  
Photo bytes: `GET /api/vehicles/{tenantId}/{vehicleId}/photos/{fileId}`. No plate/VIN.  
**404** `B2C.VehicleNotFound`.

**Proposed enrichment** (office block, `pricing` VAT, `condition.items`, `addOns`, `policies`, `similar`) — **plan only**; see car-offices-detail guide. CTA **إرسال الطلب** uses Week 4 create below.

---

### 3.12 Office fleet page — سيارات المكتب

| Route | `/b2c/offices/...` |
| Auth | Anonymous |
| API | `GET /api/offices/{tenantId}/{branchId}/vehicles?pickupAt=&returnAt=&pageNumber=&pageSize=` |

Dates **required** → missing → **400** `B2C.DatesRequired`.  
Rows: one car each; same offer/listing fields as detail; paged under `data`.

---

### 3.13 Favorites — المفضلة (heart)

| Auth | Bearer customer |
| Scope | Per **vehicle** (`tenantId` + `vehicleId`), not make/model group |

| Call | Notes |
| --- | --- |
| `GET /api/favorites` | List |
| `POST /api/favorites` | `{ "tenantId": 1, "vehicleId": 99 }` → upsert item |
| `DELETE /api/favorites/{tenantId}/{vehicleId}` | **204** empty |

**List / item `data`:**

```json
{
  "items": [
    {
      "tenantId": 1,
      "vehicleId": 99,
      "savedKey": "1:99",
      "createdAt": "2026-12-01T18:00:00Z"
    }
  ]
}
```

Guests: localStorage (`tenantId:vehicleId`); on login merge with GET.

---

### 3.14 Send request — إرسال الطلب لهذا المكتب

| Screenshot | `media/b2c-week4-ui-06-active-contract-block.png` (block modal) |
| Auth | Customer JWT |
| API | `POST /api/requests` |
| Timing | Starts 60s wait at **this** office first (then up to 5 nearest same make/model) |

**Request body:**

```json
{
  "tenantId": 1,
  "branchId": 10,
  "vehicleId": 100,
  "pickupPlaceId": 5,
  "returnPlaceId": 5,
  "pickupAt": "2026-12-10T10:00:00Z",
  "returnAt": "2026-12-12T10:00:00Z",
  "rentBeforeVat": 400.00,
  "extrasAmount": 0,
  "vatAmount": 60.00,
  "totalAmount": 460.00
}
```

Align price lines with detail sidebar. Server validates non-negative + return > pickup + published vehicle.

| Error `code` | UI |
| --- | --- |
| `B2C.Request.ActiveContractExists` | Modal «لديك عقد قائم» → عرض عقدي / إغلاق |
| `B2C.Request.OpenRequestExists` | Another `Processing` / `Approved` / `Paid` / `Active` |
| `B2C.Request.ProfileIncomplete` | Complete profile |
| `B2C.Request.VehicleUnavailable` | Dates / hold / not published |
| `B2C.Unauthorized` | Sign in |

**Auto-accept:** if create returns already `Approved`, **skip** wait modal → approved/pay screen (pay still Week 5).

---

### 3.15 Waiting for office — بانتظار رد المكتب

| Screenshot | `media/b2c-week4-ui-07-waiting-office.png` |
| Auth | Customer JWT |
| Poll | `GET /api/requests/{id}` every **2–5s** (required) |
| SignalR | `/hubs/requests` → on `bookingUpdated` refresh detail |
| Cancel | `POST /api/requests/{id}/cancel` while `Processing` |

**Also:**

| Call | Purpose |
| --- | --- |
| `GET /api/requests` | My requests (paged) |
| `POST /api/requests/{id}/proposal/accept` | Accept alternate car (120s window) |
| `POST /api/requests/{id}/proposal/decline` | Decline → next office |

**GET detail (fields to bind — flat DTO):** `id`, `status`, current office names/ids, `secondsLeft`, price lines, proposal summary if any, `holdsUntil` when `Approved`, vehicle/office display from published snapshot — **no plate/VIN**. Treat `secondsLeft` as soft hint; recompute from server timestamps when present.

| Mock status | API |
| --- | --- |
| `processing` | `Processing` |
| `approved` | `Approved` |
| terminal Week 4 | `Declined` / `Cancelled` |
| later | `Paid` / `Active` / `Expired` (pay window) |

---

### 3.16 Approved → pay CTA — تم القبول / ادفع الآن

| Screenshot | `media/b2c-week4-ui-08-approved-pay.png` |
| Week 4 | Status `Approved` + **20 min** hold |
| Week 5 | Real pay APIs (`POST /api/b2c/payments` exists but needs live request id — **do not implement pay in Week 4 ticket**) |

Show hold countdown from detail `holdsUntil` when present. Cancel-before-pay = Week 5.

---

## 4. Office UI flow (طلبات المنصة)

| AR / EN | طلبات المنصة / Platform requests |
| --- | --- |
| **Screenshot** | `media/b2c-week4-ui-09-office-platform-requests.png` |
| **Route** | `app/employee/requests/page.tsx` |
| **Host** | **`Maarkbh.API`** |
| **Auth** | Staff JWT; list `B2CRequests.View`; act `B2CRequests.Respond` + branch scope |

Banner: ~**1 minute** to decide; **20 minutes** hold after accept pending payment.

### 4.1 Tabs → API

| UI tab | Filter | Week |
| --- | --- | --- |
| بانتظار القرار | `GET /api/b2c-requests?tab=waiting` | 4 |
| مدفوعة - إكمال العقد | `tab=paid` | 5+ (empty OK now) |
| طلبات التمديد | extensions | later (empty OK) |
| منتهية دون إجراء | `tab=timedOut` | 4 |
| المرفوضة | `tab=declined` | 4 |

Badge = waiting count (list + inbox).

### 4.2 Actions on waiting card

| Action | Call | Body |
| --- | --- | --- |
| Accept | `POST /api/b2c-requests/{id}/accept` | (empty / as implemented) |
| Decline | `POST /api/b2c-requests/{id}/decline` | `{ "reason": "unavailable" }` — required ∈ `unavailable` \| `category` \| `eligibility` \| `other` |
| Propose | `POST /api/b2c-requests/{id}/propose` | `vehicleId` + price lines (same office/branch; published + free) |

| Error | Meaning |
| --- | --- |
| `B2C.Request.OfferMoved` | Offer advanced — refresh list |
| `B2C.Request.DeclineReasonRequired` | Missing reason |
| `B2C.Request.ProposeInvalidVehicle` | Bad alternate |
| `B2C.Request.NotProcessing` / `NotFound` / `BranchAccessDenied` | Stale / no access |

Blacklist/eligibility runs **on accept** (soft decline + advance). Auto-accept cars may never linger in waiting.

### 4.3 Live updates (office)

| Channel | Detail |
| --- | --- |
| SignalR | `{OFFICE_API}/hubs/customer-requests` — staff JWT + `B2CRequests.View` |
| Poll | Waiting tab every few seconds |
| Inbox | `NotificationType` booking → bell; path `/employee/requests` |

---

## 5. SignalR

### Hubs

| Hub | Host | Path | Auth | Group (server-assigned) |
| --- | --- | --- | --- | --- |
| Customer | B2C.API | `/hubs/requests` | Customer JWT | `customer:{accountId}` |
| Office | Maarkbh.API | `/hubs/customer-requests` | Staff JWT + View | `tenant:{tenantId}:branch:{branchId}` |

Clients must **not** send group names. JWT via `accessTokenFactory` (query `access_token`).

### Client method

Register: `.on("bookingUpdated", handler)`.

**Nudge payload (`BookingRealtimeNudge`):**

```ts
{
  requestId: number;
  status: string;      // "Processing" | "Approved" | …
  eventKind: string;   // see below
  tenantId?: number;
  branchId?: number;
  secondsLeft?: number;
}
```

**`eventKind`:** `routed` \| `accepted` \| `declined` \| `timeout` \| `proposed` \| `proposalAccepted` \| `proposalDeclined` \| `cancelled`

No identity, cards, full price blob, or `customerAccountId` on the wire. **Always** re-fetch GET detail / list.

### Cross-host reality

| Action host | Customer hub | Office hub |
| --- | --- | --- |
| Create / cancel / proposal on B2C | Yes | No → poll / inbox |
| Accept / decline / propose / timeout on office | No → **customer must poll** | Yes |

No Redis/Azure SignalR backplane in Week 4.

### FE rules

1. Poll GET detail **even if** socket connected.  
2. On nudge → one debounced refresh.  
3. On reconnect → refresh open request(s) once.  
4. Do not show pay UI from SignalR alone.  
5. Replace `lib/b2c-requests.ts` mock with REST; SignalR is additive.

---

## 6. Out of scope / not ready

| Item | Status |
| --- | --- |
| `POST /api/vehicles/model-offices` | Planned (car-offices-detail) — mock until shipped |
| Enriched detail (`pricing`, `office.*`, `condition`, `addOns`, `policies`, `similar`) | Plan only |
| Plate on detail | Hidden by product default |
| Ratings sort / `minOfficeRating` | Accepted/ignored until reviews exist |
| Delivery pin / collect-from-pin pricing | Local UX only |
| “Most requested” badge | Not on API |
| Week 5 pay / cancel-before-pay / hold release / Moyasar | Not Week 4 |
| Week 6 my contracts / debts | Later |
| Office tab مدفوعة filled | After Week 5 |
| Extensions tab | Later |
| Redis cross-host SignalR | Deferred |
| Customer path `/api/b2c/...` for vehicles/offices/requests | **Wrong** — do not use |

---

## 7. FE integration checklist

### Auth & account

- [ ] Channels → login send/verify → me; register (+ license) path; refresh on 401.
- [ ] No client `channel` on OTP send/register.
- [ ] Account: GET/PUT me, me/license, change-mobile 3-step, DELETE me + block codes.
- [ ] Separate customer vs office token storage.

### Search & listing

- [ ] Locations suggest → store `placeId`/`placeType`.
- [ ] Search body: Week 3 + listing filters + child seat/GPS + offices + `recommended`.
- [ ] Map category / insurance / transmission casing; bind `totalCount`, `billedDays`, `tripTotalFrom`.
- [ ] Chips from offers*; auto-accept badge only; prefix `photoUrls`.
- [ ] `POST /api/offices/search` → `tenantIds`/`branchIds`.
- [ ] Favorites GET/POST/DELETE per vehicle; guest localStorage merge.
- [ ] Detail + office fleet GETs with dates; handle `VehicleNotFound` / `DatesRequired`.

### Office admin (listing toggles)

- [ ] Vehicle form load/save `b2cListing` (incl. child seat/GPS) on office `GET/POST /api/vehicles`.
- [ ] Published + daily rate on existing `tajeerStatus` / `insurancePricing` fields.

### Week 4 booking

- [ ] Replace `lib/b2c-requests.ts` with `POST/GET /api/requests*`, cancel, proposal accept/decline.
- [ ] Active-contract modal «لديك عقد قائم»; open-request / profile / unavailable errors.
- [ ] Auto-accept → skip wait if already `Approved`.
- [ ] Wait modal: poll 2–5s + customer SignalR `/hubs/requests` / `bookingUpdated`.
- [ ] Office `app/employee/requests`: tabs + accept/decline/propose; poll + `/hubs/customer-requests` + inbox.
- [ ] Map `OfferMoved` / concurrent accept; timing 60 / 120 / 20.
- [ ] Do **not** ship model-offices or pay in the Week 4 ticket unless separately scoped.
- [ ] Smoke: two browsers — create → office waiting → accept → customer sees `Approved` via **poll**.

---

## 8. Related docs

| Doc | Role |
| --- | --- |
| [b2c-week1-week2-api-guide.md](b2c-week1-week2-api-guide.md) | Auth / locations deep dive |
| [b2c-account-edit-api-guide.md](b2c-account-edit-api-guide.md) | Account edit |
| [b2c-week3-api-guide.md](b2c-week3-api-guide.md) | Short Week 3 |
| [b2c-vehicle-listing-settings-api-guide.md](b2c-vehicle-listing-settings-api-guide.md) | `b2cListing` + filters |
| [b2c-listing-search-enhancements-api-guide.md](b2c-listing-search-enhancements-api-guide.md) | Favorites / offices / trip totals |
| [b2c-car-offices-detail-api-guide.md](b2c-car-offices-detail-api-guide.md) | Model-offices plan |
| [b2c-week4-api-guide.md](b2c-week4-api-guide.md) | Week 4 REST summary |
| [b2c-week4-signalr-fe-guide.md](b2c-week4-signalr-fe-guide.md) | SignalR learning + checklist |
| [../b2c-week4-backend-plan.md](../b2c-week4-backend-plan.md) | Business plan + UI flow |
| [../b2c-week4-system-design.md](../b2c-week4-system-design.md) | Architecture / DTO fields |
| [../modules/README.md](../modules/README.md) | Module reference |
| Postman | `postman/b2c.postman_collection.json` (+ office collection for b2c-requests) |

---

*Master FE guide · consolidated Weeks 1–4 · Africa/Cairo*

# B2C API infrastructure

Centralized HTTP layer for the B2C app, sharing the B2B app's
(`maarkbh-main`) API communication architecture:

```
Browser → b2cApiClient → /api/* (same-origin) → Next.js route handlers
        → forwardB2cRequest → Maarkbh.B2C.API (B2C_BACKEND_URL, server-side)
```

**Transport + session attach** — no endpoints or domain models. Customer
authentication lives in `lib/b2c/auth/` (opaque `mk_b2c_session` cookie →
server-side token store); this layer resolves it to inject Bearer and
transparently refresh on authenticated routes. Business services in
`lib/b2c/` (mostly mock-backed today) plug into the client.

## Layout

| File | Role |
| --- | --- |
| `client.ts` | `createB2cApiClient` + shared `b2cApiClient`. GET/POST/PUT/PATCH/DELETE + `upload` (multipart). Services pass endpoint paths (`/locations/suggest`); the client prefixes the same-origin `/api` mount. `params`, headers, `AbortSignal` + timeout, `{ data, message }` envelope unwrapping, auto `Accept-Language` (B2B convention: `mk_dir` → `documentElement.dir`). |
| `forward.ts` | **Server-side.** `forwardB2cRequest` — allowlist gate, whitelisted header pass-through, verbatim path/query/body forwarding, 30s timeout, 502/504 on backend failure. On customer-auth routes: resolves `mk_b2c_session` → `Bearer`, refreshes an expiring access token first, retries once on a backend 401, and scrubs dead session cookies. |
| `allowed-routes.ts` | **Server-side.** `B2C_ALLOWED_ROUTES` — one `{ path, methods }` line per documented B2C endpoint; `matchB2cRoute` rejects unknown paths (`404 B2C.RouteNotFound`) and wrong methods (`405 B2C.MethodNotAllowed`). |
| `authenticated-routes.ts` | **Server-side.** `requiresCustomerAuth` — the allowlisted paths that need the customer Bearer (`/api/me` today), per the backend guide. |
| `env.ts` | **Server-side.** Lazy, validated `B2C_BACKEND_URL` resolution (`getB2cBackendUrl`, `isB2cBackendConfigured`). |
| `errors.ts` | `ApiError` subclasses: `ApiConfigError`, `ApiNetworkError`, `ApiTimeoutError`, `ApiAbortError`, `ApiHttpError` (`status`, backend `code`, 422 `fieldErrors`), `ApiMalformedResponseError` + type guards. |
| `types.ts` | `HttpMethod`, `ApiRequestOptions`, `ApiResult`, envelope/error-body shapes, `PaginationParams`/`PagedResult`. |
| `index.ts` | Browser-safe barrel (types + errors + client only). |
| `client.test.ts` | `node:test` client tests — run `npm run test:api`. |
| `forward.test.ts` | `node:test` forwarding/allowlist/route-handler tests — same script. |
| `forward-auth.test.ts` | `node:test` session attach, refresh, and retry tests — same script. |
| `app/api/[...path]/route.ts` | Catch-all: forwards allowlisted `/api/<path>` → `${B2C_BACKEND_URL}/api/<path>` verbatim; rejects everything else. |
| `app/api/health/route.ts` | Maps `/api/health` → backend root `/health`. |

## Usage (service code only — never components)

```ts
import { b2cApiClient, isApiHttpError } from "@/lib/b2c/api";

// Endpoint paths only — the client prefixes the same-origin /api mount.
const res = await b2cApiClient.post<{ items: PlaceSuggestion[] }>(
  "/locations/suggest",
  { q: "رياض", limit: 10, parentPlaceId: null, placeTypes: null },
);
res.data; // unwrapped `data` payload (null on empty bodies)

// GET with params + cancellation + custom timeout
await b2cApiClient.get("/vehicles/1/42", {
  params: { pickupAt: "2026-12-01T10:00:00+03:00", returnAt: null },
  signal: controller.signal,
  timeoutMs: 10_000,
});

// Multipart upload (Content-Type + boundary handled by fetch)
const form = new FormData();
form.append("file", file);
await b2cApiClient.upload("/auth/register/license", form);

// Error handling
try {
  await b2cApiClient.get("/health", { expect: "text" });
} catch (err) {
  if (isApiHttpError(err)) {
    err.status; // 400 | 401 | 403 | 404 | 422 | 429 | 500 | 502 | 503 | 504 | …
    err.code;   // backend business code, e.g. "B2C.RateLimited"
    err.fieldErrors; // 422 validation detail
  }
}
```

## Conventions

- **Base URL**: `B2C_BACKEND_URL` (see `.env.example`) — server-only, never
  `NEXT_PUBLIC_`. Resolved lazily inside route handlers; missing/invalid
  config → `500 { error }` on forward, never at import time.
- **Paths**: services pass backend paths without the `/api` prefix (B2B
  convention); the client mounts them on same-origin `/api`.
- **Success bodies** are unwrapped from `{ data, message }`; unenveloped
  JSON passes through whole (matches the Postman `data || json` fallback).
- **Errors** preserve the backend `code` and message verbatim — nothing is
  invented or swallowed. Route-handler failures surface as `502`/`504`.
- **`Authorization` is never forwarded from the browser** — it is not a
  whitelisted header. On `authenticated-routes.ts` paths it is set
  server-side from `mk_b2c_session`; an expiring access token triggers a
  server-side `/api/auth/refresh` (single-flight) and a backend 401 triggers
  one refresh + one retry. Failure → session deleted, cookie scrubbed,
  `401 B2C.SessionExpired` (proactive path) or the verbatim backend 401.
  Auth responses are marked `cache-control: no-store`.
- No endpoint paths or DTOs live in this folder; keep them in the service
  module that owns the endpoint.

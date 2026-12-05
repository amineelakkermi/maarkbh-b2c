/* Unit tests for the B2C API client — run `npm run test:api`.
 * A stub `fetchImpl` captures requests; no live calls are made. */

import { test } from "node:test";
import assert from "node:assert/strict";

import {
  B2C_API_DEFAULT_TIMEOUT_MS,
  B2C_API_PREFIX,
  buildApiUrl,
  createB2cApiClient,
  type B2cApiClientConfig,
} from "./client";
import {
  ApiAbortError,
  ApiConfigError,
  ApiHttpError,
  ApiMalformedResponseError,
  ApiNetworkError,
  ApiTimeoutError,
  isApiHttpError,
} from "./errors";
import { getB2cBackendUrl, isB2cBackendConfigured } from "./env";

const BASE = "http://api.test";

type CapturedRequest = {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
  signal: AbortSignal | null | undefined;
};

/** Stub fetch that records the request and replies with `responder`. */
function stubFetch(
  responder: (req: CapturedRequest) => Response | Promise<Response>,
): { fetchImpl: typeof fetch; captured: CapturedRequest[] } {
  const captured: CapturedRequest[] = [];
  const fetchImpl = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const req: CapturedRequest = {
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: init?.body,
      signal: init?.signal,
    };
    captured.push(req);
    return responder(req);
  }) as typeof fetch;
  return { fetchImpl, captured };
}

function client(config: B2cApiClientConfig = {}) {
  return createB2cApiClient({ baseUrl: BASE, ...config });
}

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

// ---------------------------------------------------------------------------
// URL + request construction
// ---------------------------------------------------------------------------

test("buildApiUrl joins base and path without double slashes", () => {
  assert.equal(buildApiUrl(`${BASE}/`, "/health"), `${BASE}/health`);
  assert.equal(buildApiUrl(BASE, "health"), `${BASE}/health`);
  assert.equal(buildApiUrl(`${BASE}///`, "///x"), `${BASE}/x`);
});

test("buildApiUrl appends query params and drops null/undefined", () => {
  const url = buildApiUrl(BASE, "/api/vehicles/1/2", {
    pickupAt: "2026-12-01T10:00:00+03:00",
    returnAt: null,
    page: 2,
    active: true,
    skip: undefined,
  });
  const parsed = new URL(url);
  assert.equal(`${parsed.origin}${parsed.pathname}`, `${BASE}/api/vehicles/1/2`);
  assert.equal(parsed.searchParams.get("pickupAt"), "2026-12-01T10:00:00+03:00");
  assert.equal(parsed.searchParams.get("page"), "2");
  assert.equal(parsed.searchParams.get("active"), "true");
  assert.equal(parsed.searchParams.has("returnAt"), false);
  assert.equal(parsed.searchParams.has("skip"), false);
});

test("buildApiUrl keeps absolute paths and existing query strings", () => {
  assert.equal(
    buildApiUrl(BASE, "https://other.test/x?a=1", { b: 2 }),
    "https://other.test/x?a=1&b=2",
  );
});

test("default client sends same-origin /api paths (service-style paths, no prefix)", async () => {
  const { fetchImpl, captured } = stubFetch(() => jsonResponse({ data: 1 }));
  // No baseUrl override: the shared convention — services pass endpoint
  // paths, the client prefixes them with the same-origin /api mount.
  await createB2cApiClient({ fetchImpl }).post("/locations/suggest", { q: "x" });
  assert.equal(captured[0].url, `${B2C_API_PREFIX}/locations/suggest`);
  assert.equal(new URL(captured[0].url, "http://app.local").origin, "http://app.local");
});

test("GET sends Accept: application/json and no Content-Type", async () => {
  const { fetchImpl, captured } = stubFetch(() => jsonResponse({ data: 1 }));
  await client({ fetchImpl }).get("/api/me");
  const req = captured[0];
  assert.equal(req.method, "GET");
  assert.equal(req.headers.get("Accept"), "application/json");
  assert.equal(req.headers.get("Content-Type"), null);
  assert.equal(req.body, undefined);
});

test("POST serializes a JSON body with Content-Type", async () => {
  const { fetchImpl, captured } = stubFetch(() => jsonResponse({ data: {} }));
  await client({ fetchImpl }).post("/api/locations/suggest", {
    q: "رياض",
    limit: 10,
    parentPlaceId: null,
    placeTypes: null,
  });
  const req = captured[0];
  assert.equal(req.method, "POST");
  assert.equal(req.headers.get("Content-Type"), "application/json");
  assert.deepEqual(JSON.parse(req.body as string), {
    q: "رياض",
    limit: 10,
    parentPlaceId: null,
    placeTypes: null,
  });
});

test("PUT / PATCH / DELETE send the right verbs", async () => {
  const { fetchImpl, captured } = stubFetch(() => jsonResponse({ data: {} }));
  const api = client({ fetchImpl });
  await api.put("/api/me", { fullNameAr: "x" });
  await api.patch("/api/x", { a: 1 });
  await api.delete("/api/x");
  assert.deepEqual(
    captured.map((r) => r.method),
    ["PUT", "PATCH", "DELETE"],
  );
});

test("Accept-Language and headers merge with per-request override", async () => {
  const { fetchImpl, captured } = stubFetch(() => jsonResponse({ data: {} }));
  const api = client({
    fetchImpl,
    language: "ar",
    defaultHeaders: { "X-App": "b2c" },
  });
  await api.get("/api/x", { headers: { "X-Trace": "1" } });
  await api.get("/api/y", { language: "en" });
  assert.equal(captured[0].headers.get("Accept-Language"), "ar");
  assert.equal(captured[0].headers.get("X-App"), "b2c");
  assert.equal(captured[0].headers.get("X-Trace"), "1");
  assert.equal(captured[1].headers.get("Accept-Language"), "en");
});

// ---------------------------------------------------------------------------
// Multipart
// ---------------------------------------------------------------------------

test("upload sends FormData without a manual Content-Type", async () => {
  const { fetchImpl, captured } = stubFetch(() => jsonResponse({ data: {} }));
  const form = new FormData();
  form.append("file", new Blob(["x"], { type: "image/jpeg" }), "l.jpg");
  await client({ fetchImpl }).upload("/api/auth/register/license", form);
  const req = captured[0];
  assert.equal(req.method, "POST");
  assert.ok(req.body instanceof FormData);
  assert.equal(req.headers.get("Content-Type"), null);
});

test("a FormData body also goes multipart (no JSON.stringify)", async () => {
  const { fetchImpl, captured } = stubFetch(() => jsonResponse({ data: {} }));
  const form = new FormData();
  form.append("file", "v");
  await client({ fetchImpl }).post("/upload", form);
  assert.ok(captured[0].body instanceof FormData);
  assert.equal(captured[0].headers.get("Content-Type"), null);
});

// ---------------------------------------------------------------------------
// Response parsing
// ---------------------------------------------------------------------------

test("envelope { data, message } unwraps data and exposes message", async () => {
  const { fetchImpl } = stubFetch(() =>
    jsonResponse({ data: { expiresInSeconds: 300 }, message: "OTP sent" }),
  );
  const res = await client({ fetchImpl }).post<{ expiresInSeconds: number }>(
    "/api/auth/otp/send",
    { mobile: "9665" },
  );
  assert.deepEqual(res.data, { expiresInSeconds: 300 });
  assert.equal(res.message, "OTP sent");
  assert.equal(res.status, 200);
});

test("unenveloped JSON passes through whole", async () => {
  const { fetchImpl } = stubFetch(() => jsonResponse({ items: [1, 2, 3] }));
  const res = await client({ fetchImpl }).get<{ items: number[] }>("/api/x");
  assert.deepEqual(res.data, { items: [1, 2, 3] });
  assert.equal(res.message, null);
});

test("empty success body yields data: null", async () => {
  const { fetchImpl } = stubFetch(() => new Response(null, { status: 204 }));
  const res = await client({ fetchImpl }).get("/api/x");
  assert.equal(res.data, null);
  assert.equal(res.status, 204);
});

test('expect: "text" returns the raw body', async () => {
  const { fetchImpl } = stubFetch(
    () => new Response("Healthy", { status: 200, headers: { "Content-Type": "text/plain" } }),
  );
  const res = await client({ fetchImpl }).get("/health", { expect: "text" });
  assert.equal(res.data, "Healthy");
});

test('expect: "none" skips parsing', async () => {
  const { fetchImpl } = stubFetch(
    () => new Response("not json at all", { status: 200 }),
  );
  const res = await client({ fetchImpl }).get("/health", { expect: "none" });
  assert.equal(res.data, null);
});

test("malformed JSON body throws ApiMalformedResponseError", async () => {
  const { fetchImpl } = stubFetch(
    () => new Response("<html>oops</html>", { status: 200 }),
  );
  await assert.rejects(
    client({ fetchImpl }).get("/api/x"),
    (err: unknown) => {
      assert.ok(err instanceof ApiMalformedResponseError);
      assert.equal(err.kind, "malformed");
      assert.equal(err.status, 200);
      return true;
    },
  );
});

// ---------------------------------------------------------------------------
// HTTP errors
// ---------------------------------------------------------------------------

test("404 with { error, code } preserves backend code and message", async () => {
  const { fetchImpl } = stubFetch(() =>
    jsonResponse({ error: "Vehicle not found", code: "B2C.VehicleNotFound" }, 404),
  );
  await assert.rejects(client({ fetchImpl }).get("/api/vehicles/1/9"), (err) => {
    assert.ok(isApiHttpError(err));
    assert.equal(err.status, 404);
    assert.equal(err.code, "B2C.VehicleNotFound");
    assert.equal(err.message, "Vehicle not found");
    return true;
  });
});

test("429 rate limit keeps B2C.RateLimited", async () => {
  const { fetchImpl } = stubFetch(() =>
    jsonResponse({ error: "Too many requests", code: "B2C.RateLimited" }, 429),
  );
  await assert.rejects(client({ fetchImpl }).post("/api/auth/otp/send", {}), (err) => {
    assert.ok(err instanceof ApiHttpError);
    assert.equal(err.status, 429);
    assert.equal(err.code, "B2C.RateLimited");
    return true;
  });
});

test("422 validation problem exposes fieldErrors", async () => {
  const { fetchImpl } = stubFetch(() =>
    jsonResponse(
      {
        type: "https://tools.ietf.org/html/rfc9110",
        title: "One or more validation errors occurred.",
        status: 422,
        errors: { mobile: ["The mobile field is required."] },
      },
      422,
    ),
  );
  await assert.rejects(client({ fetchImpl }).post("/api/x", {}), (err) => {
    assert.ok(err instanceof ApiHttpError);
    assert.equal(err.status, 422);
    assert.equal(err.message, "One or more validation errors occurred.");
    assert.deepEqual(err.fieldErrors, { mobile: ["The mobile field is required."] });
    return true;
  });
});

test("401 is reported as a plain HTTP error (no auth behaviour)", async () => {
  const { fetchImpl } = stubFetch(() =>
    jsonResponse({ error: "Unauthorized" }, 401),
  );
  await assert.rejects(client({ fetchImpl }).get("/api/me"), (err) => {
    assert.ok(err instanceof ApiHttpError);
    assert.equal(err.status, 401);
    assert.equal(err.message, "Unauthorized");
    return true;
  });
});

test("500 with a non-JSON body still throws ApiHttpError", async () => {
  const { fetchImpl } = stubFetch(
    () => new Response("boom", { status: 500 }),
  );
  await assert.rejects(client({ fetchImpl }).get("/api/x"), (err) => {
    assert.ok(err instanceof ApiHttpError);
    assert.equal(err.status, 500);
    assert.equal(err.message, "Request failed with status 500");
    assert.equal(err.raw, "boom");
    return true;
  });
});

// ---------------------------------------------------------------------------
// Network / timeout / abort
// ---------------------------------------------------------------------------

test("fetch rejection becomes ApiNetworkError with cause", async () => {
  const cause = new TypeError("fetch failed");
  const { fetchImpl } = stubFetch(() => Promise.reject(cause));
  await assert.rejects(client({ fetchImpl }).get("/api/x"), (err) => {
    assert.ok(err instanceof ApiNetworkError);
    assert.equal(err.kind, "network");
    assert.equal(err.message, "fetch failed");
    assert.equal((err as ApiNetworkError & { cause?: unknown }).cause, cause);
    return true;
  });
});

test("slow response times out with ApiTimeoutError", async () => {
  const { fetchImpl } = stubFetch(
    (req) =>
      new Promise<Response>((_, reject) => {
        req.signal?.addEventListener("abort", () =>
          reject(new DOMException("Aborted", "AbortError")),
        );
      }),
  );
  await assert.rejects(
    client({ fetchImpl, timeoutMs: 20 }).get("/api/slow"),
    (err) => {
      assert.ok(err instanceof ApiTimeoutError);
      assert.equal(err.timeoutMs, 20);
      return true;
    },
  );
});

test("caller AbortSignal cancels with ApiAbortError", async () => {
  const { fetchImpl } = stubFetch(
    (req) =>
      new Promise<Response>((_, reject) => {
        if (req.signal?.aborted) {
          reject(new DOMException("Aborted", "AbortError"));
          return;
        }
        req.signal?.addEventListener("abort", () =>
          reject(new DOMException("Aborted", "AbortError")),
        );
      }),
  );
  const controller = new AbortController();
  const pending = client({ fetchImpl }).get("/api/x", {
    signal: controller.signal,
    timeoutMs: 5_000,
  });
  controller.abort();
  await assert.rejects(pending, (err) => {
    assert.ok(err instanceof ApiAbortError);
    assert.equal(err.kind, "aborted");
    return true;
  });
});

test("an already-aborted caller signal aborts immediately", async () => {
  const { fetchImpl } = stubFetch((req) => {
    if (req.signal?.aborted) {
      return Promise.reject(new DOMException("Aborted", "AbortError"));
    }
    return jsonResponse({});
  });
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(
    client({ fetchImpl }).get("/api/x", { signal: controller.signal }),
    ApiAbortError,
  );
});

test("timeoutMs <= 0 disables the timeout", async () => {
  const { fetchImpl } = stubFetch(
    () =>
      new Promise<Response>((resolve) =>
        setTimeout(() => resolve(jsonResponse({ data: "ok" })), 30),
      ),
  );
  const res = await client({ fetchImpl }).get("/api/x", { timeoutMs: 0 });
  assert.equal(res.data, "ok");
});

test("default timeout constant is exported for reference", () => {
  assert.equal(B2C_API_DEFAULT_TIMEOUT_MS, 30_000);
});

// ---------------------------------------------------------------------------
// Environment configuration
// ---------------------------------------------------------------------------

test("missing B2C_BACKEND_URL fails server-side resolution with ApiConfigError", () => {
  const original = process.env.B2C_BACKEND_URL;
  delete process.env.B2C_BACKEND_URL;
  try {
    assert.equal(isB2cBackendConfigured(), false);
    assert.throws(
      () => getB2cBackendUrl(),
      (err: unknown) => {
        assert.ok(err instanceof ApiConfigError);
        assert.match(err.message, /B2C_BACKEND_URL/);
        return true;
      },
    );
  } finally {
    if (original !== undefined) process.env.B2C_BACKEND_URL = original;
  }
});

test("invalid B2C_BACKEND_URL is rejected with a descriptive ApiConfigError", () => {
  const original = process.env.B2C_BACKEND_URL;
  process.env.B2C_BACKEND_URL = "not-a-url";
  try {
    assert.throws(
      () => getB2cBackendUrl(),
      (err: unknown) => {
        assert.ok(err instanceof ApiConfigError);
        assert.match(err.message, /B2C_BACKEND_URL/);
        return true;
      },
    );
  } finally {
    if (original === undefined) {
      delete process.env.B2C_BACKEND_URL;
    } else {
      process.env.B2C_BACKEND_URL = original;
    }
  }
});

test("non-http(s) scheme is rejected", () => {
  const original = process.env.B2C_BACKEND_URL;
  process.env.B2C_BACKEND_URL = "ftp://api.test";
  try {
    assert.throws(() => getB2cBackendUrl(), ApiConfigError);
  } finally {
    if (original === undefined) {
      delete process.env.B2C_BACKEND_URL;
    } else {
      process.env.B2C_BACKEND_URL = original;
    }
  }
});

test("valid B2C_BACKEND_URL resolves and is normalized (no trailing slash)", () => {
  const original = process.env.B2C_BACKEND_URL;
  process.env.B2C_BACKEND_URL = "http://139.59.140.232:81/";
  try {
    assert.equal(getB2cBackendUrl(), "http://139.59.140.232:81");
    assert.equal(isB2cBackendConfigured(), true);
  } finally {
    if (original === undefined) {
      delete process.env.B2C_BACKEND_URL;
    } else {
      process.env.B2C_BACKEND_URL = original;
    }
  }
});

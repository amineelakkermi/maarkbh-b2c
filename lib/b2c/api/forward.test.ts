/* Unit tests for the B2C forwarding layer (forwardB2cRequest, the route
 * allowlist, and the app/api route handlers) — run `npm run test:api`.
 * Injectable/stubbed fetch — no live calls are made. */

import { test } from "node:test";
import assert from "node:assert/strict";

import {
  B2C_FORWARD_TIMEOUT_MS,
  buildBackendUrl,
  forwardB2cRequest,
  forwardableHeaders,
} from "./forward";
import { matchB2cRoute } from "./allowed-routes";
import { GET as healthGET } from "../../../app/api/health/route";
import {
  GET as catchAllGET,
  POST as catchAllPOST,
} from "../../../app/api/[...path]/route";

const BACKEND = "http://backend.test";
const ORIGIN = "http://app.local";

// --- env guard ---------------------------------------------------------------
// getB2cBackendUrl() reads process.env.B2C_BACKEND_URL lazily — set it for the
// whole suite and restore afterwards.

const savedEnv = process.env.B2C_BACKEND_URL;
process.env.B2C_BACKEND_URL = BACKEND;
process.on("exit", () => {
  if (savedEnv === undefined) delete process.env.B2C_BACKEND_URL;
  else process.env.B2C_BACKEND_URL = savedEnv;
});

type CapturedCall = {
  url: string;
  init: RequestInit | undefined;
  headers: Headers;
};

function stubFetch(impl: (call: CapturedCall) => Response | Promise<Response>) {
  const calls: CapturedCall[] = [];
  const fetchImpl: typeof fetch = (url, init) => {
    const call: CapturedCall = {
      url: String(url),
      init,
      headers: new Headers(init?.headers),
    };
    calls.push(call);
    return Promise.resolve(impl(call));
  };
  return { fetchImpl, calls };
}

const jsonResponse = (body: unknown, init: ResponseInit = {}): Response =>
  Response.json(body, init);

const req = (path: string, init?: RequestInit): Request =>
  new Request(`${ORIGIN}${path}`, init);

const jsonBody = async (res: Response) =>
  (await res.json()) as Record<string, unknown>;

// ---------------------------------------------------------------------------
// Route allowlist
// ---------------------------------------------------------------------------

test("allowlist permits documented B2C routes", () => {
  const permitted: Array<[string, string]> = [
    ["/api/health", "GET"],
    ["/api/auth/otp/channels", "GET"],
    ["/api/auth/otp/send", "POST"],
    ["/api/auth/otp/verify", "POST"],
    ["/api/auth/register", "POST"],
    ["/api/auth/register/license", "POST"],
    ["/api/auth/refresh", "POST"],
    ["/api/me", "GET"],
    ["/api/me", "PUT"],
    ["/api/me", "DELETE"],
    ["/api/me/license", "POST"],
    ["/api/me/mobile/otp/send-current", "POST"],
    ["/api/me/mobile/otp/verify-current", "POST"],
    ["/api/me/mobile/otp/send-new", "POST"],
    ["/api/me/mobile/otp/verify-new", "POST"],
    ["/api/locations/suggest", "POST"],
    ["/api/vehicles/search", "POST"],
    ["/api/vehicles/1/42", "GET"],
    ["/api/vehicles/1/42/photos/7", "GET"],
    ["/api/offices/search", "POST"],
    ["/api/offices/1/2/vehicles", "GET"],
  ];
  for (const [path, method] of permitted) {
    assert.equal(matchB2cRoute(path, method), null, `${method} ${path}`);
  }
});

test("allowlist rejects unknown and foreign backend paths", () => {
  const rejected = [
    "/api/admin/users",
    "/api/customers/search", // B2B backend route, not B2C
    "/api/auth/login", // B2B-style route not in the B2C docs
    "/api/me/anything",
    "/api/vehicles", // bare collection path not documented
    "/internal/health",
    "/api/../api/me",
  ];
  for (const path of rejected) {
    const result = matchB2cRoute(path, "GET");
    assert.equal(result?.kind, "unknown-path", `GET ${path}`);
  }
});

test("allowlist rejects documented paths with wrong methods", () => {
  assert.deepEqual(matchB2cRoute("/api/me", "PATCH"), {
    kind: "method-not-allowed",
    allowedMethods: ["GET", "PUT", "DELETE"],
  });
  assert.equal(matchB2cRoute("/api/locations/suggest", "GET")?.kind, "method-not-allowed");
  assert.equal(matchB2cRoute("/api/auth/otp/send", "GET")?.kind, "method-not-allowed");
});

// ---------------------------------------------------------------------------
// Pure helpers
// ---------------------------------------------------------------------------

test("buildBackendUrl joins backend + pathname + query verbatim", () => {
  assert.equal(
    buildBackendUrl("/api/locations/suggest", "?q=1"),
    `${BACKEND}/api/locations/suggest?q=1`,
  );
});

test("forwardableHeaders passes only the whitelist", () => {
  const headers = forwardableHeaders(
    req("/api/me", {
      headers: {
        "content-type": "application/json",
        "accept-language": "ar",
        authorization: "Bearer t",
        "x-secret": "nope",
        cookie: "session=x",
      },
    }),
  );
  assert.equal(headers.get("content-type"), "application/json");
  assert.equal(headers.get("accept-language"), "ar");
  // a browser Bearer is never whitelisted — only the server session may set it
  assert.equal(headers.get("authorization"), null);
  assert.equal(headers.get("x-secret"), null);
  assert.equal(headers.get("cookie"), null);
});

// ---------------------------------------------------------------------------
// Forwarding
// ---------------------------------------------------------------------------

test("GET is forwarded to ${B2C_BACKEND_URL}/api/<path>", async () => {
  const { fetchImpl, calls } = stubFetch(() => jsonResponse({ data: { ok: true } }));
  const res = await forwardB2cRequest(req("/api/me"), undefined, fetchImpl);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, `${BACKEND}/api/me`);
  assert.equal(calls[0].init?.method, "GET");
  assert.equal(calls[0].init?.body, undefined);
  assert.equal(res.status, 200);
});

test("POST forwards query string verbatim", async () => {
  const { fetchImpl, calls } = stubFetch(() => jsonResponse({ data: 1 }));
  await forwardB2cRequest(
    req("/api/offices/1/2/vehicles?pickupAt=A&returnAt=B&pageNumber=1&pageSize=20"),
    undefined,
    fetchImpl,
  );
  assert.equal(
    calls[0].url,
    `${BACKEND}/api/offices/1/2/vehicles?pickupAt=A&returnAt=B&pageNumber=1&pageSize=20`,
  );
});

test("JSON body + content-type are forwarded byte-exact", async () => {
  const { fetchImpl, calls } = stubFetch(() => jsonResponse({ data: { id: 1 } }));
  const body = JSON.stringify({ q: "رياض", limit: 10 });
  await forwardB2cRequest(
    req("/api/locations/suggest", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body,
    }),
    undefined,
    fetchImpl,
  );
  assert.equal(calls[0].init?.method, "POST");
  assert.equal(calls[0].headers.get("content-type"), "application/json");
  const sent = new TextDecoder().decode(calls[0].init?.body as ArrayBuffer);
  assert.equal(sent, body);
});

test("multipart/form-data is forwarded with boundary + raw bytes", async () => {
  const { fetchImpl, calls } = stubFetch(() => jsonResponse({ data: { id: 7 } }));
  const form = new FormData();
  form.append("file", new Blob([new Uint8Array([1, 2, 3, 4])], { type: "image/png" }), "lic.png");
  form.append("meta", "x");
  await forwardB2cRequest(
    req("/api/auth/register/license", { method: "POST", body: form }),
    undefined,
    fetchImpl,
  );
  const contentType = calls[0].headers.get("content-type") ?? "";
  assert.match(contentType, /^multipart\/form-data; boundary=/);
  const sent = calls[0].init?.body as ArrayBuffer;
  assert.ok(sent.byteLength > 0);
  const text = new TextDecoder().decode(sent);
  assert.match(text, /lic\.png/);
});

test("binary response bytes (vehicle photos) pass through unmodified", async () => {
  const bytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0xff, 0xfe, 0x00, 0xa3]);
  const { fetchImpl } = stubFetch(
    () =>
      new Response(bytes, {
        status: 200,
        headers: { "content-type": "image/png" },
      }),
  );
  const res = await forwardB2cRequest(
    req("/api/vehicles/1/42/photos/7"),
    undefined,
    fetchImpl,
  );
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("content-type"), "image/png");
  assert.deepEqual(new Uint8Array(await res.arrayBuffer()), bytes);
});

test("response status, content-type and body are preserved", async () => {
  const { fetchImpl } = stubFetch(() =>
    new Response(JSON.stringify({ error: "bad", code: "B2C.Foo" }), {
      status: 422,
      headers: { "content-type": "application/json" },
    }),
  );
  const res = await forwardB2cRequest(req("/api/me"), undefined, fetchImpl);
  assert.equal(res.status, 422);
  assert.equal(res.headers.get("content-type"), "application/json");
  assert.deepEqual(await res.json(), { error: "bad", code: "B2C.Foo" });
});

test("empty upstream bodies yield an empty response at the same status", async () => {
  const { fetchImpl } = stubFetch(() => new Response(null, { status: 204 }));
  const res = await forwardB2cRequest(req("/api/me"), undefined, fetchImpl);
  assert.equal(res.status, 204);
  assert.equal(await res.text(), "");
});

test("non-whitelisted response headers are dropped", async () => {
  const { fetchImpl } = stubFetch(() =>
    new Response("{}", {
      status: 200,
      headers: { "content-type": "application/json", "x-internal": "secret" },
    }),
  );
  const res = await forwardB2cRequest(req("/api/me"), undefined, fetchImpl);
  assert.equal(res.headers.get("x-internal"), null);
});

// ---------------------------------------------------------------------------
// Failure paths
// ---------------------------------------------------------------------------

test("backend timeout maps to 504 with { error, code }", async () => {
  const { fetchImpl } = stubFetch(() => {
    throw new DOMException("The operation timed out", "TimeoutError");
  });
  const res = await forwardB2cRequest(req("/api/me"), undefined, fetchImpl);
  assert.equal(res.status, 504);
  const body = await jsonBody(res);
  assert.equal(body.code, "B2C.BackendTimeout");
  assert.equal(typeof body.error, "string");
});

test("backend network failure maps to 502 with { error, code }", async () => {
  const { fetchImpl } = stubFetch(() => {
    throw new TypeError("fetch failed: ECONNREFUSED");
  });
  const res = await forwardB2cRequest(req("/api/me"), undefined, fetchImpl);
  assert.equal(res.status, 502);
  const body = await jsonBody(res);
  assert.equal(body.code, "B2C.BackendUnreachable");
});

test("missing B2C_BACKEND_URL maps to 500 — before any fetch attempt", async () => {
  delete process.env.B2C_BACKEND_URL;
  try {
    let called = 0;
    const { fetchImpl } = stubFetch(() => {
      called += 1;
      return jsonResponse({});
    });
    const res = await forwardB2cRequest(req("/api/me"), undefined, fetchImpl);
    assert.equal(res.status, 500);
    const body = await jsonBody(res);
    assert.equal(body.code, "B2C.BackendNotConfigured");
    assert.match(String(body.error), /B2C_BACKEND_URL/);
    assert.equal(called, 0);
  } finally {
    process.env.B2C_BACKEND_URL = BACKEND;
  }
});

// ---------------------------------------------------------------------------
// Allowlist enforcement through forwardB2cRequest
// ---------------------------------------------------------------------------

test("unknown path is rejected 404 — fetch never fires", async () => {
  let called = 0;
  const { fetchImpl } = stubFetch(() => {
    called += 1;
    return jsonResponse({});
  });
  const res = await forwardB2cRequest(req("/api/admin/users"), undefined, fetchImpl);
  assert.equal(res.status, 404);
  const body = await jsonBody(res);
  assert.equal(body.code, "B2C.RouteNotFound");
  assert.equal(called, 0);
});

test("B2B-only path is rejected — no arbitrary backend routes pass", async () => {
  let called = 0;
  const { fetchImpl } = stubFetch(() => {
    called += 1;
    return jsonResponse({});
  });
  const res = await forwardB2cRequest(
    req("/api/customers/search"),
    undefined,
    fetchImpl,
  );
  assert.equal(res.status, 404);
  assert.equal(called, 0);
});

test("documented path with wrong method is rejected 405", async () => {
  let called = 0;
  const { fetchImpl } = stubFetch(() => {
    called += 1;
    return jsonResponse({});
  });
  const res = await forwardB2cRequest(
    req("/api/me", { method: "PATCH" }),
    undefined,
    fetchImpl,
  );
  assert.equal(res.status, 405);
  const body = await jsonBody(res);
  assert.equal(body.code, "B2C.MethodNotAllowed");
  assert.equal(called, 0);
});

// ---------------------------------------------------------------------------
// Route handlers (app/api) — thin delegation, exercised with injected fetch
// via a stubbed global fetch
// ---------------------------------------------------------------------------

const originalFetch = globalThis.fetch;

test("catch-all GET forwards via the same pipeline", async () => {
  globalThis.fetch = (() =>
    Promise.resolve(jsonResponse({ data: { ok: true } }))) as typeof fetch;
  try {
    const res = await catchAllGET(req("/api/me"));
    assert.equal(res.status, 200);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("catch-all POST forwards JSON through the route handler", async () => {
  let capturedUrl = "";
  globalThis.fetch = ((url: string | URL | Request) => {
    capturedUrl = String(url);
    return Promise.resolve(jsonResponse({ data: 1 }));
  }) as typeof fetch;
  try {
    const res = await catchAllPOST(
      req("/api/locations/suggest", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ q: "x" }),
      }),
    );
    assert.equal(res.status, 200);
    assert.equal(capturedUrl, `${BACKEND}/api/locations/suggest`);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("health route maps /api/health onto backend root /health", async () => {
  let capturedUrl = "";
  globalThis.fetch = ((url: string | URL | Request) => {
    capturedUrl = String(url);
    return Promise.resolve(new Response("ok", { status: 200 }));
  }) as typeof fetch;
  try {
    const res = await healthGET(req("/api/health"));
    assert.equal(res.status, 200);
    assert.equal(capturedUrl, `${BACKEND}/health`);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("forward timeout constant is exported for reference", () => {
  assert.equal(B2C_FORWARD_TIMEOUT_MS, 30_000);
});

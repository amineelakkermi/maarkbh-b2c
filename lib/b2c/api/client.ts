/* Centralized B2C API client — the only place service providers issue HTTP.
 * Requests go to same-origin `/api` route handlers that forward to the B2C
 * backend (./forward.ts), so the backend host never reaches the browser.
 * No authentication here — that lands with the auth phase.
 */

import {
  ApiAbortError,
  ApiConfigError,
  ApiError,
  ApiHttpError,
  ApiMalformedResponseError,
  ApiNetworkError,
  ApiTimeoutError,
} from "./errors";
import type {
  ApiRequestOptions,
  ApiResult,
  HeaderParams,
  HttpMethod,
  QueryParams,
} from "./types";

/** Default per-request timeout. Generous enough for uploads, short enough to fail fast. */
export const B2C_API_DEFAULT_TIMEOUT_MS = 30_000;

/** Same-origin mount for the `/api` forwarding route handlers. */
export const B2C_API_PREFIX = "/api";

/** Client-level configuration; per-request `ApiRequestOptions` override these. */
export interface B2cApiClientConfig {
  /** Base prepended to request paths; defaults to `/api`. */
  baseUrl?: string;
  /** Headers sent on every request (per-request headers win). */
  defaultHeaders?: HeaderParams;
  /** Default `Accept-Language` for every request ("ar" | "en" per contract). */
  language?: string;
  /** Default timeout in ms; `<= 0` disables. Falls back to B2C_API_DEFAULT_TIMEOUT_MS. */
  timeoutMs?: number;
  /** Injectable fetch implementation — used by tests and non-standard runtimes. */
  fetchImpl?: typeof fetch;
}

/** The request surface services use. */
export interface B2cApiClient {
  request<TData = unknown>(
    path: string,
    options?: ApiRequestOptions,
  ): Promise<ApiResult<TData>>;
  get<TData = unknown>(
    path: string,
    options?: ApiRequestOptions,
  ): Promise<ApiResult<TData>>;
  post<TData = unknown>(
    path: string,
    body?: unknown,
    options?: ApiRequestOptions,
  ): Promise<ApiResult<TData>>;
  put<TData = unknown>(
    path: string,
    body?: unknown,
    options?: ApiRequestOptions,
  ): Promise<ApiResult<TData>>;
  patch<TData = unknown>(
    path: string,
    body?: unknown,
    options?: ApiRequestOptions,
  ): Promise<ApiResult<TData>>;
  delete<TData = unknown>(
    path: string,
    options?: ApiRequestOptions,
  ): Promise<ApiResult<TData>>;
  /** POST a multipart/form-data payload (e.g. file uploads). */
  upload<TData = unknown>(
    path: string,
    formData: FormData,
    options?: ApiRequestOptions,
  ): Promise<ApiResult<TData>>;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isFormData = (value: unknown): value is FormData =>
  typeof FormData !== "undefined" && value instanceof FormData;

/** Default `Accept-Language` for browser calls: the persisted `mk_dir`
 *  direction, else `documentElement.dir`. */
function detectClientLanguage(): string | undefined {
  if (typeof window === "undefined") return undefined;
  try {
    const stored = window.sessionStorage.getItem("mk_dir");
    const dir =
      stored === "rtl" || stored === "ltr"
        ? stored
        : window.document.documentElement.dir;
    return dir === "rtl" ? "ar" : "en";
  } catch {
    return undefined;
  }
}

/** Joins base + path (path may itself be an absolute URL) and appends the query. */
export function buildApiUrl(
  baseUrl: string,
  path: string,
  params?: QueryParams,
): string {
  const base = baseUrl.replace(/\/+$/, "");
  const rel = path.replace(/^\/+/, "");
  let url = /^https?:\/\//i.test(path) ? path : `${base}/${rel}`;

  if (params) {
    const search = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (value === null || value === undefined) continue;
      search.set(key, String(value));
    }
    const qs = search.toString();
    if (qs) url += `${url.includes("?") ? "&" : "?"}${qs}`;
  }
  return url;
}

const tryParseJson = (text: string): { ok: true; value: unknown } | { ok: false } => {
  try {
    return { ok: true, value: JSON.parse(text) };
  } catch {
    return { ok: false };
  }
};

/** Unwraps the `{ data, message }` envelope; unenveloped bodies pass through whole. */
function unwrapEnvelope(json: unknown): { data: unknown; message: string | null } {
  const message =
    isRecord(json) && typeof json.message === "string" ? json.message : null;
  if (isRecord(json) && "data" in json) return { data: json.data, message };
  return { data: json, message };
}

/** Maps a non-2xx response to ApiHttpError, preserving backend error/code/validation detail. */
function toHttpError(status: number, text: string): ApiHttpError {
  const parsed = tryParseJson(text);
  const body = parsed.ok ? parsed.value : undefined;

  let message: string | undefined;
  let code: string | undefined;
  let fieldErrors: Record<string, string[]> | undefined;

  if (isRecord(body)) {
    // Business errors: { error, code }. Validation problems: { title, errors }. Plain: { message }.
    if (typeof body.error === "string" && body.error) message = body.error;
    else if (typeof body.title === "string" && body.title) message = body.title;
    else if (typeof body.message === "string" && body.message) message = body.message;

    if (typeof body.code === "string" && body.code) code = body.code;

    const errors = body.errors;
    if (isRecord(errors)) {
      fieldErrors = {};
      for (const [field, value] of Object.entries(errors)) {
        fieldErrors[field] = Array.isArray(value) ? value.map(String) : [String(value)];
      }
    }
  }

  return new ApiHttpError({
    status,
    message: message ?? `Request failed with status ${status}`,
    code,
    fieldErrors,
    raw: body ?? (text !== "" ? text : undefined),
  });
}

/** Merges caller signal + timeout into one signal for fetch. */
function combineSignals(
  signals: ReadonlyArray<AbortSignal | undefined | null>,
): AbortSignal | undefined {
  const live = signals.filter((s): s is AbortSignal => s != null);
  if (live.length === 0) return undefined;
  if (live.length === 1) return live[0];

  // AbortSignal.any exists in modern Node and browsers; feature-detect with a
  // manual fallback so older runtimes keep working.
  const anySignal = (
    AbortSignal as { any?: (signals: AbortSignal[]) => AbortSignal }
  ).any;
  if (typeof anySignal === "function") return anySignal(live);

  const controller = new AbortController();
  const onAbort = () => controller.abort();
  for (const signal of live) {
    if (signal.aborted) {
      controller.abort();
      break;
    }
    signal.addEventListener("abort", onAbort, { once: true });
  }
  return controller.signal;
}

/** Classifies a fetch rejection into the right ApiError. Caller aborts win over timeouts. */
function classifyFetchError(
  err: unknown,
  context: {
    callerSignal: AbortSignal | undefined;
    timeoutSignal: AbortSignal | undefined;
    timeoutMs: number;
  },
): ApiError {
  if (context.callerSignal?.aborted) return new ApiAbortError();
  if (context.timeoutSignal?.aborted) return new ApiTimeoutError(context.timeoutMs);

  const name =
    isRecord(err) && typeof err.name === "string" ? err.name : "";
  if (name === "AbortError") return new ApiAbortError();
  if (name === "TimeoutError") return new ApiTimeoutError(context.timeoutMs);

  const message =
    err instanceof Error && err.message ? err.message : "Network request failed";
  return new ApiNetworkError(message, { cause: err });
}

/**
 * Creates a B2C API client. Call `createB2cApiClient()` with no arguments for
 * the env-configured default, or pass a `fetchImpl`/`baseUrl` in tests.
 */
export function createB2cApiClient(config: B2cApiClientConfig = {}): B2cApiClient {
  const resolveFetch = (): typeof fetch => {
    const impl = config.fetchImpl ?? globalThis.fetch;
    if (!impl) {
      throw new ApiConfigError("Global fetch is not available in this runtime");
    }
    return impl.bind(globalThis) as typeof fetch;
  };

  async function request<TData>(
    path: string,
    options: ApiRequestOptions = {},
  ): Promise<ApiResult<TData>> {
    const baseUrl = config.baseUrl ?? B2C_API_PREFIX;
    const url = buildApiUrl(baseUrl, path, options.params);
    const method: HttpMethod = options.method ?? "GET";

    const headers = new Headers();
    for (const [key, value] of Object.entries(config.defaultHeaders ?? {})) {
      headers.set(key, value);
    }
    const language =
      options.language ?? config.language ?? detectClientLanguage();
    if (language) headers.set("Accept-Language", language);
    for (const [key, value] of Object.entries(options.headers ?? {})) {
      headers.set(key, value);
    }

    let body: BodyInit | undefined;
    const form =
      options.formData ?? (isFormData(options.body) ? options.body : undefined);
    if (form !== undefined) {
      body = form;
      // Never set Content-Type manually: fetch adds the multipart boundary.
      headers.delete("Content-Type");
    } else if (options.body !== undefined) {
      if (!headers.has("Content-Type")) {
        headers.set("Content-Type", "application/json");
      }
      body = JSON.stringify(options.body);
    }
    if (!headers.has("Accept")) headers.set("Accept", "application/json");

    const timeoutMs =
      options.timeoutMs ?? config.timeoutMs ?? B2C_API_DEFAULT_TIMEOUT_MS;
    const timeoutController = timeoutMs > 0 ? new AbortController() : undefined;
    const timeoutId = timeoutController
      ? setTimeout(() => timeoutController.abort(), timeoutMs)
      : undefined;
    const signal = combineSignals([options.signal, timeoutController?.signal]);

    let response: Response;
    try {
      response = await resolveFetch()(url, { method, headers, body, signal });
    } catch (err) {
      throw classifyFetchError(err, {
        callerSignal: options.signal,
        timeoutSignal: timeoutController?.signal,
        timeoutMs,
      });
    } finally {
      if (timeoutId !== undefined) clearTimeout(timeoutId);
    }

    let text: string;
    try {
      text = await response.text();
    } catch (err) {
      throw new ApiNetworkError("Failed to read the response body", {
        cause: err,
      });
    }

    if (!response.ok) throw toHttpError(response.status, text);

    const expect = options.expect ?? "json";
    if (expect === "none" || text.trim() === "") {
      return { status: response.status, data: null, message: null, raw: null };
    }
    if (expect === "text") {
      return {
        status: response.status,
        data: text as TData,
        message: null,
        raw: text,
      };
    }

    const parsed = tryParseJson(text);
    if (!parsed.ok) throw new ApiMalformedResponseError(response.status, text);
    const { data, message } = unwrapEnvelope(parsed.value);
    return {
      status: response.status,
      data: data as TData | null,
      message,
      raw: parsed.value,
    };
  }

  return {
    request,
    get: <TData = unknown>(path: string, options?: ApiRequestOptions) =>
      request<TData>(path, { ...options, method: "GET" }),
    post: <TData = unknown>(
      path: string,
      body?: unknown,
      options?: ApiRequestOptions,
    ) => request<TData>(path, { ...options, method: "POST", body }),
    put: <TData = unknown>(
      path: string,
      body?: unknown,
      options?: ApiRequestOptions,
    ) => request<TData>(path, { ...options, method: "PUT", body }),
    patch: <TData = unknown>(
      path: string,
      body?: unknown,
      options?: ApiRequestOptions,
    ) => request<TData>(path, { ...options, method: "PATCH", body }),
    delete: <TData = unknown>(path: string, options?: ApiRequestOptions) =>
      request<TData>(path, { ...options, method: "DELETE" }),
    upload: <TData = unknown>(
      path: string,
      formData: FormData,
      options?: ApiRequestOptions,
    ) => request<TData>(path, { ...options, method: "POST", formData }),
  };
}

/** Shared client instance for B2C services. */
export const b2cApiClient = createB2cApiClient();

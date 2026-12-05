/* B2C API transport types — wire shapes only; endpoint DTOs land in service modules. */

/** HTTP verbs the B2C API layer supports. */
export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

/** Query-string parameters. `null` / `undefined` values are dropped; the rest are stringified. */
export type QueryParams = Record<string, string | number | boolean | null | undefined>;

/** Extra per-request headers, merged over the client defaults. */
export type HeaderParams = Record<string, string>;

/** How the client interprets a successful response body. */
export type ApiResponseExpect = "json" | "text" | "none";

/** Per-request configuration. Every field is optional; unset values fall back
 *  to the client-level defaults passed to `createB2cApiClient`. */
export interface ApiRequestOptions {
  /** HTTP method; defaults to "GET" (the verb helpers set this for you). */
  method?: HttpMethod;
  /** Query string appended to the URL; null/undefined entries are dropped.
   *  Named `params` for parity with the B2B client (`apiClient.request`). */
  params?: QueryParams;
  /** JSON-serializable request body. A `FormData` instance is sent as multipart instead. */
  body?: unknown;
  /** Explicit multipart/form-data payload; the boundary Content-Type is left to fetch. */
  formData?: FormData;
  /** Headers merged over (and overriding) the client's default headers. */
  headers?: HeaderParams;
  /** `Accept-Language` for this call ("ar" | "en" per the backend contract). */
  language?: string;
  /** Caller-provided cancellation; composes with the request timeout. */
  signal?: AbortSignal;
  /** Per-request timeout in ms; `<= 0` disables it. Defaults to the client timeout. */
  timeoutMs?: number;
  /**
   * Expected body format; defaults to "json".
   * - "json": parse JSON, unwrap the `{ data }` envelope; empty body → `data: null`.
   * - "text": return the raw body text (e.g. `/health`).
   * - "none": ignore the body entirely.
   */
  expect?: ApiResponseExpect;
}

/** Success envelope documented for the B2C host: `{ "data": …, "message": "…" }`. */
export interface ApiSuccessEnvelope<TData = unknown> {
  data: TData;
  message?: string | null;
}

/** Business-error body: `{ "error": "…", "code": "B2C.…" }`. */
export interface ApiErrorBody {
  error?: string;
  message?: string;
  code?: string;
  [key: string]: unknown;
}

/** ASP.NET Core validation problem (HTTP 422): `errors` maps field name → messages. */
export interface ApiValidationProblem {
  type?: string;
  title?: string;
  status?: number;
  errors?: Record<string, string[]>;
  [key: string]: unknown;
}

/** Normalized result handed back to callers.
 *  `data` is the unwrapped envelope payload (`null` for empty bodies);
 *  `raw` keeps the full parsed body for callers that need envelope siblings. */
export interface ApiResult<TData = unknown> {
  /** HTTP status of the response. */
  status: number;
  /** Envelope `data` (or the whole body when unenveloped); `null` on empty bodies. */
  data: TData | null;
  /** Envelope `message` when present, else `null`. */
  message: string | null;
  /** The full parsed JSON body (or raw text for expect:"text"); `null` when empty. */
  raw: unknown;
}

/** Paging fields the documented endpoints accept (vehicles search, office vehicles). */
export interface PaginationParams {
  pageNumber?: number;
  pageSize?: number;
}

/** Paged list payload. The docs fix `items` (e.g. locations suggest); any
 *  other server fields pass through the index signature until each endpoint's
 *  exact DTO is confirmed during integration. */
export interface PagedResult<TItem = unknown> {
  items: TItem[];
  [key: string]: unknown;
}

/* Centralized B2C API error types — every client failure is an `ApiError`
 * subclass discriminated by `kind`. No auth-specific behaviour: a 401 is
 * reported like any other HTTP error.
 */

/** Discriminator on `ApiError` for switch-style handling. */
export type ApiErrorKind =
  | "config"
  | "network"
  | "timeout"
  | "aborted"
  | "http"
  | "malformed";

/** Base class for every error this layer throws. */
export abstract class ApiError extends Error {
  abstract readonly kind: ApiErrorKind;
}

/** Missing or invalid environment configuration (e.g. B2C_BACKEND_URL). */
export class ApiConfigError extends ApiError {
  readonly kind = "config" as const;

  constructor(message: string) {
    super(message);
    this.name = "ApiConfigError";
  }
}

/** The request never received a response: DNS failure, refused connection,
 *  TLS error, CORS rejection, offline, etc. `cause` keeps the original error. */
export class ApiNetworkError extends ApiError {
  readonly kind = "network" as const;

  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "ApiNetworkError";
  }
}

/** The request exceeded its timeout budget. Distinct from caller aborts. */
export class ApiTimeoutError extends ApiError {
  readonly kind = "timeout" as const;
  /** The timeout that fired, in milliseconds. */
  readonly timeoutMs: number;

  constructor(timeoutMs: number) {
    super(`Request timed out after ${timeoutMs}ms`);
    this.name = "ApiTimeoutError";
    this.timeoutMs = timeoutMs;
  }
}

/** The caller's AbortSignal cancelled the request. Most UIs ignore these. */
export class ApiAbortError extends ApiError {
  readonly kind = "aborted" as const;

  constructor(message = "Request aborted") {
    super(message);
    this.name = "ApiAbortError";
  }
}

/** A non-2xx HTTP response; the backend message is used verbatim.
 * `code` = backend business code (`B2C.*`), `fieldErrors` = ASP.NET Core
 * 422 validation detail, `raw` = the parsed body for diagnostics. */
export class ApiHttpError extends ApiError {
  readonly kind = "http" as const;
  readonly status: number;
  /** Backend business code (e.g. "B2C.RateLimited"), when the body provided one. */
  readonly code: string | undefined;
  /** 422 validation detail: field name → messages. */
  readonly fieldErrors: Record<string, string[]> | undefined;
  /** Parsed error body (or raw text) for diagnostics. */
  readonly raw: unknown;

  constructor(init: {
    status: number;
    message: string;
    code?: string;
    fieldErrors?: Record<string, string[]>;
    raw?: unknown;
  }) {
    super(init.message);
    this.name = "ApiHttpError";
    this.status = init.status;
    this.code = init.code;
    this.fieldErrors = init.fieldErrors;
    this.raw = init.raw;
  }
}

/** The response was successful but the body could not be parsed in the
 *  expected format (e.g. non-JSON text where JSON was required). */
export class ApiMalformedResponseError extends ApiError {
  readonly kind = "malformed" as const;
  readonly status: number;
  /** First bytes of the offending body, for diagnostics. */
  readonly bodySnippet: string;

  constructor(status: number, body: string) {
    super(
      `Malformed response body (HTTP ${status}): expected JSON but the body could not be parsed`,
    );
    this.name = "ApiMalformedResponseError";
    this.status = status;
    this.bodySnippet = body.slice(0, 200);
  }
}

export const isApiError = (err: unknown): err is ApiError => err instanceof ApiError;
export const isApiHttpError = (err: unknown): err is ApiHttpError =>
  err instanceof ApiHttpError;
export const isApiAbortError = (err: unknown): err is ApiAbortError =>
  err instanceof ApiAbortError;
export const isApiTimeoutError = (err: unknown): err is ApiTimeoutError =>
  err instanceof ApiTimeoutError;
export const isApiNetworkError = (err: unknown): err is ApiNetworkError =>
  err instanceof ApiNetworkError;

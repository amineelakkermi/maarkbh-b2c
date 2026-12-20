/* Upstash-Redis B2C session store — SERVER-SIDE ONLY.
 * Implements `B2cSessionStore` over the Upstash REST API with plain fetch —
 * no SDK dependency. Selected by getB2cSessionStore() when a REST endpoint is
 * configured; a shared external store is what lets sessions survive Vercel's
 * isolated, ephemeral serverless instances (each route is a separate function
 * and the in-memory Map is per-process).
 *
 * Configuration (server-only — never NEXT_PUBLIC_): either pair works, both
 * are injected automatically by the corresponding Vercel integration:
 *   KV_REST_API_URL + KV_REST_API_TOKEN                 — Vercel KV
 *   UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN   — Upstash for Redis
 * With neither pair set the caller falls back to the in-memory store
 * (single-process dev). A half-configured pair is a deployment error and
 * throws, like the B2C_BACKEND_URL resolution in ../api/env.ts.
 *
 * Failure semantics: transport/HTTP failures THROW — a retryable 500 keeps
 * the cookie instead of a silent logout scrubbing it. `delete` stays
 * best-effort: the PX TTL bounds every entry anyway.
 */

import { ApiConfigError } from "../api/errors";
import {
  isB2cSessionId,
  type B2cCustomerSession,
  type B2cSessionStore,
} from "./session-store";

/** Upstash endpoint + read/write token resolved from the environment. */
export interface SessionStoreEndpoint {
  readonly url: string;
  readonly token: string;
}

const ENDPOINT_ENV_PAIRS: ReadonlyArray<readonly [string, string]> = [
  ["KV_REST_API_URL", "KV_REST_API_TOKEN"],
  ["UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_REST_TOKEN"],
];

/** The configured session-store endpoint, or null when none is set.
 * @throws {ApiConfigError} on a half-configured pair or a non-http(s) URL. */
export function resolveSessionStoreEndpoint(): SessionStoreEndpoint | null {
  for (const [urlEnv, tokenEnv] of ENDPOINT_ENV_PAIRS) {
    const url = process.env[urlEnv]?.trim() ?? "";
    const token = process.env[tokenEnv]?.trim() ?? "";
    if (!url && !token) continue;
    if (!url || !token) {
      throw new ApiConfigError(
        `${urlEnv} and ${tokenEnv} must be set together — ` +
          `got ${url ? urlEnv : tokenEnv} without its pair`,
      );
    }
    try {
      const parsed = new URL(url);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
        throw new ApiConfigError(
          `Invalid ${urlEnv}: only http:// and https:// REST endpoints are supported`,
        );
      }
    } catch (err) {
      if (err instanceof ApiConfigError) throw err;
      throw new ApiConfigError(
        `Invalid ${urlEnv}="${url}": expected an absolute URL such as https://<db>.upstash.io`,
      );
    }
    return { url: url.replace(/\/+$/, ""), token };
  }
  return null;
}

/** Every entry auto-expires at the refresh token's death — the session's
 *  hard bound, mirroring the in-memory store's lazy eviction. */
const ttlMsOf = (session: B2cCustomerSession): number =>
  Math.max(1, session.refreshExpiresAt - Date.now());

const KEY_PREFIX = "mk:b2c:session:";
const keyOf = (id: string): string => `${KEY_PREFIX}${id}`;

/** A hung or unreachable store must fail the request fast — the browser has
 *  its own timeout and the forwarder treats a throw as a plain 500. */
const COMMAND_TIMEOUT_MS = 10_000;

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

/** Guard on the JSON read back from Redis — a corrupted or foreign value is
 *  treated as "no session", never trusted. */
const isStoredSession = (v: unknown): v is B2cCustomerSession => {
  if (!isRecord(v)) return false;
  return (
    typeof v.accessToken === "string" &&
    typeof v.refreshToken === "string" &&
    typeof v.accessExpiresAt === "number" &&
    typeof v.refreshExpiresAt === "number" &&
    typeof v.accountId === "number" &&
    typeof v.isProfileComplete === "boolean" &&
    typeof v.createdAt === "number"
  );
};

/** Shared server-side store backed by an Upstash REST endpoint — one logical
 *  store across all serverless instances. One `POST /` JSON command per call
 *  (`["GET", key]`, `["SET", key, value, "PX", ms, "XX"]`, `["DEL", key]`). */
export class UpstashB2cSessionStore implements B2cSessionStore {
  constructor(
    private readonly endpoint: SessionStoreEndpoint,
    private readonly fetchImpl: typeof fetch = fetch,
  ) {}

  /** Executes one Upstash command and returns its `result` field.
   * @throws on network failure, timeout, non-2xx, malformed body, or an
   * Upstash `{error}` reply — all retryable server-side failures. */
  private async command(args: readonly (string | number)[]): Promise<unknown> {
    const commandName = String(args[0]);
    let res: Response;
    try {
      res = await this.fetchImpl(this.endpoint.url, {
        method: "POST",
        headers: {
          authorization: `Bearer ${this.endpoint.token}`,
          "content-type": "application/json",
        },
        body: JSON.stringify(args),
        signal: AbortSignal.timeout(COMMAND_TIMEOUT_MS),
        cache: "no-store",
        redirect: "manual",
      });
    } catch (err) {
      const name = err instanceof Error ? err.name : "";
      throw new Error(
        name === "TimeoutError" || name === "AbortError"
          ? `B2C session store timed out on ${commandName}`
          : `B2C session store unreachable on ${commandName}`,
        { cause: err },
      );
    }
    const text = await res.text();
    if (!res.ok) {
      throw new Error(
        `B2C session store rejected ${commandName} (HTTP ${res.status})`,
      );
    }
    let json: unknown;
    try {
      json = JSON.parse(text);
    } catch {
      throw new Error(
        `B2C session store returned a non-JSON response for ${commandName}`,
      );
    }
    if (!isRecord(json)) {
      throw new Error(
        `B2C session store returned an unexpected response for ${commandName}`,
      );
    }
    if (typeof json.error === "string" && json.error !== "") {
      throw new Error(`B2C session store ${commandName} error: ${json.error}`);
    }
    return json.result;
  }

  async create(session: B2cCustomerSession): Promise<string> {
    const id = globalThis.crypto.randomUUID();
    await this.command([
      "SET",
      keyOf(id),
      JSON.stringify(session),
      "PX",
      ttlMsOf(session),
    ]);
    return id;
  }

  async get(id: string): Promise<B2cCustomerSession | null> {
    if (!isB2cSessionId(id)) return null;
    const raw = await this.command(["GET", keyOf(id)]);
    if (typeof raw !== "string" || raw === "") return null;
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return null;
    }
    if (!isStoredSession(parsed)) return null;
    // The PX TTL normally evicts first; the check stays for clock skew.
    if (parsed.refreshExpiresAt <= Date.now()) {
      await this.delete(id);
      return null;
    }
    return parsed;
  }

  async update(id: string, session: B2cCustomerSession): Promise<boolean> {
    if (!isB2cSessionId(id)) return false;
    // XX: only overwrite an existing key — a missing one means the session
    // ended, and re-creating it would resurrect an expired entry.
    const result = await this.command([
      "SET",
      keyOf(id),
      JSON.stringify(session),
      "PX",
      ttlMsOf(session),
      "XX",
    ]);
    return result === "OK";
  }

  async delete(id: string): Promise<void> {
    if (!isB2cSessionId(id)) return;
    try {
      await this.command(["DEL", keyOf(id)]);
    } catch {
      /* best-effort — the PX TTL still bounds the entry's life */
    }
  }
}

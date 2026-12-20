/* B2C customer session store — SERVER-SIDE ONLY.
 * Maps opaque session IDs (the `mk_b2c_session` cookie value) to the
 * customer's token bundle: tokens live only here and in the Authorization
 * header between route handler and backend — never in the browser.
 *
 * The store is in-memory for the single-process dev environment (survives
 * Turbopack HMR via globalThis); per-process memory cannot survive
 * serverless isolation, so getB2cSessionStore() swaps in the shared
 * Upstash-REST store (./session-store-upstash.ts) when an endpoint is
 * configured — no caller changes.
 */

import { parseExpiryMs, type B2CAuthTokensDto } from "./tokens";
import {
  resolveSessionStoreEndpoint,
  UpstashB2cSessionStore,
} from "./session-store-upstash";

/** The customer auth state kept server-side, keyed by the cookie's session ID. */
export interface B2cCustomerSession {
  accessToken: string;
  refreshToken: string;
  /** Epoch ms — when the access token dies (refresh before this). */
  accessExpiresAt: number;
  /** Epoch ms — when the refresh token dies; the session's hard bound. */
  refreshExpiresAt: number;
  accountId: number;
  isProfileComplete: boolean;
  /** Epoch ms — when this store entry was created. */
  createdAt: number;
}

/** Storage contract every backend implements (memory + Upstash REST today). */
export interface B2cSessionStore {
  /** Stores the session under a new opaque ID and returns it. */
  create(session: B2cCustomerSession): Promise<string>;
  /** The stored session, or null when unknown, malformed, or refresh-expired. */
  get(id: string): Promise<B2cCustomerSession | null>;
  /** Replaces a stored session (token rotation). `false` when the id is gone. */
  update(id: string, session: B2cCustomerSession): Promise<boolean>;
  /** Removes a session if present; malformed ids are a no-op. */
  delete(id: string): Promise<void>;
}

/** v4-UUID session IDs — anything else is rejected before a lookup happens. */
const SESSION_ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const isB2cSessionId = (value: unknown): value is string =>
  typeof value === "string" && SESSION_ID_PATTERN.test(value);

declare global {
  var __mkB2cSessionStore: Map<string, B2cCustomerSession> | undefined;
}

const memoryStore: Map<string, B2cCustomerSession> =
  globalThis.__mkB2cSessionStore ?? new Map();
globalThis.__mkB2cSessionStore = memoryStore;

class InMemoryB2cSessionStore implements B2cSessionStore {
  async create(session: B2cCustomerSession): Promise<string> {
    const id = globalThis.crypto.randomUUID();
    memoryStore.set(id, session);
    return id;
  }

  async get(id: string): Promise<B2cCustomerSession | null> {
    if (!isB2cSessionId(id)) return null;
    const session = memoryStore.get(id);
    if (!session) return null;
    // A dead refresh token ends the session — lazily evict on access.
    if (session.refreshExpiresAt <= Date.now()) {
      memoryStore.delete(id);
      return null;
    }
    return session;
  }

  async update(id: string, session: B2cCustomerSession): Promise<boolean> {
    if (!isB2cSessionId(id) || !memoryStore.has(id)) return false;
    memoryStore.set(id, session);
    return true;
  }

  async delete(id: string): Promise<void> {
    if (!isB2cSessionId(id)) return;
    memoryStore.delete(id);
  }
}

const memory = new InMemoryB2cSessionStore();

let selected: B2cSessionStore | null = null;

/** The store in use — callers always go through this accessor, never a class.
 *  A configured REST endpoint (see session-store-upstash.ts) selects the
 *  shared Upstash store so sessions survive across isolated serverless
 *  instances; with no endpoint configured the in-memory store serves the
 *  single-process dev environment. Lazily resolved per process — env is
 *  fixed for the instance's lifetime. */
export function getB2cSessionStore(): B2cSessionStore {
  if (selected) return selected;
  const endpoint = resolveSessionStoreEndpoint();
  if (endpoint) {
    selected = new UpstashB2cSessionStore(endpoint);
    return selected;
  }
  if (process.env.NODE_ENV === "production" || process.env.VERCEL) {
    console.warn(
      "[b2c-session] no session-store endpoint configured " +
        "(KV_REST_API_URL/KV_REST_API_TOKEN or " +
        "UPSTASH_REDIS_REST_URL/UPSTASH_REDIS_REST_TOKEN) — sessions live in " +
        "per-process memory and will not survive serverless isolation",
    );
  }
  selected = memory;
  return selected;
}

/** Maps a token DTO to a stored session. An expiry that can't be parsed
 *  becomes 0, so the session is dead on arrival — fail closed. `createdAt`
 *  is preserved on refresh by passing the previous session's value. */
export function sessionFromTokens(
  dto: B2CAuthTokensDto,
  createdAt = Date.now(),
): B2cCustomerSession {
  return {
    accessToken: dto.accessToken,
    refreshToken: dto.refreshToken,
    accessExpiresAt: parseExpiryMs(dto.accessExpiresAt) ?? 0,
    refreshExpiresAt: parseExpiryMs(dto.refreshExpiresAt) ?? 0,
    accountId: dto.accountId,
    isProfileComplete: dto.isProfileComplete,
    createdAt,
  };
}

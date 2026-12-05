/* B2C customer session store — SERVER-SIDE ONLY.
 * Maps opaque session IDs (the `mk_b2c_session` cookie value) to the
 * customer's token bundle: tokens live only here and in the Authorization
 * header between route handler and backend — never in the browser.
 *
 * The store is in-memory for the single-process dev environment (survives
 * Turbopack HMR via globalThis). `B2cSessionStore` is the interface a Redis
 * adapter will implement later; swap it inside getB2cSessionStore() and no
 * caller changes.
 */

import { parseExpiryMs, type B2CAuthTokensDto } from "./tokens";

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

/** Storage contract every backend implements (memory today, Redis later). */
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

/** The store in use. Swap the implementation here when Redis lands —
 *  callers always go through this accessor, never the class. */
export function getB2cSessionStore(): B2cSessionStore {
  return memory;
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

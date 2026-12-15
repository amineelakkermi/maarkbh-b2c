"use client";

/* Saved cars (the heart) — guests keep `tenantId:vehicleId` vehicles (and the
 * older mock-catalogue keys) in localStorage; a backend session stores them on
 * the account through §3.13 (`GET/POST/DELETE /api/favorites`, Bearer
 * customer). The remote list is mirrored in module state and merged into the
 * same key list every consumer already reads, so one `includes(key)` works
 * for both sources. On sign-in the guest store is merged into the account and
 * only then cleared locally — nothing is dropped when a push fails. */

import { useEffect, useSyncExternalStore } from "react";
import { findGroup } from "./data";
import { b2cApiClient, type ApiResult } from "./api";
import { hasBackendSession, useCustomer } from "./session";

const KEY = "mk-b2c-favorites";
const EVENT = "mk-b2c-favorites-change";
const EMPTY: string[] = [];

// ---------------------------------------------------------------------------
// Keys — one vehicle is `api-{tenantId}-{vehicleId}` (listing.id scheme).
// ---------------------------------------------------------------------------

/** The favorites key for a backend vehicle (identity = tenantId + vehicleId, §3.13). */
export const apiFavoriteKey = (tenantId: number, vehicleId: number) =>
  `api-${tenantId}-${vehicleId}`;

/** Parses an `api-{t}-{v}` key back into the vehicle identity (null for mock keys). */
export const parseApiFavoriteKey = (
  key: string,
): { tenantId: number; vehicleId: number } | null => {
  const m = /^api-(\d+)-(\d+)$/.exec(key);
  return m ? { tenantId: Number(m[1]), vehicleId: Number(m[2]) } : null;
};

// ---------------------------------------------------------------------------
// Guest store — localStorage, newest first.
// ---------------------------------------------------------------------------

let cachedRaw: string | null | undefined;
let cachedValue: string[] = EMPTY;

function readLocal(): string[] {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw === cachedRaw) return cachedValue;
    cachedRaw = raw;
    const parsed = raw ? (JSON.parse(raw) as string[]) : EMPTY;
    // Duplicate keys can't be saved twice — tolerate a hand-edited list anyway.
    cachedValue = parsed.filter((k, i) => parsed.indexOf(k) === i);
    return cachedValue;
  } catch {
    return EMPTY;
  }
}

function writeLocal(next: string[]) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* private mode: not persisted */
  }
  emit();
}

function emit() {
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

// ---------------------------------------------------------------------------
// Backend favorites (§3.13) — the account's list, mirrored while signed in.
// ---------------------------------------------------------------------------

/** One saved vehicle row, as the list/item `data` carries it. */
export type FavoriteItem = {
  tenantId: number;
  vehicleId: number;
  savedKey: string;
  createdAt: string;
};

export type FavoriteList = { items: FavoriteItem[] };

export const listFavorites = (
  options: { signal?: AbortSignal } = {},
): Promise<ApiResult<FavoriteList>> =>
  b2cApiClient.get<FavoriteList>("/favorites", { signal: options.signal });

export const addFavorite = (
  tenantId: number,
  vehicleId: number,
  options: { signal?: AbortSignal } = {},
): Promise<ApiResult<FavoriteItem>> =>
  b2cApiClient.post<FavoriteItem>(
    "/favorites",
    { tenantId, vehicleId },
    { signal: options.signal },
  );

export const removeFavorite = (
  tenantId: number,
  vehicleId: number,
  options: { signal?: AbortSignal } = {},
): Promise<ApiResult<unknown>> =>
  b2cApiClient.delete(`/favorites/${tenantId}/${vehicleId}`, {
    signal: options.signal,
  });

// The account's keys, newest first (the GET order); [] for a guest or before load.
let remoteKeys: string[] = EMPTY;

const remoteKeyOf = (i: FavoriteItem) => apiFavoriteKey(i.tenantId, i.vehicleId);

/** The snapshot every consumer sees: the account list (when the session is
 *  backend-backed) ahead of this device's guest list, without duplicates. */
export function currentFavorites(): string[] {
  const local = readLocal();
  if (!remoteKeys.length || !hasBackendSession()) return local;
  const remote = new Set(remoteKeys);
  return [...remoteKeys, ...local.filter((k) => !remote.has(k))];
}

function applyRemote(key: string, on: boolean) {
  remoteKeys = on
    ? remoteKeys.includes(key)
      ? remoteKeys
      : [key, ...remoteKeys]
    : remoteKeys.filter((k) => k !== key);
  emit();
}

function clearRemote() {
  remoteKeys = EMPTY;
  emit();
}

// ---------------------------------------------------------------------------
// Guest → account merge — once per sign-in, single-flight.
// ---------------------------------------------------------------------------

let syncing: Promise<void> | null = null;
let syncDoneFor: string | undefined;

/** POSTs every local api-* favorite the account doesn't have yet, refreshes
 *  the remote mirror, and clears the guest keys that actually landed. Local
 *  entries that couldn't be pushed stay in the guest store — nothing is
 *  silently discarded. Throws when even the first read fails. */
export function syncFavorites(mark?: string): Promise<void> {
  if (mark && syncDoneFor === mark) return Promise.resolve();
  if (syncing) return syncing;
  syncing = (async () => {
    const serverItems = (await listFavorites()).data?.items ?? [];
    const serverSet = new Set(serverItems.map(remoteKeyOf));

    const localApi = readLocal().flatMap((key) => {
      const id = parseApiFavoriteKey(key);
      return id ? [{ key, id }] : [];
    });
    // Keys the account already holds count as synced; the rest get pushed.
    const guests = localApi.filter((g) => !serverSet.has(g.key));
    const failed = new Set<string>();
    for (const g of guests) {
      try {
        await addFavorite(g.id.tenantId, g.id.vehicleId);
      } catch {
        failed.add(g.key);
      }
    }

    // Refresh the mirror so the pushed entries appear; fall back to the
    // first list + optimistic pushes if the re-read fails.
    let merged = serverItems;
    try {
      merged = (await listFavorites()).data?.items ?? serverItems;
    } catch {
      /* first list + pushes is still accurate */
    }
    remoteKeys = [
      ...merged.map(remoteKeyOf),
      ...guests
        .filter((g) => !failed.has(g.key))
        .map((g) => g.key)
        .filter((k) => !merged.some((i) => remoteKeyOf(i) === k)),
    ];

    // Only successfully synced keys leave the guest store: those already on
    // the account plus the pushes that actually landed.
    const synced = new Set(
      localApi.map((g) => g.key).filter((k) => !failed.has(k)),
    );
    if (synced.size) writeLocal(readLocal().filter((k) => !synced.has(k)));
    else emit();

    if (mark) syncDoneFor = mark;
  })().finally(() => {
    syncing = null;
  });
  return syncing;
}

// ---------------------------------------------------------------------------
// Public API used by the UI.
// ---------------------------------------------------------------------------

/** Saves the key if it isn't saved, removes it if it is. API vehicle keys go
 *  to `/api/favorites` for a backend session (optimistically, reverted on
 *  failure); guest sessions and mock-catalogue keys stay in the local store.
 *  Returns whether it is saved now. */
export function toggleFavorite(key: string) {
  const api = parseApiFavoriteKey(key);
  if (api && hasBackendSession()) {
    const on = !remoteKeys.includes(key);
    applyRemote(key, on);
    void (on
      ? addFavorite(api.tenantId, api.vehicleId)
      : removeFavorite(api.tenantId, api.vehicleId)
    ).catch(() => applyRemote(key, !on));
    return on;
  }
  const cur = readLocal();
  const saved = !cur.includes(key);
  writeLocal(saved ? [key, ...cur] : cur.filter((k) => k !== key));
  return saved;
}

/** Empties the saved cars — the local list always, and best-effort the
 *  account's too when a backend session is active (e.g. account deletion). */
export function clearFavorites() {
  const remote = hasBackendSession() ? remoteKeys : EMPTY;
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    /* private mode */
  }
  cachedRaw = undefined;
  if (remote.length) {
    for (const k of remote) {
      const id = parseApiFavoriteKey(k);
      if (id) void removeFavorite(id.tenantId, id.vehicleId).catch(() => {});
    }
  }
  clearRemote();
}

/** The saved keys, merged from the guest store and — for a backend session —
 *  the account list. Mounting this hook also runs the guest→account merge
 *  once per sign-in and clears the mirror on sign-out. */
export function useFavorites() {
  const { customer, authChecked } = useCustomer();
  const backend = customer?.backend === true;
  const mark = customer ? `${customer.userId ?? customer.mobile}` : "";
  useEffect(() => {
    if (!authChecked) return;
    if (!backend) {
      if (remoteKeys.length) clearRemote();
      syncDoneFor = undefined;
      return;
    }
    void syncFavorites(mark).catch(() => {
      /* guest keys stay local; retried on the next sign-in/mount */
    });
  }, [backend, mark, authChecked]);
  return useSyncExternalStore(subscribe, currentFavorites, () => EMPTY);
}

/** The saved keys (the model itself, or any of its branches' listings) that belong to one model group. */
export function savedKeysOf(saved: string[], groupKey: string) {
  return saved.filter((k) => findGroup(k)?.key === groupKey);
}

/** The heart on a model-level card: removes every saved key of the model if it is saved, otherwise saves the model. */
export function toggleModelFavorite(saved: string[], groupKey: string) {
  const keys = savedKeysOf(saved, groupKey);
  if (keys.length) keys.forEach((k) => toggleFavorite(k));
  else toggleFavorite(groupKey);
}

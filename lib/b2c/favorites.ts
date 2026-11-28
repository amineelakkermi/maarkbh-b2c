"use client";

import { useSyncExternalStore } from "react";
import { findGroup } from "@/lib/b2c/data";

// The cars this browser's customer has saved (the heart), until accounts exist. A key is a model key (lib/b2c/data modelKey, from a model
// card) or one branch's listing id (from a branch card, so hearting one branch leaves the others alone), newest first. Shared by the results cards, the vehicle screens and the profile's favourites tab.

const KEY = "mk-b2c-favorites";
const EVENT = "mk-b2c-favorites-change";
const EMPTY: string[] = [];

let cachedRaw: string | null | undefined;
let cachedValue: string[] = EMPTY;

function read(): string[] {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw === cachedRaw) return cachedValue;
    cachedRaw = raw;
    cachedValue = raw ? (JSON.parse(raw) as string[]) : EMPTY;
    return cachedValue;
  } catch {
    return EMPTY;
  }
}

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

/** Saves the model if it isn't saved, removes it if it is. Returns whether it is saved now. */
export function toggleFavorite(key: string) {
  const cur = read();
  const saved = !cur.includes(key);
  const next = saved ? [key, ...cur] : cur.filter((k) => k !== key);
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* private mode: not persisted */
  }
  window.dispatchEvent(new Event(EVENT));
  return saved;
}

/** Empties the saved cars (the customer's personal list), e.g. when the account is deleted. */
export function clearFavorites() {
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    /* private mode */
  }
  window.dispatchEvent(new Event(EVENT));
}

export function useFavorites() {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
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

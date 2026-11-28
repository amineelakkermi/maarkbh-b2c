"use client";

import { useSyncExternalStore } from "react";

/* The office's own branding, set in Settings → Office Profile and used on the printed contract.
 * Kept client-side (localStorage) until the account API exists; the logo is stored as a data URL. */

export const OFFICE_LOGO_MAX_BYTES = 512 * 1024;
export const OFFICE_LOGO_TYPES = ["image/png", "image/jpeg", "image/svg+xml", "image/webp"];

const KEY = "mk-office-logo";
/** Shown until the office uploads its own (a stored "" means it was removed on purpose). */
export const DEFAULT_OFFICE_LOGO = "/assets/office-logo-saqr.svg";
const listeners = new Set<() => void>();

function read(): string | null {
  try {
    const v = window.localStorage.getItem(KEY);
    return v === null ? DEFAULT_OFFICE_LOGO : v || null;
  } catch { return DEFAULT_OFFICE_LOGO; }
}

export function setOfficeLogo(dataUrl: string | null) {
  try {
    window.localStorage.setItem(KEY, dataUrl ?? "");
  } catch { /* storage blocked — the logo just won't persist */ }
  listeners.forEach((l) => l());
}

/** Reads a picked file as a data URL, or returns an error key when it's the wrong type / too big. */
export function readLogoFile(file: File): Promise<{ url: string } | { error: "type" | "size" }> {
  if (!OFFICE_LOGO_TYPES.includes(file.type)) return Promise.resolve({ error: "type" });
  if (file.size > OFFICE_LOGO_MAX_BYTES) return Promise.resolve({ error: "size" });
  return new Promise((resolve) => {
    const r = new FileReader();
    r.onload = () => resolve({ url: String(r.result) });
    r.readAsDataURL(file);
  });
}

/** The office logo (a data URL, or the sample default) or null when it was removed. */
export function useOfficeLogo(): string | null {
  return useSyncExternalStore(
    (cb) => { listeners.add(cb); window.addEventListener("storage", cb); return () => { listeners.delete(cb); window.removeEventListener("storage", cb); }; },
    read,
    () => null,
  );
}

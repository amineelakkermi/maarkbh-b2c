"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import type { CustomerForm, CustomerType } from "./customer";
import type { OfficeKey } from "./data";
import { isApiHttpError } from "./api";
import { getMyProfile, profileToSession } from "./auth-client";

// The signed-in customer, kept in the browser until a real auth backend exists (the login page accepts any code). It is
// what the headers show as "my account" and what the booking request pre-fills from.

export type CustomerSession = {
  /** Saudi mobile, 9 digits (the sign-in key). */
  mobile: string;
  /** Present once the customer has completed their details (registration or a first request). */
  type?: CustomerType;
  form?: CustomerForm;
  /** Registration date (YYYY-MM-DD). */
  joined?: string;
  /** Profile picture as a data URL; initials are shown when there is none. */
  avatar?: string;
  /** The name shown across the platform (headers, bookings, history). The official name in `form` is what contracts carry; it is never changed by this. */
  displayName?: string;
  /** The customer's platform ID. Stays the same across sign-ins and a phone change; a deleted account that registers again gets a new one. */
  userId?: string;
  /** True when this session came from the backend `/api/me` profile, not the local demo store. */
  backend?: boolean;
};

const KEY = "mk-b2c-customer";
const EVENT = "mk-b2c-customer-change";

let cachedRaw: string | null | undefined;
let cachedValue: CustomerSession | null = null;

function read(): CustomerSession | null {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw === cachedRaw) return cachedValue;
    cachedRaw = raw;
    cachedValue = raw ? (JSON.parse(raw) as CustomerSession) : null;
    return cachedValue;
  } catch {
    return null;
  }
}

/** Whether a customer is signed in right now (reads the saved session directly: safe in an effect, unlike the hook's first render). */
export function isSignedIn() {
  return read() !== null;
}

/** True only for a session hydrated from the real backend (`/api/me`), i.e. one
 *  the session cookie carries a Bearer for. A local/demo session has no server
 *  token, so authenticated endpoints would just 401. */
export function hasBackendSession() {
  return read()?.backend === true;
}

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

const DELETED_KEY = "mk-b2c-deleted-accounts";
const ACCOUNTS_KEY = "mk-b2c-accounts";

/** Every account made in this browser, by mobile: signing out ends the session, not the account. */
function accounts(): Record<string, CustomerSession> {
  try {
    return JSON.parse(window.localStorage.getItem(ACCOUNTS_KEY) ?? "{}") as Record<string, CustomerSession>;
  } catch {
    return {};
  }
}

/** The account registered with this mobile, if there is one. */
export const accountFor = (mobile: string): CustomerSession | null => accounts()[mobile] ?? null;

function keepAccounts(next: Record<string, CustomerSession>) {
  try {
    window.localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(next));
  } catch {
    /* private mode */
  }
}

/** How many times an account with this number has been deleted (kept so that registering again gives a new ID). */
function deletions(mobile: string) {
  try {
    const m = JSON.parse(window.localStorage.getItem(DELETED_KEY) ?? "{}") as Record<string, number>;
    return m[mobile] ?? 0;
  } catch {
    return 0;
  }
}

function newUserId(mobile: string) {
  const n = deletions(mobile);
  return `C-${mobile.slice(-6)}${n > 0 ? `-${n}` : ""}`;
}

/** Deletes the signed-in account: the session ends (every device), the next registration with the same number is a new customer. */
export function deleteAccount() {
  const prev = read();
  if (prev) {
    try {
      const m = JSON.parse(window.localStorage.getItem(DELETED_KEY) ?? "{}") as Record<string, number>;
      m[prev.mobile] = (m[prev.mobile] ?? 0) + 1;
      window.localStorage.setItem(DELETED_KEY, JSON.stringify(m));
    } catch {
      /* private mode */
    }
    const rest = accounts();
    delete rest[prev.mobile];
    keepAccounts(rest);
  }
  saveCustomer(null);
}

/** Set while the customer deliberately signed out — suppresses the once-per-load
 *  /api/me probe so a real server session can't silently sign them back in. */
const SIGNED_OUT_KEY = "mk-b2c-signed-out";

const markSignedOut = (v: boolean) => {
  try {
    if (v) window.localStorage.setItem(SIGNED_OUT_KEY, "1");
    else window.localStorage.removeItem(SIGNED_OUT_KEY);
  } catch {
    /* private mode */
  }
};

const signedOutMarked = () => {
  try {
    return window.localStorage.getItem(SIGNED_OUT_KEY) === "1";
  } catch {
    return false;
  }
};

export function saveCustomer(c: CustomerSession | null) {
  try {
    if (c) {
      // What is already known about this number (the session, else the registered account) is kept unless `c` says otherwise.
      const prev = read();
      const same = prev && prev.mobile === c.mobile ? prev : accountFor(c.mobile);
      const joined =
        c.joined ?? same?.joined ?? new Date().toISOString().slice(0, 10);
      const avatar = "avatar" in c ? c.avatar : same?.avatar;
      const displayName = "displayName" in c ? c.displayName : same?.displayName;
      const userId = c.userId ?? same?.userId ?? newUserId(c.mobile);
      const saved: CustomerSession = { ...same, ...c, joined, avatar, displayName, userId, backend: c.backend === true };
      window.localStorage.setItem(KEY, JSON.stringify(saved));
      const kept = accounts();
      // A changed number (the same account carried over to it) leaves nothing under the old one.
      if (prev && prev.mobile !== saved.mobile && c.userId && c.userId === prev.userId) delete kept[prev.mobile];
      keepAccounts({ ...kept, [saved.mobile]: saved });
      if (saved.backend) markSignedOut(false);
    } else {
      window.localStorage.removeItem(KEY);
      markSignedOut(true);
    }
  } catch {
    /* private mode: the session simply doesn't persist */
  }
  window.dispatchEvent(new Event(EVENT));
}

let sessionProbe: Promise<CustomerSession | null> | null = null;
let sessionProbed = false; // true once the probe has completed this page load
/** Why the last probe failed: "unauthenticated" (401) or "unreachable" (network/5xx). */
let lastProbeError: "unauthenticated" | "unreachable" | null = null;

/** The failure kind of the last /api/me probe this page load (null on success or before it ran). */
export const authProbeError = () => lastProbeError;

/** Fetches `GET /api/me` through the session cookie — the source of truth for
 *  the signed-in customer. The profile populates the local session copy; a
 *  backend 401 drops a server-sourced copy (the forwarder already killed the
 *  cookie). Concurrent callers share one in-flight request. */
export function refreshCustomerSession(): Promise<CustomerSession | null> {
  if (sessionProbe) return sessionProbe;
  sessionProbe = (async () => {
    try {
      const c: CustomerSession = profileToSession(await getMyProfile());
      lastProbeError = null;
      saveCustomer(c);
      return c;
    } catch (err) {
      if (isApiHttpError(err) && err.status === 401) {
        lastProbeError = "unauthenticated";
        if (read()?.backend) saveCustomer(null);
        return null;
      }
      lastProbeError = "unreachable";
      return read(); // network trouble — keep whatever is local
    } finally {
      sessionProbed = true;
      sessionProbe = null;
    }
  })();
  return sessionProbe;
}

/** The signed-in customer (null when signed out, and on the server), plus sign-in / sign-out.
 *  `authChecked` becomes true once the /api/me probe finished this page load — a real
 *  backend session is restored through it, so auth guards should wait for it. */
export function useCustomer() {
  const customer = useSyncExternalStore(subscribe, read, () => null);
  // Skip the probe when it already ran, or when a deliberate sign-out left no local session.
  const [authChecked, setAuthChecked] = useState(
    () => sessionProbed || (signedOutMarked() && !read()),
  );
  const [authError, setAuthError] = useState<string | null>(null);
  useEffect(() => {
    if (authChecked) return;
    let live = true;
    refreshCustomerSession().finally(() => {
      if (!live) return;
      setAuthError(authProbeError() === "unreachable" ? "unreachable" : null);
      setAuthChecked(true);
    });
    return () => {
      live = false;
    };
  }, [authChecked]);
  const signOut = useCallback(() => saveCustomer(null), []);
  const retryAuth = useCallback(() => setAuthChecked(false), []);
  return { customer, signIn: saveCustomer, signOut, authChecked, authError, retryAuth };
}

/** The official name on file ("First Last"), otherwise the mobile number. Contracts use this one, never the display name. */
export function officialName(c: CustomerSession) {
  const n = [c.form?.first, c.form?.last].filter(Boolean).join(" ").trim();
  return n || `0${c.mobile}`;
}

/** The name shown in the interface: the display name when the customer set one, otherwise the official name. */
export function customerName(c: CustomerSession) {
  return c.displayName?.trim() || officialName(c);
}

/** A licence card drawn as an SVG, standing in for a customer's uploaded licence photo in the demo account. */
const DEMO_LICENSE_PHOTO =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="400" viewBox="0 0 640 400"><rect width="640" height="400" rx="28" fill="#eef2fb"/><rect x="0" y="0" width="640" height="84" rx="28" fill="#1c2c63"/><rect x="0" y="56" width="640" height="28" fill="#1c2c63"/><text x="40" y="54" font-family="Arial" font-size="30" fill="#fff" font-weight="bold">Driving Licence · رخصة قيادة</text><rect x="40" y="120" width="150" height="190" rx="14" fill="#c9d3ee"/><circle cx="115" cy="190" r="34" fill="#9aa8d4"/><rect x="72" y="238" width="86" height="56" rx="28" fill="#9aa8d4"/><text x="220" y="160" font-family="Arial" font-size="26" fill="#1c2c63" font-weight="bold">Khaled Al-Ahmadi</text><text x="220" y="204" font-family="Arial" font-size="22" fill="#4a4f73">ID 1089 764 215</text><text x="220" y="244" font-family="Arial" font-size="22" fill="#4a4f73">Class: Private (B)</text><text x="220" y="284" font-family="Arial" font-size="22" fill="#4a4f73">Sample image</text></svg>`,
  );

/** The test account: signing in with this number (0500000000) opens a Saudi citizen with the basic data, licence photo and licence
 *  expiry already filled, so the whole flow can be tried without typing it all in. */
export const DEMO_MOBILE = "500000000";

/** Numbers that already belong to an account (the demo account, plus two for trying the "already used" message).
 *  Stands in for the server-side mobile-availability check. */
const REGISTERED_MOBILES = [DEMO_MOBILE, "511111111", "555555555"];

/** Whether a number is already registered — the mock of the backend's availability check. */
export const mobileTaken = (mobile: string) => REGISTERED_MOBILES.includes(mobile);
export const DEMO_ACCOUNT: CustomerSession = {
  mobile: DEMO_MOBILE,
  type: "saudi",
  form: {
    first: "خالد",
    last: "الأحمدي",
    dob: "1990-05-14",
    email: "khaled@example.com",
    idNo: "1089764215",
    licExp: new Date(new Date().getFullYear() + 3, 5, 30)
      .toISOString()
      .slice(0, 10),
    licPhoto: DEMO_LICENSE_PHOTO,
    // Shown on the profile when present (the system's customer record also holds these).
    licNo: "LIC-88291",
    licPlace: "الرياض",
    address: "الرياض، حي العليا، طريق الملك فهد",
  },
};

/** A rental the customer has already made. Contracts are issued by the branches; these stand in for that history in the test account. */
export type PastContract = {
  id: string;
  car: string;
  office: OfficeKey;
  /** YYYY-MM-DD */
  from: string;
  to: string;
  days: number;
  /** SAR per day, VAT included. */
  rate: number;
  total: number;
  status: "completed" | "expired" | "cancelled";
};

const daysAgo = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString().slice(0, 10);
};
const rental = (
  id: string,
  car: string,
  office: OfficeKey,
  endedDaysAgo: number,
  days: number,
  rate: number,
  status: PastContract["status"] = "completed",
): PastContract => ({
  id,
  car,
  office,
  from: daysAgo(endedDaysAgo + days),
  to: daysAgo(endedDaysAgo),
  days,
  rate,
  total: rate * days,
  status,
});

/** The test account's past contracts, newest first — all before today, so none is open. */
export const DEMO_CONTRACTS: PastContract[] = [
  rental("MK-2410", "Toyota Camry 2024", "najd", 12, 3, 360),
  rental("MK-2392", "Hyundai Elantra 2024", "falcon", 41, 2, 210),
  rental("MK-2371", "Kia Sportage 2024", "tuwaiq", 76, 5, 420),
  rental("MK-2350", "Toyota Camry 2024", "najd", 118, 4, 360, "expired"),
  rental("MK-2329", "Nissan Patrol 2024", "falcon", 160, 3, 780, "cancelled"),
  rental("MK-2298", "Kia Sportage 2024", "tuwaiq", 205, 7, 420),
  rental("MK-2261", "Hyundai Elantra 2024", "najd", 262, 2, 210),
];

"use client";

/* One-time-passcode (OTP) provider — MOCK implementation.
 *
 * There is no auth backend yet: `verifyOtp` accepts any complete, unexpired
 * code after a short delay. This module is the seam where the real OTP
 * service plugs in: request/verify calls, the code's validity window, resend
 * limits and the number lockout all live here so the UI
 * (components/b2c/CodeStep) never has to change when the backend lands. */

/** OTP rules from the project brief: a code is valid for 5 minutes, and after 3 resends the number waits 15 minutes. */
export const OTP_CODE_LENGTH = 4;
export const OTP_VALID_SECONDS = 5 * 60;
export const OTP_MAX_RESENDS = 3;
export const OTP_LOCK_SECONDS = 15 * 60;

/** Numbers that used up their resends, and until when (kept while the app is open, so going back and forth doesn't clear it). */
const LOCKS = new Map<string, number>();
/** The expiry of the code last sent to each number (the mock's pending codes). */
const PENDING = new Map<string, number>();

/** The timestamp until which a number is locked out of resends (0 = not locked). */
export const otpLockedUntil = (mobile: string) => LOCKS.get(mobile) ?? 0;

/** Locks a number out of resends after it used them all; returns the lock's end timestamp. */
export function lockOtp(mobile: string) {
  const until = Date.now() + OTP_LOCK_SECONDS * 1000;
  LOCKS.set(mobile, until);
  return until;
}

/** MOCK: sends a code to the number and returns its expiry. */
export function requestOtp(mobile: string) {
  const expiresAt = Date.now() + OTP_VALID_SECONDS * 1000;
  PENDING.set(mobile, expiresAt);
  return { expiresAt };
}

/** MOCK: verifies the code. Any complete, unexpired code passes after a short delay — replace with the real verify call. */
export function verifyOtp(mobile: string, code: string): Promise<void> {
  return new Promise((resolve, reject) =>
    setTimeout(() => {
      const expiresAt = PENDING.get(mobile);
      if (expiresAt && Date.now() <= expiresAt && code.length === OTP_CODE_LENGTH) {
        PENDING.delete(mobile);
        resolve();
      } else {
        reject(new Error("invalid code"));
      }
    }, 500),
  );
}

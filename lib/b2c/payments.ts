"use client";

import { CreditCard, Smartphone, type LucideIcon } from "lucide-react";

/* Payment gateway provider — MOCK implementation.
 *
 * No payment gateway is wired yet: `chargeBooking` simulates the gateway
 * round-trip and decides the outcome locally. This module is the seam where
 * the real gateway plugs in — the method catalogue, the processing delay and
 * the outcome rule live here so the UI (components/b2c/PaymentModal) never
 * changes when the integration lands. */

export type PaymentMethodKey = "mada" | "card" | "applepay";
export type PaymentMethod = { key: PaymentMethodKey; en: string; ar: string; icon: LucideIcon };

/** The methods the customer can pay with (mada, Visa/Mastercard, Apple Pay). */
export const PAYMENT_METHODS: PaymentMethod[] = [
  { key: "mada", en: "Mada", ar: "مدى", icon: CreditCard },
  { key: "card", en: "Visa / Mastercard", ar: "فيزا / ماستركارد", icon: CreditCard },
  { key: "applepay", en: "Apple Pay", ar: "Apple Pay", icon: Smartphone },
];

/** How long the simulated gateway takes to answer (ms). */
export const PAYMENT_GATEWAY_DELAY_MS = 1400;

export type PaymentOutcome = "paid" | "declined";

/** MOCK: charges the booking. Demo rule: the first Visa / Mastercard try is declined so the retry path can be seen —
 *  every other method, and a card retried after a failure, is paid. */
export function chargeBooking({
  method,
  priorFailures,
}: {
  method: PaymentMethodKey;
  /** How many failed attempts this request already has. */
  priorFailures: number;
}): Promise<PaymentOutcome> {
  const declined = method === "card" && priorFailures === 0;
  return new Promise((resolve) =>
    setTimeout(() => resolve(declined ? "declined" : "paid"), PAYMENT_GATEWAY_DELAY_MS),
  );
}

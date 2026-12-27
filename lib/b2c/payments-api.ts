
/* Customer Payments API — real backend endpoints.
 * Create + confirm + get (Postman "Payments" section); refund, history, logs
 * and webhooks stay out until needed.
 * The amount is computed server-side from the booking request — the client
 * only ever sends the request id, never money or gateway fields.
 */

import { b2cApiClient } from "./api";
import type { ApiRequestOptions, ApiResult } from "./api";

/** The documented create-payment payload — the booking-request id is the
 *  only field; amount/currency/status belong to the backend. */
export interface CreatePaymentPayload {
  bookingRequestId: number;
}

/* Start-payment response (Postman "POST start payment"): the invoice the
 * backend created at Moyasar — our payment id, the hosted checkoutUrl the
 * customer is redirected to, and the amount split (amount is before VAT).
 * Fields are optional at the type level: the runtime still validates id +
 * checkoutUrl before anything is done with them. */
export interface PaymentDto {
  id?: number;
  checkoutUrl?: string;
  amount?: number;
  vatAmount?: number;
  totalAmount?: number;
}

/* The confirm / detail response schema isn't documented ("returns whether it
 * is paid") — the body stays opaque and `paymentIsPaid` only trusts the
 * signals the collection does document (a `paid` flag, or Moyasar's invoice
 * status vocabulary from the webhook example, where "paid" is the only
 * success word). Anything unrecognized reports not-confirmed — a false
 * negative can be re-checked, a false paid cannot. */
export type PaymentStateDto = Record<string, unknown>;

/** sessionStorage slot the return page reads its payment context from — the
 *  Moyasar redirect doesn't carry our internal ids, so they're kept locally
 *  before checkoutUrl is followed. */
export const PENDING_PAYMENT_KEY = "mk_b2c_pending_payment";

/** What the return page needs to pick the payment back up. */
export interface PendingPayment {
  paymentId: number;
  bookingRequestId: number;
  /** The page the customer came from — the paid link returns there. */
  returnTo: string;
}

const positiveInt = (n: number): boolean => Number.isInteger(n) && n >= 1;

/** The hosted checkout URL, or null — only a present HTTPS URL is ever
 *  navigated to (the gateway is never called directly and the field is
 *  validated rather than trusted). */
export function paymentCheckoutUrl(dto: PaymentDto | null | undefined): string | null {
  const raw = dto?.checkoutUrl;
  if (typeof raw !== "string") return null;
  try {
    return new URL(raw).protocol === "https:" ? raw : null;
  } catch {
    return null;
  }
}

/** Whether the confirm/detail body says the payment is paid — only the
 *  documented positive signals; the confirm schema itself is still
 *  unconfirmed, so absence means "not confirmed", never "unpaid". */
export function paymentIsPaid(dto: PaymentStateDto | null | undefined): boolean {
  if (!dto) return false;
  return (
    dto.paid === true ||
    dto.status === "paid" ||
    dto.invoiceStatus === "paid"
  );
}

/** Create a payment for a booking request (`POST /api/b2c/payments`). */
export function createPayment(
  payload: CreatePaymentPayload,
): Promise<ApiResult<PaymentDto>> {
  if (!positiveInt(payload.bookingRequestId)) {
    return Promise.reject(
      new TypeError("bookingRequestId must be a positive integer"),
    );
  }
  return b2cApiClient.post("/b2c/payments", {
    bookingRequestId: payload.bookingRequestId,
  });
}

/** Fetch one payment by id (`GET /api/b2c/payments/{id}`). */
export function getPayment(
  id: number,
  options?: ApiRequestOptions,
): Promise<ApiResult<PaymentStateDto>> {
  if (!positiveInt(id)) {
    return Promise.reject(
      new TypeError("payment id must be a positive integer"),
    );
  }
  return b2cApiClient.get(`/b2c/payments/${id}`, options);
}

/** Confirm a payment after the customer returns from Moyasar
 *  (`POST /api/b2c/payments/{id}/confirm`). */
export function confirmPayment(
  id: number,
  options?: ApiRequestOptions,
): Promise<ApiResult<PaymentStateDto>> {
  if (!positiveInt(id)) {
    return Promise.reject(
      new TypeError("payment id must be a positive integer"),
    );
  }
  return b2cApiClient.post(`/b2c/payments/${id}/confirm`, undefined, options);
}

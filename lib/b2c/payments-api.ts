
/* Customer Payments API — real backend endpoints (Phase 1: create + get only).
 * Confirm, refund, history, logs and webhooks stay out until documented.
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

/* The payment response schema isn't documented yet — the bodies stay opaque
 *  until the contract lands, so no field is invented. */
export type PaymentDto = Record<string, unknown>;

const positiveInt = (n: number): boolean => Number.isInteger(n) && n >= 1;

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
): Promise<ApiResult<PaymentDto>> {
  if (!positiveInt(id)) {
    return Promise.reject(
      new TypeError("payment id must be a positive integer"),
    );
  }
  return b2cApiClient.get(`/b2c/payments/${id}`, options);
}

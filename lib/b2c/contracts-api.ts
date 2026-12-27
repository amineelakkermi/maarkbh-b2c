
/* Customer Contracts API — real backend endpoints (Week 6):
 *  GET /api/contracts                        — the signed-in customer's contracts (paged)
 *  GET /api/contracts/{bookingRequestId}     — one contract by its booking-request id
 * Swagger confirms both routes (Bearer customer) but publishes no response
 * schema, so the DTOs stay minimal + index-signatured — display layers read
 * fields defensively and show only what the backend actually sends.
 * `bookingRequestId` is the documented detail key — NOT an interchangeable
 * contract id.
 */

import { b2cApiClient } from "./api";
import type { ApiRequestOptions, ApiResult } from "./api";

/** One contract row in the customer's list — fields refined from real
 *  responses as they land. */
export interface CustomerContractSummary {
  /** The booking request the contract was issued for — the detail key. */
  bookingRequestId?: number;
  id?: number;
  status?: string;
  [key: string]: unknown;
}

/** Paginated contracts response (same envelope shape as requests). */
export interface CustomerContractsResponse {
  items: CustomerContractSummary[];
  [key: string]: unknown;
}

/** Contract detail — the response schema isn't documented yet, so the body
 *  stays opaque; the page reads fields verbatim. */
export type CustomerContractDetails = Record<string, unknown>;

const positiveInt = (n: number): boolean => Number.isInteger(n) && n >= 1;

/** The customer's contracts (`GET /api/contracts`, Bearer customer). */
export function getCustomerContracts(
  params: { pageNumber?: number; pageSize?: number } = {},
  options?: ApiRequestOptions,
): Promise<ApiResult<CustomerContractsResponse>> {
  return b2cApiClient.get("/contracts", { ...options, params });
}

/** One contract by booking-request id (`GET /api/contracts/{bookingRequestId}`). */
export function getCustomerContract(
  bookingRequestId: number,
  options?: ApiRequestOptions,
): Promise<ApiResult<CustomerContractDetails>> {
  if (!positiveInt(bookingRequestId)) {
    return Promise.reject(
      new TypeError("bookingRequestId must be a positive integer"),
    );
  }
  return b2cApiClient.get(`/contracts/${bookingRequestId}`, options);
}

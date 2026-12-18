
/* Customer Requests API — real backend endpoints.
 * Kept separate from requests.ts, which remains the Mock provider.
 */

import { b2cApiClient } from "./api";
import type { ApiRequestOptions, ApiResult } from "./api";
import { isApiHttpError } from "./api";

/** Payload used to create a customer booking request. */
export interface CreateCustomerRequestPayload {
  tenantId: number;
  branchId: number;
  vehicleId: number;
  pickupPlaceId: number;
  returnPlaceId: number;
  pickupAt: string;
  returnAt: string;
  rentBeforeVat: number;
  extrasAmount: number;
  vatAmount: number;
  totalAmount: number;
}

/** Minimal request summary — fields will be refined from real API responses. */
export interface CustomerRequestSummary {
  id: number;
  status?: string;
  [key: string]: unknown;
}

/** Request details returned by GET /api/requests/{id}. */
export interface CustomerRequestDetails extends CustomerRequestSummary {
  secondsLeft?: number | null;
  holdsUntil?: string | null;
  proposal?: Record<string, unknown> | null;
}

/** Paginated customer requests response. */
export interface CustomerRequestsResponse {
  items: CustomerRequestSummary[];
  [key: string]: unknown;
}

/** Create a booking request. */
export function createCustomerRequest(
  payload: CreateCustomerRequestPayload,
): Promise<ApiResult<CustomerRequestDetails>> {
  return b2cApiClient.post("/requests", payload);
}

/** Get the customer's requests. */
export function getCustomerRequests(
  params: { pageNumber?: number; pageSize?: number } = {},
  options?: ApiRequestOptions,
): Promise<ApiResult<CustomerRequestsResponse>> {
  return b2cApiClient.get("/requests", {
    ...options,
    params,
  });
}

/** Get one request by ID. */
export function getCustomerRequest(
  id: number,
  options?: ApiRequestOptions,
): Promise<ApiResult<CustomerRequestDetails>> {
  return b2cApiClient.get(`/requests/${id}`, options);
}

/** Cancel a request. */
export function cancelCustomerRequest(
  id: number,
): Promise<ApiResult<unknown>> {
  return b2cApiClient.post(`/requests/${id}/cancel`);
}

/** Accept a proposal. */
export function acceptCustomerProposal(
  id: number,
): Promise<ApiResult<unknown>> {
  return b2cApiClient.post(`/requests/${id}/proposal/accept`);
}

/** Decline a proposal. */
export function declineCustomerProposal(
  id: number,
): Promise<ApiResult<unknown>> {
  return b2cApiClient.post(`/requests/${id}/proposal/decline`);
}

/** Check whether an error matches a customer request business code. */
export function isCustomerRequestError(
  error: unknown,
  code: string,
): boolean {
  return isApiHttpError(error) && error.code === code;
}

export const isOpenRequestExists = (error: unknown) =>
  isCustomerRequestError(error, "B2C.Request.OpenRequestExists");

export const isActiveContractExists = (error: unknown) =>
  isCustomerRequestError(error, "B2C.Request.ActiveContractExists");

export const isProfileIncomplete = (error: unknown) =>
  isCustomerRequestError(error, "B2C.Request.ProfileIncomplete");

export const isVehicleUnavailable = (error: unknown) =>
  isCustomerRequestError(error, "B2C.Request.VehicleUnavailable");

export const isOfferMoved = (error: unknown) =>
  isCustomerRequestError(error, "B2C.Request.OfferMoved");

/* Lifecycle — documented request statuses (guide §3.15): the open set is
 * Processing / Approved / Paid / Active (that's what OpenRequestExists
 * counts); the rest are final. Anything unrecognized is treated as
 * non-terminal — it shows a neutral status and stays on the poll, since the
 * backend may still transition it. */
export const REQUEST_TERMINAL_STATUSES: readonly string[] = [
  "Declined",
  "Rejected",
  "Cancelled",
  "Expired",
  "Completed",
];

/** True only for a documented terminal status; unknown statuses are open-ended. */
export const isTerminalRequestStatus = (status?: string | null): boolean =>
  status != null && REQUEST_TERMINAL_STATUSES.includes(status);
/* B2C Vehicles provider — `POST /api/vehicles/search`, request and response
 * per the full frontend API guide (§3.8) and the Postman collection.
 * photoUrls are backend-relative (`/api/vehicles/{t}/{v}/photos/{f}`) — they
 * resolve same-origin through the BFF, no prefixing needed.
 */

import { b2cApiClient } from "./api";
import type { ApiResult } from "./api";
import type { PlaceType } from "./locations";

/** Documented `sort` values ("recommended" | "priceAsc" | "priceDesc"; the
 *  Postman examples also send "nearest"). */
export type VehicleSearchSort =
  | "recommended"
  | "priceAsc"
  | "priceDesc"
  | "nearest";

/** Body of `POST /api/vehicles/search`, per the Postman request contract.
 *  `pickupAt`/`returnAt` are ISO-8601 with offset; `placeId`+`placeType` or
 *  `lat`+`lng` locate the pick-up place. `category`/`bodyType`/`transmission`
 *  take backend spellings ("Economy", "Sedan", "Automatic") — callers map. */
export interface VehicleSearchRequest {
  placeId: number | null;
  placeType: PlaceType | null;
  lat: number | null;
  lng: number | null;
  returnPlaceId: number | null;
  pickupAt: string;
  returnAt: string;
  minDailyRate: number | null;
  maxDailyRate: number | null;
  transmission: string | null;
  seats: number | null;
  category: string | null;
  bodyType: string | null;
  minYear: number | null;
  maxYear: number | null;
  requiresDelivery: boolean | null;
  requiresUnlimitedKm: boolean | null;
  requiresExtraInsurance: boolean | null;
  requiresOtherBranchDropOff: boolean | null;
  requiresInterCityDropOff: boolean | null;
  requiresChildSeat: boolean | null;
  requiresGps: boolean | null;
  tenantIds: number[] | null;
  branchIds: number[] | null;
  sort: VehicleSearchSort | null;
  pageNumber: number;
  pageSize: number;
}

/** Paged `data` envelope shared by the search endpoints. */
export interface PagedResponse<T> {
  items: T[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
  hasPreviousPage: boolean;
  hasNextPage: boolean;
}

/** One model group in the search response (§3.8). `sample*` ids deep-link to
 *  a listing detail; `offers*`/`allows*` drive the card chips. */
export interface VehicleSearchGroup {
  makeCode: string;
  modelCode: string;
  nameAr: string;
  nameEn: string;
  makeNameAr: string;
  makeNameEn: string;
  year: number;
  category: string;
  bodyType: string;
  seats: number;
  transmission: string;
  dailyKilometerLimit: number;
  condition: string | null;
  photoUrls: string[];
  dailyRateFrom: number;
  currency: string;
  billedDays: number | null;
  tripTotalFrom: number | null;
  branchCount: number;
  distanceKm: number | null;
  sampleTenantId: number;
  sampleVehicleId: number;
  sampleBranchId: number;
  offersDelivery: boolean;
  offersUnlimitedKm: boolean;
  offersExtraInsurance: boolean;
  allowsOtherBranchDropOff: boolean;
  allowsInterCityDropOff: boolean;
  autoAcceptRequests: boolean;
  unlimitedKmFee: number | null;
  extraInsuranceFee: number | null;
  otherBranchDropOffFee: number | null;
  offersChildSeat: boolean;
  offersGps: boolean;
}

export type VehicleSearchResponse = PagedResponse<VehicleSearchGroup>;

/** One inter-city return fee entry in the detail contract (§3.11). */
export interface InterCityFee {
  cityPlaceId: number;
  fee: number;
}

/** `GET /api/vehicles/{tenantId}/{vehicleId}` detail contract (§3.11). The
 *  office fleet rows (§3.12) carry the same listing fields. `billedDays` /
 *  `tripTotalFrom` are null when the request omits dates. No plate/VIN. */
export interface VehicleDetail {
  tenantId: number;
  vehicleId: number;
  branchId: number;
  makeCode: string;
  modelCode: string;
  nameAr: string;
  nameEn: string;
  makeNameAr: string;
  makeNameEn: string;
  year: number;
  color: string | null;
  category: string;
  seats: number;
  transmission: string;
  dailyKilometerLimit: number;
  condition: string | null;
  photoUrls: string[];
  dailyRate: number;
  currency: string;
  billedDays: number | null;
  tripTotalFrom: number | null;
  fleetStatus: string | null;
  distanceKm: number | null;
  isAvailableForDates: boolean | null;
  offersDelivery: boolean;
  offersUnlimitedKm: boolean;
  offersExtraInsurance: boolean;
  allowsOtherBranchDropOff: boolean;
  allowsInterCityDropOff: boolean;
  autoAcceptRequests: boolean;
  unlimitedKmFee: number | null;
  extraInsuranceFee: number | null;
  otherBranchDropOffFee: number | null;
  interCityFees: InterCityFee[] | null;
  offersChildSeat: boolean;
  offersGps: boolean;
}

export async function searchVehicles(
  request: VehicleSearchRequest,
  options: { signal?: AbortSignal } = {},
): Promise<ApiResult<VehicleSearchResponse>> {
  return b2cApiClient.post<VehicleSearchResponse>(
    "/vehicles/search",
    request,
    { signal: options.signal },
  );
}

/** `GET /api/vehicles/{tenantId}/{vehicleId}` — one listing's detail. Dates
 *  are optional in the contract; sending them prices the trip
 *  (`billedDays`, `tripTotalFrom`, `isAvailableForDates`). */
export async function getVehicle(
  tenantId: number,
  vehicleId: number,
  options: { pickupAt?: string; returnAt?: string; signal?: AbortSignal } = {},
): Promise<ApiResult<VehicleDetail>> {
  return b2cApiClient.get<VehicleDetail>(`/vehicles/${tenantId}/${vehicleId}`, {
    params: { pickupAt: options.pickupAt, returnAt: options.returnAt },
    signal: options.signal,
  });
}

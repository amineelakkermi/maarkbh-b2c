/* B2C Offices provider — `POST /api/offices/search`, the area offices picker
 * on the results page (§3.9). Selected ids feed `tenantIds`/`branchIds` on
 * `POST /api/vehicles/search`.
 */

import { b2cApiClient } from "./api";
import type { ApiResult } from "./api";
import type { PlaceType } from "./locations";
import type { PagedResponse, VehicleDetail } from "./vehicles";

/** Body of `POST /api/offices/search` — placeId+placeType or lat+lng. */
export interface OfficeSearchRequest {
  placeId: number | null;
  placeType: PlaceType | null;
  lat: number | null;
  lng: number | null;
  pageNumber: number;
  pageSize: number;
}

/** One office branch in the picker list. */
export interface OfficeSearchItem {
  tenantId: number;
  branchId: number;
  nameAr: string;
  nameEn: string;
  cityPlaceId: number;
  lat: number;
  lng: number;
  distanceKm: number | null;
}

export type OfficeSearchResponse = PagedResponse<OfficeSearchItem>;

export async function searchOffices(
  request: OfficeSearchRequest,
  options: { signal?: AbortSignal } = {},
): Promise<ApiResult<OfficeSearchResponse>> {
  return b2cApiClient.post<OfficeSearchResponse>("/offices/search", request, {
    signal: options.signal,
  });
}

/** `GET /api/offices/{tenantId}/{branchId}/vehicles` (§3.12) — one car per
 *  row, same listing fields as the vehicle detail. `pickupAt`/`returnAt` are
 *  required by the contract (missing → 400 `B2C.DatesRequired`). */
export type OfficeVehiclesResponse = PagedResponse<VehicleDetail>;

export async function getOfficeVehicles(
  tenantId: number,
  branchId: number,
  options: {
    pickupAt: string;
    returnAt: string;
    pageNumber?: number;
    pageSize?: number;
    signal?: AbortSignal;
  },
): Promise<ApiResult<OfficeVehiclesResponse>> {
  return b2cApiClient.get<OfficeVehiclesResponse>(
    `/offices/${tenantId}/${branchId}/vehicles`,
    {
      params: {
        pickupAt: options.pickupAt,
        returnAt: options.returnAt,
        pageNumber: options.pageNumber ?? 1,
        pageSize: options.pageSize ?? 50,
      },
      signal: options.signal,
    },
  );
}

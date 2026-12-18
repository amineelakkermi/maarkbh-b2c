/* B2C Offices provider — `POST /api/offices/search`, the area offices picker
 * on the results page (§3.9). Selected ids feed `tenantIds`/`branchIds` on
 * `POST /api/vehicles/search`.
 */

import { b2cApiClient } from "./api";
import type { ApiResult } from "./api";
import { CITIES, OTHER_SAUDI_CITIES } from "./data";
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

/* Backend city placeIds → local city values, derived from the live places
 *  master (`locations/suggest` answers text queries only — there is no
 *  lookup-by-id, and the office search item carries `cityPlaceId` but no city
 *  name). Extend when the backend publishes more cities; an unknown/null id
 *  simply gets no city label. */
const PLACE_ID_TO_CITY_VALUE: Record<number, string> = {
  6: "riyadh",
  9: "dammam",
  11: "makkah",
  15: "buraydah",
};

/** The display name of a `cityPlaceId` from the offices/search response. */
export function placeCityName(
  placeId: number | null | undefined,
): { en: string; ar: string } | null {
  const value = placeId != null ? PLACE_ID_TO_CITY_VALUE[placeId] : undefined;
  if (!value) return null;
  return (
    CITIES.find((c) => c.value === value) ??
    OTHER_SAUDI_CITIES.find((c) => c.value === value) ??
    null
  );
}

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

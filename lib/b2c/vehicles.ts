/* B2C Vehicles provider — the request side of `POST /api/vehicles/search`.
 * The endpoint is documented in the Postman collection but not yet deployed
 * (live probe: 404) and its response schema is undocumented, so the envelope
 * `data` is returned as `unknown`. Wire the UI only once the contract is
 * verified against a live response — do not invent field names.
 */

import { b2cApiClient } from "./api";
import type { ApiResult } from "./api";
import type { PlaceType } from "./locations";

/** Body of `POST /api/vehicles/search`, per the Postman request contract.
 *  `pickupAt`/`returnAt` are ISO-8601 with offset; `placeId`+`placeType` or
 *  `lat`+`lng` locate the pick-up place. Enum values for `transmission`,
 *  `category` and `sort` are undocumented — pass backend strings verbatim. */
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
  sort: string | null;
  pageNumber: number;
  pageSize: number;
}

export async function searchVehicles(
  request: VehicleSearchRequest,
  options: { signal?: AbortSignal } = {},
): Promise<ApiResult<unknown>> {
  return b2cApiClient.post<unknown>("/vehicles/search", request, {
    signal: options.signal,
  });
}

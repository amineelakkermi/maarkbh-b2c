/* B2C Locations provider — the first real backend integration.
 * Wraps `POST /api/locations/suggest` (anonymous, rate-limited) through the
 * shared client; the response stays the documented contract verbatim.
 */

import { b2cApiClient } from "./api";

/** Place_Type values documented for the suggest endpoint. */
export type PlaceType = "City" | "Governorate" | "Region" | "Country";

/** One suggestion item as documented (Master place row). */
export interface PlaceSuggestion {
  placeId: number;
  placeType: PlaceType;
  nameEn: string;
  nameAr: string;
  parentCountryPlaceId?: number | null;
}

export interface SuggestPlacesParams {
  /** Free-text match; optional when `parentPlaceId` is set. */
  q?: string | null;
  limit?: number;
  /** Country `placeId` from a prior suggest → cities under that country. */
  parentPlaceId?: number | null;
  placeTypes?: PlaceType[] | null;
  signal?: AbortSignal;
}

/** Location typeahead; an empty `items` array is a valid result. */
export async function suggestPlaces({
  q = null,
  limit = 10,
  parentPlaceId = null,
  placeTypes = null,
  signal,
}: SuggestPlacesParams = {}): Promise<PlaceSuggestion[]> {
  const res = await b2cApiClient.post<{ items?: PlaceSuggestion[] }>(
    "/locations/suggest",
    { q, limit, parentPlaceId, placeTypes },
    { signal },
  );
  return res.data?.items ?? [];
}

"use client";

import { Suspense, useEffect } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { loadStoredMarketplace } from "@/lib/data";
import { branchHref, findGroup, inCity, nearestListing, refreshCatalogue } from "@/lib/b2c/data";

/** There is no page listing a model's offices: the search always shows the closest one, so a link to a model (a saved car, the landing page's
 *  fleet, an old link) goes straight to that model's car at the nearest office to the searched city, with the trip carried along. */
function ModelRedirect() {
  const { id } = useParams<{ id: string }>();
  const params = useSearchParams();
  const router = useRouter();
  useEffect(() => {
    // Read the catalogue only once mounted (the fleet's saved listings load in the browser), then go.
    loadStoredMarketplace();
    refreshCatalogue();
    const city = params.get("city") ?? "riyadh";
    const inTown = findGroup(id)?.cars.filter((c) => inCity(c, city)) ?? [];
    // Nearest to the delivery spot when one was chosen, else to the city's centre.
    const [lat, lng] = (params.get("del") === "1" ? (params.get("pin") ?? "") : "").split(",").map(Number);
    const from = Number.isFinite(lat) && Number.isFinite(lng) && params.get("pin") ? { lat, lng } : city;
    const query = params.toString();
    const rest = query ? `?${query}` : "";
    router.replace(inTown.length > 0 ? `${branchHref(id, nearestListing(inTown, from).id)}${rest}` : `/b2c/search${rest}`);
  }, [id, params, router]);
  return null;
}

export default function B2CCarDetailsPage() {
  return (
    <Suspense fallback={null}>
      <ModelRedirect />
    </Suspense>
  );
}

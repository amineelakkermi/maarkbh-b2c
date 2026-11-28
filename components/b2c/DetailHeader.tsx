"use client";

import { useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useAdmin } from "@/contexts/AdminContext";
import { SearchHeader } from "./SearchHeader";
import { searchQuery, type SearchValues } from "./SearchBar";
import { ChauffeurSearchModal } from "./ChauffeurSearchModal";

/** Header of the car screens: the shared SearchHeader in "edit" mode (a trip already exists, so the button updates it).
 *  New dates apply on the page itself; a new city means other offices, so that goes back to the results. */
export function DetailHeader({ search }: { search: SearchValues }) {
  const { dir } = useAdmin();
  const ar = dir === "rtl";
  const router = useRouter();
  const pathname = usePathname();
  const current = useSearchParams();
  const [patch, setPatch] = useState<Partial<SearchValues>>({});
  const [chauffeurEditOpen, setChauffeurEditOpen] = useState(false);
  const values: SearchValues = { ...search, ...patch };

  // Once the page's own trip catches up with what was picked, the pending edits are done.
  const searchKey = [search.city, search.near, search.pickup, search.dropoff, search.pickupTime, search.dropoffTime, search.returnCity].join("|");
  const [seenKey, setSeenKey] = useState(searchKey);
  if (seenKey !== searchKey) {
    setSeenKey(searchKey);
    setPatch({});
  }

  const apply = () => {
    if (values.city !== search.city) {
      // Another city is another set of offices (and another map), so the delivery pin is dropped.
      router.push(`/b2c/search?${searchQuery(values).toString()}`);
      return;
    }
    // Same city: only the dates change; the rest of the URL (delivery pin and address) stays.
    const qs = new URLSearchParams(current.toString());
    qs.set("city", values.city);
    qs.set("pickup", values.pickup);
    qs.set("dropoff", values.dropoff);
    qs.set("pickupTime", values.pickupTime);
    qs.set("dropoffTime", values.dropoffTime);
    if (values.returnCity) qs.set("returnCity", values.returnCity);
    else qs.delete("returnCity");
    if (values.near) qs.set("near", values.near);
    else qs.delete("near");
    router.replace(`${pathname}?${qs.toString()}`, { scroll: false });
  };

  return (
    <>
      <SearchHeader
        values={values}
        onChange={(p) => setPatch((prev) => ({ ...prev, ...p }))}
        onSearch={apply}
        mode="edit"
        onEdit={values.driver === "1" ? () => setChauffeurEditOpen(true) : undefined}
      />
      <ChauffeurSearchModal
        open={chauffeurEditOpen}
        onClose={() => setChauffeurEditOpen(false)}
        ar={ar}
        initial={{ place: values.city, date: values.pickup, time: values.pickupTime }}
      />
    </>
  );
}

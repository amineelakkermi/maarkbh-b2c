"use client";

import { List as ListIcon, Map as MapIcon } from "lucide-react";
import { Tabs } from "@/components/ui";

const T = (en: string, ar: string, isAr: boolean) => (isAr ? ar : en);

export type PlaceView = "list" | "map";

/** The List / Map switch at the top of a place picker (the sheet on a phone, the panel under the field on a wide screen): the design system's `Tabs` (the boxed
 *  segmented control, round, stretched to the full width), whose raised segment slides between the two. The wrapper keeps focus where it is on a press, so a field
 *  that closes when it loses focus does not close while its own switch is used. */
export function ListMapSwitch({ view, onChange, ar }: { view: PlaceView; onChange: (view: PlaceView) => void; ar: boolean }) {
  return (
    <div onMouseDown={(e) => e.preventDefault()}>
      <Tabs
        size="md"
        rounded="full"
        fullWidth
        scrollable={false}
        value={view}
        onChange={(v) => onChange(v as PlaceView)}
        items={[
          { value: "list", icon: <ListIcon size={15} aria-hidden="true" />, label: T("List", "القائمة", ar) },
          { value: "map", icon: <MapIcon size={15} aria-hidden="true" />, label: T("Map", "الخريطة", ar) },
        ]}
      />
    </div>
  );
}

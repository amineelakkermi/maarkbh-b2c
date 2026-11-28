"use client";

import { Building2, Truck, UserCheck } from "lucide-react";
import { Badge } from "@/components/ui";
import type { Booking } from "@/lib/data";

const T = (en: string, ar: string, isAr: boolean) => (isAr ? ar : en);

/** Where the car changes hands: a branch, the customer's own location via a delivery service, or an agent collecting it from the customer. */
export type Place = { kind: "branch" | "delivery" | "agent"; name: string };

const KIND = {
  branch: { variant: "neutral" as const, en: "Branch", ar: "فرع", Icon: Building2 },
  delivery: { variant: "info" as const, en: "Delivered to customer", ar: "توصيل للعميل", Icon: Truck },
  agent: { variant: "violet" as const, en: "Agent pickup", ar: "استلام مندوب", Icon: UserCheck },
};

/** Handover (pickup) and receipt (return) places of a booking. `branchName` overrides the branch label per side. */
export function bookingPlaces(
  b: Pick<Booking, "branch" | "pickupPlace" | "returnPlace">,
  ar: boolean,
  branchName?: { pickup?: string; return?: string },
): { pickup: Place; return: Place } {
  const customerLocation = T("Customer's location", "موقع العميل", ar);
  return {
    pickup: b.pickupPlace === "delivery"
      ? { kind: "delivery", name: customerLocation }
      : { kind: "branch", name: branchName?.pickup ?? b.branch },
    return: b.returnPlace === "agent"
      ? { kind: "agent", name: customerLocation }
      : { kind: "branch", name: branchName?.return ?? b.branch },
  };
}

/** Just the type chip — for dense rows (lists, headers). */
export function PlaceBadge({ place, ar }: { place: Place; ar: boolean }) {
  const k = KIND[place.kind];
  return (
    <Badge variant={k.variant} size="sm">
      <k.Icon size={12} />{ar ? k.ar : k.en}
    </Badge>
  );
}

/** Place name with its type chip underneath. */
export function LocationValue({ place, ar }: { place: Place; ar: boolean }) {
  return (
    <div className="flex flex-col items-start gap-2">
      <span>{place.name}</span>
      <PlaceBadge place={place} ar={ar} />
    </div>
  );
}

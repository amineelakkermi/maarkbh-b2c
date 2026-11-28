// What a branch's listing says about extras and policies before a request is sent.
// Policy figures come from the fleet file where it has them (deductible, km cap, extra-km cost, late fee, fuel fee, by model);
// the cancellation tiers are the system's default policy. Extra-service prices are illustrative until each office sets its own.

import { CARS as FLEET, carKeyFor } from "@/lib/data";
import {
  buildCancelTiers,
  DEFAULT_CANCELLATION_POLICY,
  type CancelTier,
} from "@/lib/cancellation";
import {
  DELIVERY_BASE_FEE,
  DELIVERY_PER_KM,
  fleetCarOf,
  otherBranchFee,
  cityReturnFee,
  CITIES,
  cityReturnAgentFee,
  type Listing,
} from "@/lib/b2c/data";

export type ExtraService = {
  key: string;
  labelEn: string;
  labelAr: string;
  /** SAR; null = priced from the customer's location, which has not been set yet. */
  price: number | null;
  unit: "booking" | "day";
  /** Shown under the row, e.g. why it can't be ticked yet. */
  hintEn?: string;
  hintAr?: string;
  /** The customer chose this on the results page but the spot is beyond this branch's delivery radius, so it has no price here. */
  outOfArea?: boolean;
};

const EXTRA_CATALOGUE: Record<string, ExtraService> = {
  childSeat: {
    key: "childSeat",
    labelEn: "Child seat",
    labelAr: "كرسي أطفال",
    price: 30,
    unit: "booking",
  },
  gps: {
    key: "gps",
    labelEn: "GPS navigation",
    labelAr: "ملاحة GPS",
    price: 20,
    unit: "booking",
  },
  unlimitedKm: {
    key: "unlimitedKm",
    labelEn: "Unlimited km",
    labelAr: "كيلومترات مفتوحة",
    price: 40,
    unit: "day",
  },
  // Basic insurance comes with every rental; the comprehensive cover is bought on top, per day (illustrative until offices set their own).
  comprehensiveInsurance: {
    key: "comprehensiveInsurance",
    labelEn: "Comprehensive insurance",
    labelAr: "التأمين الشامل",
    price: 45,
    unit: "day",
  },
  extraDriver: {
    key: "extraDriver",
    labelEn: "Additional driver",
    labelAr: "سائق إضافي",
    price: 50,
    unit: "booking",
  },
  gccEntry: {
    key: "gccEntry",
    labelEn: "GCC entry authorization",
    labelAr: "تفويض دخول دول مجلس التعاون",
    price: 150,
    unit: "booking",
  },
  // Handover services — offered by branches that deliver. Two are priced by distance to the customer's location.
};

/** Keys of the two location-based services; the results page's delivery pin pre-selects them. */
export const DELIVER_KEY = "deliverToCustomer";
export const COLLECT_KEY = "collectFromCustomer";

/** Extras this branch offers on this car: the ones its listing carries, the handover services when it delivers, and the ones
 *  every branch can arrange. `quote` is the delivery fee to the customer's spot, `collectQuote` the fee for collecting from theirs (same spot by default); null when none is set. */
/** The key of the "return in another city" extra, and of its option of a representative collecting the car from the customer there. */
export const RETURN_CITY_KEY = "returnInOtherCity";
export const RETURN_AGENT_KEY = "returnCityAgent";

export function listingExtras(
  car: Listing,
  quote: { fee: number } | null = null,
  collectQuote: { fee: number } | null = quote,
  /** Which of the two location services the customer already chose on the results page. */
  chosen: { deliver: boolean; collect: boolean } = {
    deliver: false,
    collect: false,
  },
  /** The city the customer returns the car in, when it is not the pick-up city. */
  returnCity?: { en: string; ar: string } | null,
): ExtraService[] {
  const own = car.services
    // A car with its own price for unlimited km lists that one only (added below).
    .filter((s) => s !== "delivery" && !(s === "unlimitedKm" && car.unlimitedKmFee))
    .map((s) => EXTRA_CATALOGUE[s])
    .filter(Boolean);
  // Returning in another city replaces the return leg: collection from the customer's spot (a pick-up-city service) and returning at another
  // branch of the pick-up city no longer apply.
  const returnCityValue = returnCity ? CITIES.find((c) => c.en === returnCity.en)?.value : undefined;
  const cityReturn = Boolean(returnCity) && cityReturnFee(car, returnCityValue) !== null;
  const handover: ExtraService[] = car.services.includes("delivery")
    ? [
        {
          key: DELIVER_KEY,
          labelEn: "Delivery to my location",
          labelAr: "تسليم لموقع العميل",
          price: quote?.fee ?? null,
          unit: "booking",
          outOfArea: chosen.deliver && !quote,
          hintEn: quote
            ? undefined
            : chosen.deliver
              ? "Your location is outside this branch's delivery area"
              : "Choose “Delivered to me” on the results page to price it",
          hintAr: quote
            ? undefined
            : chosen.deliver
              ? "موقعك خارج نطاق توصيل هذا الفرع"
              : "اختر «توصيل لموقعي» من نتائج البحث ليُحسب السعر",
        },
        {
          key: COLLECT_KEY,
          labelEn: "Collection from my location",
          labelAr: "استلام من موقع العميل",
          price: collectQuote?.fee ?? null,
          unit: "booking",
          outOfArea: chosen.collect && !collectQuote,
          hintEn: collectQuote
            ? undefined
            : chosen.collect
              ? "Your location is outside this branch's delivery area"
              : "Choose “Collect from me” on the results page to price it",
          hintAr: collectQuote
            ? undefined
            : chosen.collect
              ? "موقعك خارج نطاق توصيل هذا الفرع"
              : "اختر «استلام من موقعي» من نتائج البحث ليُحسب السعر",
        },
      ]
    : [];
  return [
    ...own,
    // The office's own add-on cover for this car, when it set a fee for it.
    ...(car.extraInsuranceFee !== undefined
      ? [{ key: "extraInsurance", labelEn: "Extra insurance", labelAr: "تأمين إضافي", price: car.extraInsuranceFee, unit: "day" as const }]
      : []),
    // Unlimited km, when the office prices it: an add-on by the day.
    ...(car.unlimitedKmFee !== undefined
      ? [{ key: "unlimitedKmFee", labelEn: "Unlimited km", labelAr: "كيلومتر غير محدود", price: car.unlimitedKmFee, unit: "day" as const }]
      : []),
    ...handover.filter((x) => !(cityReturn && x.key === COLLECT_KEY)),
    // Offices with several branches: pick up at one, return at another, for the fee that office sets.
    ...(otherBranchFee(car) !== null && !cityReturn
      ? [
          {
            key: "returnAtOtherBranch",
            labelEn: "Return at another branch of this office",
            labelAr: "الإرجاع في فرع آخر للمكتب",
            price: otherBranchFee(car),
            unit: "booking" as const,
          },
        ]
      : []),
    // Returning in another city: the fee that office sets, already ticked when the search asked for it.
    ...(returnCity && cityReturnFee(car, returnCityValue) !== null
      ? [
          {
            key: RETURN_CITY_KEY,
            labelEn: `Return in ${returnCity.en}`,
            labelAr: `الإرجاع في ${returnCity.ar}`,
            price: cityReturnFee(car, returnCityValue),
            unit: "booking" as const,
          },
          {
            key: RETURN_AGENT_KEY,
            labelEn: `A representative collects the car in ${returnCity.en}`,
            labelAr: `مندوب يستلم السيارة في ${returnCity.ar}`,
            price: cityReturnAgentFee(car, returnCityValue),
            unit: "booking" as const,
          },
        ]
      : []),
    // Offices whose file carries the comprehensive cover offer it here, as a paid extra.
    ...(car.insurance === "comprehensive" ? [EXTRA_CATALOGUE.comprehensiveInsurance] : []),
    EXTRA_CATALOGUE.extraDriver,
    EXTRA_CATALOGUE.gccEntry,
  ];
}

/** Delivery is priced by distance: base fee + per-km, within the delivery radius. */
export const DELIVERY_PRICING = {
  base: DELIVERY_BASE_FEE,
  perKm: DELIVERY_PER_KM,
};

export type ListingPolicies = {
  /** SAR the customer bears per incident; null when the fleet file has none. */
  deductible: number | null;
  /** Daily km allowance, or "unlimited". */
  kmPerDay: number | "unlimited";
  /** SAR per km over the allowance. */
  extraKmCost: number | null;
  /** SAR per hour of late return. */
  lateFeePerHour: number | null;
  /** SAR charged when the car comes back with less fuel than at pickup. */
  fullFuelCost: number | null;
  /** Refund share by time-to-pickup window. */
  cancelTiers: CancelTier[];
  /** Minutes the customer has to pay once a branch accepts (also the car's hold). */
  paymentWindowMin: number;
};

export function listingPolicies(car: Listing): ListingPolicies {
  // A fleet-backed listing uses its own vehicle file; a sample listing falls back to a vehicle of the same model.
  const fleet =
    fleetCarOf(car.id) ?? FLEET.find((c) => c.model === carKeyFor(car.nameEn));
  const unlimited =
    car.services.includes("unlimitedKm") || fleet?.kmCap === "Unlimited";
  return {
    deductible: fleet?.enduranceAmount ?? null,
    kmPerDay: unlimited
      ? "unlimited"
      : typeof fleet?.kmCap === "number"
        ? fleet.kmCap
        : 250,
    extraKmCost: fleet?.extraKmCost ?? null,
    lateFeePerHour: fleet?.lateFeePerHour ?? null,
    fullFuelCost: fleet?.fullFuelCost ?? null,
    cancelTiers: buildCancelTiers(DEFAULT_CANCELLATION_POLICY),
    paymentWindowMin: 20,
  };
}

// What a rental office's fleet file shows the customer about ONE car before a request is sent:
// the vehicle-file photos, the body-damage diagram and the checklist condition (tires, glass, fuel, equipment…).
// Photos come from the shared vehicle-file slots in lib/data. Damage, condition and fuel are illustrative
// values derived from the listing id until each office's real fleet record is wired in.

import { carKeyFor, getCarPhotoEntries } from "@/lib/data";
import type { SketchItem } from "@/lib/tajeer";
import { carDetails, fleetCarOf, idHash, type Listing } from "@/lib/b2c/data";

export type FleetPhoto = { src: string; en: string; ar: string };
export type ConditionTone = "good" | "warn";
export type ConditionItem = {
  key: string;
  labelEn: string;
  labelAr: string;
  valueEn: string;
  valueAr: string;
  tone: ConditionTone;
};
export type OverallCondition = "excellent" | "good" | "fair";

export const OVERALL_LABEL: Record<
  OverallCondition,
  { en: string; ar: string; variant: "success" | "info" | "warning" }
> = {
  excellent: {
    en: "Excellent condition",
    ar: "حالة ممتازة",
    variant: "success",
  },
  good: { en: "Good condition", ar: "حالة جيدة", variant: "info" },
  fair: { en: "Fair condition", ar: "حالة مقبولة", variant: "warning" },
};

// Same 5-step scale the office uses at handover (lib/handover ITEM_OPTIONS), copied rather than imported:
// that module seeds and persists the employee panel's handover store as a side effect of loading.
const SCALE = [
  { value: "medium", en: "Medium", ar: "متوسط" },
  { value: "good", en: "Good", ar: "جيد" },
  { value: "veryGood", en: "Very good", ar: "جيد جدًا" },
  { value: "excellent", en: "Excellent", ar: "ممتاز" },
] as const;

const FUEL = [
  { en: "¼", ar: "¼" },
  { en: "½", ar: "½" },
  { en: "¾", ar: "¾" },
  { en: "Full", ar: "ممتلئ" },
] as const;

// Spots on the diagram's 2196 × 1003 canvas (top-down, front on the right). Notes are "ar / en", like the office's own sketches.
const DAMAGE_SPOTS: SketchItem[] = [
  {
    type: "small-scratch",
    x: 1296,
    y: 768,
    note: "خدش سطحي في الباب الأمامي الأيمن / Light scratch on the front right door",
  },
  {
    type: "deep-scratch",
    x: 406,
    y: 508,
    note: "خدش عميق في الصندوق الخلفي / Deep scratch on the rear trunk",
  },
  {
    type: "bend-in-body",
    x: 191,
    y: 418,
    note: "انحناء بسيط في الصدام الخلفي / Slight dent in the rear bumper",
  },
  {
    type: "small-scratch",
    x: 1700,
    y: 260,
    note: "خدش سطحي في الرفرف الأمامي الأيسر / Light scratch on the front left fender",
  },
  {
    type: "small-scratch",
    x: 960,
    y: 250,
    note: "خدش سطحي في الباب الخلفي الأيسر / Light scratch on the rear left door",
  },
];

export type ListingFleetFile = {
  photos: FleetPhoto[];
  damages: SketchItem[];
  condition: ConditionItem[];
  overall: OverallCondition;
};

/** A fleet-backed listing: everything here is the vehicle file's own record — its photos, the odometer, and the latest condition and
 *  body-damage marks saved on its marketplace listing. */
function fleetFileOf(car: Listing): ListingFleetFile | null {
  const f = fleetCarOf(car.id);
  const l = f?.b2c;
  if (!f || !l) return null;
  const grade = (g: (typeof SCALE)[number]["value"]) =>
    SCALE.find((o) => o.value === g) ?? SCALE[1];
  const rated = (
    key: string,
    labelEn: string,
    labelAr: string,
    g: (typeof SCALE)[number]["value"],
  ): ConditionItem => {
    const o = grade(g);
    return {
      key,
      labelEn,
      labelAr,
      valueEn: o.en,
      valueAr: o.ar,
      tone: o.value === "medium" ? "warn" : "good",
    };
  };
  const fuel = FUEL[l.condition.fuel];
  const d = carDetails(car.id);
  const damageCount = l.damages.length;
  const equip = f.equipment; // undefined = the vehicle has all of its standard equipment
  const has = (k: string) => !equip || equip.includes(k);
  const spareKeyOk = l.condition.spareKey && has("spareKey");
  const condition: ConditionItem[] = [
    {
      key: "odometer",
      labelEn: "Odometer",
      labelAr: "قراءة العداد",
      valueEn: `${d.mileageKm.toLocaleString("en-US")} km`,
      valueAr: `${d.mileageKm.toLocaleString("en-US")} كم`,
      tone: "good",
    },
    {
      key: "maintenance",
      labelEn: "Last maintenance",
      labelAr: "آخر صيانة",
      valueEn: d.lastMaintenanceDate ?? "—",
      valueAr: d.lastMaintenanceDate ?? "—",
      tone: "good",
    },
    {
      key: "fuel",
      labelEn: "Fuel level",
      labelAr: "مستوى الوقود",
      valueEn: fuel.en,
      valueAr: fuel.ar,
      tone: "good",
    },
    {
      key: "smoke",
      labelEn: "Smoke smell",
      labelAr: "رائحة الدخان",
      valueEn: d.smokeSmell ? "Smoke smell" : "None",
      valueAr: d.smokeSmell ? "توجد رائحة" : "لا توجد",
      tone: d.smokeSmell ? "warn" : "good",
    },
    rated("tires", "Tires", "حالة الإطارات", l.condition.tires),
    rated("glass", "Windshield", "حالة الزجاج الأمامي", l.condition.glass),
    {
      key: "body",
      labelEn: "Body & damage",
      labelAr: "الهيكل والأضرار",
      valueEn: damageCount ? `${damageCount} recorded` : "No damage",
      valueAr: damageCount ? `${damageCount} مسجّلة` : "لا أضرار",
      tone: damageCount ? "warn" : "good",
    },
    {
      key: "spareKey",
      labelEn: "Spare key",
      labelAr: "المفتاح الاحتياطي",
      valueEn: spareKeyOk ? "Present" : "Missing",
      valueAr: spareKeyOk ? "موجود" : "غير موجود",
      tone: spareKeyOk ? "good" : "warn",
    },
    {
      key: "spareTire",
      labelEn: "Spare tire",
      labelAr: "الإطار الاحتياطي",
      valueEn: has("spareTire") ? "Present" : "Missing",
      valueAr: has("spareTire") ? "موجود" : "غير موجود",
      tone: has("spareTire") ? "good" : "warn",
    },
    {
      key: "safety",
      labelEn: "Triangle, first aid & extinguisher",
      labelAr: "المثلث والإسعافات والطفاية",
      valueEn: "Present",
      valueAr: "موجودة",
      tone: "good",
    },
  ];
  const issues = condition.filter((c) => c.tone === "warn").length;
  const overall: OverallCondition =
    issues === 0 ? "excellent" : issues <= 2 ? "good" : "fair";
  return {
    photos: getCarPhotoEntries({ id: f.id, model: f.model }),
    damages: l.damages,
    condition,
    overall,
  };
}

export function listingFleetFile(car: Listing): ListingFleetFile {
  const real = fleetFileOf(car);
  if (real) return real;
  const h = idHash(car.id);
  const d = carDetails(car.id);

  const photos = getCarPhotoEntries({ id: -1, model: carKeyFor(car.nameEn) });

  const damageCount = h % 4; // 0–3 recorded marks
  const start = (h >>> 3) % DAMAGE_SPOTS.length;
  const damages = Array.from(
    { length: damageCount },
    (_, i) => DAMAGE_SPOTS[(start + i) % DAMAGE_SPOTS.length],
  );

  const scale = (salt: number) =>
    SCALE[(h >>> salt) % 7 === 0 ? 0 : 1 + ((h >>> salt) % 3)];
  const tires = scale(2);
  const glass = scale(5);
  const fuel = FUEL[(h >>> 4) % FUEL.length];
  const spareKeyMissing = h % 9 === 0;

  const rated = (
    key: string,
    labelEn: string,
    labelAr: string,
    o: (typeof SCALE)[number],
  ): ConditionItem => ({
    key,
    labelEn,
    labelAr,
    valueEn: o.en,
    valueAr: o.ar,
    tone: o.value === "medium" ? "warn" : "good",
  });

  const condition: ConditionItem[] = [
    {
      key: "odometer",
      labelEn: "Odometer",
      labelAr: "قراءة العداد",
      valueEn: `${d.mileageKm.toLocaleString("en-US")} km`,
      valueAr: `${d.mileageKm.toLocaleString("en-US")} كم`,
      tone: "good",
    },
    {
      key: "maintenance",
      labelEn: "Last maintenance",
      labelAr: "آخر صيانة",
      valueEn: d.lastMaintenanceDate ?? "—",
      valueAr: d.lastMaintenanceDate ?? "—",
      tone: "good",
    },
    {
      key: "fuel",
      labelEn: "Fuel level",
      labelAr: "مستوى الوقود",
      valueEn: fuel.en,
      valueAr: fuel.ar,
      tone: "good",
    },
    {
      key: "smoke",
      labelEn: "Smoke smell",
      labelAr: "رائحة الدخان",
      valueEn: d.smokeSmell ? "Smoke smell" : "None",
      valueAr: d.smokeSmell ? "توجد رائحة" : "لا توجد",
      tone: d.smokeSmell ? "warn" : "good",
    },
    rated("tires", "Tires", "حالة الإطارات", tires),
    rated("glass", "Windshield", "حالة الزجاج الأمامي", glass),
    {
      key: "body",
      labelEn: "Body & damage",
      labelAr: "الهيكل والأضرار",
      valueEn: damageCount ? `${damageCount} recorded` : "No damage",
      valueAr: damageCount ? `${damageCount} مسجّلة` : "لا أضرار",
      tone: damageCount ? "warn" : "good",
    },
    {
      key: "spareKey",
      labelEn: "Spare key",
      labelAr: "المفتاح الاحتياطي",
      valueEn: spareKeyMissing ? "Missing" : "Present",
      valueAr: spareKeyMissing ? "غير موجود" : "موجود",
      tone: spareKeyMissing ? "warn" : "good",
    },
    {
      key: "spareTire",
      labelEn: "Spare tire",
      labelAr: "الإطار الاحتياطي",
      valueEn: "Present",
      valueAr: "موجود",
      tone: "good",
    },
    {
      key: "safety",
      labelEn: "Triangle, first aid & extinguisher",
      labelAr: "المثلث والإسعافات والطفاية",
      valueEn: "Present",
      valueAr: "موجودة",
      tone: "good",
    },
  ];

  const issues = condition.filter((c) => c.tone === "warn").length;
  const overall: OverallCondition =
    issues === 0 ? "excellent" : issues <= 2 ? "good" : "fair";
  return { photos, damages, condition, overall };
}

import {
  Crown,
  Flame,
  Infinity as InfinityIcon,
  Leaf,
  Sparkles,
  Users,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { useSyncExternalStore } from "react";
import {
  BRANCHES,
  type Branch,
  CARS as FLEET_CARS,
  CAR_CUTOUTS,
  getOilChangeStatus,
  loadStoredMarketplace,
  OFFICE_NAME,
  type Car as FleetCar,
} from "../data";

/* Illustrative B2C catalogue + search options shared by the landing page and
   the search-results page — real listings come from each office's own fleet
   once the booking API exists. */

/** Which backdrop a location gets on the results page (kept for when a results banner shows a city photo again). */
export type PlaceArt =
  "riyadh" | "jeddah" | "dammam" | "makkah" | "madinah" | "abha" | "airport";

/** Pick-up locations: the six cities plus each city's main airport. */
export const CITIES: {
  value: string;
  en: string;
  ar: string;
  art: PlaceArt;
  lat: number;
  lng: number;
  /** City limits for delivery, as a circle around the centre (km). Airports have none. */ radiusKm?: number;
  airport?: boolean;
  /** A train station (SAR / Haramain), offered next to the airports; like an airport it belongs to its city. */
  station?: boolean;
}[] = [
  {
    value: "riyadh",
    en: "Riyadh",
    ar: "الرياض",
    art: "riyadh",
    radiusKm: 35,
    lat: 24.7136,
    lng: 46.6753,
  },
  {
    value: "jeddah",
    en: "Jeddah",
    ar: "جدة",
    art: "jeddah",
    radiusKm: 30,
    lat: 21.4858,
    lng: 39.1925,
  },
  {
    value: "dammam",
    en: "Dammam",
    ar: "الدمام",
    art: "dammam",
    radiusKm: 20,
    lat: 26.4207,
    lng: 50.0888,
  },
  {
    value: "makkah",
    en: "Makkah",
    ar: "مكة المكرمة",
    art: "makkah",
    radiusKm: 20,
    lat: 21.3891,
    lng: 39.8579,
  },
  {
    value: "madinah",
    en: "Madinah",
    ar: "المدينة المنورة",
    art: "madinah",
    radiusKm: 18,
    lat: 24.5247,
    lng: 39.5692,
  },
  {
    value: "abha",
    en: "Abha",
    ar: "أبها",
    art: "abha",
    radiusKm: 15,
    lat: 18.2164,
    lng: 42.5053,
  },
  {
    value: "riyadh-airport",
    en: "King Khalid Airport, Riyadh",
    ar: "مطار الملك خالد الدولي، الرياض",
    art: "airport",
    lat: 24.9576,
    lng: 46.6988,
    airport: true,
  },
  {
    value: "jeddah-airport",
    en: "King Abdulaziz Airport, Jeddah",
    ar: "مطار الملك عبدالعزيز الدولي، جدة",
    art: "airport",
    lat: 21.6796,
    lng: 39.1565,
    airport: true,
  },
  {
    value: "dammam-airport",
    en: "King Fahd Airport, Dammam",
    ar: "مطار الملك فهد الدولي، الدمام",
    art: "airport",
    lat: 26.4712,
    lng: 49.7979,
    airport: true,
  },
  {
    value: "madinah-airport",
    en: "Prince Mohammad Airport, Madinah",
    ar: "مطار الأمير محمد بن عبدالعزيز، المدينة",
    art: "airport",
    lat: 24.5534,
    lng: 39.7051,
    airport: true,
  },
  {
    value: "abha-airport",
    en: "Abha International Airport",
    ar: "مطار أبها الدولي",
    art: "airport",
    lat: 18.2404,
    lng: 42.6566,
    airport: true,
  },
  {
    value: "riyadh-station",
    en: "Riyadh Railway Station",
    ar: "محطة قطار الرياض",
    art: "riyadh",
    lat: 24.6579,
    lng: 46.7905,
    station: true,
  },
  {
    value: "jeddah-station",
    en: "Haramain Station, Jeddah",
    ar: "محطة قطار الحرمين، جدة",
    art: "jeddah",
    lat: 21.5801,
    lng: 39.2231,
    station: true,
  },
  {
    value: "dammam-station",
    en: "Dammam Railway Station",
    ar: "محطة قطار الدمام",
    art: "dammam",
    lat: 26.3917,
    lng: 50.1168,
    station: true,
  },
  {
    value: "makkah-station",
    en: "Haramain Station, Makkah",
    ar: "محطة قطار الحرمين، مكة المكرمة",
    art: "makkah",
    lat: 21.4119,
    lng: 39.7406,
    station: true,
  },
  {
    value: "madinah-station",
    en: "Haramain Station, Madinah",
    ar: "محطة قطار الحرمين، المدينة",
    art: "madinah",
    lat: 24.4243,
    lng: 39.6561,
    station: true,
  },
];

/** Other cities of the Kingdom, searchable in the location field though no office serves them yet (shown as "coming soon", not selectable). */
export const OTHER_SAUDI_CITIES: { value: string; en: string; ar: string }[] = [
  { value: "taif", en: "Taif", ar: "الطائف" },
  { value: "buraydah", en: "Buraydah", ar: "بريدة" },
  { value: "tabuk", en: "Tabuk", ar: "تبوك" },
  { value: "khamis-mushait", en: "Khamis Mushait", ar: "خميس مشيط" },
  { value: "hail", en: "Hail", ar: "حائل" },
  { value: "hofuf", en: "Hofuf (Al Ahsa)", ar: "الهفوف (الأحساء)" },
  { value: "khobar", en: "Al Khobar", ar: "الخبر" },
  { value: "dhahran", en: "Dhahran", ar: "الظهران" },
  { value: "jubail", en: "Jubail", ar: "الجبيل" },
  { value: "qatif", en: "Qatif", ar: "القطيف" },
  { value: "yanbu", en: "Yanbu", ar: "ينبع" },
  { value: "najran", en: "Najran", ar: "نجران" },
  { value: "jazan", en: "Jazan", ar: "جازان" },
  { value: "al-baha", en: "Al Baha", ar: "الباحة" },
  { value: "arar", en: "Arar", ar: "عرعر" },
  { value: "sakaka", en: "Sakaka", ar: "سكاكا" },
  { value: "al-kharj", en: "Al Kharj", ar: "الخرج" },
  { value: "unaizah", en: "Unaizah", ar: "عنيزة" },
  { value: "al-rass", en: "Al Rass", ar: "الرس" },
  { value: "al-majmaah", en: "Al Majmaah", ar: "المجمعة" },
  { value: "al-zulfi", en: "Al Zulfi", ar: "الزلفي" },
  { value: "hafar-al-batin", en: "Hafar Al Batin", ar: "حفر الباطن" },
  { value: "al-qunfudhah", en: "Al Qunfudhah", ar: "القنفذة" },
  { value: "bisha", en: "Bisha", ar: "بيشة" },
  { value: "sharurah", en: "Sharurah", ar: "شرورة" },
  { value: "duba", en: "Duba", ar: "ضباء" },
  { value: "al-wajh", en: "Al Wajh", ar: "الوجه" },
  { value: "al-ula", en: "AlUla", ar: "العلا" },
  { value: "rabigh", en: "Rabigh", ar: "رابغ" },
  { value: "al-lith", en: "Al Lith", ar: "الليث" },
  { value: "dawadmi", en: "Dawadmi", ar: "الدوادمي" },
  { value: "afif", en: "Afif", ar: "عفيف" },
  { value: "al-dilam", en: "Al Dilam", ar: "الدلم" },
  { value: "wadi-al-dawasir", en: "Wadi ad-Dawasir", ar: "وادي الدواسر" },
  { value: "al-mikhwah", en: "Al Mikhwah", ar: "المخواة" },
  { value: "tarut", en: "Tarut", ar: "تاروت" },
  { value: "ras-tanura", en: "Ras Tanura", ar: "رأس تنورة" },
  { value: "abqaiq", en: "Abqaiq", ar: "بقيق" },
  { value: "neom", en: "NEOM", ar: "نيوم" },
  { value: "thuwal", en: "Thuwal", ar: "ثول" },
];

/** Real districts and landmarks per city (approximate coordinates), offered as one-tap delivery / pick-up spots next to the map. */
export type Place = { en: string; ar: string; lat: number; lng: number };
export const CITY_PLACES: Record<string, Place[]> = {
  riyadh: [
    { en: "Al Olaya", ar: "حي العليا", lat: 24.696, lng: 46.685 },
    { en: "Kingdom Centre", ar: "برج المملكة", lat: 24.7114, lng: 46.6744 },
    { en: "Al Malqa", ar: "حي الملقا", lat: 24.81, lng: 46.6 },
    { en: "Al Nakheel", ar: "حي النخيل", lat: 24.75, lng: 46.633 },
    { en: "Al Yasmin", ar: "حي الياسمين", lat: 24.824, lng: 46.646 },
    { en: "Riyadh Park", ar: "الرياض بارك", lat: 24.7575, lng: 46.629 },
  ],
  jeddah: [
    { en: "Al Hamra", ar: "حي الحمراء", lat: 21.58, lng: 39.15 },
    { en: "Jeddah Corniche", ar: "كورنيش جدة", lat: 21.57, lng: 39.11 },
    { en: "Red Sea Mall", ar: "رد سي مول", lat: 21.629, lng: 39.11 },
    { en: "Al Rawdah", ar: "حي الروضة", lat: 21.58, lng: 39.18 },
  ],
  dammam: [
    { en: "Al Faisaliyah", ar: "حي الفيصلية", lat: 26.43, lng: 50.1 },
    { en: "Dammam Corniche", ar: "كورنيش الدمام", lat: 26.45, lng: 50.11 },
    { en: "Al Shati", ar: "حي الشاطئ", lat: 26.44, lng: 50.115 },
  ],
  makkah: [
    { en: "Near the Haram", ar: "قرب الحرم", lat: 21.4225, lng: 39.8262 },
    { en: "Al Aziziyah", ar: "حي العزيزية", lat: 21.39, lng: 39.87 },
  ],
  madinah: [
    {
      en: "Near the Prophet's Mosque",
      ar: "قرب المسجد النبوي",
      lat: 24.4672,
      lng: 39.6111,
    },
    { en: "Quba", ar: "حي قباء", lat: 24.44, lng: 39.617 },
  ],
  abha: [
    { en: "Abha centre", ar: "وسط أبها", lat: 18.2164, lng: 42.5053 },
    { en: "Al Manhal", ar: "حي المنهل", lat: 18.229, lng: 42.53 },
  ],
};

export type Category = "economy" | "sedan" | "suv" | "luxury";

/* Illustrative catalogue for the landing page only — real listings and
   prices will come from each office's own fleet once the booking API exists. */
export type CarTag = {
  en: string;
  ar: string;
  icon: LucideIcon;
  variant: "info" | "success" | "warning" | "violet";
};

export const TAGS = {
  popular: {
    en: "Popular",
    ar: "الأكثر طلباً",
    icon: Flame,
    variant: "info",
  },
  saver: { en: "Fuel saver", ar: "موفّرة", icon: Leaf, variant: "success" },
  unlimited: {
    en: "Unlimited km",
    ar: "كم مفتوح",
    icon: InfinityIcon,
    variant: "info",
  },
  family: { en: "Family", ar: "عائلية", icon: Users, variant: "success" },
  premium: { en: "Premium", ar: "فاخرة", icon: Crown, variant: "violet" },
  newModel: { en: "New model", ar: "موديل جديد", icon: Sparkles, variant: "success" },
  instant: { en: "Instant booking", ar: "حجز فوري", icon: Zap, variant: "success" },
} satisfies Record<string, CarTag>;

export const CATEGORY_LABEL: Record<Category, { en: string; ar: string }> = {
  economy: { en: "Economy", ar: "اقتصادية" },
  sedan: { en: "Sedan", ar: "سيدان" },
  suv: { en: "SUV", ar: "دفع رباعي" },
  luxury: { en: "Luxury", ar: "فاخرة" },
};

/** Illustrative partner rental offices (not real businesses) — each car is listed by one. `tone` picks the monogram colour. */
export type OfficeKey =
  | "najd"
  | "redsea"
  | "safwa"
  | "falcon"
  | "oasis"
  | "haramain"
  | "wadi"
  | "tuwaiq";
export const OFFICES: Record<
  OfficeKey,
  {
    en: string;
    ar: string;
    tone: "blue" | "mint" | "violet";
    cityEn: string;
    cityAr: string;
    rating: number;
    reviews: number;
    lat: number;
    lng: number;
  }
> = {
  najd: {
    en: "Najd Rent a Car",
    ar: "نجد لتأجير السيارات",
    tone: "blue",
    cityEn: "Riyadh",
    cityAr: "الرياض",
    rating: 4.8,
    reviews: 312,
    lat: 24.7743,
    lng: 46.7386,
  },
  redsea: {
    en: "Red Sea Cars",
    ar: "سيارات البحر الأحمر",
    tone: "mint",
    cityEn: "Jeddah",
    cityAr: "جدة",
    rating: 4.6,
    reviews: 528,
    lat: 21.5433,
    lng: 39.1728,
  },
  safwa: {
    en: "Al Safwa Rent",
    ar: "الصفوة للتأجير",
    tone: "violet",
    cityEn: "Dammam",
    cityAr: "الدمام",
    rating: 4.5,
    reviews: 187,
    lat: 26.3927,
    lng: 49.9777,
  },
  // The office this panel belongs to (OFFICE_NAME): its platform requests and fleet are this one.
  falcon: {
    en: OFFICE_NAME.en,
    ar: OFFICE_NAME.ar,
    tone: "blue",
    cityEn: "Riyadh",
    cityAr: "الرياض",
    rating: 4.7,
    reviews: 264,
    lat: 24.6877,
    lng: 46.7219,
  },
  oasis: {
    en: "Oasis Rent",
    ar: "واحة للتأجير",
    tone: "mint",
    cityEn: "Abha",
    cityAr: "أبها",
    rating: 4.4,
    reviews: 96,
    lat: 18.2465,
    lng: 42.5117,
  },
  haramain: {
    en: "Haramain Cars",
    ar: "الحرمين للسيارات",
    tone: "violet",
    cityEn: "Madinah",
    cityAr: "المدينة",
    rating: 4.9,
    reviews: 451,
    lat: 24.4672,
    lng: 39.6111,
  },
  wadi: {
    en: "Wadi Cars",
    ar: "وادي للسيارات",
    tone: "mint",
    cityEn: "Makkah",
    cityAr: "مكة المكرمة",
    rating: 4.7,
    reviews: 203,
    lat: 21.4225,
    lng: 39.8262,
  },
  tuwaiq: {
    en: "Tuwaiq Rent",
    ar: "طويق للتأجير",
    tone: "blue",
    cityEn: "Riyadh",
    cityAr: "الرياض",
    rating: 4.6,
    reviews: 142,
    lat: 24.6408,
    lng: 46.7728,
  },
};

/* A customer can only rent from an office in their own city, so the search city also decides which offices (and cars) exist for them.
   Airports and train stations belong to their city: "riyadh-airport" searches Riyadh's offices. */
export const baseCity = (value: string) => value.replace(/-(airport|station)$/, "");

/** The CITIES value of the city an office is in. */
export const officeCity = (office: OfficeKey) =>
  CITIES.find((c) => !c.airport && c.en === OFFICES[office].cityEn)?.value ??
  "";

/** Whether an office is in the city (or the city's airport) the customer searched. */
export const inCity = (car: { office: OfficeKey; city?: string }, cityValue: string) =>
  (car.city ?? officeCity(car.office)) === baseCity(cityValue);

/** Where a listing's car is picked up: its branch when it has one, else its office. */
export const listingPoint = (car: { office: OfficeKey; lat?: number; lng?: number }) =>
  car.lat != null && car.lng != null
    ? { lat: car.lat, lng: car.lng }
    : { lat: OFFICES[car.office].lat, lng: OFFICES[car.office].lng };

/** Saudi VAT. Listed prices are final and already include it. */
export const VAT_PERCENT = 15;

/* Delivery to the customer's pin: SAR = base + per-km × road distance from the
   car's office, and only within MAX_KM. Illustrative rates — each office will set its own. */
export const DELIVERY_BASE_FEE = 20;
export const DELIVERY_PER_KM = 3;
export const DELIVERY_MAX_KM = 40;

/** Straight-line distance in km (haversine) — a stand-in for the routing API's road distance. */
export function distanceKm(
  aLat: number,
  aLng: number,
  bLat: number,
  bLng: number,
) {
  const rad = (d: number) => (d * Math.PI) / 180;
  const h =
    Math.sin(rad(bLat - aLat) / 2) ** 2 +
    Math.cos(rad(aLat)) *
      Math.cos(rad(bLat)) *
      Math.sin(rad(bLng - aLng) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

/** Delivery quote from an office to a pin, or null when the pin is outside the office's delivery radius. */
export function deliveryQuote(
  from: OfficeKey | { office: OfficeKey; lat?: number; lng?: number },
  lat: number,
  lng: number,
) {
  const o = listingPoint(typeof from === "string" ? { office: from } : from);
  const km = distanceKm(o.lat, o.lng, lat, lng);
  if (km > DELIVERY_MAX_KM) return null;
  return {
    km: Math.round(km * 10) / 10,
    fee: Math.round(DELIVERY_BASE_FEE + km * DELIVERY_PER_KM),
  };
}

/** Results page filtered to one rental office. */
export const officeHref = (key: OfficeKey) =>
  `/b2c/search?city=${officeCity(key)}&office=${key}`;

export type Transmission = "automatic" | "manual";
export type Insurance = "basic" | "comprehensive";
export type Service = "childSeat" | "gps" | "unlimitedKm" | "delivery" | "interBranch";
export type Make =
  | "hyundai"
  | "toyota"
  | "kia"
  | "mazda"
  | "nissan"
  | "chevrolet"
  | "mg"
  | "honda";

export const MAKE_LABEL: Record<Make, { en: string; ar: string }> = {
  hyundai: { en: "Hyundai", ar: "هيونداي" },
  toyota: { en: "Toyota", ar: "تويوتا" },
  kia: { en: "Kia", ar: "كيا" },
  mazda: { en: "Mazda", ar: "مازدا" },
  nissan: { en: "Nissan", ar: "نيسان" },
  chevrolet: { en: "Chevrolet", ar: "شيفروليه" },
  mg: { en: "MG", ar: "إم جي" },
  honda: { en: "Honda", ar: "هوندا" },
};

export const SERVICE_LABEL: Record<Service, { en: string; ar: string }> = {
  childSeat: { en: "Child seat", ar: "كرسي أطفال" },
  gps: { en: "GPS navigation", ar: "ملاحة GPS" },
  unlimitedKm: { en: "Unlimited km", ar: "كيلومترات مفتوحة" },
  delivery: { en: "Delivery to address", ar: "توصيل للعنوان" },
  interBranch: { en: "Drop off at another branch", ar: "التسليم في فرع آخر" },
};

/** A feature a car card can show. Office features are what one office offers on its own car (its terms and services); general features are
 *  the ones every office listing the model has, so they belong to the model and sit on the results card. */
export type FeatureKey = "instantApproval" | "unlimitedKm" | "delivery" | "gps" | "childSeat" | "interBranch";
export const FEATURE_LABEL: Record<FeatureKey, { en: string; ar: string }> = {
  instantApproval: { en: "Instant approval", ar: "قبول تلقائي" },
  unlimitedKm: SERVICE_LABEL.unlimitedKm,
  delivery: { en: "Car delivery", ar: "توصيل السيارة" },
  gps: SERVICE_LABEL.gps,
  childSeat: SERVICE_LABEL.childSeat,
  interBranch: SERVICE_LABEL.interBranch,
};
const FEATURE_ORDER: FeatureKey[] = ["delivery", "instantApproval", "unlimitedKm", "interBranch", "gps", "childSeat"];

/** The features of one office's listing (the card of a model's offices). */
export function officeFeatures(car: Pick<Listing, "services" | "autoAccept">): FeatureKey[] {
  return FEATURE_ORDER.filter((f) => (f === "instantApproval" ? Boolean(car.autoAccept) : car.services.includes(f)));
}

/** The general features of a model: those every one of its listings has (the card in the results). */
export function generalFeatures(cars: Pick<Listing, "services" | "autoAccept">[]): FeatureKey[] {
  return cars.length ? FEATURE_ORDER.filter((f) => cars.every((c) => officeFeatures(c).includes(f))) : [];
}

export const INSURANCE_LABEL: Record<Insurance, { en: string; ar: string }> = {
  basic: { en: "Basic", ar: "أساسي" },
  comprehensive: { en: "Comprehensive", ar: "شامل" },
};

export const TRANSMISSION_LABEL: Record<
  Transmission,
  { en: string; ar: string }
> = {
  automatic: { en: "Automatic", ar: "أوتوماتيك" },
  manual: { en: "Manual", ar: "يدوي" },
};

/** Daily-price bands for the filter chips (SAR per day, upper bound exclusive; null = open ended). */
export const PRICE_BANDS = [
  { key: "lt150", min: 0, max: 150, en: "< 150", ar: "\u200E< 150\u200E" },
  { key: "150-249", min: 150, max: 250, en: "150 – 249", ar: "150 - 249" },
  { key: "250-399", min: 250, max: 400, en: "250 – 399", ar: "250 - 399" },
  { key: "gte400", min: 400, max: null, en: "400+", ar: "\u200E400+\u200E" },
] as const;
export type PriceBandKey = (typeof PRICE_BANDS)[number]["key"];

/** One office's listing of a car. */
export interface Listing {
  id: string;
  /** Shown on the landing page's car section (the full list is for the results page). */
  featured?: boolean;
  category: Category;
  office: OfficeKey;
  /** CITIES value and pin of the branch the car is at, when it differs from the office's own city (fleet listings). */
  city?: string;
  lat?: number;
  lng?: number;
  make: Make;
  nameEn: string;
  nameAr: string;
  year: number;
  img: string;
  seats: number;
  transmission: Transmission;
  insurance: Insurance;
  services: Service[];
  tag: CarTag;
  perDay: number;
  /** Struck-through list price, when the sample card shows an offer. */
  wasPerDay?: number;
  /** Fleet listings: the office's own terms for dropping this car elsewhere (see {@link otherBranchFee}, {@link cityReturnFee}). */
  otherBranchFee?: number;
  /** Fleet listings: the office's fee (SAR per day) for the extra insurance add-on; absent = not offered. */
  extraInsuranceFee?: number;
  /** Fleet listings: the fee (SAR per day) for unlimited km as an add-on; absent = none. */
  unlimitedKmFee?: number;
  returnCities?: { city: string; fee: number }[];
  /** Fleet listings: requests are accepted without the receptionist. */
  autoAccept?: boolean;
  /** Fleet listings: the office's fee (SAR per day, VAT included) for renting this car with a driver; absent = not offered. */
  driverDailyFee?: number;
  /** Paint of this branch's car (a CAR_COLORS Arabic name); without it the colour is read from the photo. */
  color?: string;
}

/** Rented by the month: the length of a monthly rental, in days. */
export const MONTHLY_DAYS = 30;

/** Sample monthly offers, by model: the percent taken off the daily rate when a car of this model is rented for a month, at any office. Offices will set
 *  their own on the fleet screen; until then a few models carry one, so the landing page's offers section has something to show (and the car's page, which
 *  opens at whichever office is nearest, prices it the same). */
const MONTHLY_DISCOUNTS: Record<string, number> = {
  "hyundai-elantra": 20,
  "toyota-camry": 15,
  "kia-sportage": 25,
  "mazda-cx-5": 22,
  "nissan-patrol": 18,
  "hyundai-sonata": 12,
};

/** The monthly discount (percent) this car's model carries; null when it has none. */
export const monthlyDiscountOf = (car: Pick<Listing, "nameEn">): number | null => MONTHLY_DISCOUNTS[modelKey(car)] ?? null;

/** The car as a monthly offer: its daily rate cut by the discount (the full rate kept as the struck-through one), or null when it has no offer. */
export function monthlyOffer(car: Listing): Listing | null {
  const pct = monthlyDiscountOf(car);
  if (pct === null) return null;
  return { ...car, wasPerDay: car.perDay, perDay: Math.round(car.perDay * (1 - pct / 100)) };
}

/** The illustrative catalogue: offices that aren't connected to a fleet yet keep these sample listings. */
const SAMPLE_CARS: Listing[] = [
  {
    id: "hyundai-elantra",
    featured: true,
    category: "economy",
    office: "najd",
    make: "hyundai",
    nameEn: "Hyundai Elantra",
    nameAr: "هيونداي إلنترا",
    year: 2024,
    img: "/assets/cars/elantra_cutout.webp",
    seats: 5,
    transmission: "manual",
    insurance: "basic",
    services: ["gps", "delivery"],
    tag: TAGS.saver,
    perDay: 110,
  },
  {
    id: "toyota-camry",
    featured: true,
    category: "sedan",
    office: "redsea",
    make: "toyota",
    nameEn: "Toyota Camry",
    nameAr: "تويوتا كامري",
    year: 2025,
    img: "/assets/cars/camry_cutout.webp",
    seats: 5,
    transmission: "automatic",
    insurance: "comprehensive",
    services: ["gps", "childSeat", "delivery"],
    tag: TAGS.popular,
    perDay: 180,
    wasPerDay: 195,
  },
  {
    id: "hyundai-sonata",
    featured: true,
    category: "sedan",
    office: "safwa",
    make: "hyundai",
    nameEn: "Hyundai Sonata",
    nameAr: "هيونداي سوناتا",
    year: 2023,
    img: "/assets/cars/sonata_cutout.webp",
    seats: 5,
    transmission: "automatic",
    insurance: "basic",
    services: ["unlimitedKm", "gps"],
    tag: TAGS.unlimited,
    perDay: 170,
  },
  {
    id: "kia-sportage",
    featured: true,
    category: "suv",
    office: "falcon",
    make: "kia",
    nameEn: "Kia Sportage",
    nameAr: "كيا سبورتاج",
    year: 2024,
    img: "/assets/cars/sportage_cutout.webp",
    seats: 5,
    transmission: "automatic",
    insurance: "comprehensive",
    services: ["childSeat", "gps"],
    tag: TAGS.popular,
    perDay: 230,
    wasPerDay: 250,
  },
  {
    id: "mazda-cx-5",
    featured: true,
    category: "suv",
    office: "oasis",
    make: "mazda",
    nameEn: "Mazda CX-5",
    nameAr: "مازدا CX-5",
    year: 2025,
    img: "/assets/cars/cx5_cutout.webp",
    seats: 5,
    transmission: "automatic",
    insurance: "comprehensive",
    services: ["unlimitedKm", "gps", "delivery"],
    tag: TAGS.unlimited,
    perDay: 250,
  },
  {
    id: "nissan-patrol",
    featured: true,
    category: "suv",
    office: "haramain",
    make: "nissan",
    nameEn: "Nissan Patrol",
    nameAr: "نيسان باترول",
    year: 2024,
    img: "/assets/cars/patrol_cutout.webp",
    seats: 7,
    transmission: "automatic",
    insurance: "comprehensive",
    services: ["childSeat", "unlimitedKm", "gps", "delivery"],
    tag: TAGS.family,
    perDay: 520,
  },
  {
    id: "kia-sportage-najd",
    category: "suv",
    office: "najd",
    make: "kia",
    nameEn: "Kia Sportage",
    nameAr: "كيا سبورتاج",
    year: 2024,
    img: "/assets/cars/sportage_cutout.webp",
    seats: 5,
    transmission: "automatic",
    insurance: "comprehensive",
    services: ["gps", "childSeat", "delivery"],
    tag: TAGS.unlimited,
    perDay: 225,
  },
  {
    id: "toyota-camry-najd",
    category: "sedan",
    office: "najd",
    make: "toyota",
    nameEn: "Toyota Camry",
    nameAr: "تويوتا كامري",
    year: 2024,
    img: "/assets/cars/camry_cutout.webp",
    seats: 5,
    transmission: "automatic",
    insurance: "comprehensive",
    services: ["gps", "unlimitedKm"],
    tag: TAGS.popular,
    perDay: 178,
  },
  {
    id: "hyundai-elantra-redsea",
    category: "economy",
    office: "redsea",
    make: "hyundai",
    nameEn: "Hyundai Elantra",
    nameAr: "هيونداي إلنترا",
    year: 2025,
    img: "/assets/cars/elantra_cutout.webp",
    seats: 5,
    transmission: "manual",
    insurance: "basic",
    services: ["gps", "delivery"],
    tag: TAGS.popular,
    perDay: 120,
  },
  {
    id: "mazda-cx-5-redsea",
    category: "suv",
    office: "redsea",
    make: "mazda",
    nameEn: "Mazda CX-5",
    nameAr: "مازدا CX-5",
    year: 2024,
    img: "/assets/cars/cx5_cutout.webp",
    seats: 5,
    transmission: "automatic",
    insurance: "comprehensive",
    services: ["childSeat", "gps"],
    tag: TAGS.unlimited,
    perDay: 260,
    wasPerDay: 275,
  },
  {
    id: "nissan-patrol-safwa",
    category: "suv",
    office: "safwa",
    make: "nissan",
    nameEn: "Nissan Patrol",
    nameAr: "نيسان باترول",
    year: 2023,
    img: "/assets/cars/patrol_cutout.webp",
    seats: 7,
    transmission: "automatic",
    insurance: "comprehensive",
    services: ["childSeat", "unlimitedKm", "gps"],
    tag: TAGS.family,
    perDay: 500,
  },
  {
    id: "hyundai-elantra-safwa",
    category: "economy",
    office: "safwa",
    make: "hyundai",
    nameEn: "Hyundai Elantra",
    nameAr: "هيونداي إلنترا",
    year: 2023,
    img: "/assets/cars/elantra_cutout.webp",
    seats: 5,
    transmission: "manual",
    insurance: "basic",
    services: ["unlimitedKm"],
    tag: TAGS.saver,
    perDay: 105,
  },
  {
    id: "toyota-camry-falcon",
    category: "sedan",
    office: "falcon",
    make: "toyota",
    nameEn: "Toyota Camry",
    nameAr: "تويوتا كامري",
    year: 2024,
    img: "/assets/cars/camry_cutout.webp",
    seats: 5,
    transmission: "automatic",
    insurance: "basic",
    services: ["gps", "delivery"],
    tag: TAGS.popular,
    perDay: 175,
  },
  {
    id: "hyundai-sonata-falcon",
    category: "sedan",
    office: "falcon",
    make: "hyundai",
    nameEn: "Hyundai Sonata",
    nameAr: "هيونداي سوناتا",
    year: 2024,
    img: "/assets/cars/sonata_cutout.webp",
    seats: 5,
    transmission: "automatic",
    insurance: "comprehensive",
    services: ["gps", "childSeat"],
    tag: TAGS.popular,
    perDay: 165,
    wasPerDay: 180,
  },
  {
    id: "kia-sportage-oasis",
    category: "suv",
    office: "oasis",
    make: "kia",
    nameEn: "Kia Sportage",
    nameAr: "كيا سبورتاج",
    year: 2025,
    img: "/assets/cars/sportage_cutout.webp",
    seats: 5,
    transmission: "automatic",
    insurance: "comprehensive",
    services: ["gps", "unlimitedKm", "delivery"],
    tag: TAGS.popular,
    perDay: 240,
  },
  {
    id: "hyundai-elantra-oasis",
    category: "economy",
    office: "oasis",
    make: "hyundai",
    nameEn: "Hyundai Elantra",
    nameAr: "هيونداي إلنترا",
    year: 2024,
    img: "/assets/cars/elantra_cutout.webp",
    seats: 5,
    transmission: "manual",
    insurance: "basic",
    services: ["gps"],
    tag: TAGS.saver,
    perDay: 108,
  },
  {
    id: "toyota-camry-haramain",
    category: "sedan",
    office: "haramain",
    make: "toyota",
    nameEn: "Toyota Camry",
    nameAr: "تويوتا كامري",
    year: 2025,
    img: "/assets/cars/camry_cutout.webp",
    seats: 5,
    transmission: "automatic",
    insurance: "comprehensive",
    services: ["childSeat", "gps", "delivery"],
    tag: TAGS.popular,
    perDay: 185,
  },
  {
    id: "mazda-cx-5-haramain",
    category: "suv",
    office: "haramain",
    make: "mazda",
    nameEn: "Mazda CX-5",
    nameAr: "مازدا CX-5",
    year: 2025,
    img: "/assets/cars/cx5_cutout.webp",
    seats: 5,
    transmission: "automatic",
    insurance: "comprehensive",
    services: ["unlimitedKm", "gps"],
    tag: TAGS.unlimited,
    perDay: 255,
  },
  {
    id: "toyota-camry-wadi",
    category: "sedan",
    office: "wadi",
    make: "toyota",
    nameEn: "Toyota Camry",
    nameAr: "تويوتا كامري",
    year: 2024,
    img: "/assets/cars/camry_cutout.webp",
    seats: 5,
    transmission: "automatic",
    insurance: "comprehensive",
    services: ["gps", "childSeat", "delivery"],
    tag: TAGS.popular,
    perDay: 182,
  },
  {
    id: "hyundai-elantra-wadi",
    category: "economy",
    office: "wadi",
    make: "hyundai",
    nameEn: "Hyundai Elantra",
    nameAr: "هيونداي إلنترا",
    year: 2025,
    img: "/assets/cars/elantra_cutout.webp",
    seats: 5,
    transmission: "manual",
    insurance: "basic",
    services: ["gps", "delivery"],
    tag: TAGS.saver,
    perDay: 115,
  },
  {
    id: "kia-sportage-tuwaiq",
    category: "suv",
    office: "tuwaiq",
    make: "kia",
    nameEn: "Kia Sportage",
    nameAr: "كيا سبورتاج",
    year: 2025,
    img: "/assets/cars/sportage_cutout.webp",
    seats: 5,
    transmission: "automatic",
    insurance: "comprehensive",
    services: ["gps", "unlimitedKm", "delivery"],
    tag: TAGS.unlimited,
    perDay: 235,
  },
  {
    id: "hyundai-sonata-tuwaiq",
    category: "sedan",
    office: "tuwaiq",
    make: "hyundai",
    nameEn: "Hyundai Sonata",
    nameAr: "هيونداي سوناتا",
    year: 2024,
    img: "/assets/cars/sonata_cutout.webp",
    seats: 5,
    transmission: "automatic",
    insurance: "comprehensive",
    services: ["gps", "childSeat", "delivery"],
    tag: TAGS.popular,
    perDay: 168,
  },
];

/* The catalogue the B2C pages read. A branch that has published vehicles in the fleet screen shows exactly those (their price, photos,
   specs, policies and condition come from the vehicle file); a branch with none keeps its illustrative samples. Rebuilt in place from
   the fleet, so pages call refreshCatalogue() and always see the fleet's current state. */
export const CARS: Listing[] = [];

const FLEET_CATEGORY: Record<string, Category> = {
  Sedan: "sedan",
  SUV: "suv",
  Luxury: "luxury",
  Economy: "economy",
};
const OFFER_STATUSES_OUT = ["maintenance", "inspection", "inactive", "draft"];

/** Whether a fleet vehicle is offered on the marketplace right now. */
/** When a fleet car on rent comes back (its own return time: "Today 10:00", "Sun 18:00"), as the next such moment from `from`; null for a car that
 *  is not out or is not a fleet listing. Used to tell what is free for a trip's dates and what frees up soonest. */
export function listingReturnsAt(id: string, from = new Date()): Date | null {
  const m = /^fleet-(\d+)/.exec(id);
  const car = m ? FLEET_CARS.find((c) => c.id === Number(m[1])) : undefined;
  if (!car || !["rented", "overdue", "reserved"].includes(car.status) || !car.returnTime) return null;
  const t = /^(\w+)\s+(\d{1,2}):(\d{2})$/.exec(car.returnTime);
  if (!t) return null;
  const at = new Date(from);
  at.setHours(Number(t[2]), Number(t[3]), 0, 0);
  if (t[1].toLowerCase() !== "today") {
    const days = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
    const want = days.indexOf(t[1].slice(0, 3).toLowerCase());
    if (want < 0) return null;
    at.setDate(at.getDate() + ((want - at.getDay() + 7) % 7));
    if (at < from) at.setDate(at.getDate() + 7);
  }
  return at;
}

export const isFleetListed = (c: FleetCar) =>
  Boolean(c.b2c?.published) && !OFFER_STATUSES_OUT.includes(c.status);

/** The city (and a pin at its centre) of one of the company's branches, so a car is only offered where its branch is. */
function branchPlace(branchId?: string): Pick<Listing, "city" | "lat" | "lng"> {
  const b = BRANCHES.find((x) => x.id === branchId);
  const city = b && CITIES.find((c) => !c.airport && c.en === b.city);
  return city ? { city: city.value, lat: city.lat, lng: city.lng } : {};
}

/** A fleet vehicle as a marketplace listing (id "fleet-<id>"). */
function listingFromFleet(c: FleetCar): Listing | null {
  const l = c.b2c;
  if (!l || !(l.officeKey in OFFICES)) return null;
  const make = c.make.toLowerCase() as Make;
  if (!(make in MAKE_LABEL)) return null;
  const cutout =
    (CAR_CUTOUTS[c.model] ?? [])[0]?.replace("#flipped", "") ??
    "/assets/cars/camry_cutout.webp";
  const services = l.services.filter((s): s is Service => s in SERVICE_LABEL);
  if (c.kmCap === "Unlimited" && !services.includes("unlimitedKm"))
    services.push("unlimitedKm");
  return {
    id: `fleet-${c.id}`,
    category: FLEET_CATEGORY[c.type] ?? "sedan",
    office: l.officeKey as OfficeKey,
    ...branchPlace(l.branchId),
    make,
    nameEn: l.nameEn ?? `${c.make} ${c.model}`,
    nameAr: l.nameAr ?? `${c.make} ${c.model}`,
    year: c.year,
    img: cutout,
    seats: c.seats,
    transmission: c.transmission === "Manual" ? "manual" : "automatic",
    insurance: c.insuranceType === "شامل" ? "comprehensive" : "basic",
    services,
    // What the car is known for, from its own data, so the cards do not all say the same thing.
    tag:
      c.dailyRate <= 220
        ? TAGS.saver
        : c.dailyRate >= 1000
          ? TAGS.premium
          : c.seats >= 7
            ? TAGS.family
            : c.kmCap === "Unlimited"
              ? TAGS.unlimited
              : c.year >= 2025
                ? TAGS.newModel
                : TAGS.popular,
    // The marketplace has its own price when the office set one for it; else the vehicle's daily rate.
    perDay: l.platformDailyRate && l.platformDailyRate > 0 ? l.platformDailyRate : c.dailyRate,
    otherBranchFee: l.otherBranchFee,
    extraInsuranceFee: l.extraInsuranceFee,
    unlimitedKmFee: l.unlimitedKmFee,
    returnCities: l.returnCities,
    autoAccept: l.autoAccept,
    driverDailyFee: l.driverDailyFee,
    color: c.color,
  };
}

const CAR_COLORS = [
  { ar: "أبيض", en: "White", hex: "#F5F5F5" },
  { ar: "أسود", en: "Black", hex: "#1A1A1A" },
  { ar: "رمادي", en: "Gray", hex: "#8A8F98" },
  { ar: "فضي", en: "Silver", hex: "#C4C8CE" },
  { ar: "أحمر", en: "Red", hex: "#C62828" },
  { ar: "أزرق", en: "Blue", hex: "#1E4FBF" },
] as const;

/** The paint of each photo the cards show, so the colour named on a card is the colour of the car in its picture. */
const CUTOUT_COLOR: Record<string, (typeof CAR_COLORS)[number]["ar"]> = {
  camry: "أبيض",
  elantra: "أبيض",
  cx5: "أحمر",
  patrol: "فضي",
  sonata: "رمادي",
  sportage: "أسود",
};

/** The vehicle behind a fleet-backed listing, or undefined for a sample listing. */
export function fleetCarOf(listingId: string): FleetCar | undefined {
  const m = /^fleet-(\d+)$/.exec(listingId);
  return m ? FLEET_CARS.find((c) => c.id === Number(m[1])) : undefined;
}

/** Rebuilds CARS from the fleet's current state. Cheap; call it where a page reads the catalogue. */
/** An illustrative office holds several cars of each model it lists (other years and paints, a little cheaper the older): they all open the
 *  office's one listing, whose id is what comes before the "~". Listings from a real fleet are never padded. */
/** The model years customers can pick: the last three. */
export const modelYears = () => {
  const y = new Date().getFullYear();
  return [y, y - 1, y - 2];
};
export const VARIANT_SEP = "~";
export function officeVariants(car: Listing, count = 5): Listing[] {
  if (car.id.startsWith("fleet-")) return [car];
  const years = modelYears();
  const start = CAR_COLORS.findIndex((c) => c.ar === carColor(car).ar);
  return Array.from({ length: count }, (_, i) =>
    i === 0
      ? car
      : {
          ...car,
          id: `${car.id}${VARIANT_SEP}${i}`,
          year: years[(Math.max(0, years.indexOf(car.year)) + i) % years.length],
          color: CAR_COLORS[(start + i) % CAR_COLORS.length].ar,
          perDay: Math.round((car.perDay * (1 - 0.04 * i)) / 5) * 5,
          wasPerDay: undefined,
        },
  );
}

export function refreshCatalogue() {
  const fromFleet = FLEET_CARS.filter(isFleetListed)
    .map(listingFromFleet)
    .filter((l): l is Listing => l !== null);
  const connected = new Set(fromFleet.map((l) => l.office));
  CARS.length = 0;
  CARS.push(
    ...fromFleet,
    ...SAMPLE_CARS.filter((c) => !connected.has(c.office)),
  );
  spreadAcrossBranches();
  // Branches of one model hold cars in different paints: the first keeps its photo's colour, the others step through the palette.
  const seen = new Map<string, number>();
  for (const car of CARS) {
    if (car.color) continue;
    const n = seen.get(car.nameEn) ?? 0;
    seen.set(car.nameEn, n + 1);
    if (n > 0) car.color = CAR_COLORS[(CAR_COLORS.findIndex((c) => c.ar === carColor(car).ar) + n) % CAR_COLORS.length].ar;
  }
}

/** Sample offices (not connected to a fleet) that let the customer return at another of their branches, with the fee (SAR per booking), and the
 *  ones that accept a return in another city. Fleet listings carry the office's own per-car terms instead (see {@link otherBranchFee}). */
const INTER_BRANCH_FEES: Partial<Record<OfficeKey, number>> = { falcon: 75 };
const CITY_RETURN_FEES: Partial<Record<OfficeKey, number>> = { najd: 150, redsea: 180, safwa: 160, falcon: 120, haramain: 200 };
const isFleetListing = (car: Pick<Listing, "id">) => car.id.startsWith("fleet-");

/** The office runs several branches in a city, so the physical choice of another branch exists at all. */
export const officeOffersInterBranch = (office: OfficeKey) => office in INTER_BRANCH_FEES;
/** The fee for dropping this car at another branch of its office in the pick-up city; null when this car may not be. */
export function otherBranchFee(car: Pick<Listing, "id" | "office" | "otherBranchFee">): number | null {
  if (isFleetListing(car)) return car.otherBranchFee ?? null;
  return INTER_BRANCH_FEES[car.office] ?? null;
}
/** Whether this car may be dropped at another branch of its office. */
export const carAllowsOtherBranch = (car: Pick<Listing, "id" | "office" | "otherBranchFee">) => otherBranchFee(car) !== null;

/** The fee for dropping this car in another city (a CITIES value; any city when omitted — the cheapest then); null when it may not be dropped there. */
export function cityReturnFee(car: Pick<Listing, "id" | "office" | "returnCities">, cityValue?: string): number | null {
  if (isFleetListing(car)) {
    const fees = (car.returnCities ?? []).filter((r) => !cityValue || baseCity(r.city) === baseCity(cityValue)).map((r) => r.fee);
    return fees.length ? Math.min(...fees) : null;
  }
  return CITY_RETURN_FEES[car.office] ?? null;
}
export const carAllowsCityReturn = (car: Pick<Listing, "id" | "office" | "returnCities">, cityValue?: string) => cityReturnFee(car, cityValue) !== null;

/** The office's own branch (a BRANCHES record) a listing is picked up at: its active branch in the listing's city. Only offices that run
 *  branches (see {@link officeOffersInterBranch}) have one; for the rest the office itself is the single place. */
export function branchOfListing(car: Pick<Listing, "office" | "city">): Branch | undefined {
  if (!officeOffersInterBranch(car.office)) return undefined;
  const city = baseCity(car.city ?? officeCity(car.office));
  return BRANCHES.find((b) => b.active && CITIES.find((c) => !c.airport && c.en === b.city)?.value === city);
}

/** The branches of the car's office it can be returned at: every active branch except the one it is picked up at. */
export function returnBranchesOf(car: Pick<Listing, "office" | "city">): Branch[] {
  if (!officeOffersInterBranch(car.office)) return [];
  const from = branchOfListing(car);
  return BRANCHES.filter((b) => b.active && b.id !== from?.id);
}

/** Fee (SAR per booking) for a representative to collect the car from the customer in the return city, instead of the customer taking it to a
 *  branch. Offered by the offices that offer a return in another city at all. */
const CITY_RETURN_AGENT_FEE = 100;
export const cityReturnAgentFee = (car: Pick<Listing, "id" | "office" | "returnCities">, cityValue?: string) => (carAllowsCityReturn(car, cityValue) ? CITY_RETURN_AGENT_FEE : null);

/** Sample offices that rent a car with a driver (a chauffeur), and the driver's fee in SAR per day, VAT included (added to the car's daily rate).
 *  A fleet car follows its own marketplace terms instead; the rest of the offices do not offer it, so a "with a driver" search lists only these. */
const DRIVER_FEES: Partial<Record<OfficeKey, number>> = { najd: 150, redsea: 180, safwa: 160, falcon: 140, haramain: 200 };
type DriverCar = Pick<Listing, "id" | "office" | "driverDailyFee">;
/** The driver's daily fee for this car; null when it can't be rented with one. */
export const driverDailyFee = (car: DriverCar): number | null =>
  car.id.startsWith("fleet-") ? car.driverDailyFee || null : (DRIVER_FEES[car.office] ?? null);
/** Whether this car can be rented with a driver. */
export const carOffersDriver = (car: DriverCar) => driverDailyFee(car) !== null;
/** The lowest daily driver fee among the cars on the marketplace: what "starts from" means before a car is chosen. */
export const lowestDriverFee = () => Math.min(...CARS.map((c) => driverDailyFee(c) ?? Infinity));

/** The company branches (BRANCHES records) that are active in a city (a CITIES value; an airport counts as its city). */
export const branchesInCity = (cityValue: string) =>
  BRANCHES.filter((b) => b.active && CITIES.find((c) => !c.airport && c.en === b.city)?.value === baseCity(cityValue));

/** How many branches a listing stands for: the office's own branches in the listing's city when it runs branches, else the one place. */
export function branchCountOf(car: Pick<Listing, "office" | "city">) {
  if (!officeOffersInterBranch(car.office)) return 1;
  const city = baseCity(car.city ?? officeCity(car.office));
  return Math.max(1, BRANCHES.filter((b) => b.active && CITIES.find((c) => !c.airport && c.en === b.city)?.value === city).length);
}

/** The number of branches a group of listings is available at (what the cards count). */
export const countBranches = (cars: Pick<Listing, "office" | "city">[]) => cars.reduce((n, c) => n + branchCountOf(c), 0);

/** How many branches offer each model in a city on the marketplace. */
const BRANCHES_PER_MODEL = 3;
/** Models only one branch carries in each city (the simple single-branch cases). */
const SINGLE_BRANCH_MODELS = ["nissan-patrol", "mazda-cx-5"];

/** Shapes the illustrative catalogue: in every city each model is offered by {@link BRANCHES_PER_MODEL} branches, except a couple of
 *  models that only one branch has. Listings backed by a real fleet vehicle are never dropped; missing branches are filled with
 *  copies of the model placed in that city (a stable id, a pin near the city's centre and a small price offset per branch). */
function spreadAcrossBranches() {
  // (modelKey is defined further down, after this runs once at load)
  const keyOf = (c: Pick<Listing, "nameEn">) => c.nameEn.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const cityOf = (c: Listing) => c.city ?? officeCity(c.office);
  const models = new Map<string, Listing>();
  for (const c of CARS) if (!models.has(keyOf(c))) models.set(keyOf(c), c);
  const offices = Object.keys(OFFICES) as OfficeKey[];

  for (const [key, base] of models) {
    const target = SINGLE_BRANCH_MODELS.includes(key) ? 1 : BRANCHES_PER_MODEL;
    for (const city of CITIES.filter((c) => !c.airport && !c.station)) {
      const here = CARS.filter((c) => keyOf(c) === key && baseCity(cityOf(c)) === city.value);
      if (here.length > target) {
        // Trim sample listings beyond the target (fleet-backed ones stay).
        let extra = here.length - target;
        for (const l of [...here].reverse()) {
          if (extra <= 0) break;
          if (l.id.startsWith("fleet-")) continue;
          CARS.splice(CARS.indexOf(l), 1);
          extra--;
        }
      } else if (here.length < target) {
        const have = new Set(here.map((l) => l.office));
        const free = offices
          .filter((o) => !have.has(o))
          .sort((a, b) => idHash(`${key}-${city.value}-${a}`) - idHash(`${key}-${city.value}-${b}`));
        for (const o of free.slice(0, target - here.length)) {
          const h = idHash(`${key}-${city.value}-${o}`);
          CARS.push({
            ...base,
            id: `${key}-${o}-${city.value}`,
            office: o,
            city: city.value,
            lat: city.lat + (((h % 9) - 4) * 0.01),
            lng: city.lng + ((((h >>> 4) % 9) - 4) * 0.01),
            featured: false,
            perDay: Math.max(50, base.perDay + ((h % 5) - 2) * 10),
            wasPerDay: undefined,
          });
        }
      }
    }
  }
}

refreshCatalogue();

/** Re-reads the fleet's marketplace state and says whether a listing can still be requested (published and not held back by its status). */
export function isListingAvailable(id: string) {
  loadStoredMarketplace();
  refreshCatalogue();
  return CARS.some((c) => c.id === id);
}

/** For a page's render: once mounted it picks up the listings saved from the fleet screen, then rebuilds the catalogue from the fleet. */
export function useCatalogue() {
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  if (mounted) loadStoredMarketplace();
  refreshCatalogue();
}

/* Grouping: the same model listed by several offices is ONE car on the cards.
   The card shows how many branches have it; the details page lists those
   branches. Customer reviews are intentionally absent until the business
   analyst and product owner settle them. */
export type CarGroup = { key: string; cars: Listing[] };

/** Stable id of a model, e.g. "Hyundai Elantra" -> "hyundai-elantra" (also the details-page URL id). */
export const modelKey = (car: Pick<Listing, "nameEn">) =>
  car.nameEn
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

/** Groups listings by model, keeping first-appearance order; each group's cars are cheapest first. */
export function groupByModel(cars: readonly Listing[]): CarGroup[] {
  const map = new Map<string, CarGroup>();
  for (const car of cars) {
    const key = modelKey(car);
    const g = map.get(key);
    if (g) g.cars.push(car);
    else map.set(key, { key, cars: [car] });
  }
  const groups = [...map.values()];
  for (const g of groups) g.cars.sort((a, b) => a.perDay - b.perDay);
  return groups;
}

/** A model's group over the whole catalogue, from a model key or any of its listing ids (older links). */
/** The listing of a model nearest to where the customer is — a point (the delivery spot) or the searched city's centre — the cheapest among
 *  equals: the one a customer is sent to, since the search always shows the closest office. Without a known place it is the cheapest. */
export function nearestListing<T extends Pick<Listing, "office" | "city" | "lat" | "lng" | "perDay">>(cars: T[], from?: string | { lat: number; lng: number } | null): T {
  const origin = typeof from === "string" ? CITIES.find((c) => c.value === from) : from;
  const km = (c: T) => (origin ? distanceKm(origin.lat, origin.lng, listingPoint(c).lat, listingPoint(c).lng) : 0);
  return cars.reduce((a, b) => (km(b) < km(a) - 0.05 || (Math.abs(km(b) - km(a)) <= 0.05 && b.perDay < a.perDay) ? b : a));
}

export function findGroup(id: string): CarGroup | null {
  const listing = CARS.find((c) => c.id === id);
  const key = listing ? modelKey(listing) : id;
  return groupByModel(CARS).find((g) => g.key === key) ?? null;
}

/* Per-listing facts shown on each branch card (BA spec PR-02, BR-17): mileage
   and smoke smell. Illustrative values derived from the listing id until each
   office's fleet record supplies the real ones. */
export type CarDetails = {
  /** Odometer reading in km. */
  mileageKm: number;
  /** Whether the car has a smoke smell. */
  smokeSmell: boolean;
  /** Date of the last maintenance (YYYY-MM-DD) the office recorded on the vehicle file; shown to customers. */
  lastMaintenanceDate?: string;
};

/** Stable pseudo-random number from an id — stands in for real fleet values in the illustrative catalogue. */
/** A branch's weekly opening hours (illustrative until each office sets its own): Sunday = 0 … Saturday = 6, 24h clock. */
export type OpeningDay = { day: number; open: number; close: number };
export function officeHours(office: OfficeKey): OpeningDay[] {
  const h = idHash(office);
  const open = 8 + (h % 2); // 8:00 or 9:00
  const close = 22 + ((h >>> 1) % 2); // 22:00 or 23:00
  const fridayOpen = 16 + ((h >>> 2) % 2); // Friday opens after the midday prayer
  return [0, 1, 2, 3, 4, 5, 6].map((day) =>
    day === 5 ? { day, open: fridayOpen, close } : { day, open, close },
  );
}

export function idHash(id: string) {
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h;
}

export function carDetails(listingId: string): CarDetails {
  // A fleet-backed listing reads the vehicle file: its odometer and the smoke-smell mark in its latest condition.
  const f = fleetCarOf(listingId);
  if (f)
    return {
      // The vehicle file's current odometer: the latest logged reading, else the last maintenance reading.
      mileageKm:
        getOilChangeStatus(f).currentOdometer ?? f.odometerReading ?? 0,
      smokeSmell: f.b2c?.condition.smokeSmell ?? false,
      lastMaintenanceDate: f.lastMaintenanceDate,
    };
  const h = idHash(listingId);
  // A sample listing has no vehicle file: an illustrative date within the last 90 days.
  const d = new Date();
  d.setDate(d.getDate() - (10 + (h % 80)));
  return { mileageKm: 8_000 + (h % 52) * 1_000, smokeSmell: h % 11 === 0, lastMaintenanceDate: d.toISOString().slice(0, 10) };
}

/** The colour of a listing's car, read from the photo shown for it. */
export function carColor(car: Pick<Listing, "img" | "color">) {
  const own = CAR_COLORS.find((c) => c.ar === car.color);
  if (own) return own;
  const key = /\/(\w+?)_cutout/.exec(car.img)?.[1] ?? "";
  return CAR_COLORS.find((c) => c.ar === CUTOUT_COLOR[key]) ?? CAR_COLORS[0];
}

/** Saudi plate letters with the Latin letter each is written as. */
const PLATE_LETTERS = [
  ["ا", "A"], ["ب", "B"], ["ح", "J"], ["د", "D"], ["ر", "R"], ["س", "S"], ["ص", "X"], ["ط", "T"], ["ع", "E"],
  ["ق", "G"], ["ك", "K"], ["ل", "L"], ["م", "Z"], ["ن", "N"], ["ه", "H"], ["و", "U"], ["ى", "V"],
] as const;

/** The plate of one car: the fleet file's for a fleet car; a sample car (each of an office's cars of a model has its own id) gets a
 *  fixed one worked out from that id. */
export function carPlate(car: Pick<Listing, "id">): { en: string; ar: string } {
  const own = fleetCarOf(car.id);
  if (own) return { en: own.plate, ar: `${own.plateChar1} ${own.plateChar2} ${own.plateChar3} ${own.plateNumber}` };
  // FNV-1a: the same id always gives the same plate.
  let h = 2166136261;
  for (const ch of car.id) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  const letters = [0, 1, 2].map((i) => PLATE_LETTERS[(h >>> (i * 5)) % PLATE_LETTERS.length]);
  const number = 1000 + ((h >>> 15) % 9000);
  return { en: `${letters.map((l) => l[1]).join("")} ${number}`, ar: `${letters.map((l) => l[0]).join(" ")} ${number}` };
}

/** One of an office's cars of a model, from the id in its link ("<listing>~2"): the office's listing, with that car's year, paint and price.
 *  `id` stays the listing's (what requests are sent about); `unitId` names the car itself. */
export function listingUnit(linkId: string): (Listing & { unitId: string }) | undefined {
  const [baseId] = linkId.split(VARIANT_SEP);
  const base = CARS.find((c) => c.id === baseId);
  if (!base) return undefined;
  const unit = officeVariants(base).find((v) => v.id === linkId) ?? base;
  return { ...unit, id: base.id, unitId: unit.id };
}

/** The trip, plus the handover choice made on the results page: a delivery pin (the customer's location), whether the car is
 *  also collected from it, and its address text. It rides along in the URL so the car screens show it as selected services. */
export type Trip = {
  city?: string;
  pickup?: string;
  dropoff?: string;
  /** Pick-up and return times ("HH:MM"). */
  pickupTime?: string;
  dropoffTime?: string;
  /** City the car is returned in, when it is not the pick-up city. */
  returnCity?: string;
  /** "lat,lng" of the customer (the pick-up was set from their location): offices are ordered by distance from it. */
  near?: string;
  /** "1" = the car is rented with a driver (only offices that have drivers; their daily fee is added to the price). */
  driver?: string;
  /** API place identifiers of the pick-up spot (from the locations typeahead) — car screens pass them on so API pages can re-resolve the area. */
  placeId?: string;
  placeType?: string;
  /** API place id of the return city (used to match inter-city fees on the detail endpoint). */
  returnPlaceId?: string;
  /** Display names of an API return city that has no local CITIES row. */
  returnPlaceNameEn?: string;
  returnPlaceNameAr?: string;
  /** The car is delivered to the customer; the distance and fee are worked out from the chosen branch. */
  deliver?: boolean;
  pin?: { lat: number; lng: number } | null;
  /** The car is also collected from the customer at the end. */
  ret?: boolean;
  /** Opened from a monthly offer: the car is priced with its monthly discount (see {@link monthlyOffer}). */
  monthly?: boolean;
  addr?: string;
  /** Collection spot (chosen on the map, even when it is the same place) and its details. */
  cpin?: { lat: number; lng: number } | null;
  caddr?: string;
};
const tripQuery = (trip?: Trip) => {
  const q = new URLSearchParams();
  if (trip?.city) q.set("city", trip.city);
  if (trip?.pickup) q.set("pickup", trip.pickup);
  if (trip?.dropoff) q.set("dropoff", trip.dropoff);
  if (trip?.pickupTime) q.set("pickupTime", trip.pickupTime);
  if (trip?.dropoffTime) q.set("dropoffTime", trip.dropoffTime);
  if (trip?.returnCity) q.set("returnCity", trip.returnCity);
  if (trip?.near) q.set("near", trip.near);
  if (trip?.driver) q.set("driver", trip.driver);
  if (trip?.placeId) q.set("placeId", trip.placeId);
  if (trip?.placeType) q.set("placeType", trip.placeType);
  if (trip?.returnPlaceId) q.set("returnPlaceId", trip.returnPlaceId);
  if (trip?.returnPlaceNameEn) q.set("returnPlaceNameEn", trip.returnPlaceNameEn);
  if (trip?.returnPlaceNameAr) q.set("returnPlaceNameAr", trip.returnPlaceNameAr);
  if (trip?.monthly) q.set("monthly", "1");
  // Delivery to the customer and collection from the customer are independent services.
  if (trip?.deliver) {
    q.set("del", "1");
    if (trip.pin)
      q.set("pin", `${trip.pin.lat.toFixed(5)},${trip.pin.lng.toFixed(5)}`);
    if (trip.addr) q.set("addr", trip.addr);
  }
  if (trip?.ret) {
    q.set("ret", "1");
    if (trip.cpin)
      q.set("cpin", `${trip.cpin.lat.toFixed(5)},${trip.cpin.lng.toFixed(5)}`);
    if (trip.caddr) q.set("caddr", trip.caddr);
  }
  const qs = q.toString();
  return qs ? `?${qs}` : "";
};

/** The delivery part of a trip, read back from a URL (the dates and city are read where they are used). */
export function handoverFromParams(
  get: (key: string) => string | null,
): Pick<Trip, "deliver" | "pin" | "ret" | "addr" | "cpin" | "caddr"> {
  const point = (raw: string | null) => {
    const [lat, lng] = raw ? raw.split(",").map(Number) : [NaN, NaN];
    return Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;
  };
  const deliver = get("del") === "1";
  const ret = get("ret") === "1";
  return {
    deliver,
    pin: deliver ? point(get("pin")) : null,
    ret,
    addr: deliver ? (get("addr") ?? "") : "",
    cpin: ret ? point(get("cpin")) : null,
    caddr: ret ? (get("caddr") ?? "") : "",
  };
}

/** Car-details page (all branches of one model), carrying the trip so the totals on it match the results page. */
export const carHref = (key: string, trip?: Trip) =>
  `/b2c/cars/${key}${tripQuery(trip)}`;

/** An office's own page: its details and its whole fleet in the searched city. */
export const officePageHref = (office: OfficeKey, trip?: Trip) =>
  `/b2c/offices/${office}${tripQuery(trip)}`;

/** The page of every office that offers a model (price, distance, one request button each). */
export const officesHref = (key: string, trip?: Trip) =>
  `/b2c/cars/${key}/offices${tripQuery(trip)}`;

/** Where a listing is picked up, in words: its branch's address, else the office's city. */
export function listingPlace(car: Pick<Listing, "office" | "city">): { en: string; ar: string } {
  const branch = branchOfListing(car);
  if (branch) return { en: branch.address, ar: branch.addressAr || branch.address };
  const city = CITIES.find((c) => !c.airport && !c.station && c.value === baseCity(car.city ?? officeCity(car.office)));
  return { en: city?.en ?? OFFICES[car.office].cityEn, ar: city?.ar ?? OFFICES[car.office].cityAr };
}

/** Cars to offer when an office can't take a request: other offices in the city that still have the same model first, then the same category at a
 *  similar price (within 30%), nearest to `origin` first (the delivery spot, else the city's centre), then cheapest. Each comes with how far it is. */
export function similarListings(
  car: Listing,
  { city, deliver = false, origin, limit = 4 }: { city: string; deliver?: boolean; origin?: { lat: number; lng: number } | null; limit?: number },
) {
  const km = (c: Listing) => (origin ? distanceKm(origin.lat, origin.lng, listingPoint(c).lat, listingPoint(c).lng) : null);
  return CARS.filter(
    (c) =>
      c.id !== car.id &&
      c.office !== car.office &&
      inCity(c, city) &&
      isListingAvailable(c.id) &&
      (!deliver || c.services.includes("delivery")) &&
      (modelKey(c) === modelKey(car) || (c.category === car.category && Math.abs(c.perDay - car.perDay) <= car.perDay * 0.3)),
  )
    .map((c) => ({ car: c, km: km(c), place: listingPlace(c) }))
    .sort((a, b) => Number(modelKey(b.car) === modelKey(car)) - Number(modelKey(a.car) === modelKey(car)) || (a.km ?? 0) - (b.km ?? 0) || a.car.perDay - b.car.perDay)
    .slice(0, limit);
}

/** The search results for a trip, carrying its delivery and collection choices. */
export const searchHref = (trip?: Trip) => `/b2c/search${tripQuery(trip)}`;

/** One branch's vehicle screen: its photos, damage diagram and condition. */
export const branchHref = (key: string, listingId: string, trip?: Trip) =>
  `/b2c/cars/${key}/${listingId}${tripQuery(trip)}`;

const isoDay = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** Whole days between two YYYY-MM-DD strings (null unless both are set and in order). */
export function tripDays(from: string, to: string) {
  if (!from || !to) return null;
  const d =
    (new Date(`${to}T00:00:00`).getTime() -
      new Date(`${from}T00:00:00`).getTime()) /
    86_400_000;
  return Number.isFinite(d) && d >= 1 ? Math.round(d) : null;
}

/** A two-day rental starting today (local date, YYYY-MM-DD). Client-only: call it in an effect, not during SSR. */
export function defaultTrip() {
  const from = new Date();
  const to = new Date(from);
  to.setDate(to.getDate() + 2);
  return { pickup: isoDay(from), dropoff: isoDay(to) };
}

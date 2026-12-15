"use client";

import type { ReactNode } from "react";
import { RotateCcw } from "lucide-react";
import { Button, Chip, Drawer, DrawerFooter, DrawerHeader } from "@/components/ui";
import {
  CARS,
  CATEGORY_LABEL,
  carAllowsOtherBranch,
  INSURANCE_LABEL,
  MAKE_LABEL,
  OFFICES,
  SERVICE_LABEL,
  TRANSMISSION_LABEL,
  type Category,
  type Insurance,
  type Make,
  type OfficeKey,
  type Service,
  type Transmission,
} from "@/lib/b2c/data";
import type { LatLng } from "./DeliveryMapPopover";
import { PriceRangeSlider } from "./PriceRangeSlider";

const PRICES = CARS.map((c) => c.perDay);
export const PRICE_STEP = 10;
export const PRICE_MIN = Math.floor(Math.min(...PRICES) / PRICE_STEP) * PRICE_STEP;
export const PRICE_MAX = Math.ceil(Math.max(...PRICES) / PRICE_STEP) * PRICE_STEP;

const T = (en: string, ar: string, isAr: boolean) => (isAr ? ar : en);

/** Every filter the results page offers; empty array / "any" / "all" mean "no restriction". */
export type CarFilterState = {
  category: "all" | Category;
  makes: Make[];
  offices: OfficeKey[];
  /** API branch selection ("tenantId-branchId"), from the area offices picker —
   *  mapped to `tenantIds`/`branchIds` on the vehicle search request. Mock
   *  filters ignore it. */
  branches: string[];
  years: number[];
  services: Service[];
  /** [min, max] SAR per day; the full bounds mean "no restriction". */
  priceRange: [number, number];
  insurance: "any" | Insurance;
  transmission: "any" | Transmission;
  /** The car is delivered to the customer (instead of collected at the office). Its distance and fee are worked out once a car is chosen. */
  deliveryMode: boolean;
  /** Delivery address, typed by the customer. */
  deliveryAddress: string;
  /** Optional map pin for that address — only used to measure the distance from the chosen branch. */
  deliveryPin: LatLng | null;
  /** Also collect the car from the customer at the end; false = the customer returns it to the office. */
  returnAtPin: boolean;
  /** Where it is collected from — chosen on the map even when it is the same spot as the delivery. */
  collectPin: LatLng | null;
  /** Location details for the collection spot. */
  collectAddress: string;
};


export const NO_FILTERS: CarFilterState = {
  category: "all",
  makes: [],
  offices: [],
  branches: [],
  years: [],
  services: [],
  priceRange: [PRICE_MIN, PRICE_MAX],
  insurance: "any",
  transmission: "any",
  deliveryMode: false,
  deliveryAddress: "",
  deliveryPin: null,
  returnAtPin: false,
  collectPin: null,
  collectAddress: "",
};

type Car = (typeof CARS)[number];

export function matchesFilters(car: Car, f: CarFilterState) {
  return (
    (f.category === "all" || car.category === f.category) &&
    (f.makes.length === 0 || f.makes.includes(car.make)) &&
    (f.offices.length === 0 || f.offices.includes(car.office)) &&
    (f.years.length === 0 || f.years.includes(car.year)) &&
    car.perDay >= f.priceRange[0] &&
    car.perDay <= f.priceRange[1] &&
    (f.insurance === "any" || car.insurance === f.insurance) &&
    (f.transmission === "any" || car.transmission === f.transmission) &&
    // Extras are a filter, not a label: only cars that offer every ticked extra stay in the results.
    f.services.every((svc) => (svc === "interBranch" ? carAllowsOtherBranch(car) : car.services.includes(svc)))
  );
}

/** How many filters are active — category excluded, it has its own tabs on the page. */
export function activeFilterCount(f: CarFilterState) {
  return (
    (f.category !== "all" ? 1 : 0) + f.makes.length + f.offices.length + f.branches.length + f.years.length + f.services.length + (f.priceRange[0] !== PRICE_MIN || f.priceRange[1] !== PRICE_MAX ? 1 : 0) + (f.insurance !== "any" ? 1 : 0) + (f.transmission !== "any" ? 1 : 0) + (f.deliveryMode ? 1 : 0) + (f.returnAtPin ? 1 : 0)
  );
}

/** One removable tag per chosen filter, named after it: what the results page lists above the cars. `clear` is the patch that undoes just that filter. */
export function activeFilterTags(f: CarFilterState, ar: boolean, branchNames?: Record<string, string>): { key: string; label: string; clear: Partial<CarFilterState> }[] {
  const tags: { key: string; label: string; clear: Partial<CarFilterState> }[] = [];
  if (f.category !== "all") tags.push({ key: "category", label: T(CATEGORY_LABEL[f.category].en, CATEGORY_LABEL[f.category].ar, ar), clear: { category: "all" } });
  for (const m of f.makes) tags.push({ key: `make-${m}`, label: T(MAKE_LABEL[m].en, MAKE_LABEL[m].ar, ar), clear: { makes: f.makes.filter((x) => x !== m) } });
  for (const o of f.offices) tags.push({ key: `office-${o}`, label: T(OFFICES[o].en, OFFICES[o].ar, ar), clear: { offices: f.offices.filter((x) => x !== o) } });
  for (const b of f.branches) tags.push({ key: `branch-${b}`, label: branchNames?.[b] ?? b, clear: { branches: f.branches.filter((x) => x !== b) } });
  for (const y of f.years) tags.push({ key: `year-${y}`, label: String(y), clear: { years: f.years.filter((x) => x !== y) } });
  for (const sv of f.services) tags.push({ key: `service-${sv}`, label: T(SERVICE_LABEL[sv].en, SERVICE_LABEL[sv].ar, ar), clear: { services: f.services.filter((x) => x !== sv) } });
  if (f.priceRange[0] !== PRICE_MIN || f.priceRange[1] !== PRICE_MAX) tags.push({ key: "price", label: `${f.priceRange[0]} – ${f.priceRange[1]} ${T("SAR", "ريال", ar)}`, clear: { priceRange: [PRICE_MIN, PRICE_MAX] } });
  if (f.insurance !== "any") tags.push({ key: "insurance", label: T(INSURANCE_LABEL[f.insurance].en, INSURANCE_LABEL[f.insurance].ar, ar), clear: { insurance: "any" } });
  if (f.transmission !== "any") tags.push({ key: "transmission", label: T(TRANSMISSION_LABEL[f.transmission].en, TRANSMISSION_LABEL[f.transmission].ar, ar), clear: { transmission: "any" } });
  if (f.deliveryMode) tags.push({ key: "delivery", label: T("Delivery to my location", "توصيل لموقعي", ar), clear: { deliveryMode: false, deliveryPin: null, deliveryAddress: "", returnAtPin: false, collectPin: null, collectAddress: "" } });
  if (f.returnAtPin) tags.push({ key: "return", label: T("Collect from my location", "استلام من موقعي", ar), clear: { returnAtPin: false, collectPin: null, collectAddress: "" } });
  return tags;
}

const YEARS = [...new Set(CARS.map((c) => c.year))].sort((a, b) => b - a);

export function Group({ title, hint, children, block = false }: { title: string; /** Small helper line under the title. */ hint?: string; children: ReactNode; /** Full-width control (a dropdown) instead of a wrapping chip row. */ block?: boolean }) {
  return (
    <section className="border-b border-mk-border py-4 first:pt-0 last:border-b-0">
      <h3 className="mk-label text-mk-ink-900">{title}</h3>
      {hint && <p className="mk-caption mt-1 text-mk-ink-500">{hint}</p>}
      <div className="mt-3" />
      <div className={block ? "" : "flex flex-wrap gap-2"}>{children}</div>
    </section>
  );
}

/** The filter chips' outline, a notch clearer than the chip default (the selected chip is tonal with no outline: a neutral fill with dark text (ink-100 on phones and tablets, a notch darker, ink-200, on desktop)). */
export const filterChipOutline = (active: boolean) => (active ? "!border-transparent !bg-mk-ink-100 !text-mk-ink-900 lg:!bg-mk-ink-200" : "!border-mk-ink-300 !text-mk-ink-700");

function toggle<V>(list: V[], v: V) {
  return list.includes(v) ? list.filter((x) => x !== v) : [...list, v];
}

/** The filter groups themselves (year, extras, class, price, insurance, transmission) — rendered in the page sidebar on desktop and inside the drawer on small screens. Changes apply live. */
export function CarFiltersPanel({
  value,
  onChange,
  ar,
  delivery,
  sort,
  interBranchCount,
  hideInterBranch = false,
  withDriver = false,
  offices,
}: {
  value: CarFilterState;
  onChange: (next: CarFilterState) => void;
  ar: boolean;
  /** How many results the "return to any branch" filter would show (with the other filters as they are); shown on its chip. */
  interBranchCount?: number;
  /** The car is returned in another city, so returning at another branch of the same office is not offered. */
  hideInterBranch?: boolean;
  /** Chauffeur mode (?driver=1): hides self-drive filters (delivery/return, inter-branch, model year, insurance) and explains why. */
  withDriver?: boolean;
  /** The delivery & pickup service control (a ReceiveBar), shown as the first group. */
  delivery?: ReactNode;
  /** The sort options, shown as a group under the price. */
  sort?: ReactNode;
  /** The area offices picker (API-backed branches), shown under the sort. */
  offices?: ReactNode;
}) {
  const set = (patch: Partial<CarFilterState>) => onChange({ ...value, ...patch });
  const chip = (label: string, active: boolean, onClick: () => void) => (
    <Chip key={label} size="sm" active={active} onClick={onClick} aria-pressed={active} className={filterChipOutline(active)}>
      {label}
    </Chip>
  );
  const single = <K extends "category" | "insurance" | "transmission">(key: K, all: CarFilterState[K], v: CarFilterState[K]) =>
    set({ [key]: value[key] === v ? all : v } as Partial<CarFilterState>);

  return (
    <div>
        {delivery && !withDriver && (
          <Group title={T("Delivery & pickup service", "خدمة التوصيل والاستلام", ar)} block>
            {delivery}
          </Group>
        )}
        <Group title={T("Car class", "فئة السيارة", ar)}>
          {chip(T("All", "الكل", ar), value.category === "all", () => set({ category: "all" }))}
          {(Object.keys(CATEGORY_LABEL) as Category[])
            .filter((c) => !withDriver || c !== "economy")
            .map((c) => chip(T(CATEGORY_LABEL[c].en, CATEGORY_LABEL[c].ar, ar), value.category === c, () => single("category", "all", c)))}
        </Group>
        {!hideInterBranch && !withDriver && (
          <Group
            title={T("Branch-to-branch pickup", "الاستلام بين الفروع", ar)}
            hint={T("Pick up at one branch, return at another.", "استلم من فرع وأرجع في فرع آخر.", ar)}
          >
            {chip(`${T(SERVICE_LABEL.interBranch.en, SERVICE_LABEL.interBranch.ar, ar)}${interBranchCount === undefined ? "" : ` (${interBranchCount})`}`, value.services.includes("interBranch"), () => set({ services: toggle(value.services, "interBranch") }))}
          </Group>
        )}
        <Group title={T("Daily price (SAR)", "نطاق السعر (ريال / يوم)", ar)} block>
          <PriceRangeSlider min={PRICE_MIN} max={PRICE_MAX} step={PRICE_STEP} value={value.priceRange} onChange={(priceRange) => set({ priceRange })} ar={ar} />
        </Group>
        {sort && (
          <Group title={T("Sort by", "الترتيب", ar)}>
            {sort}
          </Group>
        )}
        {offices && (
          <Group
            title={T("Offices in this area", "مكاتب في المنطقة", ar)}
            hint={T("Only branches that list the searched cars.", "فقط الفروع التي تعرض السيارات المبحوثة.", ar)}
          >
            {offices}
          </Group>
        )}
        <Group
          title={T("Extra services", "الخدمات الإضافية", ar)}
          hint={withDriver ? undefined : T("Only cars that offer every extra you pick are shown.", "تظهر فقط السيارات التي توفّر كل خدمة تختارها.", ar)}
        >
          {(Object.keys(SERVICE_LABEL) as Service[])
            .filter((s) => (withDriver ? s === "childSeat" : s !== "delivery" && s !== "interBranch"))
            .map((s) => chip(T(SERVICE_LABEL[s].en, SERVICE_LABEL[s].ar, ar), value.services.includes(s), () => set({ services: toggle(value.services, s) })))}
        </Group>
        {!withDriver && (
          <>
            <Group title={T("Model year", "سنة الصنع", ar)}>
              {YEARS.map((y) => chip(String(y), value.years.includes(y), () => set({ years: toggle(value.years, y) })))}
            </Group>
            <Group title={T("Insurance", "نوع التأمين", ar)}>
              {chip(T("All", "الكل", ar), value.insurance === "any", () => set({ insurance: "any" }))}
              {(Object.keys(INSURANCE_LABEL) as Insurance[]).map((i) =>
                chip(T(INSURANCE_LABEL[i].en, INSURANCE_LABEL[i].ar, ar), value.insurance === i, () => single("insurance", "any", i))
              )}
            </Group>
            <Group title={T("Transmission", "نوع ناقل الحركة", ar)}>
              {chip(T("All", "الكل", ar), value.transmission === "any", () => set({ transmission: "any" }))}
              {(Object.keys(TRANSMISSION_LABEL) as Transmission[]).map((t) =>
                chip(T(TRANSMISSION_LABEL[t].en, TRANSMISSION_LABEL[t].ar, ar), value.transmission === t, () => single("transmission", "any", t))
              )}
            </Group>
          </>
        )}
    </div>
  );
}

/** Small-screen wrapper: the same panel in a side drawer; the footer button closes it with the live count. */
export function CarFiltersDrawer({
  open,
  onClose,
  value,
  onChange,
  resultCount,
  ar,
  delivery,
  sort,
  offices,
  interBranchCount,
  hideInterBranch = false,
  withDriver = false,
}: {
  open: boolean;
  onClose: () => void;
  value: CarFilterState;
  onChange: (next: CarFilterState) => void;
  resultCount: number;
  ar: boolean;
  delivery?: ReactNode;
  sort?: ReactNode;
  interBranchCount?: number;
  /** The car is returned in another city, so returning at another branch of the same office is not offered. */
  hideInterBranch?: boolean;
  withDriver?: boolean;
  /** The area offices picker (API-backed branches), same as the panel's. */
  offices?: ReactNode;
}) {
  return (
    <Drawer open={open} onClose={onClose}>
      <DrawerHeader title={T("Filter cars", "تصفية السيارات", ar)} onClose={onClose} />
      <div className="flex-1">
        <CarFiltersPanel value={value} onChange={onChange} ar={ar} delivery={delivery} sort={sort} offices={offices} interBranchCount={interBranchCount} hideInterBranch={hideInterBranch} withDriver={withDriver} />
      </div>
      {/* Pinned to the bottom of the drawer, like the booking form's button, so it stays in reach while the filters scroll. */}
      <DrawerFooter className="mk-surface sticky bottom-0 z-10 mt-auto !pb-1">
        {JSON.stringify(value) !== JSON.stringify(NO_FILTERS) && (
          <Button
            variant="tonal"
            size="lg"
            className="shrink-0 !rounded-pill !border !border-mk-danger/40 !bg-transparent !text-mk-danger hover:!bg-mk-danger/10"
            onClick={() => onChange(NO_FILTERS)}
          >
            <RotateCcw size={14} aria-hidden="true" /> {T("Remove", "إزالة", ar)}
          </Button>
        )}
        <Button size="lg" className="flex-1" onClick={onClose}>
          {T(`Show ${resultCount} results`, `عرض ${resultCount} نتيجة`, ar)}
        </Button>
      </DrawerFooter>
    </Drawer>
  );
}

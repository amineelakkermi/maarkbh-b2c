"use client";

import { PageHeading } from "@/components/b2c/PageHeading";
import { Suspense, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import {
  Cigarette,
  CigaretteOff,
  Ban,
  Car,
  CarFront,
  CircleDot,
  Disc3,
  KeyRound,
  RectangleHorizontal,
  TriangleAlert,
  CreditCard,
  Fuel,
  Gauge,
  MapPin,
  MapPinned,
  ArrowLeftRight,
  Building2,
  Clock,
  ShieldCheck,
  ChevronUp,
  ChevronDown,
  Pencil,
  Trash2,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { useAdmin } from "@/contexts/AdminContext";
import {
  Badge,
  Button,
  Card,
  CheckboxRow,
  Chip,
  EmptyState,
  IconButton,
  Table,
  Tabs,
  Td,
  Th,
  Tr,
  Money,
} from "@/components/ui";
import { BookingRequestModal } from "@/components/b2c/BookingRequestModal";
import { DeliveryMapPopover } from "@/components/b2c/DeliveryMapPopover";
import { DetailHeader } from "@/components/b2c/DetailHeader";
import { Footer } from "@/components/b2c/Footer";
import { BranchInfo } from "@/components/b2c/BranchInfo";
import { CarCard } from "@/components/b2c/CarCard";
import { CarCarousel } from "@/components/b2c/CarCarousel";
import { toggleFavorite, useFavorites } from "@/lib/b2c/favorites";
import { SaveShare } from "@/components/b2c/SaveShare";
import { PriceBreakdown } from "@/components/shared/PriceBreakdown";
import { PhotoBento } from "@/components/b2c/PhotoBento";
import { ICON_TILE } from "@/components/shared/tile";
import { useDefaultTrip } from "@/components/b2c/useDefaultTrip";
import { DAMAGE_TYPES, SketchComponent } from "@/components/shared/SketchComponent";
import { listingFleetFile, OVERALL_LABEL } from "@/lib/b2c/fleet";
import { ApiVehicleDetail } from "./api-detail";
import { billedDays, chauffeurTripOf, searchCount, useChauffeurSearch } from "@/lib/b2c/chauffeur-trip";
import { ChauffeurTripDetails } from "@/components/shared/ChauffeurTripDetails";
import {
  COLLECT_KEY,
  DELIVER_KEY,
  DELIVERY_PRICING,
  listingExtras,
  RETURN_AGENT_KEY,
  RETURN_CITY_KEY,
  listingPolicies,
} from "@/lib/b2c/policies";
import {
  CARS,
  useCatalogue,
  carColor,
  CATEGORY_LABEL,
  CITIES,
  OFFICES,
  TRANSMISSION_LABEL,
  VAT_PERCENT,
  branchHref,
  searchHref,
  carHref,
  similarListings,
  isListingAvailable,
  VARIANT_SEP,
  deliveryQuote,
  returnBranchesOf,
  branchesInCity,
  branchOfListing,
  handoverFromParams,
  inCity,
  modelKey,
  driverDailyFee,
  carOffersDriver,
  carPlate,
  listingUnit,
  monthlyDiscountOf,
  monthlyOffer,
  tripDays,
} from "@/lib/b2c/data";

const T = (en: string, ar: string, isAr: boolean) => (isAr ? ar : en);

/** The extras that still apply when the car comes with a driver. */
const DRIVER_EXTRAS = ["childSeat", "comprehensiveInsurance", "extraInsurance", "unlimitedKm", "unlimitedKmFee"];

/** One icon per condition item (keys from lib/b2c/fleet); a warning item swaps the smoke icon to the "smoke" one. */
const CONDITION_ICON: Record<string, LucideIcon> = {
  odometer: Gauge,
  fuel: Fuel,
  tires: CircleDot,
  glass: RectangleHorizontal,
  body: CarFront,
  smoke: CigaretteOff,
  spareKey: KeyRound,
  spareTire: Disc3,
  safety: TriangleAlert,
  maintenance: Wrench,
};

function BranchVehicle() {
  useCatalogue(); // the catalogue follows the fleet (incl. listings saved from the fleet screen)
  const { dir } = useAdmin();
  const ar = dir === "rtl";
  const [priceOpen, setPriceOpen] = useState(false);
  const { id, listing } = useParams<{ id: string; listing: string }>();
  const params = useSearchParams();
  const favorites = useFavorites();
  const [authOpen, setAuthOpen] = useState(false);

  const trip = useDefaultTrip({
    city: params.get("city") ?? "riyadh",
    pickup: params.get("pickup") ?? "",
    dropoff: params.get("dropoff") ?? "",
    pickupTime: params.get("pickupTime") ?? "",
    dropoffTime: params.get("dropoffTime") ?? "",
    returnCity: params.get("returnCity") ?? undefined,
    near: params.get("near") ?? undefined,
    driver: params.get("driver") ?? undefined,
  });
  // With a driver, the trip the customer searched for (hours or destinations): the days charged are the days the driver is booked.
  const chauffeur = useChauffeurSearch(trip);
  const days = billedDays(chauffeur, tripDays(trip.pickup, trip.dropoff));
  // Delivery chosen on the results page shows up here as services already ticked. The distance is worked out now that a branch
  // is chosen: from this branch to the pinned spot, or — with only a typed address — to the centre of the searched city (approximate).
  const handover = handoverFromParams((k) => params.get(k));
  // The link names one car: a listing, or one of the office's other cars of that model.
  const unit = listingUnit(listing);
  const listingForQuote = unit;
  const cityCentre = CITIES.find((c) => c.value === trip.city);
  // The delivery and return spots start as chosen on the results page and can be changed (or added) here, on the map.
  const [dSel, setDSel] = useState({
    on: Boolean(handover.deliver),
    pin: handover.pin ?? null,
    addr: handover.addr ?? "",
  });
  const [cSel, setCSel] = useState({
    on: Boolean(handover.ret),
    pin: handover.cpin ?? null,
    addr: handover.caddr ?? "",
  });
  const [mapOpen, setMapOpen] = useState<"deliver" | "collect" | "agent" | null>(null);
  const spot =
    dSel.pin ??
    (cityCentre ? { lat: cityCentre.lat, lng: cityCentre.lng } : null);
  const quote =
    dSel.on && spot && listingForQuote
      ? deliveryQuote(listingForQuote, spot.lat, spot.lng)
      : null;
  // Collection has its own spot (chosen on the map even when it is the same place); it falls back to the delivery spot.
  const collectSpot = cSel.pin ?? spot;
  const collectQuote =
    cSel.on && collectSpot && listingForQuote
      ? deliveryQuote(listingForQuote, collectSpot.lat, collectSpot.lng)
      : null;
  // Extra services the customer ticked; they are added to the price breakdown and the total. With a driver there is no handover to choose.
  const [picked, setPicked] = useState<string[]>(() =>
    trip.driver === "1"
      ? []
      : [
          ...(handover.deliver ? [DELIVER_KEY] : []),
          ...(handover.ret && !trip.returnCity ? [COLLECT_KEY] : []),
          ...(trip.returnCity ? [RETURN_CITY_KEY] : []),
        ],
  );
  const toggleExtra = (key: string) =>
    setPicked((l) =>
      l.includes(key)
        ? // The representative option belongs to the return-city service: it goes when that does.
          l.filter((k) => k !== key && !(key === RETURN_CITY_KEY && k === RETURN_AGENT_KEY))
        : [...l, key],
    );
  // Returning in another city: bring the car to a branch there, or have a representative collect it from the customer's address.
  const agentReturn = picked.includes(RETURN_AGENT_KEY);
  // Where the representative meets the customer: a spot on the map of the return city, with its details.
  const [agentSpot, setAgentSpot] = useState<{ pin: { lat: number; lng: number } | null; addr: string }>({ pin: null, addr: "" });
  const setAgentReturn = (on: boolean) =>
    setPicked((l) => (on ? (l.includes(RETURN_AGENT_KEY) ? l : [...l, RETURN_AGENT_KEY]) : l.filter((k) => k !== RETURN_AGENT_KEY)));
  // The office's other branches the car can be returned at (not the one in the searched city, where it is picked up), and the one chosen.
  const returnBranches = listingForQuote ? returnBranchesOf(listingForQuote) : [];
  const [returnBranch, setReturnBranch] = useState<string | null>(null);
  // Returning in another city: the return branch is one of the office's branches in that city (the only one is taken as chosen).
  const returnCityRec = CITIES.find((c) => c.value === trip.returnCity);
  const cityBranches = trip.returnCity ? branchesInCity(trip.returnCity) : [];
  const [cityBranchId, setCityBranchId] = useState<string | null>(null);
  const cityBranchRec = cityBranches.find((b) => b.id === cityBranchId) ?? (cityBranches.length === 1 ? cityBranches[0] : undefined);
  // The condition section toggles between the spec tiles and the (read-only) body diagram.
  const [conditionView, setConditionView] = useState<"specs" | "diagram">("specs");
  const [conditionAll, setConditionAll] = useState(false);

  // A branch outside the searched city can't be rented from, so it is treated as not available.
  const listed = unit && modelKey(unit) === id ? unit : undefined;
  // Opened from a monthly offer: the car carries its monthly discount (the daily rate cut, the full one struck through).
  const found = listed && params.get("monthly") === "1" ? (monthlyOffer(listed) ?? listed) : listed;
  const car = found && inCity(found, trip.city) ? found : undefined;
  const modelHref = searchHref({ ...trip, ...handover });

  if (!car) {
    return (
      <div className="mk-b2b-page mk-glow-page isolate min-h-screen bg-mk-bg">
        <DetailHeader search={trip} />
        <main className="mx-auto w-full max-w-3xl px-4 pb-16 pt-32 md:px-6">
          <Card hover={false} className="!border-transparent !p-0">
            <EmptyState
              icon={CarFront}
              tone="blue"
              title={
                found
                  ? T(
                      "This office isn't in your city",
                      "هذا المكتب ليس في مدينتك",
                      ar,
                    )
                  : T(
                      "This car is no longer available at this office",
                      "هذه السيارة غير متاحة لدى هذا المكتب",
                      ar,
                    )
              }
              action={
                <Link href={modelHref}>
                  <Button variant="secondary" size="sm">
                    {T("Back to results", "العودة إلى النتائج", ar)}
                  </Button>
                </Link>
              }
            />
          </Card>
        </main>
        <Footer homeHref="/b2c" />
      </div>
    );
  }

  const office = OFFICES[car.office];
  // If this office turns the request down: the same trip's similar cars at the nearest other offices — the same model first, then the same
  // category at a similar price — within the searched city and the delivery choice.
  const [nearLat, nearLng] = (trip.near ?? "").split(",").map(Number);
  const nearPoint = trip.near && Number.isFinite(nearLat) && Number.isFinite(nearLng) ? { lat: nearLat, lng: nearLng } : null;
  const here = CITIES.find((c) => c.value === trip.city);
  const similarCars = similarListings(car, {
    city: trip.city,
    deliver: Boolean(handover.deliver || handover.ret),
    origin: (handover.deliver && handover.pin) || nearPoint || here || null,
  })
    // With a driver, only cars that come with one, priced with theirs.
    .filter(({ car: c }) => trip.driver !== "1" || carOffersDriver(c))
    .map(({ car: c, km, place }) => ({
    id: c.id,
    href: branchHref(modelKey(c), c.id, { ...trip, ...handover }),
    title: `${T(c.nameEn, c.nameAr, ar)} ${c.year}`,
    img: c.img,
    officeKey: c.office,
    office: T(OFFICES[c.office].en, OFFICES[c.office].ar, ar),
    place: T(place.en, place.ar, ar),
    km,
    perDay: c.perDay,
    amount: (c.perDay + (trip.driver === "1" ? (driverDailyFee(c) ?? 0) : 0)) * (days ?? 1),
    days: days ?? 1,
    period: chauffeur ? searchCount(chauffeur, ar) : undefined,
  }));
  // The end of the page: similar cars from this same office (never another office's) — the same category at a similar price first, then the
  // rest of its fleet by how close the price is — one card per model, in case the customer prefers another.
  const similarAtOffice = [
    ...new Map(
      CARS.filter((c) => c.office === car.office && c.id !== car.id && modelKey(c) !== modelKey(car) && inCity(c, trip.city) && isListingAvailable(c.id) && (trip.driver !== "1" || carOffersDriver(c)))
        .map((c) => ({ c, near: c.category === car.category && Math.abs(c.perDay - car.perDay) <= car.perDay * 0.3 }))
        .sort((a, b) => Number(b.near) - Number(a.near) || Math.abs(a.c.perDay - car.perDay) - Math.abs(b.c.perDay - car.perDay))
        .map(({ c }) => [modelKey(c), c] as const),
    ).values(),
  ].slice(0, 8);
  const allExtras = listingExtras(car, quote, collectQuote, {
    deliver: dSel.on,
    collect: cSel.on,
  }, CITIES.find((c) => c.value === trip.returnCity));
  // With a driver only what rides along with the passenger is offered: no handover and no second driver.
  const extras = trip.driver === "1" ? allExtras.filter((x) => DRIVER_EXTRAS.includes(x.key)) : allExtras;
  const policies = listingPolicies(car);
  const plate = carPlate({ id: unit?.unitId ?? car.id });
  const fleet = listingFleetFile(car);
  const overall = OVERALL_LABEL[fleet.overall];
  // One fact of the vehicle's condition (odometer, fuel, tyres…): its icon tile, label and value. `cls` is the surface around it.
  const conditionTile = (c: (typeof fleet.condition)[number], cls: string) => {
    const Icon = c.key === "smoke" && c.tone === "warn" ? Cigarette : (CONDITION_ICON[c.key] ?? Car);
    return (
      <li key={c.key} className={`mk-body-sm flex flex-row items-center gap-2.5 sm:gap-3 ${cls}`}>
        <span
          className={
            c.tone === "warn"
              ? "flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-mk-warning-surface text-mk-warning-700"
              : ICON_TILE
          }
        >
          <Icon size={16} aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="mk-caption block text-mk-ink-500">{T(c.labelEn, c.labelAr, ar)}</span>
          <span className={`mt-0.5 block font-medium ${c.tone === "warn" ? "text-mk-warning-700" : "text-mk-ink-900"}`}>
            {T(c.valueEn, c.valueAr, ar)}
          </span>
        </span>
      </li>
    );
  };
  const name = T(car.nameEn, car.nameAr, ar);
  const officeName = T(office.en, office.ar, ar);
  const nDays = days ?? 1;
  // With a driver (?driver=1, only where the office has drivers): the driver's daily fee, VAT included, on top of the car's rate.
  const driverPerDay = trip.driver === "1" ? (driverDailyFee(car) ?? 0) : 0;
  const driverTotal = driverPerDay * nDays;
  const driverLabel = T("Driver", "السائق", ar);
  // What the price covers, as every price line says it: the destinations or hours with a driver, else the days.
  const periodText = chauffeur
    ? searchCount(chauffeur, ar)
    : nDays === 1
      ? T("1 day", "يوم", ar)
      : nDays === 2
        ? T("2 days", "يومان", ar)
        : T(`${nDays} days`, `${nDays} أيام`, ar);
  const rentTotal = car.perDay * nDays;
  const extraCost = (x: { price: number | null; unit: "booking" | "day" }) =>
    (x.price ?? 0) * (x.unit === "day" ? nDays : 1);
  const chosen = extras.filter(
    (x) => x.price !== null && picked.includes(x.key),
  );
  // The extra's name in the request and the breakdown: the return extra names the branch the customer picked.
  const returnBranchRec = returnBranches.find((b) => b.id === returnBranch);
  // The two stops of the trip, as the payment screen lists them (like a rental's pick-up and drop-off on Booking.com): the branch with its address,
  // or the customer's own spot when the car is delivered / collected.
  const ownBranch = branchOfListing(car);
  const branchStop = (b: { name: string; nameAr: string; address: string; addressAr: string } | null | undefined) =>
    b ? { name: T(b.name, b.nameAr, ar), address: T(b.address, b.addressAr, ar) } : { name: officeName };
  const spotAddress = (addr: string, pin: { lat: number; lng: number } | null) => addr || (pin ? `${pin.lat.toFixed(5)}, ${pin.lng.toFixed(5)}` : undefined);
  const pickupStop = dSel.on ? { name: T("Delivered to your location", "يُوصَّل إلى موقعك", ar), address: spotAddress(dSel.addr, dSel.pin) } : branchStop(ownBranch);
  const dropoffStop = trip.returnCity
    ? agentReturn
      ? { name: T("Collected from your location", "يستلمها المندوب من موقعك", ar), address: spotAddress(agentSpot.addr, agentSpot.pin) }
      : cityBranchRec
        ? branchStop(cityBranchRec)
        : { name: T(returnCityRec?.en ?? "", returnCityRec?.ar ?? "", ar) }
    : picked.includes("returnAtOtherBranch") && returnBranchRec
      ? branchStop(returnBranchRec)
      : cSel.on
        ? { name: T("Collected from your location", "تُستلم من موقعك", ar), address: spotAddress(cSel.addr, cSel.pin) }
        : branchStop(ownBranch);
  const needsReturnBranch =
    (picked.includes("returnAtOtherBranch") && !returnBranchRec) ||
    (picked.includes(RETURN_CITY_KEY) && (agentReturn ? !agentSpot.pin : cityBranches.length > 0 && !cityBranchRec));
  const extraLabel = (x: { key: string; labelEn: string; labelAr: string }) =>
    x.key === "returnAtOtherBranch" && returnBranchRec
      ? T(`${x.labelEn}: ${returnBranchRec.name}`, `${x.labelAr}: ${returnBranchRec.nameAr}`, ar)
      : x.key === RETURN_CITY_KEY && cityBranchRec
        ? T(`${x.labelEn}: ${cityBranchRec.name}`, `${x.labelAr}: ${cityBranchRec.nameAr}`, ar)
        : T(x.labelEn, x.labelAr, ar);
  const total = rentTotal + driverTotal + chosen.reduce((sum, x) => sum + extraCost(x), 0);
  // Listed prices already include VAT, so the breakdown works back to the amount before it. The list price is shown first
  // and the offer discount as a deduction (when the car has one).
  const vatDivisor = 1 + VAT_PERCENT / 100;
  const rentBeforeVat = ((car.wasPerDay ?? car.perDay) * nDays) / vatDivisor;
  const discountBeforeVat = car.wasPerDay
    ? ((car.wasPerDay - car.perDay) * nDays) / vatDivisor
    : 0;
  const subtotalBeforeVat = total / vatDivisor;
  const label = (x: { en: string; ar: string }) => (ar ? x.ar : x.en);
  const tripDetails = chauffeur
    ? { perDay: driverPerDay, days: nDays, amount: driverTotal / vatDivisor, trip: chauffeurTripOf(chauffeur, car.perDay + driverPerDay, policies) }
    : undefined;

  // The price breakdown, shown in the price card and, on phones, in the panel the bottom bar opens.
  const priceBreakdown = (
    <PriceBreakdown
      ar={ar}
      rent={{
        label: T("Car rental", "قيمة إيجار السيارة", ar),
        note: periodText,
        amount: rentBeforeVat,
      }}
      supplementary={[
        ...(driverTotal > 0 ? [{ key: "driver", label: driverLabel, amount: driverTotal / vatDivisor }] : []),
        ...chosen.map((x) => ({
          key: x.key,
          label: extraLabel(x),
          amount: extraCost(x) / vatDivisor,
        })),
      ]}
      discount={
        discountBeforeVat > 0
          ? {
              // A monthly offer names its percent (the offer's own: the daily rate cut by it).
              label:
                listed && params.get("monthly") === "1" && monthlyDiscountOf(listed) !== null
                  ? T(`Monthly discount ${monthlyDiscountOf(listed)}%`, `خصم شهري ${monthlyDiscountOf(listed)}٪`, ar)
                  : T("Offer discount", "خصم العرض", ar),
              amount: discountBeforeVat,
            }
          : undefined
      }
      subtotal={subtotalBeforeVat}
      vat={total - subtotalBeforeVat}
      total={total}
      totalVariant="plain"
      showSubtotal={false}
    />
  );

  return (
    <div className="mk-b2b-page mk-glow-page mk-glow-page--header isolate min-h-screen bg-mk-bg">
      <DetailHeader search={trip} />

      <section className="relative">
        <div
          aria-hidden="true"
          className="mk-page-glow mk-page-glow--header mk-page-glow--clear pointer-events-none absolute inset-x-0 top-0 -z-10"
        />
        <div className="relative z-10 mx-auto w-full max-w-7xl px-4 pb-2 pt-24 md:px-6 xl:pt-28">
          {/* Under the name only the facts that matter most (seats, gearbox, plate). The seats say the class of the car, so it is not named
              too; the rest is in the sections below. */}
          <PageHeading
            ar={ar}
            crumbs={[
              { label: T("Search results", "نتائج البحث", ar), href: modelHref },
              { label: name, href: carHref(id, { ...trip, ...handover }).replace(`/b2c/cars/${id}`, `/b2c/cars/${id}/offices`) },
            ]}
            back={{ href: modelHref, label: T("Back to offices", "العودة إلى المكاتب", ar) }}
            title={`${name} ${car.year}`}
            facts={[
              `${car.seats} ${T("seats", "مقاعد", ar)}`,
              T(TRANSMISSION_LABEL[car.transmission].en, TRANSMISSION_LABEL[car.transmission].ar, ar),
              <>
                {T("Plate", "اللوحة", ar)} <bdi>{T(plate.en, plate.ar, ar)}</bdi>
              </>,
            ]}
            actions={<SaveShare ar={ar} favoriteKey={car.id} />}
          />
        </div>
      </section>

      <main className="relative z-10 mx-auto w-full max-w-7xl px-4 pb-8 pt-4 md:px-6 md:pt-4 lg:pb-16">
        {/* The photos take the top of the page, full width — no card around them. */}
        <div className="mb-6 sm:mb-4">
          {fleet.photos.length > 0 ? (
            <PhotoBento
              ar={ar}
              title={`${name} ${car.year} · ${officeName}`}
              photos={fleet.photos.map((p) => ({
                src: p.src,
                label: label(p),
              }))}
            />
          ) : (
            <div className="flex h-56 items-center justify-center">
              <Image
                src={car.img}
                alt={name}
                width={1000}
                height={500}
                unoptimized
                className="max-h-full w-auto max-w-full object-contain"
              />
            </div>
          )}
        </div>

        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <div className="flex min-w-0 flex-col gap-4">
            {/* No surface colour and no padding, like the extra services below. */}
            <Card hover={false} className="!border-0 !bg-transparent !p-0 !shadow-none">
              <div className="mb-2">
                {/* Same strip as the settings tabs: rounded-full on the reversed tray, scrolling sideways instead of wrapping. */}
                <div className="mk-scrollbar-none max-w-full overflow-x-auto">
                <Tabs
                  variant="default"
                  rounded="full"
                  fullWidth
                  className="mk-view-toggle--reversed flex-nowrap! sm:!w-max"
                  value={conditionView}
                  onChange={(v) => setConditionView(v as "specs" | "diagram")}
                  items={[
                    {
                      value: "specs",
                      label: (
                        <span className="inline-flex items-center gap-2">
                          {T("Vehicle condition", "حالة المركبة", ar)}
                          <Badge variant={overall.variant} size="sm">
                            {T(overall.en, overall.ar, ar)}
                          </Badge>
                        </span>
                      ),
                    },
                    {
                      value: "diagram",
                      label: T("Body diagram", "مخطط الهيكل", ar),
                      count: fleet.damages.length || undefined,
                    },
                  ]}
                />
                </div>
              </div>
              {conditionView === "specs" && (
              <div id="condition-specs" className="scroll-mt-24">
              {/* Phones: one white card, the tiles divided by hairlines. */}
              <div className="mk-surface mk-card overflow-hidden rounded-lg sm:hidden">
                <ul className="m-0 -mb-px -ms-px grid list-none grid-cols-2 p-0">
                  {(conditionAll ? fleet.condition : fleet.condition.slice(0, 4)).map((c) => conditionTile(c, "border-b border-s border-mk-ink-100 p-3.5"))}
                </ul>
              </div>
              {/* From sm: each fact is its own card, three to a row. */}
              <ul className="m-0 hidden list-none grid-cols-3 gap-2 p-0 sm:grid">
                {fleet.condition.map((c) => conditionTile(c, "mk-surface mk-card rounded-lg p-3"))}
              </ul>
              {fleet.condition.length > 4 && (
                <div className="mt-3 flex justify-center sm:hidden">
                  <button type="button"
                    className="mk-body-sm inline-flex min-h-11 cursor-pointer items-center gap-1.5 border-0 bg-transparent px-2 font-medium text-mk-ink-900 underline underline-offset-4 decoration-mk-ink-400 hover:decoration-mk-ink-900"
                    aria-expanded={conditionAll}
                    onClick={() => {
                      const next = !conditionAll;
                      setConditionAll(next);
                      // Collapsing a long list would leave the page far below the section, so bring its top back into view.
                      if (!next) document.getElementById("condition-specs")?.scrollIntoView({ block: "start", behavior: "smooth" });
                    }}
                  >
                    {conditionAll ? T("Show less", "عرض أقل", ar) : T("Show more", "عرض المزيد", ar)}
                    <ChevronDown aria-hidden="true" className={`size-3.5 transition-transform ${conditionAll ? "rotate-180" : ""}`} />
                  </button>
                </div>
              )}
              </div>
              )}

              {conditionView === "diagram" && (
              <Card hover={false} className="flex flex-col gap-4 !border-transparent !p-3">
                <SketchComponent
                  value={fleet.damages}
                  onChange={() => {}}
                  disabled
                  ar={ar}
                />
                {fleet.damages.length === 0 ? (
                  <p className="mk-body-sm text-mk-ink-600">
                    {T(
                      "No damage is recorded on this car.",
                      "لا توجد أضرار مسجّلة على هذه السيارة.",
                      ar,
                    )}
                  </p>
                ) : (
                  <Table stickyFirstColumn={false} paginate={false}>
                    <thead>
                      <Tr>
                        <Th>#</Th>
                        <Th>{T("Damage type", "نوع الضرر", ar)}</Th>
                        <Th>{T("Note", "الملاحظة", ar)}</Th>
                      </Tr>
                    </thead>
                    <tbody>
                      {fleet.damages.map((m, i) => {
                        const dt = DAMAGE_TYPES.find((x) => x.type === m.type);
                        // Notes can be stored bilingual ("ar / en"): show only the current language.
                        const parts = (m.note ?? "").split(" / ").map((x) => x.trim());
                        const note = parts.length === 2 ? (ar ? parts[0] : parts[1]) : parts[0];
                        return (
                          <Tr key={i}>
                            <Td className="mk-body-sm text-mk-ink-500">{i + 1}</Td>
                            <Td className="mk-body-sm font-medium text-mk-ink-900">
                              <span className="inline-flex items-center gap-2">
                                <span
                                  aria-hidden="true"
                                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                                  style={{ background: dt?.color }}
                                />
                                {dt ? (ar ? dt.labelAr : dt.labelEn) : m.type}
                              </span>
                            </Td>
                            <Td className="mk-body-sm min-w-[10rem] !whitespace-normal text-mk-ink-600">{note || "—"}</Td>
                          </Tr>
                        );
                      })}
                    </tbody>
                  </Table>
                )}
              </Card>
              )}
            </Card>


            {/* The trip with a driver, as it will be sent: each destination with its distance and total. */}
            {tripDetails && (
              <div className="mt-4 border-t border-mk-border pt-8">
                <h2 className="mk-card-title mb-4 text-mk-ink-900">{T("Your trip with a driver", "رحلتك مع السائق", ar)}</h2>
                <ChauffeurTripDetails driver={tripDetails} ar={ar} layout="tiles" />
              </div>
            )}

            {/* Extras the branch offers on this car, with their prices. */}
            {extras.length > 0 && (
            <div className="mt-4 border-t border-mk-border pt-8">
            <Card hover={false} className="!border-0 !bg-transparent !p-0 !shadow-none">
              <h2 className="mk-card-title mb-4 text-mk-ink-900">
                {T("Extra services", "الخدمات الإضافية", ar)}
              </h2>
              {/* The services that carry their own detail (location, return branch) come first; everything is then dealt into two columns of equal length. */}
              {(() => {
                const renderExtras = (list: typeof extras) =>
                  list.map((x) => {
                  const price = x.outOfArea ? (
                    "—"
                  ) : x.price === null ? (
                    T(
                      `From ${DELIVERY_PRICING.base} + ${DELIVERY_PRICING.perKm}/km`,
                      `من ${DELIVERY_PRICING.base} + ${DELIVERY_PRICING.perKm} لكل كم`,
                      ar,
                    )
                  ) : (
                    <>
                      <Badge variant="info" size="sm">
                        <Money size={12}>{x.price}</Money>
                      </Badge>
                      <span className="mk-caption">
                        {" "}
                        {x.unit === "day"
                          ? T("/ day", "/ لليوم", ar)
                          : T("/ booking", "/ للحجز", ar)}
                      </span>
                    </>
                  );
                  // The pick-up / return spot sits right under the checkbox it belongs to: its address, the distance and fee from this branch, and a way to change it.
                  const spotOf =
                    x.key === DELIVER_KEY
                      ? { sel: dSel, q: quote, open: "deliver" as const, pin: dSel.pin, clear: () => setDSel({ on: false, pin: null, addr: "" }) }
                      : x.key === COLLECT_KEY
                        ? { sel: cSel, q: collectQuote, open: "collect" as const, pin: cSel.pin ?? dSel.pin, clear: () => setCSel({ on: false, pin: null, addr: "" }) }
                        : null;
                  return (
                    <li key={x.key} className="flex flex-col gap-2">
                      <CheckboxRow
                        className={`mk-card !rounded-md ${picked.includes(x.key) ? "!bg-mk-bg-elevated" : ""}`}
                        checked={picked.includes(x.key)}
                        onChange={() => toggleExtra(x.key)}
                        label={T(x.labelEn, x.labelAr, ar)}
                        trailing={<span className="flex h-5 items-center">{price}</span>}
                      />
                      {x.key === "returnAtOtherBranch" && picked.includes(x.key) && (
                        returnBranchRec ? (
                          // Chosen: the branch sits in the card, with a way to pick another.
                          <div className="mk-body-sm flex items-start gap-3 rounded-lg border border-dashed border-mk-ink-300 p-3">
                            <Building2 size={15} className="mt-0.5 shrink-0 text-mk-blue-500" aria-hidden="true" />
                            <div className="min-w-0 flex-1">
                              <p className="mk-caption text-mk-ink-500">{T("Return branch", "فرع الإرجاع", ar)}</p>
                              <p className="font-medium text-mk-ink-900">{T(returnBranchRec.name, returnBranchRec.nameAr, ar)}</p>
                              <p className="mk-caption mt-1 text-mk-ink-600">{T(returnBranchRec.address, returnBranchRec.addressAr, ar)}</p>
                            </div>
                            <Button variant="outline" size="xs" className="shrink-0" onClick={() => setReturnBranch(null)}>
                              {T("Change", "تغيير", ar)}
                            </Button>
                          </div>
                        ) : (
                          <div className="mk-body-sm flex flex-col gap-2 rounded-lg border border-dashed border-mk-ink-300 p-3">
                            <p className="mk-caption text-mk-ink-500">{T("Choose the branch where you will return the car.", "اختر الفرع الذي سترجع فيه السيارة.", ar)}</p>
                            <div className="flex flex-wrap gap-2">
                              {returnBranches.length > 0 ? (
                                returnBranches.map((b) => (
                                  <Chip key={b.id} size="sm" active={false} aria-pressed={false} className="!border-mk-ink-300 !text-mk-ink-700" onClick={() => setReturnBranch(b.id)}>
                                    {T(b.name, b.nameAr, ar)}
                                  </Chip>
                                ))
                              ) : (
                                <span className="mk-caption text-mk-ink-500">{T("No other branch available.", "لا يوجد فرع آخر متاح.", ar)}</span>
                              )}
                            </div>
                          </div>
                        )
                      )}
                      {x.key === RETURN_CITY_KEY && picked.includes(x.key) && (
                        <div className="mk-body-sm flex flex-col gap-3 rounded-lg border border-dashed border-mk-ink-300 p-3">
                          <div className="flex flex-wrap gap-2">
                            <Chip size="sm" active={!agentReturn} aria-pressed={!agentReturn} className="!border-mk-ink-300" onClick={() => setAgentReturn(false)}>
                              {T("Return it to a branch", "تسليمها للفرع", ar)}
                            </Chip>
                            {extras.some((e) => e.key === RETURN_AGENT_KEY) && (
                              <Chip size="sm" active={agentReturn} aria-pressed={agentReturn} className="!border-mk-ink-300" onClick={() => setAgentReturn(true)}>
                                {T("A representative collects it", "مندوب يستلمها", ar)}
                              </Chip>
                            )}
                          </div>
                          {agentReturn ? (
                            <div className="flex flex-col gap-2">
                              <p className="mk-caption text-mk-ink-500">
                                {T(
                                  `A representative of the office collects the car from you in ${returnCityRec?.en ?? "that city"}. Extra fee: SAR ${extras.find((e) => e.key === RETURN_AGENT_KEY)?.price ?? 0}.`,
                                  `يستلم مندوب المكتب السيارة منك في ${returnCityRec?.ar ?? "تلك المدينة"}. رسوم إضافية: ${extras.find((e) => e.key === RETURN_AGENT_KEY)?.price ?? 0} ريال.`,
                                  ar,
                                )}
                              </p>
                              <div className="flex items-start gap-3">
                                <MapPin size={15} className="mt-0.5 shrink-0 text-mk-blue-500" aria-hidden="true" />
                                <div className="min-w-0 flex-1">
                                  <p className="mk-caption text-mk-ink-500">{T("Collection spot", "موقع الاستلام", ar)}</p>
                                  <p className="font-medium text-mk-ink-900">
                                    {agentSpot.pin
                                      ? agentSpot.addr || T("Pinned on the map", "محدد على الخريطة", ar)
                                      : T("Pick the spot in the city on the map.", "حدّد الموقع في المدينة على الخريطة.", ar)}
                                  </p>
                                </div>
                                {agentSpot.pin ? (
                                  // The same edit / remove icons as the spot cards in the results filters.
                                  <div className="flex shrink-0 gap-1">
                                    <IconButton size="sm" variant="ghost" aria-label={T("Change", "تغيير", ar)} title={T("Change", "تغيير", ar)} onClick={() => setMapOpen("agent")}>
                                      <Pencil size={15} />
                                    </IconButton>
                                    <IconButton size="sm" variant="ghost" aria-label={T("Remove", "إزالة", ar)} title={T("Remove", "إزالة", ar)} onClick={() => setAgentSpot({ pin: null, addr: "" })}>
                                      <Trash2 size={15} />
                                    </IconButton>
                                  </div>
                                ) : (
                                  <Button variant="outline" size="xs" className="shrink-0" onClick={() => setMapOpen("agent")}>
                                    {T("Choose", "اختيار", ar)}
                                  </Button>
                                )}
                              </div>
                            </div>
                          ) : cityBranchRec ? (
                            <div className="flex items-start gap-3">
                              <Building2 size={15} className="mt-0.5 shrink-0 text-mk-blue-500" aria-hidden="true" />
                              <div className="min-w-0 flex-1">
                                <p className="mk-caption text-mk-ink-500">{T("Return branch", "فرع الإرجاع", ar)}</p>
                                <p className="font-medium text-mk-ink-900">{T(cityBranchRec.name, cityBranchRec.nameAr, ar)}</p>
                                <p className="mk-caption mt-1 text-mk-ink-600">{T(cityBranchRec.address, cityBranchRec.addressAr, ar)}</p>
                              </div>
                              {cityBranches.length > 1 && (
                                <Button variant="outline" size="xs" className="shrink-0" onClick={() => setCityBranchId(null)}>
                                  {T("Change", "تغيير", ar)}
                                </Button>
                              )}
                            </div>
                          ) : cityBranches.length > 0 ? (
                            <div className="flex flex-col gap-2">
                              <p className="mk-caption text-mk-ink-500">
                                {T(`Choose the branch in ${returnCityRec?.en ?? "that city"} where you will return the car.`, `اختر الفرع في ${returnCityRec?.ar ?? "تلك المدينة"} الذي سترجع فيه السيارة.`, ar)}
                              </p>
                              <div className="flex flex-wrap gap-2">
                                {cityBranches.map((b) => (
                                  <Chip key={b.id} size="sm" active={false} aria-pressed={false} className="!border-mk-ink-300 !text-mk-ink-700" onClick={() => setCityBranchId(b.id)}>
                                    {T(b.name, b.nameAr, ar)}
                                  </Chip>
                                ))}
                              </div>
                            </div>
                          ) : (
                            <div className="flex items-start gap-3">
                              <Building2 size={15} className="mt-0.5 shrink-0 text-mk-blue-500" aria-hidden="true" />
                              <p className="mk-caption text-mk-ink-600">
                                {T(`Return at ${OFFICES[car.office].en}'s branch in ${returnCityRec?.en ?? "that city"}.`, `الإرجاع في فرع ${OFFICES[car.office].ar} في ${returnCityRec?.ar ?? "تلك المدينة"}.`, ar)}
                              </p>
                            </div>
                          )}
                        </div>
                      )}
                      {spotOf && picked.includes(x.key) && !spotOf.sel.on && (
                        // Not picked yet: the same card as the results page — the hint, and one full-width button to the map.
                        <div className="flex flex-col gap-3 rounded-lg border border-dashed border-mk-ink-300 p-3">
                          <div className="flex items-start gap-2">
                            <MapPin size={15} className="mt-0.5 shrink-0 text-mk-blue-500" aria-hidden="true" />
                            <p className="mk-caption text-mk-ink-500">{T("Pick the spot on the map to price it.", "حدّد الموقع على الخريطة ليُحسب السعر.", ar)}</p>
                          </div>
                          <Button size="sm" className="w-full" onClick={() => setMapOpen(spotOf.open)}>
                            <MapPinned size={14} aria-hidden="true" /> {T("Choose on the map", "اختيار من الخريطة", ar)}
                          </Button>
                        </div>
                      )}
                      {spotOf && picked.includes(x.key) && spotOf.sel.on && (
                        <div className="mk-body-sm flex items-start gap-3 rounded-lg border border-dashed border-mk-ink-300 p-3">
                          <MapPin size={15} className="mt-0.5 shrink-0 text-mk-blue-500" aria-hidden="true" />
                          <div className="min-w-0 flex-1">
                            {spotOf.sel.on ? (
                              <>
                                <p className="font-medium text-mk-ink-900">
                                  {(x.key === COLLECT_KEY ? spotOf.sel.addr || (cSel.pin ? "" : dSel.addr) : spotOf.sel.addr) || T("Pinned on the map", "محدد على الخريطة", ar)}
                                </p>
                                <p className="mk-caption mt-1 text-mk-ink-600">
                                  {spotOf.q
                                    ? T(
                                        `${spotOf.q.km.toFixed(1)} km from this branch${spotOf.pin ? "" : " (approx., to the city centre)"} · fee ${spotOf.q.fee}`,
                                        `${spotOf.q.km.toFixed(1)} كم من هذا الفرع${spotOf.pin ? "" : " (تقريبي، حتى مركز المدينة)"} · الرسوم ${spotOf.q.fee}`,
                                        ar,
                                      )
                                    : T("Outside this branch's delivery area.", "خارج نطاق توصيل هذا الفرع.", ar)}
                                </p>
                              </>
                            ) : (
                              <p className="mk-caption text-mk-ink-500">
                                {T("Pick the spot on the map to price it.", "حدّد الموقع على الخريطة ليُحسب السعر.", ar)}
                              </p>
                            )}
                          </div>
                          {spotOf.sel.on ? (
                            <div className="flex shrink-0 gap-1">
                              <IconButton size="sm" variant="ghost" aria-label={T("Change", "تغيير", ar)} title={T("Change", "تغيير", ar)} onClick={() => setMapOpen(spotOf.open)}>
                                <Pencil size={15} />
                              </IconButton>
                              <IconButton size="sm" variant="ghost" aria-label={T("Remove", "إزالة", ar)} title={T("Remove", "إزالة", ar)} onClick={spotOf.clear}>
                                <Trash2 size={15} />
                              </IconButton>
                            </div>
                          ) : (
                            <Button variant="outline" size="xs" className="shrink-0" onClick={() => setMapOpen(spotOf.open)}>
                              {T("Choose", "اختيار", ar)}
                            </Button>
                          )}
                        </div>
                      )}
                    </li>
                  );
                });
                const listed = extras.filter((x) => x.key !== RETURN_AGENT_KEY); // the representative option is a choice inside the return-city service
                const detailed = listed.filter((x) => x.key === DELIVER_KEY || x.key === COLLECT_KEY || x.key === "returnAtOtherBranch" || x.key === RETURN_CITY_KEY);
                const plain = listed.filter((x) => !detailed.includes(x));
                // The services with detail first, then the rest, dealt into two columns of equal height (4 rows for 7 services); each column grows on its own when one opens.
                const ordered = [...detailed, ...plain];
                const half = Math.ceil(ordered.length / 2);
                return (
                  <div className="grid grid-cols-1 items-start gap-2 sm:grid-cols-2">
                    <ul className="flex flex-col gap-2">{renderExtras(ordered.slice(0, half))}</ul>
                    <ul className="flex flex-col gap-2">{renderExtras(ordered.slice(half))}</ul>
                  </div>
                );
              })()}
            </Card>
            </div>
            )}

            {/* The branch's terms for this car, as their own card (no surface colour). */}
            <div className="mt-4 border-t border-mk-border pt-8">
            <Card hover={false} className="!border-0 !bg-transparent !p-0 !shadow-none">
              <h2 className="mk-card-title mb-4 text-mk-ink-900">
                {T("Policies", "السياسات", ar)}
              </h2>
              <ul className="flex flex-col divide-y divide-mk-border">
                {[
                  {
                    icon: ShieldCheck,
                    title: T(
                      "Insurance & deductible",
                      "التأمين ونسبة التحمل",
                      ar,
                    ),
                    body: (
                      <>
                        {T("Basic insurance is included", "التأمين الأساسي مشمول", ar)}
                        {policies.deductible !== null && (
                          <>
                            {" · "}
                            {T("Deductible", "نسبة التحمل", ar)}{" "}
                            <Badge variant="info" size="sm"><Money size={12}>{policies.deductible.toLocaleString("en-US")}</Money></Badge>
                          </>
                        )}
                        {extras.some((x) => x.key === "comprehensiveInsurance") && (
                          <>
                            {" · "}
                            {T("Comprehensive cover is an extra service", "التأمين الشامل متاح ضمن الخدمات الإضافية", ar)}
                          </>
                        )}
                      </>
                    ),
                  },
                  {
                    icon: Gauge,
                    title: T("Mileage", "الكيلومترات", ar),
                    body:
                      policies.kmPerDay === "unlimited" ? (
                        T("Unlimited km", "كيلومترات مفتوحة", ar)
                      ) : (
                        <>
                          {T(
                            `${policies.kmPerDay} km per day`,
                            `${policies.kmPerDay} كم في اليوم`,
                            ar,
                          )}
                          {policies.extraKmCost !== null && (
                            <>
                              {" · "}
                              {T("extra km", "الكيلومتر الزائد", ar)}{" "}
                              <Badge variant="info" size="sm"><Money size={12}>{policies.extraKmCost}</Money></Badge>
                            </>
                          )}
                        </>
                      ),
                  },
                  ...(policies.lateFeePerHour !== null
                    ? [
                        {
                          icon: Clock,
                          title: T("Late return", "التأخير في الإرجاع", ar),
                          body: (
                            <>
                              <Badge variant="info" size="sm"><Money size={12}>{policies.lateFeePerHour}</Money></Badge>{" "}
                              {T("per hour late", "لكل ساعة تأخير", ar)}
                            </>
                          ),
                        },
                      ]
                    : []),
                  ...(policies.fullFuelCost !== null
                    ? [
                        {
                          icon: Fuel,
                          title: T("Fuel", "الوقود", ar),
                          body: (
                            <>
                              {T(
                                "Return at the pickup fuel level, or a refuel fee of",
                                "الإرجاع بنفس مستوى الوقود، أو رسوم تعبئة",
                                ar,
                              )}{" "}
                              <Badge variant="info" size="sm"><Money size={12}>{policies.fullFuelCost}</Money></Badge>
                            </>
                          ),
                        },
                      ]
                    : []),
                  ...(extras.some((x) => x.key === "returnAtOtherBranch")
                    ? [
                        {
                          icon: ArrowLeftRight,
                          title: T("Return between branches", "الإرجاع بين الفروع", ar),
                          body: (
                            <>
                              {T("Pick up here, return at another branch of this office, for", "استلم من هنا وأرجع في فرع آخر للمكتب برسوم", ar)}{" "}
                              <Badge variant="info" size="sm">
                                <Money size={12}>{extras.find((x) => x.key === "returnAtOtherBranch")?.price ?? 0}</Money>
                              </Badge>
                            </>
                          ),
                        },
                      ]
                    : []),
                  {
                    icon: CreditCard,
                    title: T("Payment", "الدفع", ar),
                    body: T(
                      `Online payment only, within ${policies.paymentWindowMin} minutes of the office accepting.`,
                      `الدفع الإلكتروني فقط، خلال ${policies.paymentWindowMin} دقيقة من قبول المكتب.`,
                      ar,
                    ),
                  },
                  {
                    icon: Ban,
                    title: T("Cancellation & refund", "الإلغاء والاسترداد", ar),
                    wide: false,
                    // One short line, each tier its own isolated run (<bdi>) so the Arabic words and the numbers keep their order: "over 24h: 100% · 2 to 24h: 50% · under 2h: no refund".
                    body: (
                      <>
                        {policies.cancelTiers.map((t, i) => {
                          const n = t.windowAr.match(/\d+/g) ?? [];
                          const win = ar
                            ? n.length === 0
                              ? t.windowAr
                              : t.windowAr.includes("+")
                              ? `أكثر من ${n[0]} س`
                              : t.windowAr.includes("أقل")
                                ? `أقل من ${n[0]} س`
                                : `${n[0]} إلى ${n[1]} س`
                            : t.windowEn.replace(" before pickup", "").replace(/h before/, "h").replace(" – ", "–");
                          return (
                            <span key={t.k}>
                              {i > 0 && " · "}
                              <bdi>
                                {win}: <bdi dir="ltr">{t.refundPct}%</bdi>
                              </bdi>
                            </span>
                          );
                        })}
                      </>
                    ),
                  },
                ]
                  .map(({ icon: Icon, title, body }: { icon: typeof Ban; title: string; body: React.ReactNode; wide?: boolean }) => (
                  // Policies are plain terms, a ruled list of icon, label and value, so they never read as the extras' selectable cards above.
                  <li key={title} className="mk-body-sm flex items-start gap-3 py-3 sm:items-center">
                    <span className={`${ICON_TILE} !bg-mk-bg-elevated`}>
                      <Icon size={16} aria-hidden="true" />
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col gap-1 sm:flex-row sm:items-center sm:gap-6">
                      <span className="font-medium text-mk-ink-900 sm:w-48 sm:shrink-0">{title}</span>
                      <span className="min-w-0 flex-1 text-mk-ink-600">{body}</span>
                    </span>
                  </li>
                ))}
              </ul>

            </Card>
            </div>

          </div>

          {/* Price, key facts and the request — stays in view while the sections scroll (desktop). */}
          {/* Same price card as the contract screens: a titled card holding the shared PriceBreakdown, with the request under it,
              then the booking note in its own card. Stay in view while the sections scroll (desktop). */}
          <aside className="flex flex-col gap-4 lg:sticky lg:top-[var(--mk-sticky-top,112px)] lg:transition-[top] lg:duration-slow lg:ease-standard">
            <Card hover={false} className="!border-transparent !p-4">
              <h2 className="mk-card-title mb-4 text-mk-ink-900">
                {T("Price Breakdown", "تفاصيل الأسعار", ar)}
              </h2>
              {priceBreakdown}

              {/* The request lives in the price card, under the total it is about, with the booking note just above it. */}
              <p className="mk-caption mt-4 text-mk-ink-500 max-lg:hidden">
                {T(
                  "Sending a request doesn't confirm the booking. You pay within 20 minutes of the office accepting.",
                  "إرسال الطلب لا يعني تأكيد الحجز. تدفع خلال 20 دقيقة من قبول المكتب.",
                  ar,
                )}
              </p>
              <Button
                size="lg"
                className="mt-3 w-full max-lg:hidden"
                disabled={needsReturnBranch}
                title={needsReturnBranch ? T("Choose the return branch first", "اختر فرع الإرجاع أولًا", ar) : undefined}
                onClick={() => setAuthOpen(true)}
              >
                {T("Send request to this office", "إرسال الطلب لهذا المكتب", ar)}
              </Button>
            </Card>

            {cityCentre && (
              <>
                <DeliveryMapPopover
                  open={mapOpen === "deliver"}
                  onClose={() => setMapOpen(null)}
                  center={{ lat: cityCentre.lat, lng: cityCentre.lng }}
                  radiusKm={cityCentre.radiusKm ?? 20}
                  cityLabel={T(cityCentre.en, cityCentre.ar, ar)}
                  value={dSel.pin}
                  address={dSel.addr}
                  onApply={(pin, addr) => {
                    setDSel({ on: true, pin, addr });
                    setPicked((l) =>
                      l.includes(DELIVER_KEY) ? l : [...l, DELIVER_KEY],
                    );
                  }}
                  ar={ar}
                />
                {returnCityRec && (
                  <DeliveryMapPopover
                    open={mapOpen === "agent"}
                    onClose={() => setMapOpen(null)}
                    center={{ lat: returnCityRec.lat, lng: returnCityRec.lng }}
                    radiusKm={returnCityRec.radiusKm ?? 20}
                    cityLabel={T(returnCityRec.en, returnCityRec.ar, ar)}
                    title={T("Where the representative collects the car", "موقع استلام المندوب للسيارة", ar)}
                    value={agentSpot.pin}
                    address={agentSpot.addr}
                    onApply={(pin, addr) => setAgentSpot({ pin, addr })}
                    ar={ar}
                  />
                )}
                <DeliveryMapPopover
                  open={mapOpen === "collect"}
                  onClose={() => setMapOpen(null)}
                  center={{ lat: cityCentre.lat, lng: cityCentre.lng }}
                  radiusKm={cityCentre.radiusKm ?? 20}
                  cityLabel={T(cityCentre.en, cityCentre.ar, ar)}
                  title={T("Return location", "موقع الإرجاع", ar)}
                  value={cSel.pin ?? dSel.pin}
                  address={cSel.addr || (cSel.pin ? "" : dSel.addr)}
                  onApply={(pin, addr) => {
                    setCSel({ on: true, pin, addr });
                    setPicked((l) =>
                      l.includes(COLLECT_KEY) ? l : [...l, COLLECT_KEY],
                    );
                  }}
                  ar={ar}
                />
              </>
            )}
            {/* The branch: its name and rating, a directions button and its weekly opening hours, in the price column. */}
            <Card hover={false} className="overflow-hidden !border-transparent !p-0">
              <BranchInfo office={car.office} ar={ar} fleetHref={(() => { const q = new URLSearchParams({ city: trip.city }); for (const k of ["pickup", "dropoff", "pickupTime", "dropoffTime"]) { const v = params.get(k); if (v) q.set(k, v); } return `/b2c/offices/${car.office}?${q.toString()}`; })()} branch={branchOfListing(car)} returnBranch={picked.includes(RETURN_CITY_KEY) ? (agentReturn ? null : cityBranchRec) : picked.includes("returnAtOtherBranch") ? returnBranchRec : null} />
            </Card>
          </aside>
        </div>

        {/* The end of the page: similar cars from this same office, in case the customer prefers another. */}
        {similarAtOffice.length > 0 && (
          <div className="mt-8 flex flex-col gap-8 border-t border-mk-border pt-8">
            {[
              { id: "office", title: T(`Similar cars at ${office.en}`, `سيارات مشابهة في ${office.ar}`, ar), cars: similarAtOffice, showOffice: false },
            ]
              .filter((r) => r.cars.length > 0)
              .map((r) => (
                <section key={r.id} aria-label={r.title}>
                  <h2 className="mk-card-title text-mk-ink-900">{r.title}</h2>
                  <CarCarousel
                    items={r.cars}
                    keyOf={(c) => c.id}
                    labelOf={(c) => T(c.nameEn, c.nameAr, ar)}
                    ariaLabel={r.title}
                    className="-mt-4"
                    compact
                    renderItem={(c) => (
                      <CarCard
                        car={c}
                        ar={ar}
                        days={days ?? undefined}
                        driverFee={trip.driver === "1" ? (driverDailyFee(c) ?? 0) : 0}
                        periodLabel={chauffeur ? periodText : undefined}
                        saved={favorites.includes(c.id)}
                        onToggleSaved={() => toggleFavorite(c.id)}
                        badge="condition"
                        showFeatures
                        showOffice={r.showOffice}
                        bookLabel={T("Book vehicle", "حجز المركبة", ar)}
                        href={branchHref(modelKey(c), c.id.split(VARIANT_SEP)[0], { ...trip, ...handover })}
                      />
                    )}
                  />
                </section>
              ))}
          </div>
        )}
      </main>

      {/* Small screens: the total and the request button stay pinned to the bottom edge while the sections scroll. */}
      {/* The header's glass, edge to edge: square corners and a hairline on top only. */}
      <div className="mk-glass-strong fixed inset-x-0 bottom-0 z-40 !rounded-none !border-x-0 !border-b-0 !border-t-mk-ink-200 lg:hidden">
        {/* The price details fold out above the bar, from the chevron beside the total. */}
        <div className={`grid transition-[grid-template-rows] duration-slow ease-standard ${priceOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}>
          <div className="overflow-hidden">
            <div className="mx-auto w-full max-w-7xl px-4 pb-1 pt-4" inert={!priceOpen}>
              <h2 className="mk-card-title mb-3 text-mk-ink-900">{T("Price Breakdown", "تفاصيل الأسعار", ar)}</h2>
              {priceBreakdown}
              <div className="mt-3 border-t border-mk-border" />
            </div>
          </div>
        </div>
        <div className="px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3">
          <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-4">
            <button
              type="button"
              aria-expanded={priceOpen}
              aria-label={T("Price details", "تفاصيل السعر", ar)}
              onClick={() => setPriceOpen((o) => !o)}
              className="flex min-w-0 cursor-pointer items-center gap-2 border-0 bg-transparent p-0 text-start"
            >
              {/* Two lines: the total, the length of the rental right after it and the chevron; under them the VAT note. */}
              <span className="flex min-w-0 flex-col items-start">
                <span className="flex items-center gap-2">
                  <Money size={16} className="mk-h3 text-mk-ink-900">
                    {total.toLocaleString("en-US")}
                  </Money>
                  <span className="mk-caption min-w-0 truncate text-mk-ink-500">
                    {days ? periodText : T("Per day", "لليوم", ar)}
                  </span>
                  <ChevronUp size={18} aria-hidden="true" className={`shrink-0 text-mk-ink-500 transition-transform duration-base ease-standard ${priceOpen ? "rotate-180" : ""}`} />
                </span>
                <span className="mk-caption block text-mk-ink-500 min-[360px]:whitespace-nowrap">{T("incl. 15% VAT", "شامل ضريبة القيمة المضافة 15٪", ar)}</span>
              </span>
            </button>
            {/* The main action of the screen, in the large size: it takes what the price and its VAT note leave of the bar. */}
            <Button size="lg" className="flex-1 whitespace-nowrap max-[359px]:!px-3" disabled={needsReturnBranch} onClick={() => setAuthOpen(true)}>
              {T("Send request", "إرسال طلب", ar)}
            </Button>
          </div>
        </div>
      </div>

      <BookingRequestModal
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        ar={ar}
        offices={[officeName]}
        listingIds={[car.id]}
        similar={similarCars}
        summary={{
          title: `${name} ${car.year}`,
          officeKey: car.office,
          facts: [
            T(CATEGORY_LABEL[car.category].en, CATEGORY_LABEL[car.category].ar, ar),
            `${car.seats} ${T("seats", "مقاعد", ar)}`,
            T(TRANSMISSION_LABEL[car.transmission].en, TRANSMISSION_LABEL[car.transmission].ar, ar),
          ],
          lines: [
            officeName,
            ...(driverTotal > 0 ? [driverLabel] : []),
            `${days ? `${periodText} · ` : ""}${total.toLocaleString("en-US")} ${T("SAR incl. 15% VAT", "ر.س شامل ضريبة القيمة المضافة 15٪", ar)}`,
          ],
          meta: {
            amount: total,
            days: days,
            from: trip.pickup,
            to: trip.dropoff,
          },
          details: {
            facts: [
              T(CATEGORY_LABEL[car.category].en, CATEGORY_LABEL[car.category].ar, ar),
              `${car.seats} ${T("seats", "مقاعد", ar)}`,
            ],
            transmission: T(TRANSMISSION_LABEL[car.transmission].en, TRANSMISSION_LABEL[car.transmission].ar, ar),
            color: T(carColor(car).en, carColor(car).ar, ar),
            condition: T(overall.en, overall.ar, ar),
            pickupTime: trip.pickupTime,
            dropoffTime: trip.dropoffTime,
            pickupPlace: pickupStop,
            dropoffPlace: dropoffStop,
            rent: rentBeforeVat,
            discount: discountBeforeVat,
            // The ticked extras with a price (before VAT, like the rent), and the ticked ones without one as plain notes.
            ...(driverTotal > 0 ? { driver: tripDetails ?? { perDay: driverPerDay, days: nDays, amount: driverTotal / vatDivisor } } : {}),
            plate,
            year: car.year,
            items: [
              ...(driverTotal > 0 ? [{ label: driverLabel, amount: driverTotal / vatDivisor }] : []),
              ...chosen.map((x) => ({ label: extraLabel(x), amount: extraCost(x) / vatDivisor })),
            ],
            notes: [
              ...extras.filter((x) => x.price === null && picked.includes(x.key)).map((x) => T(x.labelEn, x.labelAr, ar)),
              ...(agentReturn && agentSpot.pin
                ? [T(`Representative collects in ${returnCityRec?.en ?? ""}: ${agentSpot.addr || `${agentSpot.pin.lat.toFixed(5)},${agentSpot.pin.lng.toFixed(5)}`}`, `يستلم المندوب في ${returnCityRec?.ar ?? ""}: ${agentSpot.addr || `${agentSpot.pin.lat.toFixed(5)},${agentSpot.pin.lng.toFixed(5)}`}`, ar)]
                : []),
            ],
          },
        }}
      />

      <Footer homeHref="/b2c" />
      {/* Phones: room under the footer for the pinned request bar, so the page content above it is not pushed away. */}
      <div className="h-24 lg:hidden" aria-hidden="true" />
    </div>
  );
}

/** "{tenantId}-{vehicleId}" is an API-backed listing (the deep link search
 *  cards build from sampleTenantId/sampleVehicleId); anything else is a
 *  mock-catalogue unit. */
function ListingSwitch() {
  const { listing } = useParams<{ listing: string }>();
  const m = /^(\d+)-(\d+)$/.exec(listing ?? "");
  if (m) return <ApiVehicleDetail tenantId={Number(m[1])} vehicleId={Number(m[2])} />;
  return <BranchVehicle />;
}

export default function B2CBranchVehiclePage() {
  return (
    <Suspense fallback={null}>
      <ListingSwitch />
    </Suspense>
  );
}

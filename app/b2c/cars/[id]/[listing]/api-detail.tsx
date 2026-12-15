"use client";

/* API-backed vehicle detail (guide §3.11) — `GET /api/vehicles/{t}/{v}`.
 * Routed here when the [listing] segment is "{tenantId}-{vehicleId}" (the
 * deep link search cards build from sampleTenantId/sampleVehicleId). What
 * the contract does not carry (policies, condition checklist, office profile,
 * plates) is left out rather than mocked. */

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  BadgeCheck,
  Building2,
  Car,
  CarFront,
  Cog,
  Gauge,
  LoaderCircle,
  MapPin,
  Palette,
  RotateCcw,
  Users,
  type LucideIcon,
} from "lucide-react";
import { useAdmin } from "@/contexts/AdminContext";
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  CheckboxRow,
  EmptyState,
  Money,
} from "@/components/ui";
import { DetailHeader } from "@/components/b2c/DetailHeader";
import { Footer } from "@/components/b2c/Footer";
import { PageHeading } from "@/components/b2c/PageHeading";
import { PhotoBento } from "@/components/b2c/PhotoBento";
import { CarCard } from "@/components/b2c/CarCard";
import { CarCarousel } from "@/components/b2c/CarCarousel";
import { SaveShare } from "@/components/b2c/SaveShare";
import { PriceBreakdown } from "@/components/shared/PriceBreakdown";
import { ICON_TILE } from "@/components/shared/tile";
import { useDefaultTrip } from "@/components/b2c/useDefaultTrip";
import type { SearchValues } from "@/components/b2c/SearchBar";
import { useFavorites, toggleFavorite } from "@/lib/b2c/favorites";
import { isApiAbortError, isApiHttpError } from "@/lib/b2c/api";
import { getVehicle, type VehicleDetail } from "@/lib/b2c/vehicles";
import {
  CATEGORY_LABEL,
  CITIES,
  INSURANCE_LABEL,
  SERVICE_LABEL,
  TRANSMISSION_LABEL,
  VAT_PERCENT,
  branchHref,
  modelKey,
  officePageHref,
  searchHref,
  handoverFromParams,
  tripDays,
  type Category,
  type OfficeKey,
  type Transmission,
} from "@/lib/b2c/data";
import {
  fetchOfficeFleet,
  useAreaOffices,
  vehicleDetailToListing,
} from "../../../search/search-api";


const T = (en: string, ar: string, isAr: boolean) => (isAr ? ar : en);
const FALLBACK_IMG = "/assets/cars/camry_cutout.webp";

type DetailState =
  | { status: "loading" }
  | { status: "error"; kind: "notFound" | "rateLimited" | "unavailable" }
  | { status: "ok"; data: VehicleDetail };

/** One spec tile (icon + label + value) — the same presentation as the mock
 *  page's condition facts, fed only by documented fields. */
function SpecTile({
  icon: Icon,
  labelEn,
  labelAr,
  value,
  ar,
  cls,
}: {
  icon: LucideIcon;
  labelEn: string;
  labelAr: string;
  value: React.ReactNode;
  ar: boolean;
  cls: string;
}) {
  return (
    <li className={`mk-body-sm flex flex-row items-center gap-2.5 sm:gap-3 ${cls}`}>
      <span className={ICON_TILE}>
        <Icon size={16} aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="mk-caption block text-mk-ink-500">{T(labelEn, labelAr, ar)}</span>
        <span className="mt-0.5 block font-medium text-mk-ink-900">{value}</span>
      </span>
    </li>
  );
}

export function ApiVehicleDetail({
  tenantId,
  vehicleId,
}: {
  tenantId: number;
  vehicleId: number;
}) {
  const { dir } = useAdmin();
  const ar = dir === "rtl";
  const params = useSearchParams();
  const favorites = useFavorites();
  const [state, setState] = useState<DetailState>({ status: "loading" });
  const [nonce, setNonce] = useState(0);
  const [picked, setPicked] = useState<string[]>([]);
  const [fleet, setFleet] = useState<VehicleDetail[] | null>(null);
  const seq = useRef(0);

  const fromParams = (): SearchValues => ({
    city: params.get("city") ?? "riyadh",
    pickup: params.get("pickup") ?? "",
    dropoff: params.get("dropoff") ?? "",
    pickupTime: params.get("pickupTime") ?? "",
    dropoffTime: params.get("dropoffTime") ?? "",
    returnCity: params.get("returnCity") ?? undefined,
    near: params.get("near") ?? undefined,
    placeId: params.get("placeId") ?? undefined,
    placeType: params.get("placeType") ?? undefined,
    returnPlaceId: params.get("returnPlaceId") ?? undefined,
    returnPlaceNameEn: params.get("returnPlaceNameEn") ?? undefined,
    returnPlaceNameAr: params.get("returnPlaceNameAr") ?? undefined,
  });
  const trip = useDefaultTrip(fromParams());
  const handover = handoverFromParams((k) => params.get(k));
  const linkTrip = { ...trip, ...handover };

  const pickupAt = trip.pickup ? `${trip.pickup}T${trip.pickupTime}:00+03:00` : "";
  const returnAt = trip.dropoff ? `${trip.dropoff}T${trip.dropoffTime}:00+03:00` : "";
  const backToSearch = searchHref({ ...trip, ...handover });

  // The detail call prices the trip (billedDays/tripTotalFrom) — it fires once
  // the trip has dates (empty until mounted, then filled by useDefaultTrip).
  useEffect(() => {
    if (!pickupAt || !returnAt) return;
    const id = ++seq.current;
    const ctrl = new AbortController();
    void getVehicle(tenantId, vehicleId, { pickupAt, returnAt, signal: ctrl.signal })
      .then((res) => {
        if (id !== seq.current || ctrl.signal.aborted || !res.data) return;
        setState({ status: "ok", data: res.data });
      })
      .catch((err) => {
        if (id !== seq.current || isApiAbortError(err) || ctrl.signal.aborted) return;
        const kind = isApiHttpError(err)
          ? err.status === 404 || err.code === "B2C.VehicleNotFound"
            ? "notFound"
            : err.status === 429
              ? "rateLimited"
              : "unavailable"
          : "unavailable";
        setState({ status: "error", kind });
      });
    return () => ctrl.abort();
  }, [tenantId, vehicleId, pickupAt, returnAt, nonce]);

  const vehicle = state.status === "ok" ? state.data : null;

  // The detail contract carries tenantId/branchId but no office name — the
  // documented offices search resolves it when the branch is in the area.
  const areaOffices = useAreaOffices({
    enabled: vehicle !== null,
    search: trip,
    activeCity: trip.city || "riyadh",
  });
  const office = vehicle
    ? areaOffices.items.find(
        (i) => i.tenantId === vehicle.tenantId && i.branchId === vehicle.branchId,
      )
    : undefined;

  // "More cars at this branch": the documented office-fleet endpoint, minus
  // this vehicle. Best-effort — failure stays an empty list.
  useEffect(() => {
    if (!vehicle || !pickupAt || !returnAt) return;
    const id = seq.current;
    const ctrl = new AbortController();
    void fetchOfficeFleet(vehicle.tenantId, vehicle.branchId, { pickupAt, returnAt }, ctrl.signal)
      .then((items) => {
        if (id !== seq.current || ctrl.signal.aborted) return;
        setFleet(items.filter((x) => x.vehicleId !== vehicle.vehicleId));
      })
      .catch(() => {
        if (id === seq.current && !ctrl.signal.aborted) setFleet([]);
      });
    return () => ctrl.abort();
  }, [vehicle, pickupAt, returnAt]);

  // The return-city fee is matched to the requested returnPlaceId — pre-tick
  // it like the search page pre-ticks the return city (adjusted during render
  // once the fee is known, React's sanctioned pattern).
  const returnPlaceId = Number(params.get("returnPlaceId"));
  const returnFee =
    vehicle && Number.isFinite(returnPlaceId)
      ? vehicle.interCityFees?.find((x) => x.cityPlaceId === returnPlaceId)?.fee
      : undefined;
  const [returnFeeApplied, setReturnFeeApplied] = useState(false);
  if (returnFee !== undefined && !returnFeeApplied) {
    setReturnFeeApplied(true);
    setPicked((l) => (l.includes("interCity") ? l : [...l, "interCity"]));
  }

  if (state.status === "loading" || state.status === "error" || !vehicle) {
    return (
      <div className="mk-b2b-page mk-glow-page isolate min-h-screen bg-mk-bg">
        <DetailHeader search={trip} />
        <main className="mx-auto w-full max-w-3xl px-4 pb-16 pt-32 md:px-6">
          <Card hover={false} className="!border-transparent !p-0">
            {state.status === "loading" ? (
              <div className="flex items-center justify-center gap-3 p-8 text-mk-ink-500">
                <LoaderCircle size={18} className="animate-spin" aria-hidden="true" />
                <span className="mk-body-sm">{T("Loading the car…", "جارٍ تحميل السيارة…", ar)}</span>
              </div>
            ) : (
              <EmptyState
                icon={CarFront}
                tone="blue"
                title={
                  state.status === "error" && state.kind === "notFound"
                    ? T(
                        "This car is no longer available at this office",
                        "هذه السيارة غير متاحة لدى هذا المكتب",
                        ar,
                      )
                    : T("Couldn't load the car", "تعذّر تحميل السيارة", ar)
                }
                description={
                  state.status === "error" && state.kind === "rateLimited"
                    ? T(
                        "Too many requests — wait a moment and try again.",
                        "طلبات كثيرة — انتظر لحظة وحاول مجدداً.",
                        ar,
                      )
                    : state.status === "error" && state.kind === "unavailable"
                      ? T(
                          "The service isn't reachable right now. Please try again.",
                          "الخدمة غير متاحة الآن. حاول مرة أخرى.",
                          ar,
                        )
                      : undefined
                }
                action={
                  state.status === "error" && state.kind !== "notFound" ? (
                    <Button variant="outline" size="sm" onClick={() => setNonce((n) => n + 1)}>
                      <RotateCcw size={14} aria-hidden="true" /> {T("Try again", "إعادة المحاولة", ar)}
                    </Button>
                  ) : (
                    <Link href={backToSearch}>
                      <Button variant="secondary" size="sm">
                        {T("Back to results", "العودة إلى النتائج", ar)}
                      </Button>
                    </Link>
                  )
                }
              />
            )}
          </Card>
        </main>
        <Footer homeHref="/b2c" />
      </div>
    );
  }

  const v = vehicle;
  const name = T(`${v.makeNameEn} ${v.nameEn}`.trim(), `${v.makeNameAr} ${v.nameAr}`.trim(), ar);
  const officeName = office
    ? T(office.nameEn, office.nameAr, ar)
    : T(`Branch ${v.branchId}`, `الفرع ${v.branchId}`, ar);
  const nDays = v.billedDays ?? tripDays(trip.pickup, trip.dropoff) ?? 1;
  const periodText =
    nDays === 1
      ? T("1 day", "يوم", ar)
      : nDays === 2
        ? T("2 days", "يومان", ar)
        : T(`${nDays} days`, `${nDays} أيام`, ar);
  const notForDates = v.isAvailableForDates === false;

  const returnCityName = params.get("returnPlaceNameEn")
    ? {
        en: params.get("returnPlaceNameEn")!,
        ar: params.get("returnPlaceNameAr") ?? params.get("returnPlaceNameEn")!,
      }
    : CITIES.find((c) => c.value === params.get("returnCity"));

  // Extra services, only from documented offer/allow flags + fees. Services
  // the contract gives no fee for are marked "on request" and add nothing.
  type Extra = { key: string; labelEn: string; labelAr: string; price: number | null; unit: "day" | "booking" };
  const extras: Extra[] = [];
  if (v.offersDelivery)
    extras.push({ key: "delivery", labelEn: SERVICE_LABEL.delivery.en, labelAr: SERVICE_LABEL.delivery.ar, price: null, unit: "booking" });
  if (v.offersUnlimitedKm)
    extras.push({ key: "unlimitedKm", labelEn: SERVICE_LABEL.unlimitedKm.en, labelAr: SERVICE_LABEL.unlimitedKm.ar, price: v.unlimitedKmFee, unit: "day" });
  if (v.offersExtraInsurance)
    extras.push({ key: "extraInsurance", labelEn: "Comprehensive insurance", labelAr: `تأمين ${INSURANCE_LABEL.comprehensive.ar}`, price: v.extraInsuranceFee, unit: "day" });
  if (v.offersChildSeat)
    extras.push({ key: "childSeat", labelEn: SERVICE_LABEL.childSeat.en, labelAr: SERVICE_LABEL.childSeat.ar, price: null, unit: "booking" });
  if (v.offersGps)
    extras.push({ key: "gps", labelEn: SERVICE_LABEL.gps.en, labelAr: SERVICE_LABEL.gps.ar, price: null, unit: "booking" });
  if (v.allowsOtherBranchDropOff)
    extras.push({ key: "interBranch", labelEn: SERVICE_LABEL.interBranch.en, labelAr: SERVICE_LABEL.interBranch.ar, price: v.otherBranchDropOffFee, unit: "booking" });
  if (v.allowsInterCityDropOff && returnFee !== undefined && returnCityName)
    extras.push({ key: "interCity", labelEn: `Return in ${returnCityName.en}`, labelAr: `الإرجاع في ${returnCityName.ar}`, price: returnFee, unit: "booking" });
  const allowsInterCityHint = v.allowsInterCityDropOff && returnFee === undefined;

  const toggleExtra = (key: string) =>
    setPicked((l) => (l.includes(key) ? l.filter((k) => k !== key) : [...l, key]));
  const extraCost = (x: Extra) => (x.price ?? 0) * (x.unit === "day" ? nDays : 1);
  const chosen = extras.filter((x) => x.price !== null && picked.includes(x.key));
  const rentTotal = v.dailyRate * nDays;
  const total = rentTotal + chosen.reduce((sum, x) => sum + extraCost(x), 0);
  const vatDivisor = 1 + VAT_PERCENT / 100;
  const rentBeforeVat = rentTotal / vatDivisor;
  const subtotalBeforeVat = total / vatDivisor;

  const specs: { icon: LucideIcon; labelEn: string; labelAr: string; value: React.ReactNode }[] = [
    { icon: Car, labelEn: "Model year", labelAr: "سنة الصنع", value: v.year },
    { icon: Users, labelEn: "Seats", labelAr: "المقاعد", value: v.seats },
    { icon: Cog, labelEn: "Transmission", labelAr: "ناقل الحركة", value: T(TRANSMISSION_LABEL[v.transmission.toLowerCase() as Transmission]?.en ?? v.transmission, TRANSMISSION_LABEL[v.transmission.toLowerCase() as Transmission]?.ar ?? v.transmission, ar) },
    { icon: Gauge, labelEn: "Mileage limit", labelAr: "حد الكيلومترات", value: T(`${v.dailyKilometerLimit} km / day`, `${v.dailyKilometerLimit} كم / يوم`, ar) },
    ...(v.color ? [{ icon: Palette, labelEn: "Colour", labelAr: "اللون", value: <bdi>{v.color}</bdi> }] : []),
    { icon: CarFront, labelEn: "Category", labelAr: "الفئة", value: T(CATEGORY_LABEL[v.category.toLowerCase() as Category]?.en ?? v.category, CATEGORY_LABEL[v.category.toLowerCase() as Category]?.ar ?? v.category, ar) },
  ];

  const otherCars = fleet ?? [];
  const officeHref = officePageHref(`${v.tenantId}-${v.branchId}` as OfficeKey, linkTrip);

  return (
    <div className="mk-b2b-page mk-glow-page mk-glow-page--header isolate min-h-screen bg-mk-bg">
      <DetailHeader search={trip} />

      <section className="relative">
        <div
          aria-hidden="true"
          className="mk-page-glow mk-page-glow--header mk-page-glow--clear pointer-events-none absolute inset-x-0 top-0 -z-10"
        />
        <div className="relative z-10 mx-auto w-full max-w-7xl px-4 pb-2 pt-24 md:px-6 xl:pt-28">
          <PageHeading
            ar={ar}
            crumbs={[
              { label: T("Search results", "نتائج البحث", ar), href: backToSearch },
              { label: `${name} ${v.year}` },
            ]}
            back={{ href: backToSearch, label: T("Back to results", "العودة إلى النتائج", ar) }}
            title={`${name} ${v.year}`}
            facts={[
              `${v.seats} ${T("seats", "مقاعد", ar)}`,
              T(TRANSMISSION_LABEL[v.transmission.toLowerCase() as Transmission]?.en ?? v.transmission, TRANSMISSION_LABEL[v.transmission.toLowerCase() as Transmission]?.ar ?? v.transmission, ar),
              v.autoAcceptRequests
                ? <Badge variant="success" size="sm" className="gap-1"><BadgeCheck size={13} aria-hidden="true" />{T("Instant confirmation", "تأكيد فوري", ar)}</Badge>
                : T(`Office: ${officeName}`, `المكتب: ${officeName}`, ar),
            ]}
            actions={<SaveShare ar={ar} favoriteKey={`api-${v.tenantId}-${v.vehicleId}`} />}
          />
        </div>
      </section>

      <main className="relative z-10 mx-auto w-full max-w-7xl px-4 pb-8 pt-4 md:px-6 md:pt-4 lg:pb-16">
        {notForDates && (
          <AlertBanner
            kind="warning"
            variant="tonal"
            smallTitle
            dismissible={false}
            allowPermanentDismiss={false}
            title={T(
              "This car isn't available for your dates — pick other dates to book it.",
              "هذه السيارة غير متاحة في تواريخك — اختر تواريخ أخرى لحجزها.",
              ar,
            )}
          />
        )}

        {/* Documented photoUrls through the same-origin BFF; a labelled
            fallback when the vehicle has none. */}
        <div className="mb-6 sm:mb-4">
          {v.photoUrls.length > 0 ? (
            <PhotoBento
              ar={ar}
              title={`${name} ${v.year} · ${officeName}`}
              photos={v.photoUrls.map((src, i) => ({
                src,
                label: `${name} ${v.year} · ${i + 1}`,
              }))}
            />
          ) : (
            <div className="flex h-56 items-center justify-center">
              <Image
                src={FALLBACK_IMG}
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
            <Card hover={false} className="!border-0 !bg-transparent !p-0 !shadow-none">
              <h2 className="mk-card-title mb-4 text-mk-ink-900">
                {T("Specifications", "المواصفات", ar)}
              </h2>
              <div className="mk-surface mk-card overflow-hidden rounded-lg sm:hidden">
                <ul className="m-0 -mb-px -ms-px grid list-none grid-cols-2 p-0">
                  {specs.map((s) => (
                    <SpecTile key={s.labelEn} {...s} ar={ar} cls="border-b border-s border-mk-ink-100 p-3.5" />
                  ))}
                </ul>
              </div>
              <ul className="m-0 hidden list-none grid-cols-3 gap-2 p-0 sm:grid">
                {specs.map((s) => (
                  <SpecTile key={s.labelEn} {...s} ar={ar} cls="mk-surface mk-card rounded-lg p-3" />
                ))}
              </ul>
            </Card>

            {extras.length > 0 && (
              <div className="mt-4 border-t border-mk-border pt-8">
                <Card hover={false} className="!border-0 !bg-transparent !p-0 !shadow-none">
                  <h2 className="mk-card-title mb-4 text-mk-ink-900">
                    {T("Extra services", "الخدمات الإضافية", ar)}
                  </h2>
                  <div className="grid grid-cols-1 items-start gap-2 sm:grid-cols-2">
                    {extras.map((x) => (
                      <CheckboxRow
                        key={x.key}
                        className={`mk-card !rounded-md ${picked.includes(x.key) ? "!bg-mk-bg-elevated" : ""}`}
                        checked={picked.includes(x.key)}
                        onChange={() => toggleExtra(x.key)}
                        label={T(x.labelEn, x.labelAr, ar)}
                        trailing={
                          <span className="flex h-5 items-center">
                            {x.price === null ? (
                              <span className="mk-caption">{T("On request", "عند الطلب", ar)}</span>
                            ) : (
                              <>
                                <Badge variant="info" size="sm">
                                  <Money size={12}>{x.price}</Money>
                                </Badge>
                                <span className="mk-caption">
                                  {" "}
                                  {x.unit === "day" ? T("/ day", "/ لليوم", ar) : T("/ booking", "/ للحجز", ar)}
                                </span>
                              </>
                            )}
                          </span>
                        }
                      />
                    ))}
                  </div>
                  {allowsInterCityHint && (
                    <p className="mk-caption mt-2 text-mk-ink-500">
                      {T(
                        "This office allows returns in another city — the fee varies by city.",
                        "يسمح هذا المكتب بالإرجاع في مدينة أخرى — تختلف الرسوم حسب المدينة.",
                        ar,
                      )}
                    </p>
                  )}
                </Card>
              </div>
            )}
          </div>

          {/* Price + the branch card — same sticky aside as the mock page. */}
          <aside className="flex flex-col gap-4 lg:sticky lg:top-[var(--mk-sticky-top,112px)]">
            <Card hover={false} className="!border-transparent !p-4">
              <h2 className="mk-card-title mb-4 text-mk-ink-900">
                {T("Price Breakdown", "تفاصيل الأسعار", ar)}
              </h2>
              <PriceBreakdown
                ar={ar}
                rent={{
                  label: T("Car rental", "قيمة إيجار السيارة", ar),
                  note: periodText,
                  amount: rentBeforeVat,
                }}
                supplementary={chosen.map((x) => ({
                  key: x.key,
                  label: T(x.labelEn, x.labelAr, ar),
                  amount: extraCost(x) / vatDivisor,
                }))}
                subtotal={subtotalBeforeVat}
                vat={total - subtotalBeforeVat}
                total={total}
                totalVariant="plain"
                showSubtotal={false}
              />
              <p className="mk-caption mt-4 text-mk-ink-500">
                {T(
                  "Sending a request doesn't confirm the booking.",
                  "إرسال الطلب لا يعني تأكيد الحجز.",
                  ar,
                )}
              </p>
              <Button
                size="lg"
                className="mt-3 w-full"
                disabled
                title={T(
                  "Requests open with the booking phase",
                  "تُفعَّل الطلبات مع مرحلة الحجز",
                  ar,
                )}
              >
                {T("Send request to this office", "إرسال الطلب لهذا المكتب", ar)}
              </Button>
              <p className="mk-caption mt-2 text-mk-ink-400">
                {T(
                  "Requests open once booking is wired to the API.",
                  "تُفعَّل الطلبات عند ربط الحجز بالواجهة.",
                  ar,
                )}
              </p>
            </Card>

            {/* The branch: the detail contract carries ids only; the name and
                distance come from the documented offices search when it is in
                the searched area. */}
            <Card hover={false} className="!border-transparent !p-4">
              <div className="flex items-center gap-3">
                <span className={ICON_TILE}>
                  <Building2 size={16} aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="mk-caption block text-mk-ink-500">
                    {T("Pick-up office", "مكتب الاستلام", ar)}
                  </span>
                  <span className="block font-medium text-mk-ink-900">{officeName}</span>
                  {office?.distanceKm != null && (
                    <span className="mk-caption text-mk-ink-600">
                      {T(`${office.distanceKm.toFixed(1)} km away`, `يبعد ${office.distanceKm.toFixed(1)} كم`, ar)}
                    </span>
                  )}
                </span>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                {office && (
                  <a
                    href={`https://www.google.com/maps/dir/?api=1&destination=${office.lat},${office.lng}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mk-body-sm inline-flex cursor-pointer items-center gap-2 text-mk-ink-700 no-underline hover:text-mk-blue-600 hover:underline"
                  >
                    <MapPin size={14} aria-hidden="true" />
                    {T("Directions", "الاتجاهات", ar)}
                  </a>
                )}
                <Link href={officeHref} className="inline-flex no-underline">
                  <Button variant="outline" size="sm">
                    {T("Browse this branch's cars", "تصفّح سيارات هذا الفرع", ar)}
                  </Button>
                </Link>
              </div>
            </Card>
          </aside>
        </div>

        {/* The rest of this branch's fleet, from the documented fleet endpoint. */}
        {otherCars.length > 0 && (
          <div className="mt-8 flex flex-col gap-8 border-t border-mk-border pt-8">
            <section aria-label={T("More cars at this branch", "سيارات أخرى في هذا الفرع", ar)}>
              <h2 className="mk-card-title text-mk-ink-900">
                {T(`More cars at ${officeName}`, `سيارات أخرى في ${officeName}`, ar)}
              </h2>
              <CarCarousel
                items={otherCars}
                keyOf={(x) => `${x.tenantId}-${x.vehicleId}`}
                labelOf={(x) => `${T(x.makeNameEn + " " + x.nameEn, x.makeNameAr + " " + x.nameAr, ar)} ${x.year}`}
                ariaLabel={officeName}
                className="-mt-4"
                compact
                renderItem={(x) => {
                  const listing = vehicleDetailToListing(x);
                  return (
                    <CarCard
                      car={listing}
                      ar={ar}
                      days={x.billedDays ?? undefined}
                      tripTotal={x.tripTotalFrom ?? undefined}
                      saved={favorites.includes(listing.id)}
                      onToggleSaved={() => toggleFavorite(listing.id)}
                      showOffice={false}
                      badge="tag"
                      bookLabel={T("Book vehicle", "حجز المركبة", ar)}
                      href={branchHref(modelKey(listing), `${x.tenantId}-${x.vehicleId}`, linkTrip)}
                    />
                  );
                }}
              />
            </section>
          </div>
        )}
      </main>
      <Footer homeHref="/b2c" />
    </div>
  );
}

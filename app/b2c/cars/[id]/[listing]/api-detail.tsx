"use client";

/* API-backed vehicle detail (guide §3.11) — `GET /api/vehicles/{t}/{v}`.
 * Routed here when the [listing] segment is "{tenantId}-{vehicleId}" (the
 * deep link search cards build from sampleTenantId/sampleVehicleId). What
 * the contract does not carry (policies, condition checklist, office profile,
 * plates) is left out rather than mocked. */

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  BadgeCheck,
  Building2,
  Car,
  CarFront,
  CheckCircle2,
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
  Modal,
  Money,
} from "@/components/ui";
import { DetailHeader } from "@/components/b2c/DetailHeader";
import { Footer } from "@/components/b2c/Footer";
import { PageHeading } from "@/components/b2c/PageHeading";
import { PhotoBento } from "@/components/b2c/PhotoBento";
import { InlineSignIn } from "@/components/b2c/InlineSignIn";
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
  acceptCustomerProposal,
  cancelCustomerRequest,
  createCustomerRequest,
  declineCustomerProposal,
  getCustomerRequest,
  isActiveContractExists,
  isOfferMoved,
  isOpenRequestExists,
  isProfileIncomplete,
  isTerminalRequestStatus,
  isVehicleUnavailable,
  type CustomerRequestDetails,
} from "@/lib/b2c/requests-api";
import {
  createPayment,
  paymentCheckoutUrl,
  PENDING_PAYMENT_KEY,
  type PendingPayment,
} from "@/lib/b2c/payments-api";
import { useCustomer } from "@/lib/b2c/session";
import { RequestInFlight } from "@/components/b2c/RequestInFlight";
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
  resolvePickupPlaceId,
  resolveReturnPlaceId,
  useAreaOffices,
  vehicleDetailToListing,
} from "../../../search/search-api";


const T = (en: string, ar: string, isAr: boolean) => (isAr ? ar : en);
const FALLBACK_IMG = "/assets/cars/camry_cutout.webp";
/** Event/effect scope clock — `Date.now()` must not be called in render scope. */
const now = () => Date.now();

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
  const router = useRouter();
  const favorites = useFavorites();
  const { customer, authChecked } = useCustomer();
  const [state, setState] = useState<DetailState>({ status: "loading" });
  const [nonce, setNonce] = useState(0);
  const [picked, setPicked] = useState<string[]>([]);
  const [fleet, setFleet] = useState<VehicleDetail[] | null>(null);
  const [requesting, setRequesting] = useState(false);
  const [requestNote, setRequestNote] = useState<{ kind: "blocked" | "error"; text: string; href?: string; hrefText?: string } | null>(null);
  const [signInOpen, setSignInOpen] = useState(false);
  // On the code step "change number" takes the close button's place, as on the sign-in card.
  const [signInCode, setSignInCode] = useState(false);
  const [sent, setSent] = useState(false);
  // The latest known state of the created request: the create response first,
  // then every polled GET /api/requests/{id}.
  const [tracked, setTracked] = useState<CustomerRequestDetails | null>(null);
  // Payment: idle → sending → redirecting (browser leaves for Moyasar) or
  // error. One in-flight create at a time — no automatic retry.
  const [payState, setPayState] = useState<"idle" | "sending" | "redirecting" | "error">("idle");
  const [actionBusy, setActionBusy] = useState<"cancel" | "accept" | "decline" | null>(null);
  /** Last `secondsLeft` the backend reported, plus when — the countdown between polls is derived from it (a soft hint, refreshed each poll). */
  const [secondsBase, setSecondsBase] = useState<{ seconds: number | null; at: number }>({ seconds: null, at: 0 });
  const [clockNow, setClockNow] = useState(() => Date.now());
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

  const terminal = isTerminalRequestStatus(tracked?.status);

  /* Deep link (`?requestId=N`, e.g. from the account's requests tab): hydrate
   *  the lifecycle view from the existing request instead of a fresh create —
   *  the poll below then keeps tracking it. */
  const requestIdParam = params.get("requestId");
  useEffect(() => {
    const id = requestIdParam ? Number(requestIdParam) : NaN;
    if (!Number.isFinite(id) || sent) return;
    const ctrl = new AbortController();
    getCustomerRequest(id, { signal: ctrl.signal })
      .then((res) => {
        if (ctrl.signal.aborted || !res.data) return;
        setSent(true);
        setTracked(res.data);
        setSecondsBase({ seconds: res.data.secondsLeft ?? null, at: now() });
      })
      .catch(() => {
        /* stale or foreign id — the CTA stays available */
      });
    return () => ctrl.abort();
  }, [requestIdParam, sent]);

  /* F4: poll GET /api/requests/{id} every 3s while the request is in a
   *  non-terminal state — the documented mechanism (no SignalR: customer
   *  tokens never reach the browser). Single-flight, stale-safe, aborts on
   *  unmount and stops once the status is terminal. */
  useEffect(() => {
    const id = tracked?.id;
    if (!sent || id == null || terminal) return;
    const ctrl = new AbortController();
    let inFlight = false;
    const poll = async () => {
      if (inFlight) return;
      inFlight = true;
      try {
        const res = await getCustomerRequest(id, { signal: ctrl.signal });
        if (ctrl.signal.aborted || !res.data) return;
        setTracked(res.data);
        setSecondsBase({ seconds: res.data.secondsLeft ?? null, at: now() });
      } catch {
        /* transient poll failures are tolerated — the next tick retries */
      } finally {
        inFlight = false;
      }
    };
    const timer = setInterval(poll, 3000);
    return () => {
      clearInterval(timer);
      ctrl.abort();
    };
  }, [sent, tracked?.id, terminal]);

  // A live window (offer secondsLeft, a proposal, or an approval hold) ticks
  // a 1s clock so the countdowns count down between polls.
  const clockWanted =
    !terminal &&
    (secondsBase.seconds != null || tracked?.holdsUntil != null || !!tracked?.proposal);
  useEffect(() => {
    if (!clockWanted) return;
    const t = setInterval(() => setClockNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [clockWanted]);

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

  /** POST /api/requests (Phase F2): both place ids must resolve before the
   *  call — the contract has no lat/lng fallback and nothing is invented. A
   *  trip without a separate return city returns at the pick-up place, so its
   *  id is sent as `returnPlaceId`; a missing/unresolved id still blocks with
   *  a local validation message instead of sending. */
  async function sendRequest() {
    if (requesting || !vehicle || !pickupAt || !returnAt) return;
    setRequesting(true);
    setRequestNote(null);
    try {
      const pickupPlaceId = await resolvePickupPlaceId(trip);
      /* Same-city trip (no separate return city entered): the return place is
       * the pick-up place — returnPlaceId is required, so the pick-up id is
       * sent and the backend validates it. */
      const returnPlaceId = trip.returnCity
        ? await resolveReturnPlaceId(trip)
        : pickupPlaceId;
      if (pickupPlaceId == null) {
        setRequestNote({ kind: "blocked", text: T("Pick the pick-up city from the search suggestions first.", "اختر مدينة الاستلام من اقتراحات البحث أولاً.", ar) });
        return;
      }
      if (returnPlaceId == null) {
        setRequestNote({
          kind: "blocked",
          text: trip.returnCity
            ? T("Couldn't confirm the return city — pick it from the search suggestions.", "تعذّر تأكيد مدينة الإرجاع — اخترها من اقتراحات البحث.", ar)
            : T("A return place couldn't be confirmed for this trip yet.", "تعذّر تأكيد مكان الإرجاع لهذه الرحلة حالياً.", ar),
        });
        return;
      }
      const res = await createCustomerRequest({
        tenantId: v.tenantId,
        branchId: v.branchId,
        vehicleId: v.vehicleId,
        pickupPlaceId,
        returnPlaceId,
        pickupAt,
        returnAt,
        rentBeforeVat,
        extrasAmount: chosen.reduce((sum, x) => sum + extraCost(x), 0) / vatDivisor,
        vatAmount: total - subtotalBeforeVat,
        totalAmount: total,
      });
      // The returned id/status are kept verbatim for the lifecycle view; a
      // null data shows a generic success — nothing is fabricated.
      setSent(true);
      setTracked(res.data ?? null);
      setSecondsBase({ seconds: res.data?.secondsLeft ?? null, at: now() });
    } catch (err) {
      if (isApiAbortError(err)) return;
      const unauthorized =
        isApiHttpError(err) && (err.status === 401 || err.code === "B2C.Unauthorized");
      if (unauthorized) setSignInOpen(true);
      setRequestNote({
        kind: "error",
        text: isProfileIncomplete(err)
          ? T("Complete your profile to send a request.", "أكمل ملفك الشخصي لإرسال طلب.", ar)
          : isOpenRequestExists(err)
            ? T("You already have an open request.", "لديك طلب مفتوح بالفعل.", ar)
            : isActiveContractExists(err)
              ? T("You already have a contract.", "لديك عقد قائم.", ar)
              : isVehicleUnavailable(err)
                ? T("This car isn't available for these dates.", "هذه السيارة غير متاحة لهذه التواريخ.", ar)
                : isOfferMoved(err)
                  ? T("The offer moved on — refresh and try again.", "انتقل العرض — حدّث الصفحة وحاول مجدداً.", ar)
                  : unauthorized
                    ? T("Sign in to send a request.", "سجّل الدخول لإرسال طلب.", ar)
                    : T("Couldn't send the request — try again.", "تعذّر إرسال الطلب — حاول مجدداً.", ar),
        ...(isProfileIncomplete(err)
          ? { href: "/b2c/account", hrefText: T("Complete your profile", "أكمل ملفك", ar) }
          : isActiveContractExists(err)
            ? { href: "/b2c/contracts", hrefText: T("View my contract", "عرض عقدي", ar) }
            : {}),
      });
    } finally {
      setRequesting(false);
    }
  }

  /** The CTA's first step: the auth check must have finished before the
   *  signed-in question is answered; only a backend session can send. Guests
   *  get the sign-in surface, whose success continues this same action. */
  function beginRequest() {
    if (!authChecked || requesting || sent) return;
    if (!customer?.backend) {
      setSignInOpen(true);
      return;
    }
    void sendRequest();
  }

  const secondsLeft =
    secondsBase.seconds != null
      ? Math.max(0, secondsBase.seconds - Math.floor((clockNow - secondsBase.at) / 1000))
      : null;
  const holdMsLeft =
    tracked?.holdsUntil != null
      ? Math.max(0, new Date(tracked.holdsUntil).getTime() - clockNow)
      : null;
  /* The proposal window is the documented `secondsLeft` while a proposal is
   *  out; when the backend gives no secondsLeft the window is unknown and the
   *  action stays allowed — the backend still enforces (B2C.Request.OfferMoved). */
  const proposalOpen = !!tracked?.proposal && (secondsLeft == null || secondsLeft > 0);

  /** One request action at a time (cancel / proposal accept / proposal
   *  decline): re-reads the detail on success, refreshes on a stale offer. */
  async function act(kind: "cancel" | "accept" | "decline") {
    const id = tracked?.id;
    if (actionBusy || id == null) return;
    setActionBusy(kind);
    try {
      if (kind === "cancel") await cancelCustomerRequest(id);
      else if (kind === "accept") await acceptCustomerProposal(id);
      else await declineCustomerProposal(id);
      const res = await getCustomerRequest(id);
      if (res.data) {
        setTracked(res.data);
        setSecondsBase({ seconds: res.data.secondsLeft ?? null, at: now() });
      }
    } catch (err) {
      if (isOfferMoved(err)) {
        // The offer advanced meanwhile — show what it is now.
        const res = await getCustomerRequest(id).catch(() => null);
        if (res?.data) {
          setTracked(res.data);
          setSecondsBase({ seconds: res.data.secondsLeft ?? null, at: now() });
        }
      }
      setRequestNote({
        kind: "error",
        text: T("The action couldn't be completed — try again.", "تعذّر تنفيذ الإجراء — حاول مجدداً.", ar),
      });
    } finally {
      setActionBusy(null);
    }
  }

  /* Payment (Phase 3): the only documented payable state is "Approved" — a
   * valid request id plus that status, and the create call only ever fires
   * from the button. The start-payment response must carry our payment id
   * and a valid https checkoutUrl; both are validated before the browser is
   * sent to the hosted Moyasar page. `holdsUntil` is the backend's payment
   * deadline: once it passes the car is released (status may lag at
   * "Approved"), so a spent hold (=== 0) is not payable — while a missing
   * one stays payable and the backend enforces. */
  const payable =
    tracked?.status === "Approved" &&
    Number.isInteger(tracked?.id) &&
    (tracked?.id ?? 0) >= 1 &&
    holdMsLeft !== 0;

  async function payNow() {
    const id = tracked?.id;
    if (!payable || payState === "sending" || payState === "redirecting" || id == null) return;
    setPayState("sending");
    setRequestNote(null);
    try {
      const res = await createPayment({ bookingRequestId: id });
      const paymentId = res.data?.id;
      const checkoutUrl = paymentCheckoutUrl(res.data);
      if (typeof paymentId !== "number" || !Number.isInteger(paymentId) || paymentId < 1 || !checkoutUrl) {
        setPayState("error");
        setRequestNote({
          kind: "error",
          text: T("The payment didn't return a checkout link — try again.", "لم يُرجع الدفع رابط إتمام — حاول مجدداً.", ar),
        });
        return;
      }
      /* The Moyasar redirect doesn't carry our internal ids — the return page
       * reads them back from sessionStorage. Leaving for checkout decides
       * nothing: the backend confirm call after the return does. */
      const pending: PendingPayment = { paymentId, bookingRequestId: id, returnTo: window.location.href };
      sessionStorage.setItem(PENDING_PAYMENT_KEY, JSON.stringify(pending));
      setPayState("redirecting");
      window.location.assign(checkoutUrl);
    } catch (err) {
      setPayState("error");
      if (isApiHttpError(err) && (err.status === 401 || err.code === "B2C.Unauthorized")) {
        setSignInOpen(true);
      } else {
        setRequestNote({
          kind: "error",
          text: T("The payment couldn't be created — try again.", "تعذّر إنشاء الدفع — حاول مجدداً.", ar),
        });
      }
    }
  }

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
        {/* Hidden when the visitor owns a live request on this listing —
            their own hold is what makes the dates unavailable, and the
            lifecycle card (pay/track) already says what to do next. A
            foreign requestId never hydrates `tracked`, so the warning
            still shows for everyone else. */}
        {notForDates && !(tracked != null && !terminal) && (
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
              {sent ? (
                /* F4 lifecycle view — statuses exactly as the backend returns
                   them; payment creation lands with the payments phases. */
                <div className="mt-3 rounded-xl border border-mk-border bg-mk-bg-elevated/50 p-4 text-start">
                  {tracked?.id != null && (
                    <p className="mk-caption text-mk-ink-500">
                      {T(`Request #${tracked.id}`, `الطلب رقم ${tracked.id}`, ar)}
                    </p>
                  )}
                  {tracked?.status === "Processing" ? (
                    <>
                      <div className="mt-1 flex justify-center">
                        <RequestInFlight ar={ar} />
                      </div>
                      <p className="mk-body-sm mt-2 text-center font-semibold text-mk-ink-900">
                        {T("Waiting for the office…", "بانتظار رد المكتب…", ar)}
                      </p>
                      <p className="mk-caption mt-0.5 text-center text-mk-ink-500">
                        {secondsLeft != null && secondsLeft > 0
                          ? T(`~${secondsLeft}s left on this office's window — the answer appears here.`, `تبقّى ~${secondsLeft} ثانية على مهلة هذا المكتب — سيظهر الرد هنا.`, ar)
                          : T("The office is reviewing your request — the answer appears here.", "المكتب يراجع طلبك — سيظهر الرد هنا.", ar)}
                      </p>
                    </>
                  ) : tracked?.status === "Approved" ? (
                    <>
                      <p className="mk-body-sm flex items-center gap-2 font-semibold text-mk-ink-900">
                        <CheckCircle2 size={16} className="shrink-0 text-mk-success" aria-hidden="true" />
                        {T("Approved", "تمت الموافقة", ar)}
                      </p>
                      <p className="mk-caption mt-1 text-mk-ink-500">
                        {holdMsLeft != null
                          ? holdMsLeft > 0
                            ? T(`The car is held ~${Math.ceil(holdMsLeft / 60000)} min — pay now to confirm the booking.`, `السيارة محجوزة ~${Math.ceil(holdMsLeft / 60000)} دقيقة — ادفع الآن لتأكيد الحجز.`, ar)
                            : T("The payment window has ended — the car was released.", "انتهت مهلة الدفع — وأُفرجت المركبة.", ar)
                          : T("Approved — pay now to confirm the booking.", "تمت الموافقة — ادفع الآن لتأكيد الحجز.", ar)}
                      </p>
                      {/* Payment: manual create only, gated on the documented
                          payable state; the browser then leaves for the
                          hosted checkout. No button once the hold is spent —
                          the window is over and the next poll may flip the
                          status to Expired. */}
                      {payState === "redirecting" ? (
                        <p className="mk-body-sm mt-3 flex items-center gap-2 font-semibold text-mk-ink-900">
                          <LoaderCircle size={16} className="shrink-0 animate-spin text-mk-blue-600" aria-hidden="true" />
                          {T("Redirecting to secure payment…", "جارٍ التحويل إلى الدفع الآمن…", ar)}
                        </p>
                      ) : holdMsLeft === 0 ? null : (
                        <div className="mt-3 flex flex-col items-start gap-2">
                          <Button size="sm" disabled={!payable || payState === "sending"} onClick={() => void payNow()}>
                            {payState === "sending" ? T("Creating payment…", "جارٍ إنشاء الدفع…", ar) : T("Pay now", "ادفع الآن", ar)}
                          </Button>
                          {payState === "error" && (
                            <p className="mk-caption text-mk-danger">
                              {T("The payment couldn't be created — try again.", "تعذّر إنشاء الدفع — حاول مجدداً.", ar)}
                            </p>
                          )}
                        </div>
                      )}
                    </>
                  ) : terminal ? (
                    <p className="mk-body-sm font-semibold text-mk-danger">
                      {tracked?.status === "Cancelled"
                        ? T("Request cancelled.", "أُلغي الطلب.", ar)
                        : tracked?.status === "Expired"
                          ? T("The offer expired.", "انتهت مهلة العرض.", ar)
                          : tracked?.status === "Completed"
                            ? T("Request completed.", "اكتمل الطلب.", ar)
                            : T("No office could take the request.", "لم يتمكن أي مكتب من قبول الطلب.", ar)}
                    </p>
                  ) : tracked?.status ? (
                    /* Paid / Active / undocumented statuses: shown verbatim,
                       no invented transition. */
                    <p className="mk-body-sm font-semibold text-mk-ink-900">
                      {T(`Status: ${tracked.status}`, `الحالة: ${tracked.status}`, ar)}
                    </p>
                  ) : (
                    <p className="mk-body-sm flex items-center gap-2 font-semibold text-mk-ink-900">
                      <CheckCircle2 size={16} className="shrink-0 text-mk-success" aria-hidden="true" />
                      {T("Your request was submitted successfully.", "تم إرسال طلبك بنجاح.", ar)}
                    </p>
                  )}

                  {/* Proposal — only while the backend says one is out and its
                      window is open; the summary's exact fields are pending
                      verification, so the documented actions carry it. */}
                  {!!tracked?.proposal && !terminal && (
                    <div className="mt-3 rounded-lg border border-mk-blue-500/30 p-3">
                      <p className="mk-body-sm font-semibold text-mk-ink-900">
                        {T("The office offered an alternative vehicle.", "اقترح المكتب مركبة بديلة.", ar)}
                      </p>
                      <p className="mk-caption mt-0.5 text-mk-ink-500">
                        {proposalOpen
                          ? secondsLeft != null
                            ? T(`~${secondsLeft}s left to accept or decline.`, `تبقّى ~${secondsLeft} ثانية للقبول أو الرفض.`, ar)
                            : T("Accept or decline it — the window is limited.", "اقبلها أو ارفضها — المهلة محدودة.", ar)
                          : T("The offer window has closed.", "انتهت مهلة العرض.", ar)}
                      </p>
                      <div className="mt-2 flex gap-2">
                        <Button size="sm" disabled={!proposalOpen || actionBusy != null} onClick={() => act("accept")}>
                          {actionBusy === "accept" ? T("Accepting…", "جارٍ القبول…", ar) : T("Accept", "قبول", ar)}
                        </Button>
                        <Button size="sm" variant="outline" disabled={!proposalOpen || actionBusy != null} onClick={() => act("decline")}>
                          {actionBusy === "decline" ? T("Declining…", "جارٍ الرفض…", ar) : T("Decline", "رفض", ar)}
                        </Button>
                      </div>
                    </div>
                  )}

                  {/* Cancel is documented only while Processing. */}
                  {tracked?.status === "Processing" && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="mt-3"
                      disabled={actionBusy != null}
                      onClick={() => act("cancel")}
                    >
                      {actionBusy === "cancel" ? T("Cancelling…", "جارٍ الإلغاء…", ar) : T("Cancel request", "إلغاء الطلب", ar)}
                    </Button>
                  )}
                </div>
              ) : (
                <Button
                  size="lg"
                  className="mt-3 w-full"
                  disabled={!authChecked || requesting || notForDates || !pickupAt || !returnAt}
                  title={
                    notForDates
                      ? T("Not available for these dates", "غير متاحة لهذه التواريخ", ar)
                      : undefined
                  }
                  onClick={beginRequest}
                >
                  {requesting
                    ? T("Sending…", "جارٍ الإرسال…", ar)
                    : T("Send request to this office", "إرسال الطلب لهذا المكتب", ar)}
                </Button>
              )}
              {requestNote && (
                <p
                  className={`mk-caption mt-2 ${
                    requestNote.kind === "error" ? "text-mk-danger" : "text-mk-ink-500"
                  }`}
                >
                  {requestNote.text}
                  {requestNote.href && (
                    <>
                      {" "}
                      <Link href={requestNote.href} className="font-medium text-mk-blue-600 underline">
                        {requestNote.hrefText ?? requestNote.href}
                      </Link>
                    </>
                  )}
                </p>
              )}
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

      {/* Sign-in gate for sending a request: InlineSignIn verifies the OTP and
          hydrates the session itself; onSignedIn resumes the send. Same
          centered, narrow dialog as the booking flow's auth step. */}
      <Modal
        open={signInOpen}
        onClose={() => {
          setSignInOpen(false);
          setSignInCode(false);
        }}
        variant="centered"
        size="md"
        className="!max-w-[440px] !border-0"
        hideClose={signInCode}
      >
        <InlineSignIn
          ar={ar}
          onCodeStep={setSignInCode}
          onSignedIn={() => {
            setSignInOpen(false);
            void sendRequest();
          }}
          onNew={() =>
            router.push(
              `/b2c/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`,
            )
          }
          newLabel={T("Create an account", "إنشاء حساب", ar)}
        />
      </Modal>
    </div>
  );
}

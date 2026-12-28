"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { AlertTriangle, CalendarDays, Car, Check, Clock, Eye, FileText, LoaderCircle, MessageSquareText, Pencil, Star, Trash2, UserRoundCheck, Wallet } from "lucide-react";
import { useAdmin } from "@/contexts/AdminContext";
import { Badge, Button, Card, CardIcon, EmptyState, IconButton, Modal } from "@/components/ui";
import { BackButton } from "@/components/b2c/BackNav";
import { Footer } from "@/components/b2c/Footer";
import { LandingHeader } from "@/components/b2c/LandingHeader";
import { BranchInfo } from "@/components/b2c/BranchInfo";
import { timeLabel } from "@/components/b2c/SearchBar";
import { PriceBreakdown } from "@/components/shared/PriceBreakdown";
import ContractPreview from "@/components/shared/ContractPreview";
import { CONTRACT_BADGE, contractListing, contractSnapshotFor, useContracts } from "@/lib/b2c/contracts";
import { useCustomer } from "@/lib/b2c/session";
import { TRANSMISSION_LABEL, VAT_PERCENT, branchHref, carColor, carPlate, modelKey, useCatalogue } from "@/lib/b2c/data";
import { ChauffeurTripDetails } from "@/components/shared/ChauffeurTripDetails";
import { driverTypeLabel, tripCount } from "@/lib/b2c/chauffeur-trip";
import { useRequests } from "@/lib/b2c/requests";
import { getContractSnapshot } from "@/lib/contractSnapshots";
import { useMyReviews } from "@/lib/b2c/reviews";
import { CancelContractDialog } from "@/components/b2c/CancelContractDialog";
import { DeleteReviewDialog, ReviewModal } from "@/components/b2c/ReviewModal";
import { TAJEER_LOOKUPS } from "@/lib/tajeer";
import { getCustomerContract, type CustomerContractDetails } from "@/lib/b2c/contracts-api";
import { isApiAbortError, isApiHttpError } from "@/lib/b2c/api";

const T = (en: string, ar: string, isAr: boolean) => (isAr ? ar : en);

/* The contract detail's schema isn't published — the view reads the
 * documented bookingRequestId plus a short list of likely field names;
 * whatever the backend doesn't send simply doesn't render. */
const cStr = (c: CustomerContractDetails | null, ...keys: string[]) => {
  if (!c) return undefined;
  for (const k of keys) {
    const v = c[k];
    if (typeof v === "string" && v) return v;
  }
  return undefined;
};
const cNum = (c: CustomerContractDetails | null, ...keys: string[]) => {
  if (!c) return undefined;
  for (const k of keys) {
    const v = c[k];
    if (typeof v === "number" && Number.isFinite(v)) return v;
  }
  return undefined;
};

/* Status words seen on the sibling lifecycle DTOs; anything else is shown
 * verbatim on a neutral badge. */
const API_CONTRACT_BADGE: Record<string, { variant: "success" | "warning" | "neutral" | "danger" | "info"; en: string; ar: string }> = {
  Active: { variant: "info", en: "Active", ar: "نشط" },
  Completed: { variant: "success", en: "Completed", ar: "مكتمل" },
  Cancelled: { variant: "neutral", en: "Cancelled", ar: "ملغي" },
  Expired: { variant: "neutral", en: "Expired", ar: "منتهي" },
};

/** The real-API contract view: `GET /api/contracts/{bookingRequestId}` — the
 *  route key is the booking-request id, not a contract id. Same shell and
 *  card structure as the seeded detail below; only the fields the backend
 *  sends are shown. */
function ApiContractDetail({ bookingRequestId, ar }: { bookingRequestId: number; ar: boolean }) {
  const [state, setState] = useState<{ status: "loading" | "error" | "unauthorized" | "ready"; data: CustomerContractDetails | null }>({ status: "loading", data: null });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const ctrl = new AbortController();
    getCustomerContract(bookingRequestId, { signal: ctrl.signal })
      .then((res) => {
        if (!ctrl.signal.aborted) setState({ status: "ready", data: res.data ?? {} });
      })
      .catch((err) => {
        if (ctrl.signal.aborted || isApiAbortError(err)) return;
        setState({
          status: isApiHttpError(err) && (err.status === 401 || err.code === "B2C.Unauthorized") ? "unauthorized" : "error",
          data: null,
        });
      });
    return () => ctrl.abort();
  }, [bookingRequestId, tick]);

  const backHref = "/b2c/account?tab=contracts";
  const cardCls = "mk-surface mk-card rounded-lg p-4";
  const c = state.data;
  /* `status` is a backend enum number (e.g. 3) — its vocabulary isn't
   * published, so no badge is fabricated for it; a string status still maps
   * through the known names. */
  const status = cStr(c, "status");
  const badge = status
    ? API_CONTRACT_BADGE[status] ?? { variant: "neutral" as const, en: status, ar: status }
    : undefined;
  /* Vehicle label: a single name field when one exists, else the make +
   * model + year the contract carries. */
  const titleEn =
    cStr(c, "vehicleNameEn", "vehicleTitleEn", "vehicleTitle", "carNameEn", "title", "nameEn") ??
    ([cStr(c, "makeNameEn"), cStr(c, "modelNameEn"), cNum(c, "year")].filter(Boolean).join(" ") || undefined);
  const titleAr =
    cStr(c, "vehicleNameAr", "vehicleTitleAr", "titleAr", "carNameAr", "nameAr") ??
    ([cStr(c, "makeNameAr"), cStr(c, "modelNameAr"), cNum(c, "year")].filter(Boolean).join(" ") || undefined);
  const officeEn = cStr(c, "officeNameEn", "branchNameEn", "officeName", "branchName");
  const officeAr = cStr(c, "officeNameAr", "branchNameAr");
  const pickupAt = cStr(c, "startAt", "pickupAt", "pickupDate", "pickupOn", "startDate", "from");
  const returnAt = cStr(c, "endAt", "returnAt", "returnDate", "returnOn", "endDate", "to");
  const days =
    cNum(c, "days", "billedDays", "rentalDays") ??
    (pickupAt && returnAt
      ? Math.max(1, Math.round((Date.parse(returnAt) - Date.parse(pickupAt)) / 864e5) || 0) || undefined
      : undefined);
  const dailyRate = cNum(c, "dailyRate", "rentPerDay", "dayRate");
  const total = cNum(c, "totalAmount", "total", "amount");
  const vat = cNum(c, "vatAmount", "vat");
  const currency = cStr(c, "currency") ?? "SAR";
  const ref = cStr(c, "contractNumber", "reference", "referenceNumber", "contractRef");
  const tenantId = cNum(c, "tenantId");
  const vehicleId = cNum(c, "vehicleId");
  const vehicleHref = tenantId != null && vehicleId != null ? `/b2c/cars/vehicle/${tenantId}-${vehicleId}` : undefined;

  return (
    <div className="mk-b2b-page mk-glow-page isolate flex min-h-screen flex-col bg-mk-bg">
      <LandingHeader standalone />
      <div aria-hidden="true" className="mk-page-glow pointer-events-none fixed inset-x-0 top-0 -z-10" />
      <main className="relative z-10 mx-auto flex w-full max-w-7xl flex-1 flex-col gap-4 px-4 pb-16 pt-24 md:px-6 xl:pt-28">
        <div className="flex items-start gap-3">
          <BackButton href={backHref} ar={ar} label={T("Back to contracts", "العودة إلى العقود", ar)} />
          <div className="min-w-0">
            <h1 className="mk-h2-responsive max-sm:!text-[length:var(--fs-h4)] max-sm:!leading-[var(--lh-h4)] text-pretty text-mk-ink-900">
              {titleEn || titleAr ? T(titleEn ?? titleAr!, titleAr ?? titleEn!, ar) : T(`Contract #${bookingRequestId}`, `العقد #${bookingRequestId}`, ar)}
            </h1>
            <div className="mk-body-sm mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-mk-ink-600">
              {state.status === "ready" && badge && (
                <Badge variant={badge.variant}>{T(badge.en, badge.ar, ar)}</Badge>
              )}
              <span>
                {T("Request", "طلب", ar)} <bdi dir="ltr" className="font-mono">#{bookingRequestId}</bdi>
                {ref ? <> · {T("Contract", "عقد", ar)} <bdi dir="ltr" className="font-mono">{ref}</bdi></> : null}
              </span>
            </div>
          </div>
        </div>

        {state.status === "loading" ? (
          <div className="flex items-center justify-center gap-2 py-16 text-mk-ink-500">
            <LoaderCircle size={18} className="animate-spin text-mk-blue-600" aria-hidden="true" />
            <span className="mk-body-sm">{T("Loading the contract…", "جارٍ تحميل العقد…", ar)}</span>
          </div>
        ) : state.status === "unauthorized" ? (
          <Card hover={false} className="!border-transparent !p-0">
            <EmptyState
              icon={FileText}
              tone="blue"
              title={T("Sign in to view this contract", "سجّل الدخول لعرض هذا العقد", ar)}
              action={
                <Link href={`/b2c/login?next=${encodeURIComponent(`/b2c/contracts/${bookingRequestId}`)}`}>
                  <Button variant="secondary" size="sm">{T("Sign in", "تسجيل الدخول", ar)}</Button>
                </Link>
              }
            />
          </Card>
        ) : state.status === "error" ? (
          <Card hover={false} className="!border-transparent !p-0">
            <EmptyState
              icon={AlertTriangle}
              tone="danger"
              title={T("This contract couldn't be loaded", "تعذّر تحميل هذا العقد", ar)}
              action={
                <div className="flex items-center gap-2">
                  <Button variant="secondary" size="sm" onClick={() => { setState({ status: "loading", data: null }); setTick((t) => t + 1); }}>
                    {T("Try again", "حاول مجدداً", ar)}
                  </Button>
                  <Link href={backHref}>
                    <Button variant="secondary" size="sm">{T("Back to contracts", "العودة إلى العقود", ar)}</Button>
                  </Link>
                </div>
              }
            />
          </Card>
        ) : (
          <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
            <div className="flex flex-col gap-4">
              <section className={cardCls}>
                <h2 className="mk-card-title mb-6 flex items-center gap-2 text-mk-ink-900">
                  <CalendarDays size={18} className="text-mk-ink-500" aria-hidden="true" />
                  {T("Trip", "الرحلة", ar)}
                </h2>
                <dl className="grid grid-cols-2 gap-x-6 gap-y-4">
                  <div>
                    <dt className="mk-caption text-mk-ink-500">{T("Pick-up", "الاستلام", ar)}</dt>
                    <dd className="mk-body-sm text-mk-ink-900">{pickupAt?.slice(0, 10) ?? "—"}</dd>
                  </div>
                  <div>
                    <dt className="mk-caption text-mk-ink-500">{T("Return", "الإرجاع", ar)}</dt>
                    <dd className="mk-body-sm text-mk-ink-900">{returnAt?.slice(0, 10) ?? "—"}</dd>
                  </div>
                  {days != null && (
                    <div>
                      <dt className="mk-caption text-mk-ink-500">{T("Duration", "المدة", ar)}</dt>
                      <dd className="mk-body-sm text-mk-ink-900">{T(`${days} days`, `${days} أيام`, ar)}</dd>
                    </div>
                  )}
                  {dailyRate != null && (
                    <div>
                      <dt className="mk-caption text-mk-ink-500">{T("Daily rate", "سعر اليوم", ar)}</dt>
                      <dd className="mk-body-sm text-mk-ink-900"><bdi dir="ltr">{dailyRate.toLocaleString("en-US")} {currency}</bdi></dd>
                    </div>
                  )}
                </dl>
              </section>
              {(officeEn || officeAr || vehicleHref) && (
                <section className={cardCls}>
                  <h2 className="mk-card-title mb-4 flex items-center gap-2 text-mk-ink-900">
                    <Car size={18} className="text-mk-ink-500" aria-hidden="true" />
                    {T("Office & vehicle", "المكتب والمركبة", ar)}
                  </h2>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    {officeEn || officeAr ? (
                      <p className="mk-body-sm m-0 text-mk-ink-900">{T(officeEn ?? officeAr!, officeAr ?? officeEn!, ar)}</p>
                    ) : <span />}
                    {vehicleHref && (
                      <Link href={vehicleHref} className="mk-caption font-medium text-mk-blue-600 no-underline hover:underline">
                        {T("View the vehicle", "عرض المركبة", ar)}
                      </Link>
                    )}
                  </div>
                </section>
              )}
            </div>
            <section className={cardCls}>
              <h2 className="mk-card-title mb-4 flex items-center gap-2 text-mk-ink-900">
                <Wallet size={18} className="text-mk-ink-500" aria-hidden="true" />
                {T("Amount", "المبلغ", ar)}
              </h2>
              {total != null ? (
                <dl className="grid gap-y-3">
                  <div className="flex items-center justify-between">
                    <dt className="mk-caption text-mk-ink-500">{T("Total", "الإجمالي", ar)}</dt>
                    <dd className="mk-label text-mk-ink-900"><bdi dir="ltr">{total.toLocaleString("en-US")} {currency}</bdi></dd>
                  </div>
                  {vat != null && (
                    <div className="flex items-center justify-between">
                      <dt className="mk-caption text-mk-ink-500">{T("VAT", "الضريبة", ar)}</dt>
                      <dd className="mk-body-sm text-mk-ink-900"><bdi dir="ltr">{vat.toLocaleString("en-US")} {currency}</bdi></dd>
                    </div>
                  )}
                </dl>
              ) : (
                <p className="mk-body-sm m-0 text-mk-ink-500">{T("No amount reported yet.", "لا يوجد مبلغ بعد.", ar)}</p>
              )}
            </section>
          </div>
        )}
      </main>
      <Footer homeHref="/b2c" />
    </div>
  );
}

/** One contract of the customer, opened from the Contracts tab of the profile: its status, trip, price and the branch, with the
 *  contract itself (when the branch has issued it) and the car's page. */
export default function B2CContractPage() {
  useCatalogue();
  const { dir } = useAdmin();
  const ar = dir === "rtl";
  const { id } = useParams<{ id: string }>();
  const contractId = decodeURIComponent(id);
  const contracts = useContracts();
  const requests = useRequests();
  const myReviews = useMyReviews();
  const { customer } = useCustomer();
  const [previewOpen, setPreviewOpen] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);

  /* A numeric id is a booking-request id → the real API contract view
   * (GET /api/contracts/{bookingRequestId}). Anything else is a seeded/mock
   * contract key and keeps the existing rendering below. */
  const bookingRequestId =
    /^\d+$/.test(contractId) && Number(contractId) >= 1 ? Number(contractId) : null;
  if (bookingRequestId != null) {
    return <ApiContractDetail bookingRequestId={bookingRequestId} ar={ar} />;
  }

  const h = contracts.find((c) => c.id === contractId);
  const req = h?.ref ? requests.find((q) => q.ref === h.ref) : undefined;
  const snap = h ? contractSnapshotFor(h, customer) : null;
  const myReview = h ? myReviews.find((x) => x.contractId === h.id) : undefined;
  const listing = h ? contractListing(h) : undefined;
  const vehicleHref = listing ? branchHref(modelKey(listing), listing.id) : undefined;
  // The car's own facts: what travelled with the request, else the listing's.
  // Once the office has issued the contract, the plate is that of the car it was issued for; until then the one asked for.
  const issued = h ? getContractSnapshot(h.id)?.car : undefined;
  const plate = issued
    ? { en: issued.plate, ar: issued.plate }
    : (req?.details?.plate ?? (listing ? carPlate(listing) : null));
  const driverBooking = req?.details?.driver;
  const stages = [
    {
      key: "paid",
      en: "Booking & payment confirmed",
      ar: "تم تأكيد الحجز والدفع",
      state: "done",
    },
    {
      key: "prep",
      en: req?.details?.driver ? "Preparing vehicle & driver" : "Preparing vehicle for handover",
      ar: req?.details?.driver ? "تجهيز السيارة والسائق" : "تجهيز السيارة للتسليم",
      state: h?.status === "pending" ? "current" : h?.status === "active" || h?.status === "completed" ? "done" : "upcoming",
    },
    {
      key: "active",
      en: "Trip in progress",
      ar: "الرحلة جارية",
      state: h?.status === "active" ? "current" : h?.status === "completed" ? "done" : "upcoming",
    },
    {
      key: "completed",
      en: "Trip completed",
      ar: "اكتملت الرحلة",
      state: h?.status === "completed" ? "done" : "upcoming",
    },
  ] as const;

  // With a driver the rent is for the days the driver is booked.
  const rentDays = driverBooking?.days ?? h?.days;
  // The totals are VAT-inclusive; the breakdown works back to the amount before it.
  const subtotal = h ? h.total / (1 + VAT_PERCENT / 100) : 0;
  const backHref = "/b2c/account?tab=contracts";

  const cardCls = "mk-surface mk-card rounded-lg p-4";

  return (
    <div className="mk-b2b-page mk-glow-page isolate flex min-h-screen flex-col bg-mk-bg">
      <LandingHeader standalone />
      <div aria-hidden="true" className="mk-page-glow pointer-events-none fixed inset-x-0 top-0 -z-10" />

      <main className="relative z-10 mx-auto flex w-full max-w-7xl flex-1 flex-col gap-4 px-4 pb-16 pt-24 md:px-6 xl:pt-28">
        {!h ? (
          <Card hover={false} className="!border-transparent !p-0">
            <EmptyState
              icon={FileText}
              tone="blue"
              title={T("This contract isn't on your account", "هذا العقد غير موجود في حسابك", ar)}
              action={
                <Link href={backHref}>
                  <Button variant="secondary" size="sm">
                    {T("Back to contracts", "العودة إلى العقود", ar)}
                  </Button>
                </Link>
              }
            />
          </Card>
        ) : (
          <>
            <div className="flex items-start gap-3">
              <BackButton href={backHref} ar={ar} label={T("Back to contracts", "العودة إلى العقود", ar)} />
              <div className="min-w-0">
                <h1 className="mk-h2-responsive max-sm:!text-[length:var(--fs-h4)] max-sm:!leading-[var(--lh-h4)] text-pretty text-mk-ink-900">{h.car}</h1>
                <div className="mk-body-sm mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-mk-ink-600">
                  <Badge variant={CONTRACT_BADGE[h.status].variant}>
                    {T(CONTRACT_BADGE[h.status].en, CONTRACT_BADGE[h.status].ar, ar)}
                  </Badge>
                  {req?.details?.driver && (
                    <Badge variant="info" size="sm">
                      <UserRoundCheck size={12} aria-hidden="true" />
                      {driverTypeLabel(driverBooking?.trip, ar)}
                    </Badge>
                  )}
                  <span>
                    {T("Contract", "عقد", ar)} <bdi dir="ltr" className="font-mono">{h.id}</bdi>
                  </span>
                </div>
              </div>
            </div>

            <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
              <div className="flex flex-col gap-4">
                <section className={cardCls}>
                  <h2 className="mk-card-title mb-6 flex items-center gap-2 text-mk-ink-900">
                    <CalendarDays size={18} className="text-mk-ink-500" aria-hidden="true" />
                    {T("Trip", "الرحلة", ar)}
                  </h2>
                  {/* With a driver the trip is its hours or destinations, not a pick-up and return period. */}
                  {driverBooking ? (
                    <>
                      <ChauffeurTripDetails driver={driverBooking} ar={ar} layout="card" />
                      {/* No driver is named until the office assigns one: nothing about a person is shown before that. */}
                      <div className="mt-4 flex items-center gap-3 border-t border-mk-border pt-4">
                        <CardIcon variant="tonal" color="blue">
                          <UserRoundCheck size={16} aria-hidden="true" />
                        </CardIcon>
                        <p className="mk-body-sm m-0 text-mk-ink-700">
                          {T("The office assigns your driver and shares their details with you before the trip.", "يحدد المكتب السائق ويشاركك بياناته قبل الرحلة.", ar)}
                        </p>
                      </div>
                    </>
                  ) : (
                    <dl className="grid grid-cols-2 gap-x-6 gap-y-4">
                      <div>
                        <dt className="mk-caption text-mk-ink-500">{T("Pick-up", "الاستلام", ar)}</dt>
                        <dd className="mk-body-sm text-mk-ink-900">{h.from ? `${h.from}${req?.details?.pickupTime ? ` · ${timeLabel(req.details.pickupTime, ar)}` : ""}` : "—"}</dd>
                      </div>
                      <div>
                        <dt className="mk-caption text-mk-ink-500">{T("Return", "الإرجاع", ar)}</dt>
                        <dd className="mk-body-sm text-mk-ink-900">{h.to ? `${h.to}${req?.details?.dropoffTime ? ` · ${timeLabel(req.details.dropoffTime, ar)}` : ""}` : "—"}</dd>
                      </div>
                      <div>
                        <dt className="mk-caption text-mk-ink-500">{T("Duration", "المدة", ar)}</dt>
                        <dd className="mk-body-sm text-mk-ink-900">{T(`${h.days} days`, `${h.days} أيام`, ar)}</dd>
                      </div>
                      {h.rate > 0 && (
                        <div>
                          <dt className="mk-caption text-mk-ink-500">{T("Daily rate", "السعر اليومي", ar)}</dt>
                          <dd className="mk-body-sm text-mk-ink-900">
                            {h.rate.toLocaleString("en-US")} {T("SAR", "ريال", ar)}
                          </dd>
                        </div>
                      )}
                    </dl>
                  )}
                </section>

                <section className={cardCls}>
                  {/* The way to the car's page sits with the car's own facts. */}
                  <div className="mb-6 flex items-center justify-between gap-3">
                    <h2 className="mk-card-title flex items-center gap-2 text-mk-ink-900">
                      <Car size={18} className="text-mk-ink-500" aria-hidden="true" />
                      {T("Vehicle details", "معلومات السيارة", ar)}
                    </h2>
                    {vehicleHref && (
                      <Link href={vehicleHref} className="shrink-0 no-underline">
                        <Button variant="outline" size="sm">
                          {T("View the car", "عرض المركبة", ar)}
                        </Button>
                      </Link>
                    )}
                  </div>
                  <dl className="grid grid-cols-2 gap-x-6 gap-y-4">
                    <div>
                      <dt className="mk-caption text-mk-ink-500">{T("Plate number", "رقم اللوحة", ar)}</dt>
                      <dd className="mk-body-sm font-medium text-mk-ink-900">
                        <bdi>{plate ? T(plate.en, plate.ar, ar) : "—"}</bdi>
                      </dd>
                    </div>
                    <div>
                      <dt className="mk-caption text-mk-ink-500">{T("Model year", "سنة الصنع", ar)}</dt>
                      <dd className="mk-body-sm text-mk-ink-900">{req?.details?.year ?? listing?.year ?? "—"}</dd>
                    </div>
                    <div>
                      <dt className="mk-caption text-mk-ink-500">{T("Colour", "اللون", ar)}</dt>
                      <dd className="mk-body-sm text-mk-ink-900">{req?.details?.color ?? (listing ? T(carColor(listing).en, carColor(listing).ar, ar) : "—")}</dd>
                    </div>
                    <div>
                      <dt className="mk-caption text-mk-ink-500">{T("Transmission", "ناقل الحركة", ar)}</dt>
                      <dd className="mk-body-sm text-mk-ink-900">
                        {listing
                          ? T(TRANSMISSION_LABEL[listing.transmission].en, TRANSMISSION_LABEL[listing.transmission].ar, ar)
                          : "—"}
                      </dd>
                    </div>
                  </dl>
                </section>

                {h.status !== "cancelled" && (
                  <section className={cardCls}>
                    <h2 className="mk-card-title mb-6 text-mk-ink-900">
                      {T("Timeline", "المسار الزمني", ar)}
                    </h2>
                    <div className="flex flex-col">
                      {stages.map((st, idx) => {
                        const isDone = st.state === "done";
                        const isCurrent = st.state === "current";
                        const isLast = idx === stages.length - 1;
                        return (
                          <div key={st.key} className="flex gap-3">
                            <div className="flex flex-col items-center">
                              <div
                                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${isDone ? "bg-mk-mint-600 text-mk-fg-on-brand" : isCurrent ? "bg-mk-blue-500 text-mk-fg-on-brand" : "bg-mk-ink-100 text-mk-ink-400"}`}
                              >
                                {isDone ? <Check size={11} strokeWidth={3} /> : <Clock size={10} />}
                              </div>
                              {!isLast && <div className={`my-1 min-h-6 w-0.5 flex-1 ${isDone ? "bg-mk-mint-500" : "bg-mk-ink-100"}`} />}
                            </div>
                            <div className={!isLast ? "pb-4" : ""}>
                              <div className={`mk-caption leading-tight ${isDone || isCurrent ? "text-mk-ink-900" : "text-mk-ink-400"}`}>{T(st.en, st.ar, ar)}</div>
                              <div className="mk-overline mt-0.5 text-mk-ink-400">
                                {isDone ? T("Completed", "مكتمل", ar) : isCurrent ? T("In progress", "قيد التنفيذ", ar) : "—"}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                )}

                {!myReview && h.status === "completed" && (
                  <section className={cardCls}>
                    <h2 className="mk-card-title mb-4 flex items-center gap-3 text-mk-ink-900">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-white" style={{ background: "var(--gradient-brand-diagonal)" }} aria-hidden="true">
                        <MessageSquareText size={18} />
                      </span>
                      {T("Your review", "تقييمك", ar)}
                    </h2>
                    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
                      <p className="mk-body-sm max-w-md text-pretty text-mk-ink-600">
                        {T("How was the car and the rental? Your rating and comment help other customers choose.", "كيف كانت السيارة وتجربة التأجير؟ تقييمك وتعليقك يساعدان العملاء الآخرين في الاختيار.", ar)}
                      </p>
                      <Button className="!border-mk-warning/50 !bg-mk-warning-100 !text-mk-warning-700 hover:!border-mk-warning" onClick={() => setReviewOpen(true)}>
                        <Star size={15} fill="currentColor" className="text-mk-warning" aria-hidden="true" /> {T("Write a review", "اكتب رأيك", ar)}
                      </Button>
                    </div>
                  </section>
                )}

                {myReview && (
                  <section className={cardCls}>
                    <div className="mb-4 flex items-center justify-between gap-3">
                      <h2 className="mk-card-title flex items-center gap-3 text-mk-ink-900">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-white" style={{ background: "var(--gradient-brand-diagonal)" }} aria-hidden="true">
                          <MessageSquareText size={18} />
                        </span>
                        {T("Your review", "تقييمك", ar)}
                      </h2>
                      <div className="flex items-center gap-2">
                        <IconButton variant="tonal" size="sm" aria-label={T("Edit review", "تعديل التقييم", ar)} title={T("Edit review", "تعديل التقييم", ar)} onClick={() => setReviewOpen(true)}>
                          <Pencil size={15} />
                        </IconButton>
                        <IconButton variant="tonal" size="sm" aria-label={T("Delete review", "حذف التقييم", ar)} title={T("Delete review", "حذف التقييم", ar)} onClick={() => setDeleteOpen(true)}>
                          <Trash2 size={15} />
                        </IconButton>
                      </div>
                    </div>
                    <div className="flex items-center gap-1" aria-label={`${myReview.rating}/5`}>
                      {[1, 2, 3, 4, 5].map((n) => (
                        <Star
                          key={n}
                          size={16}
                          fill={n <= myReview.rating ? "currentColor" : "none"}
                          className={n <= myReview.rating ? "text-mk-warning" : "text-mk-ink-300"}
                          aria-hidden="true"
                        />
                      ))}
                      <span className="mk-body-sm ms-2 text-mk-ink-600">{myReview.rating}/5</span>
                    </div>
                    {myReview.text && <p className="mk-body-sm mt-3 text-pretty text-mk-ink-700">{myReview.text}</p>}
                  </section>
                )}

                {req?.extensions && req.extensions.length > 0 && (
                  <section className={cardCls}>
                    <h2 className="mk-card-title mb-4 text-mk-ink-900">{T("Extensions", "التمديدات", ar)}</h2>
                    <ul className="flex flex-col">
                      {req.extensions.map((x) => (
                        <li key={x.id} className="flex items-center justify-between gap-3 border-b border-mk-ink-100 py-3 last:border-b-0">
                          <span className="mk-body-sm text-mk-ink-900">
                            {T(`To ${x.newTo} · ${x.extraDays} days`, `إلى ${x.newTo} · ${x.extraDays} أيام`, ar)}
                          </span>
                          <Badge variant={x.status === "approved" ? "success" : x.status === "declined" ? "danger" : "warning"} size="sm">
                            {x.status === "approved" ? T("Approved", "تمت الموافقة", ar) : x.status === "declined" ? T("Declined", "مرفوض", ar) : T("Under review", "قيد المراجعة", ar)}
                          </Badge>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
              </div>

              <aside className="flex flex-col gap-4 lg:sticky lg:top-[var(--mk-sticky-top,112px)]">
                <section className={cardCls}>
                  <h2 className="mk-card-title mb-6 flex items-center gap-2 text-mk-ink-900">
                    <Wallet size={18} className="text-mk-ink-500" aria-hidden="true" />
                    {T("Price", "السعر", ar)}
                  </h2>
                  <PriceBreakdown
                    ar={ar}
                    rent={{
                      label: T("Car rental", "قيمة إيجار السيارة", ar),
                      note: driverBooking?.trip
                        ? tripCount(driverBooking.trip, ar)
                        : rentDays ? T(`${rentDays} ${rentDays === 1 ? "day" : "days"}`, `${rentDays} ${rentDays === 1 ? "يوم" : "أيام"}`, ar) : undefined,
                      amount: subtotal - (req?.details?.driver?.amount ?? 0),
                    }}
                    supplementary={
                      req?.details?.driver
                        ? [{
                            key: "driver",
                            label: T("Driver", "السائق", ar),
                            amount: req.details.driver.amount,
                          }]
                        : undefined
                    }
                    subtotal={subtotal}
                    vat={h.total - subtotal}
                    total={h.total}
                    totalVariant="plain"
                    showSubtotal={false}
                  />
                </section>

                {h.office && (
                  <section className="mk-surface mk-card overflow-hidden rounded-lg">
                    <BranchInfo office={h.office} ar={ar} />
                  </section>
                )}

                {(snap || ((h.status === "pending" || h.status === "active") && h.ref)) && (
                  <section className={`${cardCls} flex flex-col gap-2`}>
                    {snap && (
                      <Button variant="tonal" className="w-full justify-center" onClick={() => setPreviewOpen(true)}>
                        <Eye size={15} aria-hidden="true" /> {T("Contract preview", "معاينة العقد", ar)}
                      </Button>
                    )}
                    {(h.status === "pending" || h.status === "active") && h.ref && (
                      <Button variant="ghost-danger" className="w-full justify-center" onClick={() => setCancelOpen(true)}>
                        {T("Cancel contract", "إلغاء العقد", ar)}
                      </Button>
                    )}
                  </section>
                )}
              </aside>
            </div>
          </>
        )}
      </main>

      <Modal open={previewOpen && !!snap} onClose={() => setPreviewOpen(false)} variant="centered" size="contract" flush dismissOnOutside title={T("Contract preview", "معاينة العقد", ar)}>
        <div className="flex justify-center bg-mk-bg-muted px-6 py-6">
          {snap && h && (
            <ContractPreview ar={ar} TAJEER_LOOKUPS={TAJEER_LOOKUPS} {...snap} contractStep="issued" tajeerResponse={{ contractNumber: h.id }} />
          )}
        </div>
      </Modal>

      {h && (
        <ReviewModal
          open={reviewOpen}
          onClose={() => setReviewOpen(false)}
          ar={ar}
          car={h.car}
          contractId={h.id}
          author={customer?.form?.first || T("Customer", "عميل", ar)}
          existing={myReview}
        />
      )}
      <CancelContractDialog open={cancelOpen} onClose={() => setCancelOpen(false)} ar={ar} request={req} car={h?.car ?? ""} />
      <DeleteReviewDialog open={deleteOpen} onClose={() => setDeleteOpen(false)} ar={ar} review={myReview} />

      <Footer homeHref="/b2c" />
    </div>
  );
}

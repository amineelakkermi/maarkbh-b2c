"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { CalendarDays, Check, Loader2, UserRoundCheck } from "lucide-react";
import { AlertBanner, Badge, Button, Modal, ModalFooter, Radio, SuccessCard } from "@/components/ui";
import { PriceBreakdown } from "@/components/shared/PriceBreakdown";
import { TimerIcon } from "@/components/shared/TimerCapsule";
import { VAT_PERCENT } from "@/lib/b2c/data";
import { PAYMENT_METHODS, chargeBooking } from "@/lib/b2c/payments";
import { timeLabel } from "@/components/b2c/SearchBar";
import { ChauffeurTripDetails } from "@/components/shared/ChauffeurTripDetails";
import { driverTypeLabel, tripCount } from "@/lib/b2c/chauffeur-trip";
import { TimelineFact, TimelineStop } from "@/components/shared/TripTimeline";
import {
  cancelRequest,
  failPayment,
  payRequest,
  requestStatus,
  useRequests,
  type SentRequest,
} from "@/lib/b2c/requests";

const T = (en: string, ar: string, isAr: boolean) => (isAr ? ar : en);

function clock(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** What is being rented and what it costs, as one card: the car's data, the trip as its two stops (when and where it is picked up and returned, like a
 *  rental on Booking.com), and the price breakdown. Shown on the payment screen and while a request is with an office. */
export function RequestSummary({
  request,
  ar,
  showPrice = true,
  showFacts = true,
}: {
  request: SentRequest;
  ar: boolean;
  /** Off while the request is with an office: the price breakdown appears on the payment screen, once it is accepted. */
  showPrice?: boolean;
  /** Off while the request is with an office: the car's specs (category, seats, gearbox, colour, condition) were chosen before sending, so the waiting screen keeps to the name and the trip. */
  showFacts?: boolean;
}) {
  // The request holds the total incl. VAT; the rent line is that total without the VAT.
  const totalAmount = request.amount ?? 0;
  const subtotal = totalAmount / (1 + VAT_PERCENT / 100);
  // What the customer chose on the way (extras, an offer discount): itemised before the total. The rent line is what is left of the
  // subtotal once those are taken out, so the lines always add up to the total.
  const details = request.details;
  const items = details?.items ?? [];
  const discount = details?.discount ?? 0;
  const rentBeforeVat = subtotal - items.reduce((sum, x) => sum + x.amount, 0) + discount;
  const facts = [...(details?.facts ?? []), details?.transmission, details?.color, details?.condition].filter(Boolean);
  const when = (date?: string, time?: string) => (date ? `${date}${time ? ` · ${timeLabel(time, ar)}` : ""}` : null);
  const pickup = when(request.from, details?.pickupTime);
  const returning = when(request.to, details?.dropoffTime);
  return (
          <div className="rounded-lg bg-mk-ink-50 p-4">
            <div className="flex flex-col gap-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <p className="mk-label text-mk-ink-900">{request.title}</p>
                {details?.driver && (
                  <Badge variant="info" size="sm">
                    <UserRoundCheck size={12} aria-hidden="true" />
                    {driverTypeLabel(details.driver.trip, ar)}
                  </Badge>
                )}
              </div>
              {showFacts && facts.length > 0 && <p className="mk-caption text-mk-ink-500">{facts.join(" · ")}</p>}
              {/* With a driver there is no pick-up and return period: the destinations, or the hours, on the same timeline. */}
              {details?.driver?.trip ? (
                <div className="mt-2">
                  <ChauffeurTripDetails driver={details.driver} ar={ar} layout="timeline" />
                </div>
              ) : pickup && returning && (
                // The trip as two stops, like a rental on Booking.com: when and where it is picked up, and when and where it is returned.
                <div className="mt-2 flex flex-col">
                  {[
                    { key: "pickup", label: T("Pick-up", "الاستلام", ar), date: request.from, time: details?.pickupTime, place: details?.pickupPlace },
                    { key: "return", label: T("Return", "الإرجاع", ar), date: request.to, time: details?.dropoffTime, place: details?.dropoffPlace },
                  ].map((stop, i) => (
                    <TimelineStop
                      key={stop.key}
                      first={i === 0}
                      last={i === 1}
                      label={stop.label}
                      title={
                        <>
                          <bdi dir="ltr">{stop.date}</bdi>
                          {stop.time && (
                            <>
                              <span aria-hidden="true" className="text-mk-ink-400">·</span>
                              <bdi>{timeLabel(stop.time, ar)}</bdi>
                            </>
                          )}
                        </>
                      }
                      caption={
                        stop.place && (
                          <>
                            {stop.place.name}
                            {stop.place.address && <span className="text-mk-ink-500"> · {stop.place.address}</span>}
                          </>
                        )
                      }
                    />
                  ))}
                </div>
              )}
              {details?.notes && details.notes.length > 0 && (
                <p className="mk-caption flex items-center gap-2 text-mk-ink-600">
                  <Check size={14} className="shrink-0 text-mk-success" aria-hidden="true" />
                  {details.notes.join(" · ")}
                </p>
              )}
            </div>
            {showPrice && (
            <div className="mt-3 border-t border-mk-border pt-3">
              <PriceBreakdown
                ar={ar}
                rent={{
                  label: T("Car rental", "قيمة إيجار السيارة", ar),
                  note: details?.driver?.trip
                    ? tripCount(details.driver.trip, ar)
                    : request.days ? T(`${request.days} ${request.days === 1 ? "day" : "days"}`, `${request.days} ${request.days === 1 ? "يوم" : "أيام"}`, ar) : undefined,
                  amount: rentBeforeVat,
                }}
                // The driver's line is named only: requests saved earlier spelt the sum into it.
                supplementary={items.map((x, i) => ({ key: `i${i}`, label: x.label.replace(/^(Driver|السائق) ·.*$/, "$1"), amount: x.amount }))}
                discount={discount > 0 ? { label: T("Offer discount", "خصم العرض", ar), amount: discount } : undefined}
                subtotal={subtotal}
                vat={totalAmount - subtotal}
                total={totalAmount}
                totalVariant="plain"
                showSubtotal={items.length > 0 || discount > 0}
              />
            </div>
            )}
            {/* Without the price breakdown (which carries it), the length of the rental is its own line under the stops. */}
            {!showPrice && request.days && !details?.driver?.trip ? (
              <TimelineFact
                icon={CalendarDays}
                label={T("Rental period", "مدة الإيجار", ar)}
                value={T(`${request.days} ${request.days === 1 ? "day" : "days"}`, `${request.days} ${request.days === 1 ? "يوم" : "أيام"}`, ar)}
              />
            ) : null}
          </div>
  );
}

/** The payment form for an approved request, inside its payment window: method, the total and the time left. The card itself is
 *  taken by the payment gateway (not built yet) — here the customer picks the method and confirms, and the request becomes "paid".
 *  Used inside the payment dialog and inline in the booking dialog, right after a branch approves. */
export function PaymentPanel({
  request,
  ar,
  onPaid,
  onCancel,
}: {
  request: SentRequest;
  ar: boolean;
  onPaid: () => void;
  /** Withdraws the request (the held car goes back to the branch); called as soon as the button is pressed. */
  onCancel?: () => void;
}) {
  const [method, setMethod] = useState<(typeof PAYMENT_METHODS)[number]["key"]>("mada");
  const [now, setNow] = useState(() => Date.now());
  // The gateway call in flight: the button is locked so a second tap can't charge twice.
  const [paying, setPaying] = useState(false);
  // The pill fills in from empty when it first appears, then follows the time.
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setArmed(true));
    return () => cancelAnimationFrame(id);
  }, []);
  // The time left when the panel opened: the full width of the pill when the request's trail doesn't say when the window began.
  const [openedWith] = useState(() => (request.payBy ? Math.max(0, new Date(request.payBy).getTime() - Date.now()) : 0));

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const due = request.payBy ? new Date(request.payBy).getTime() - now : 0;
  // One contract at a time: another request of this customer that is paid or on an active contract blocks paying for this one.
  const otherOpenContract = useRequests().some((o) => o.ref !== request.ref && (o.status === "paid" || o.status === "active"));
  const payable = requestStatus(request, now) === "approved" && !otherOpenContract;
  const failures = (request.payAttempts ?? []).filter((a) => a.result === "failed");
  const lastFailure = failures[failures.length - 1];
  // The request holds the total incl. VAT; the rent line is that total without the VAT.
  const totalAmount = request.amount ?? 0;
  // When the branch approved (from the request's trail): the payment window runs from then.
  const approvedIso = request.audit?.find((e) => e.event === "accepted")?.at;
  // How much of the payment window is left, for the ring (the window runs from the approval to payBy).
  const windowMs = approvedIso && request.payBy ? new Date(request.payBy).getTime() - new Date(approvedIso).getTime() : openedWith;
  const windowMin = windowMs > 0 ? Math.round(windowMs / 60000) : 15;
  const left = windowMs > 0 ? Math.min(1, Math.max(0, due / windowMs)) : 0;
  // The ring steps its colour with the urgency: calm, then a warning, then the last minute.
  const stage = due < 60_000 ? "last" : due < 5 * 60_000 ? "soon" : "calm";
  // The note about the hold, as a tonal alert under the car and the timer; it turns to danger in the last minute.
  const holdNote =
    stage === "calm"
      ? T(`Your car is held for you for ${windowMin} minutes`, `مركبتك محجوزة لك حتى انتهاء ${windowMin} دقيقة`, ar)
      : stage === "soon"
        ? T("Time is running out", "الوقت يوشك على الانتهاء", ar)
        : T("Last minute — pay now to keep your car", "آخر دقيقة — ادفع الآن لتحتفظ بمركبتك", ar);

  /** The gateway answers (the mock provider decides in lib/b2c/payments). */
  function pay() {
    if (paying || !payable) return;
    setPaying(true);
    chargeBooking({ method, priorFailures: failures.length }).then((outcome) => {
      setPaying(false);
      if (outcome === "declined") {
        failPayment(request.ref, method, "declined");
        return;
      }
      payRequest(request.ref, method);
      onPaid();
    });
  }

  return (
    <div className="mk-stagger flex flex-col gap-4">

      {/* The timer and the card sit close, as one group (8px apart), with the usual 16px around the group. */}
      <div className="flex flex-col gap-2">
        {/* The time, as one capsule: the clock and the hold note together. The capsule is a light neutral that the colour (the full brand
            gradient, then the warning and danger colours) empties from as the time goes; the text is dark on the neutral and white on the colour,
            the same line drawn twice, the white one clipped to the coloured part. */}
        <div role="timer" aria-live="off">
          {payable ? (
            (() => {
              const side = ar ? "right-0" : "left-0";
              const line = (tone: string, rule: string) => (
                <>
                  <span className="inline-flex shrink-0 items-center gap-2">
                    <TimerIcon className={tone} />
                    <span dir="ltr" className={`mk-caption font-medium tabular-nums ${tone}`}>
                      {clock(due)}
                    </span>
                  </span>
                  <span aria-hidden="true" className={`h-3 w-px shrink-0 ${rule}`} />
                  <span className={`mk-caption min-w-0 whitespace-nowrap ${tone}`}>{holdNote}</span>
                </>
              );
              return (
                <div className="relative h-8 w-full overflow-hidden rounded-full bg-mk-ink-100 [container-type:inline-size]" aria-label={holdNote}>
                  <div className="absolute inset-0 flex items-center gap-3 px-4">{line("text-mk-ink-900", "bg-mk-ink-300")}</div>
                  <div
                    aria-hidden="true"
                    className={`absolute inset-y-0 ${side} overflow-hidden transition-[width,background] duration-1000 ease-linear motion-reduce:transition-none`}
                    style={{
                      width: `${armed ? left * 100 : 0}%`,
                      background:
                        stage === "calm"
                          ? "linear-gradient(90deg, var(--color-mk-mint-500), var(--color-mk-blue-500), var(--color-mk-violet-500))"
                          : stage === "soon"
                            ? "var(--color-mk-warning)"
                            : "var(--color-mk-danger)",
                    }}
                  >
                    <div className={`absolute inset-y-0 ${side} flex items-center gap-3 px-4`} style={{ width: "100cqw" }}>
                      {line("text-white", "bg-white/40")}
                    </div>
                  </div>
                </div>
              );
            })()
          ) : (
            <p className="mk-body-sm text-mk-ink-700">{T("The payment window has ended", "انتهت مهلة الدفع", ar)}</p>
          )}
        </div>

        <RequestSummary request={request} ar={ar} />
      </div>

      {otherOpenContract && (
        <AlertBanner
          kind="warning"
          variant="tonal"
          dismissible={false}
          allowPermanentDismiss={false}
          title={T("You already have an open contract", "لديك عقد قائم", ar)}
          sub={T(
            "A customer can hold only one contract at a time, so this booking can't be paid for now.",
            "لا يمكن للعميل أن يكون له أكثر من عقد في الوقت نفسه، لذلك لا يمكن دفع هذا الحجز الآن.",
            ar,
          )}
        />
      )}

      {lastFailure && payable && (
        <AlertBanner
          kind="danger"
          variant="tonal"
          dismissible={false}
          allowPermanentDismiss={false}
          title={T("The payment didn't go through", "لم تتم عملية الدفع", ar)}
          sub={T(
            "Nothing was charged and your car is still held. Try again or choose another method before the time runs out.",
            "لم يُخصم أي مبلغ والمركبة ما زالت محجوزة لك. أعد المحاولة أو اختر طريقة أخرى قبل انتهاء الوقت.",
            ar,
          )}
        />
      )}

      {/* Nothing to pay (the window ended, or another contract is open): no method to choose and no pay button, only the reason above. */}
      {(payable || paying) && (
        <>
          <div role="radiogroup" aria-label={T("Payment method", "طريقة الدفع", ar)} className="flex flex-col gap-2">
            {PAYMENT_METHODS.map((m) => (
              <Radio
                key={m.key}
                id={`pay-method-${m.key}`}
                name="pay-method"
                checked={method === m.key}
                disabled={paying}
                onChange={() => setMethod(m.key)}
                className={`w-full rounded-md border px-3 py-2.5 transition-colors duration-base ease-standard ${method === m.key ? "border-mk-blue-500 bg-mk-blue-50" : "border-mk-border hover:bg-mk-ink-50"}`}
                label={
                  <span className="flex items-center gap-2">
                    <m.icon size={16} className="text-mk-ink-500" aria-hidden="true" />
                    {T(m.en, m.ar, ar)}
                  </span>
                }
              />
            ))}
          </div>


          <p className="mk-caption text-center text-mk-ink-500">
            {T(
              "The card is entered on the payment gateway's secure page.",
              "تُدخل بيانات البطاقة في صفحة بوابة الدفع الآمنة.",
              ar,
            )}
          </p>

          {/* Pay, then cancel: pinned to the bottom of the dialog, in reach while the trip and the price scroll. */}
          <ModalFooter className="flex-col !gap-2">
            <Button
              size="lg"
              className="w-full"
              disabled={!payable || paying}
              onClick={pay}
            >
              {paying ? (
                <>
                  <Loader2 size={15} className="animate-spin" aria-hidden="true" />
                  {T("Processing — please don't close", "جارٍ تنفيذ الدفع — لا تغلق النافذة", ar)}
                </>
              ) : (
                <>
                  {lastFailure ? T("Try again", "إعادة المحاولة", ar) : T("Pay now", "ادفع الآن", ar)}
                  {totalAmount > 0 && (
                    <>
                      <span className="opacity-60" aria-hidden="true">
                        ·
                      </span>
                      <span>{`${totalAmount.toLocaleString("en-US")} ${T("SAR", "ريال", ar)}`}</span>
                    </>
                  )}
                </>
              )}
            </Button>

        {/* Cancelling sits quietly under the pay button, in the dialog's neutral outline (no alert or confirm colour), and withdraws the request
            at once: the held car goes back to the branch. */}
        {onCancel && (payable || paying) && (
          <Button variant="outline" size="md" className="w-full" disabled={paying} onClick={onCancel}>
            {T("Cancel request", "إلغاء الطلب", ar)}
          </Button>
        )}

          </ModalFooter>
        </>
      )}
    </div>
  );
}

/** After paying: the branch hands the car over and the contract goes active. Same celebration as the admin's handover / return
 *  confirmation (SuccessCard): confetti bursting out of the icon inside the card, the check drawing itself, then the text rising in. */
export function PaidNotice({
  ar,
  onClose,
}: {
  ar: boolean;
  onClose: () => void;
}) {
  return (
    <SuccessCard
      className="py-4"
      title={T("Payment received", "تم الدفع", ar)}
      description={T(
        "The office will hand the car over, and your contract becomes active.",
        "سيقوم المكتب بتسليم المركبة ويصبح عقدك نشطاً.",
        ar,
      )}
      actions={
        <>
          <Link href="/b2c" onClick={onClose} className="no-underline">
            <Button variant="outline">{T("Home", "الصفحة الرئيسية", ar)}</Button>
          </Link>
          <Link href="/b2c/account?tab=contracts" onClick={onClose} className="no-underline">
            <Button>{T("Contract preview", "معاينة العقد", ar)}</Button>
          </Link>
        </>
      }
    />
  );
}

/** The payment dialog opened from "my requests" for an approved request. */
export function PaymentModal({
  open,
  onClose,
  request,
  ar,
}: {
  open: boolean;
  onClose: () => void;
  request: SentRequest | null;
  ar: boolean;
}) {
  const [paid, setPaid] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- a fresh dialog each time it opens.
    if (open) setPaid(false);
  }, [open]);

  if (typeof document === "undefined" || !request) return null;

  return createPortal(
    <Modal
      open={open}
      onClose={onClose}
      variant="centered"
      size="md"
      title={paid ? undefined : T("Pay for your booking", "الدفع للحجز", ar)}
    >
      <div dir={ar ? "rtl" : "ltr"} className="flex flex-col gap-4">
        {paid ? (
          <PaidNotice ar={ar} onClose={onClose} />
        ) : (
          <>
            <PaymentPanel
              request={request}
              ar={ar}
              onPaid={() => setPaid(true)}
              onCancel={() => {
                cancelRequest(request.ref);
                onClose();
              }}
            />
          </>
        )}
      </div>
    </Modal>,
    document.body,
  );
}

"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import Link from "next/link";
import { AlertTriangle, Car, CheckCircle2, Clock, Compass, MapPin, Pencil, XCircle } from "lucide-react";
import { Button, Input, Modal, ModalFooter, Money } from "@/components/ui";
import { WhatsAppIcon } from "@/components/shared/WhatsAppIcon";
import { RequestInFlight } from "@/components/b2c/RequestInFlight";
import { WaitGlass } from "@/components/shared/WaitGlass";
import { TimerCapsule } from "@/components/shared/TimerCapsule";
import { InlineSignIn } from "@/components/b2c/InlineSignIn";
import { CodeStep } from "@/components/b2c/CodeStep";
import { AuthHeading, AuthNote, AuthSheet, AuthSwitch } from "@/components/b2c/AuthSheet";
import { LostPhoneHelpModal } from "@/components/b2c/AccountSettings";
import { CustomerDataFields } from "@/components/b2c/CustomerDataFields";
import { OfficeRating } from "@/components/b2c/OfficeMark";
import { CARS, CATEGORY_LABEL, isListingAvailable, type OfficeKey } from "@/lib/b2c/data";
import {
  LICENSE_PHOTO_KEY,
  TYPE_LABEL,
  normalizeMobile,
  customerFields,
  validateCustomer,
  type CustomerForm,
  type CustomerType,
} from "@/lib/b2c/customer";
import { PaidNotice, PaymentPanel, RequestSummary } from "@/components/b2c/PaymentModal";
import {
  acceptProposal,
  addRequest,
  approveRequest,
  declineProposal,
  PROPOSAL_SECONDS,
  askOffice,
  markCustomerChecked,
  heldListingIds,
  isLiveOffice,
  rejectionReasonText,
  rejectRequest,
  simulatedRejectionReason,
  resetRouting,
  timeoutRequest,
  cancelRequest,
  respondAfter,
  acceptsAt,
  setForegroundRequest,
  useRequests,
  type RequestDetails,
} from "@/lib/b2c/requests";
import { accountFor, officialName, useCustomer, type CustomerSession } from "@/lib/b2c/session";

const T = (en: string, ar: string, isAr: boolean) => (isAr ? ar : en);

/** Routing rule (the journey document): a request goes to the nearest qualified branches one at a time — a minute each, up to five. */
const ATTEMPT_SECONDS = 60;
const MAX_BRANCHES = 5;
/* Until branches are connected, their answers are simulated (respondAfter / acceptsAt in lib/b2c/requests, shared with the background routing). */
const accepts = acceptsAt;

/** The booking request's data step (journey PR-03 → PR-04): the customer completes the required data for their type, reviews it, then
 *  confirms; the request gets a reference number and is "under processing". There is no account sign-in in the requirements — identity
 *  is the data entered. Nothing is sent anywhere yet (no backend); the reference number is generated here. */
export function BookingRequestModal({
  open,
  onClose,
  ar,
  offices,
  listingIds,
  summary,
  similar,
}: {
  open: boolean;
  onClose: () => void;
  ar: boolean;
  /** The branches that can take it, nearest first — the request is offered to them one at a time. A specific branch is a list of one. */
  offices: string[];
  /** The listings behind the request: their availability is re-checked when the dialog opens and before the request is sent. */
  listingIds?: string[];
  /** Cars like the one requested at the nearest other offices, for the same trip: offered when no office could take the request. */
  similar?: { id: string; href: string; title: string; /** The cut-out photo of the car. */ img: string; officeKey: OfficeKey; office: string; /** SAR per day, and the trip length: the total is `amount`. */ perDay: number; days: number; /** What the amount covers, when it isn't told in days. */ period?: string; /** Where the office's branch is. */ place: string; /** Distance from the searched city (or the delivery spot), km. */ km: number | null; amount: number }[];
  /** What is being requested, shown on the review and done steps (vehicle, branch or "any branch", period, total). */
  summary: {
    title: string;
    lines: string[];
    /** When the request is for one branch: its key (shown with its mark and rating in place of the first line) and a few facts about the car. */
    officeKey?: OfficeKey;
    facts?: string[];
    /** Extras, discount, times and other choices behind the total — kept on the request for the payment screen. */
    details?: RequestDetails;
    /** The total is the cheapest of several branches ("from"). */
    priceFrom?: boolean;
    /** Kept on the request: what to pay once a branch approves, and the rental period. */
    meta?: { amount: number; days: number | null; from: string; to: string };
  };
}) {
  const [step, setStep] = useState<
    "form" | "review" | "changed" | "active" | "searching" | "approved" | "paid" | "none"
  >("form");
  const [type, setType] = useState<CustomerType>("saudi");
  const [form, setForm] = useState<CustomerForm>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [ref, setRef] = useState("");
  // The search for a branch: which one it is with, the seconds into its minute, and how each answered.
  const [attempt, setAttempt] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [trail, setTrail] = useState<{ office: string; ok: boolean; skipped?: boolean }[]>([]);
  const { customer, signIn } = useCustomer();
  // With a driver the customer gives only a name and mobile (the account is made from them); signing in instead is one tap away.
  // Self-drive needs the full details, so a signed-out customer sees sign-in first, or chooses to complete them as a new customer.
  const [signingIn, setSigningIn] = useState(false);
  const [signInCode, setSignInCode] = useState(false);
  const [newCustomer, setNewCustomer] = useState(false);
  const [guest, setGuest] = useState({ name: "", mobile: "" });
  // The code sent to that mobile: the account is made, and the request sent, once it is entered.
  const [codeStep, setCodeStep] = useState(false);
  const [help, setHelp] = useState(false);
  // Several requests can be going at once: this dialog drives the one it shows, the others keep moving in the background.
  const requests = useRequests();
  // The branch that approved this request, named in the title of the approval step.
  const approvedOffice = requests.find((r) => r.ref === ref)?.office;

  // One contract at a time: while the customer has a contract that is paid (waiting for the handover) or active, no new request can be made.
  // Requests are not tied to an account yet, so a signed-out visitor (who has just signed out, or is new) never inherits someone's open one.
  const hasOpenContract = !!customer && requests.some((r) => r.status === "paid" || r.status === "active");

  const candidates = offices.slice(0, MAX_BRANCHES);
  const withDriver = Boolean(summary.details?.driver);
  // A request for one office and one car (not "any branch"): when it declines, the same office is not asked again — the customer is pointed at other offices.
  const oneOffice = candidates.length === 1;
  // The reason that office gave, folded into the message (the per-office list below is only for requests that went to several).
  const declineWhy = oneOffice
    ? rejectionReasonText(
        (requests.find((x) => x.ref === ref)?.attempts ?? []).filter((a) => a.result === "rejected" && a.office === candidates[0]).at(-1)?.reason,
        ar,
      )
    : null;

  /** The request is saved and the search starts: the dialog stays on this until there is an outcome. */
  function startSearch(r: string) {
    resetRouting(r); // a new round must not inherit the last round's answer
    setRef(r);
    setAttempt(0);
    setElapsed(0);
    setTrail([]);
    setStep("searching");
  }

  /** Availability is re-checked at the critical steps (journey PR-02 / BR-11): false when none of the listings can be requested any more. */
  const stillAvailable = () => {
    if (!listingIds?.length) return true;
    // A car held for another request over these dates (accepted, paid or on an active contract) can't be requested again.
    const held = heldListingIds(summary.meta?.from ?? "", summary.meta?.to ?? "");
    return listingIds.some((id) => isListingAvailable(id) && !held.has(id));
  };

  /** Starts the dialog: straight out (details on the account) or the form. */
  function begin(c = customer) {
    setErrors({});
    setCodeStep(false);
    setSignInCode(false);
    if (!!c && requests.some((r) => r.status === "paid" || r.status === "active")) {
      setStep("active");
      return;
    }
    if (!stillAvailable()) {
      setStep("changed");
      return;
    }
    // With a driver a name is enough; self-drive needs the full details on the account. Either way the request goes straight out.
    if (c && (withDriver ? c.form?.first : c.type && c.form)) {
      const r = `MK-${Math.floor(100000 + Math.random() * 900000)}`;
      addRequest({
        ref: r,
        listingIds,
        routeOffices: candidates,
        title: summary.title,
        lines: summary.lines,
        ...(summary.details ? { details: summary.details } : {}),
        ...(summary.meta
          ? {
              amount: summary.meta.amount,
              days: summary.meta.days ?? undefined,
              from: summary.meta.from,
              to: summary.meta.to,
            }
          : {}),
        // An account made from a name and mobile has no ID yet: the request carries them to the office.
        ...(c.type ? {} : { contact: { name: officialName(c), mobile: c.mobile } }),
      });
      if (c.type) markCustomerChecked(r, "system"); // the customer inquiry runs now, not when the office asks for it
      startSearch(r);
      return;
    }
    setStep("form");
    // Signed in without full details: what is saved is pre-filled.
    if (c && withDriver) setGuest({ name: "", mobile: `0${c.mobile}` });
    else if (c) {
      setType(c.type ?? "saudi");
      setForm({ ...(c.form ?? {}), phone: `0${c.mobile}` });
    }
  }

  useEffect(() => {
    if (!open) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- a fresh start each time the dialog opens.
    begin();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only on open: later changes must not reset what is being typed.
  }, [open]);

  // The similar cars are held for the customer for 30 minutes from the moment they are shown.
  const HELD_SECONDS = 30 * 60;
  const [heldFrom, setHeldFrom] = useState<number | null>(null);
  const [heldNow, setHeldNow] = useState(() => Date.now());
  const showsSimilar = (step === "none" || step === "changed") && !!similar?.length;
  const ticking = showsSimilar || !!requests.find((r) => r.ref === ref)?.proposal;
  useEffect(() => {
    if (!ticking) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- the hold restarts each time the cars are shown.
      setHeldFrom(null);
      return;
    }
    setHeldFrom(Date.now());
    setHeldNow(Date.now());
    const id = setInterval(() => setHeldNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [ticking]);
  const heldLeft = heldFrom === null ? HELD_SECONDS : Math.max(0, HELD_SECONDS - Math.floor((heldNow - heldFrom) / 1000));

  // A branch can propose another car instead: the clock waits for the customer's answer.
  const proposal = requests.find((r) => r.ref === ref)?.proposal;
  const proposalPending = !!proposal;
  // The alternative the customer has ticked (a lone one is already chosen); reset when a new proposal comes in.
  const [choice, setChoice] = useState<string | null>(null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- a new proposal starts with nothing ticked.
    setChoice(null);
  }, [proposal?.at]);
  const pickedAlt = choice ?? (proposal?.options.length === 1 ? proposal.options[0].listingId : null);

  // While this dialog shows a request's search / outcome it drives that request; otherwise the background routing does.
  useEffect(() => {
    if (!ref || !["searching", "approved", "paid", "none"].includes(step)) return;
    setForegroundRequest(ref, true);
    return () => setForegroundRequest(ref, false);
  }, [ref, step]);

  // The search clock: one second at a time while a branch is being asked.
  useEffect(() => {
    if (step !== "searching" || proposalPending) return;
    const id = setInterval(() => setElapsed((e) => e + 1), 1000);
    return () => clearInterval(id);
  }, [step, proposalPending]);

  // The request reaches a branch: the office that uses the employee portal sees it on its requests screen from this moment.
  useEffect(() => {
    if (step !== "searching") return;
    const office = candidates[attempt];
    if (office && isLiveOffice(office)) askOffice(ref, office);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the branch being asked changes.
  }, [step, attempt]);

  // A branch answers, or its minute runs out: accept → payment; otherwise the next branch, or no outcome yet.
  // The live office answers from its requests screen (through the saved request); the others are simulated.
  useEffect(() => {
    if (step !== "searching") return;
    const office = candidates[attempt];
    const live = isLiveOffice(office);
    const mine = requests.find((r) => r.ref === ref);
    const accepted = live && mine?.status === "approved";
    // The office may have answered in the other language's name, so any answer from the live office counts.
    const rejected = live && !!mine?.answer && isLiveOffice(mine.answer.office);
    const answered = live ? accepted || rejected : elapsed >= respondAfter(attempt, candidates.length);
    const timedOut = elapsed >= ATTEMPT_SECONDS;
    if (proposalPending) return;
    if (!answered && !timedOut) return;
    const ok = live ? accepted : answered && accepts(attempt, candidates.length);
    /* eslint-disable react-hooks/set-state-in-effect -- the search moves on when the branch answers. */
    if (!live && !ok) rejectRequest(ref, office, simulatedRejectionReason(office));
    if (live && !answered) timeoutRequest(ref, office);
    if (ok) {
      if (!live) approveRequest(ref, candidates[attempt]);
      setTrail((t) => [...t, { office: candidates[attempt], ok: true }]);
      setStep("approved");
      return;
    }
    setTrail((t) => [...t, { office: candidates[attempt], ok: false }]);
    if (attempt + 1 < candidates.length) {
      setAttempt(attempt + 1);
      setElapsed(0);
    } else {
      setStep("none");
    }
    /* eslint-enable react-hooks/set-state-in-effect */
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [elapsed, step, requests, proposalPending]);

  if (typeof document === "undefined") return null;

  const set = (k: string, v: string) => {
    setForm((f) => ({ ...f, [k]: v }));
    if (errors[k]) setErrors((e) => ({ ...e, [k]: "" }));
  };
  const fields = customerFields(type);

  /** The customer moves the request on to the next branch without waiting out the current one's minute. */
  function skipBranch() {
    const office = candidates[attempt];
    if (!office || proposalPending) return;
    if (isLiveOffice(office)) timeoutRequest(ref, office);
    else rejectRequest(ref, office, "customer skipped");
    setTrail((t) => [...t, { office, ok: false, skipped: true }]);
    if (attempt + 1 < candidates.length) {
      setAttempt(attempt + 1);
      setElapsed(0);
    } else {
      setStep("none");
    }
  }

  /** Withdraws the request, whichever branch it is with, and closes the dialog. */
  function cancelSearch() {
    cancelRequest(ref);
    onClose();
  }

  /** With a driver, without signing in: the name and mobile are all the customer gives. A code confirms the mobile (the one they
   *  sign in with from then on); a number already confirmed by signing in needs none. */
  function requestCode(ev: React.FormEvent) {
    ev.preventDefault();
    const name = guest.name.trim();
    const mobile = normalizeMobile(guest.mobile);
    const e = {
      guestName: name.length < 2 ? T("Enter your name", "اكتب اسمك", ar) : "",
      guestMobile: mobile ? "" : T("Enter a valid Saudi mobile number, e.g. 05XXXXXXXX", "أدخل رقم جوال سعودي صحيح، مثال: 05XXXXXXXX", ar),
    };
    setErrors(e);
    if (!mobile || e.guestName) return;
    if (!stillAvailable()) {
      setStep("changed");
      return;
    }
    if (customer?.mobile === mobile) createAndSend(mobile);
    else setCodeStep(true);
  }

  /** Makes the account for this mobile (or opens the one it already has, keeping its name) and sends the request from it. */
  function createAndSend(mobile: string) {
    const known = accountFor(mobile) ?? (customer?.mobile === mobile ? customer : null);
    const [first, ...rest] = guest.name.trim().split(/\s+/);
    const account: CustomerSession = {
      ...known,
      mobile,
      form: known?.form?.first ? known.form : { ...known?.form, first, last: rest.join(" ") },
    };
    signIn(account);
    begin(account);
  }

  function review() {
    if (!stillAvailable()) {
      setStep("changed");
      return;
    }
    const e = validateCustomer(type, form, ar, true);
    setErrors(e);
    if (Object.values(e).some(Boolean)) return;
    setStep("review");
  }

  function confirm() {
    if (hasOpenContract) {
      setStep("active");
      return;
    }
    if (!stillAvailable()) {
      setStep("changed");
      return;
    }
    const r = `MK-${Math.floor(100000 + Math.random() * 900000)}`;
    addRequest({
      ref: r,
      listingIds,
      routeOffices: candidates,
      title: summary.title,
      lines: summary.lines,
      ...(summary.details ? { details: summary.details } : {}),
      ...(summary.meta
        ? {
            amount: summary.meta.amount,
            days: summary.meta.days ?? undefined,
            from: summary.meta.from,
            to: summary.meta.to,
          }
        : {}),
    });
    // The account is built from the details entered (or updated, when the customer was already signed in).
    const mobile = customer?.mobile ?? normalizeMobile(form.phone ?? "") ?? "";
    signIn({ mobile, type, form });
    markCustomerChecked(r, "system"); // the customer inquiry runs now, not when the office asks for it
    startSearch(r);
  }

  // The sign-in steps (name and mobile, signing in, the code) look like the sign-in card: they bring their own heading.
  const authStep = step === "form" && (withDriver ? !customer?.form?.first : !customer && !newCustomer);
  const label = (d: { en: string; ar: string }) => T(d.en, d.ar, ar);
  const title =
    step === "changed"
      ? T("Availability has changed", "تغيّر التوافر", ar)
      : step === "active"
        ? T("You already have a contract", "لديك عقد قائم", ar)
        : step === "searching"
        ? proposal
          ? T("The office offered an alternative", "اقترح المكتب بديلاً", ar)
          : ""
        : step === "approved"
          ? approvedOffice
            ? T(`${approvedOffice} approved your request`, `وافق ${approvedOffice} على طلبك`, ar)
            : T("An office approved your request", "وافق مكتب على طلبك", ar)
          : step === "paid"
            ? ""
            : step === "none"
              ? oneOffice
                ? T("The office declined your request", "اعتذر المكتب عن طلبك", ar)
                : T("No office has accepted yet", "لم يوافق أي مكتب بعد", ar)
              : step === "review"
                ? T("Review your request", "مراجعة الطلب", ar)
                : withDriver
                  ? T("Send your request", "أرسل طلبك", ar)
                  : T("Complete your details", "إكمال البيانات", ar);

  // Other offices' cars for the same trip: offered whenever this car can't be had (an office declined, or its availability changed).
  // Each is a card of its own: the car's photo, who has it and how far it is, and the price for the trip.
  const similarBlock =
    similar && similar.length > 0 && (
      <div className="flex w-full flex-col gap-3 text-start">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
          <div className="min-w-0">
            <p className="mk-body m-0 font-medium text-mk-ink-900">{T("Similar cars at other offices", "سيارات مشابهة في مكاتب أخرى", ar)}</p>
            <p className="mk-caption m-0 text-mk-ink-500">{T("Held for you for 30 minutes", "العروض متاحة لك لمدة 30 دقيقة", ar)}</p>
          </div>
          <TimerCapsule fraction={heldLeft / HELD_SECONDS} stage={heldLeft <= 60 ? "last" : heldLeft <= 300 ? "soon" : "calm"} ar={ar}>
            {T(`${Math.floor(heldLeft / 60)}:${String(heldLeft % 60).padStart(2, "0")} left`, `متبقي ${Math.floor(heldLeft / 60)}:${String(heldLeft % 60).padStart(2, "0")}`, ar)}
          </TimerCapsule>
        </div>
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {similar.map((c) => (
            <li key={c.id}>
              {/* Each offer is a bordered card of its own, edge to edge with the heading above; it tints on hover. */}
              <Link href={c.href} onClick={onClose} className="block rounded-lg border border-mk-border no-underline transition-colors duration-base ease-standard hover:bg-mk-ink-50">
                <div className="flex items-center gap-3 p-3">
                  <span className="flex h-16 w-24 shrink-0 items-center justify-center">
                    <Image src={c.img} alt="" width={400} height={200} unoptimized className="max-h-full w-auto max-w-full object-contain" />
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="mk-label block text-mk-ink-900">{c.title}</span>
                    <span className="mk-caption flex flex-wrap items-center gap-x-2 text-mk-ink-600">
                      <span className="font-medium">{c.office}</span>
                      <OfficeRating office={c.officeKey} />
                    </span>
                    <span className="mk-caption flex flex-wrap items-center gap-x-1 text-mk-ink-500">
                      <MapPin size={12} className="shrink-0" aria-hidden="true" />
                      <span>{c.place}</span>
                      {c.km !== null && <span>· {T(`${c.km.toFixed(1)} km`, `${c.km.toFixed(1)} كم`, ar)}</span>}
                    </span>
                  </span>
                  <span className="flex shrink-0 flex-col items-end text-end">
                    <Money size={18} className="mk-h4 font-bold tabular-nums text-mk-ink-900">{c.amount.toLocaleString("en-US")}</Money>
                    <span className="mk-caption text-mk-ink-500">
                      {c.period ?? (c.days === 1 ? T("1 day", "يوم", ar) : c.days === 2 ? T("2 days", "يومان", ar) : T(`${c.days} days`, `${c.days} أيام`, ar))}
                    </span>
                  </span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    );

  // Portaled to <body>: the buttons that open it sit in a sticky sidebar, which is its own stacking context.
  return createPortal(
    <Modal
      open={open}
      // The dialog stays until the search has an outcome: it can't be dismissed while a branch is being asked.
      onClose={step === "searching" ? () => {} : onClose}
      variant="centered"
      // As wide as what it shows: a short message is a narrow dialog, the waiting screen (with the request's summary) a middle one, and the form or a
      // list of similar cars the wide one.
      size={
        step === "paid" || step === "active" || (step === "changed" && !similar?.length)
          ? "sm"
          : step === "searching" || (step === "none" && !similar?.length) || authStep
            ? "md"
            : "2xl"
      }
      className={`transition-[max-width] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${authStep ? "!max-w-[440px] !border-0" : ""}`}
      // On the code step "change number" takes the close button's place, as on the sign-in card.
      hideClose={authStep && (codeStep || signInCode)}
      title={title && step !== "paid" && !authStep ? title : undefined}
    >
      {/* Keyed by the step, so each one eases in (fades and rises a few pixels) instead of snapping in when the request moves on. */}
      <div key={step} dir={ar ? "rtl" : "ltr"} className="flex flex-col gap-4 animate-[mk-fade-up_360ms_cubic-bezier(0.22,1,0.36,1)_both] motion-reduce:animate-none">

        {step === "form" && (
          <>
            {/* With a driver: a name and a mobile number send the request and make the account. */}
            {withDriver && !customer?.form?.first && !signingIn && !codeStep && (
              <AuthSheet>
                <div className="flex flex-col gap-5">
                  <AuthHeading title={T("Send your request", "أرسل طلبك", ar)}>
                    {T("Enter your name and mobile number and we'll send you a verification code on WhatsApp.", "أدخل اسمك ورقم جوالك وسنرسل لك رمز التحقق عبر واتساب.", ar)}
                  </AuthHeading>
                  <form onSubmit={requestCode} noValidate className="flex flex-col gap-4">
                    <Input
                      label={T("Name", "الاسم", ar)}
                      variant="muted"
                      autoComplete="name"
                      value={guest.name}
                      error={errors.guestName || undefined}
                      onChange={(e) => {
                        setGuest((g) => ({ ...g, name: e.target.value }));
                        setErrors((x) => ({ ...x, guestName: "" }));
                      }}
                      autoFocus
                    />
                    <Input
                      label={T("Mobile number", "رقم الجوال", ar)}
                      variant="muted"
                      type="tel"
                      inputMode="numeric"
                      autoComplete="tel"
                      placeholder="05XXXXXXXX"
                      dir="ltr"
                      className="text-start font-mono"
                      icon={<WhatsAppIcon size={16} />}
                      value={guest.mobile}
                      error={errors.guestMobile || undefined}
                      onChange={(e) => {
                        setGuest((g) => ({ ...g, mobile: e.target.value }));
                        setErrors((x) => ({ ...x, guestMobile: "" }));
                      }}
                    />
                    <Button type="submit" size="lg" className="mt-1 w-full">
                      {customer ? T("Send request", "إرسال الطلب", ar) : T("Send code", "أرسل الرمز", ar)}
                    </Button>
                  </form>
                  <AuthNote ar={ar} />
                  {!customer && <AuthSwitch question={T("Have an account?", "عندك حساب؟", ar)} action={T("Sign in", "سجّل دخولك", ar)} onClick={() => setSigningIn(true)} />}
                </div>
              </AuthSheet>
            )}
            {withDriver && !customer?.form?.first && !signingIn && codeStep && normalizeMobile(guest.mobile) && (
              <AuthSheet backRow>
                <CodeStep
                  ar={ar}
                  mobile={normalizeMobile(guest.mobile)!}
                  onChangeNumber={() => setCodeStep(false)}
                  submitLabel={T("Confirm and send request", "تأكيد وإرسال الطلب", ar)}
                  onVerified={() => createAndSend(normalizeMobile(guest.mobile)!)}
                  onHelp={() => setHelp(true)}
                />
                <LostPhoneHelpModal open={help} onClose={() => setHelp(false)} ar={ar} />
              </AuthSheet>
            )}
            {!customer && (withDriver ? signingIn : !newCustomer) && (
              <InlineSignIn
                ar={ar}
                onCodeStep={setSignInCode}
                newLabel={withDriver ? T("Send with your name and mobile", "أرسل باسمك وجوالك", ar) : undefined}
                onNew={() => (withDriver ? setSigningIn(false) : setNewCustomer(true))}
                onSignedIn={(c) => {
                  const account = { ...accountFor(c.mobile), ...c };
                  signIn(account);
                  begin(account);
                }}
              />
            )}
          {!withDriver && (customer || newCustomer) && (<>
            <CustomerDataFields
              type={type}
              onTypeChange={(k) => {
                setType(k);
                setErrors({});
              }}
              form={form}
              onChange={set}
              errors={errors}
              showPhone
              ar={ar}
            />
            <p className="mk-caption text-mk-ink-500">
              {T(
                "Date of birth can be entered in the Gregorian calendar. The customer must be 18 or older, with a valid ID or passport and driving licence.",
                "يمكن إدخال تاريخ الميلاد بالتقويم الميلادي. يجب ألا يقل العمر عن 18 عاماً مع هوية أو جواز ورخصة قيادة سارية.",
                ar,
              )}
            </p>

            {/* Pinned to the bottom of the dialog so it stays in reach while the long form scrolls. */}
            <ModalFooter className="flex-col !gap-0">
              <Button size="lg" className="w-full" onClick={review}>
                {T("Review request", "مراجعة الطلب", ar)}
              </Button>
              {/* A new customer who changes their mind goes back to signing in — in the pinned bar, always in thumb's reach. */}
              {!customer && (
                <p className="mk-body-sm mb-2 mt-3 text-center text-mk-ink-600">
                  {T("Already have an account?", "عندك حساب؟", ar)}{" "}
                  <button
                    type="button"
                    className="inline-flex min-h-11 cursor-pointer items-center border-0 bg-transparent px-1 text-mk-blue-500 hover:underline"
                    onClick={() => setNewCustomer(false)}
                  >
                    {T("Sign in", "سجّل دخولك", ar)}
                  </button>
                </p>
              )}
            </ModalFooter>
          </>)}
          </>
        )}

        {step === "review" && (
          <>
            <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
              {[
                {
                  k: "type",
                  l: T("ID Type", "نوع الهوية", ar),
                  v: T(TYPE_LABEL[type].en, TYPE_LABEL[type].ar, ar),
                },
                {
                  k: "phone",
                  l: T("Mobile number", "رقم الجوال", ar),
                  v: form.phone ?? "",
                },
                ...fields.map((d) => ({
                  k: d.key,
                  l: label(d),
                  v: form[d.key] ?? "",
                })),
                ...(form.email
                  ? [
                      {
                        k: "email",
                        l: T("Email", "البريد الإلكتروني", ar),
                        v: form.email,
                      },
                    ]
                  : []),
              ].map((r) => (
                <div key={r.k}>
                  <dt className="mk-caption text-mk-ink-500">{r.l}</dt>
                  <dd
                    className="mk-body-sm font-medium text-mk-ink-900"
                    dir="auto"
                  >
                    {r.v}
                  </dd>
                </div>
              ))}
            </dl>
            {form[LICENSE_PHOTO_KEY] && (
              <div>
                <p className="mk-caption mb-1 text-mk-ink-500">
                  {T("Driving licence photo", "صورة رخصة القيادة", ar)}
                </p>
                {/* eslint-disable-next-line @next/next/no-img-element -- a data URL held in the browser */}
                <img
                  src={form[LICENSE_PHOTO_KEY]}
                  alt={T("Driving licence", "رخصة القيادة", ar)}
                  className="h-24 w-auto rounded-sm object-cover"
                />
              </div>
            )}
            <p className="mk-caption text-mk-ink-500">
              {T(
                "Sending a request doesn't confirm the booking. You pay within 20 minutes of an office accepting.",
                "إرسال الطلب لا يعني تأكيد الحجز. تدفع خلال 20 دقيقة من قبول المكتب.",
                ar,
              )}
            </p>
            <ModalFooter className="flex-col-reverse !gap-2 sm:flex-row sm:justify-between">
              <Button variant="outline" onClick={() => setStep("form")}>
                <Pencil size={15} aria-hidden="true" />
                {T("Edit details", "تعديل البيانات", ar)}
              </Button>
              <Button size="lg" onClick={confirm}>
                {T("Confirm and send request", "تأكيد وإرسال الطلب", ar)}
              </Button>
            </ModalFooter>
          </>
        )}

        {step === "searching" && proposal && (
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-3 rounded-lg bg-mk-blue-50 px-4 py-3 text-start">
              <Compass size={20} className="shrink-0 text-mk-blue-600" aria-hidden="true" />
              <p className="mk-body-sm m-0 text-mk-ink-700">
                {T(
                  `${proposal.office} can't provide ${proposal.fromTitle}. It approved renting you ${proposal.options.length > 1 ? "any of these" : "this one"} instead.`,
                  `لا يتوفر لدى ${proposal.office} ${proposal.fromTitle}. وافق المكتب على تأجيرك ${proposal.options.length > 1 ? "أيّاً من هذه المركبات" : "هذه المركبة"} بدلاً منها.`,
                  ar,
                )}
              </p>
            </div>
            {(() => {
              // The customer has a couple of minutes to answer; after that the offer lapses and the request moves on.
              const left = Math.max(0, PROPOSAL_SECONDS - Math.floor((heldNow - new Date(proposal.at).getTime()) / 1000));
              return (
                <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                  <p className="mk-caption m-0 text-mk-ink-500">{T("Pick one before the time runs out", "اختر واحدة قبل انتهاء الوقت", ar)}</p>
                  <TimerCapsule fraction={left / PROPOSAL_SECONDS} stage={left <= 15 ? "last" : left <= 45 ? "soon" : "calm"} ar={ar}>
                    {T(`${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")} left`, `متبقي ${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`, ar)}
                  </TimerCapsule>
                </div>
              );
            })()}
            <ul className="m-0 flex list-none flex-col gap-2 p-0" role="radiogroup">
              {proposal.options.map((o) => {
                const car = CARS.find((c) => c.id === o.listingId);
                const on = pickedAlt === o.listingId;
                return (
                  <li key={o.listingId}>
                    <label
                      className={`flex cursor-pointer items-center gap-3 rounded-lg border p-3 transition-colors duration-base ease-standard ${
                        on ? "border-mk-blue-500 bg-mk-blue-50" : "border-mk-border hover:bg-mk-ink-50"
                      }`}
                    >
                      <input type="radio" name="alternative" className="sr-only" checked={on} onChange={() => setChoice(o.listingId)} />
                      <span className="flex h-12 w-20 shrink-0 items-center justify-center">
                        {car && <Image src={car.img} alt="" width={160} height={96} unoptimized className="max-h-full w-auto max-w-full object-contain" />}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="mk-label truncate text-mk-ink-900">{o.title}</p>
                        <p className="mk-caption text-mk-ink-500">
                          {car ? `${T(CATEGORY_LABEL[car.category].en, CATEGORY_LABEL[car.category].ar, ar)} · ${car.seats} ${T("seats", "مقاعد", ar)}` : T("incl. 15% VAT", "شامل ضريبة القيمة المضافة 15٪", ar)}
                        </p>
                      </div>
                      <div className="shrink-0 text-end">
                        <Money size={18} className="mk-h4 font-bold tabular-nums text-mk-ink-900">{o.amount.toLocaleString("en-US")}</Money>
                        <p className="mk-caption text-mk-ink-500">
                          {typeof proposal.fromAmount === "number" && proposal.fromAmount !== o.amount
                            ? `${T("was", "كان", ar)} ${proposal.fromAmount.toLocaleString("en-US")}`
                            : T("incl. 15% VAT", "شامل ضريبة القيمة المضافة 15٪", ar)}
                        </p>
                      </div>
                    </label>
                  </li>
                );
              })}
            </ul>
            {/* One choice, then confirm; the other way out sits under it. Pinned to the bottom of the dialog. */}
            <ModalFooter className="flex-col !gap-2">
              <Button size="lg" className="w-full justify-center" disabled={!pickedAlt} onClick={() => pickedAlt && acceptProposal(ref, pickedAlt)}>
                {T("Choose", "اختيار", ar)}
              </Button>
              <Button variant="outline" size="lg" className="w-full justify-center" onClick={() => declineProposal(ref)}>
                {T("None — try another office", "لا أريد أياً منها — جرّب مكتباً آخر", ar)}
              </Button>
            </ModalFooter>
          </div>
        )}

        {step === "searching" && !proposal && (
          <div className="flex flex-col gap-6">
            <div className="flex flex-col items-center gap-4 text-center">
              <RequestInFlight ar={ar} />
              {/* The title and the time to answer are one unit (4px apart), the picture and the unit 16px. */}
              <div className="flex flex-col items-center gap-1">
              <p className="mk-card-title text-mk-ink-900">
                {T(
                  `Asking ${candidates[attempt]}…`,
                  `نعرض طلبك على ${candidates[attempt]}…`,
                  ar,
                )}
              </p>
              <p className="mk-body-sm text-mk-ink-600">
                {candidates.length > 1 && `${T(`Office ${attempt + 1} of ${candidates.length}`, `المكتب ${attempt + 1} من ${candidates.length}`, ar)} · `}
                {T(
                  `up to ${Math.max(0, ATTEMPT_SECONDS - elapsed)}s to answer`,
                  `مهلة الرد ${Math.max(0, ATTEMPT_SECONDS - elapsed)} ثانية`,
                  ar,
                )}
              </p>
              </div>
            </div>
            {/* What is being asked for, as on the payment screen: the car's name and the trip (two stops and its length). The specs and the price are not here: the specs were chosen before sending, the price is on the payment screen. */}
            {(() => {
              const sent = requests.find((x) => x.ref === ref);
              return sent ? (
                <div className="w-full text-start">
                  <RequestSummary request={sent} ar={ar} showPrice={false} showFacts={false} />
                </div>
              ) : null;
            })()}
            {candidates.length > 1 && (
            <ol className="flex flex-col gap-2">
              {candidates.map((o, i) => {
                const r = trail[i];
                // Why this branch declined, as the office entered it (none when it simply ran out of time).
                const why =
                  r && !r.ok
                    ? rejectionReasonText(
                        (requests.find((x) => x.ref === ref)?.attempts ?? [])
                          .filter((a) => a.result === "rejected" && a.office === o)
                          .at(-1)?.reason,
                        ar,
                      )
                    : null;
                return (
                  <li
                    key={o + i}
                    className="mk-body-sm flex items-center gap-2 rounded-md bg-mk-ink-50 px-3 py-2"
                  >
                    {r ? (
                      r.ok ? (
                        <CheckCircle2
                          size={15}
                          className="text-mk-success"
                          aria-hidden="true"
                        />
                      ) : (
                        <XCircle
                          size={15}
                          className="text-mk-danger"
                          aria-hidden="true"
                        />
                      )
                    ) : i === attempt ? (
                      <WaitGlass size={16} />
                    ) : (
                      <Clock
                        size={15}
                        className="text-mk-ink-400"
                        aria-hidden="true"
                      />
                    )}
                    <span
                      className={
                        i > attempt ? "text-mk-ink-500" : "text-mk-ink-900"
                      }
                    >
                      {o}
                    </span>
                    <span className="mk-caption ms-auto text-mk-ink-500">
                      {r
                        ? r.ok
                          ? T("Accepted", "وافق", ar)
                          : r.skipped
                          ? T("Skipped", "تم التخطي", ar)
                          : (why ?? T("Didn't accept", "لم يوافق", ar))
                        : i === attempt
                          ? T("Asking now", "جارٍ العرض", ar)
                          : T("Next", "التالي", ar)}
                    </span>
                  </li>
                );
              })}
            </ol>
            )}
            {/* The customer is not locked into the search: move on to the next branch, or withdraw the request. */}
            <ModalFooter className="flex-col !gap-2">
              {attempt + 1 < candidates.length && !proposalPending && (
                <Button variant="outline" size="md" className="w-full" onClick={skipBranch}>
                  {T("Skip to the next office", "تخطي إلى المكتب التالي", ar)}
                </Button>
              )}
              <Button variant="outline" size="md" className="w-full" onClick={cancelSearch}>
                {T("Cancel request", "إلغاء الطلب", ar)}
              </Button>
            </ModalFooter>
          </div>
        )}

        {step === "approved" &&
          (() => {
            const req = requests.find((x) => x.ref === ref);
            return req ? (
              <div className="flex flex-col gap-4">
                {req.alternative && (
                  <div className="flex items-start gap-3 rounded-md bg-mk-blue-50 px-4 py-3 text-mk-blue-700">
                    <Car size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
                    <div className="flex flex-col gap-1">
                      <p className="mk-label">
                        {T(
                          `Your car was replaced with ${req.title}`,
                          `تم استبدال مركبتك بـ ${req.title}`,
                          ar,
                        )}
                      </p>
                      <p className="mk-caption">
                        {T(
                          `Instead of ${req.alternative.fromTitle}`,
                          `بدلاً من ${req.alternative.fromTitle}`,
                          ar,
                        )}
                        {typeof req.alternative.fromAmount === "number" &&
                          typeof req.amount === "number" &&
                          req.alternative.fromAmount !== req.amount &&
                          ` · ${T("total", "الإجمالي", ar)} ${req.amount.toLocaleString("en-US")} ${T("SAR", "ر.س", ar)} (${T("was", "كان", ar)} ${req.alternative.fromAmount.toLocaleString("en-US")})`}
                      </p>
                    </div>
                  </div>
                )}
                <PaymentPanel
                  request={req}
                  ar={ar}
                  onPaid={() => setStep("paid")}
                  onCancel={cancelSearch}
                />
              </div>
            ) : null;
          })()}

        {step === "paid" && (
          <PaidNotice ar={ar} onClose={onClose} />
        )}

        {step === "active" && (
          <div className="flex flex-col items-center gap-4 py-2 text-center sm:py-4">
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-mk-warning-100 text-mk-warning-700">
              <AlertTriangle size={28} aria-hidden="true" />
            </span>
            <p className="mk-card-title text-mk-ink-900">{T("One contract at a time", "عقد واحد في كل مرة", ar)}</p>
            <p className="mk-body-sm -mt-2 max-w-md text-balance text-mk-ink-600">
              {T(
                "You already have an open contract. You can request another car once it ends.",
                "لديك عقد قائم، ويمكنك طلب سيارة أخرى بعد انتهائه.",
                ar,
              )}
            </p>
            {/* Side by side on every screen, the same height and the same width. */}
            <ModalFooter className="grid grid-cols-2">
              <Button variant="outline" size="lg" className="w-full !px-4" onClick={onClose}>
                {T("Close", "إغلاق", ar)}
              </Button>
              <Link href="/b2c/account?tab=contracts" onClick={onClose} className="block no-underline">
                <Button size="lg" className="w-full !px-4">{T("View my contract", "عرض عقدي", ar)}</Button>
              </Link>
            </ModalFooter>
          </div>
        )}

        {step === "changed" && (
          <div className="flex flex-col items-center gap-4 py-2 text-center sm:py-4">
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-mk-warning-100 text-mk-warning-700">
              <AlertTriangle size={28} aria-hidden="true" />
            </span>
            <p className="mk-card-title text-mk-ink-900">
              {T("This car is no longer available", "لم تعد هذه السيارة متاحة", ar)}
            </p>
            <p className="mk-body-sm -mt-2 max-w-md text-mk-ink-600">
              {T(
                "Its availability changed while you were booking. Nothing was sent or charged — your details are kept, so you can pick another car or office.",
                "تغيّر توافرها أثناء الحجز. لم يُرسل أي طلب ولم يُخصم أي مبلغ، وبياناتك محفوظة لتختار سيارة أو مكتباً آخر.",
                ar,
              )}
            </p>
            {similar && similar.length > 0 && <hr className="m-0 w-full border-0 border-t border-mk-ink-200" />}
            {similarBlock}
            {/* Side by side on every screen: on a phone each takes half the row, from sm up they hug their text. */}
            <ModalFooter className="flex-row justify-center">
              <Button variant="outline" className="flex-1 sm:min-w-28 sm:flex-none" onClick={onClose}>
                {T("Close", "إغلاق", ar)}
              </Button>
              <Link href="/b2c/search" onClick={onClose} className="flex-1 no-underline">
                <Button size="lg" className="w-full">{T("Back to results", "العودة إلى النتائج", ar)}</Button>
              </Link>
            </ModalFooter>
          </div>
        )}

        {step === "none" && (
          <div className="flex flex-col gap-4">
            {/* Not an error: the request has an answer and the way on is below — a compact notice, not a hero block. */}
            <div className="flex items-center gap-3 rounded-lg bg-mk-blue-50 px-4 py-3 text-start">
              <Compass size={20} className="shrink-0 text-mk-blue-600" aria-hidden="true" />
              <p className="mk-body-sm m-0 text-mk-ink-700">
                {oneOffice
                  ? T(
                      `${candidates[0]} can't take this car${declineWhy ? `: ${declineWhy}` : ""}. Pick a similar one below, or cancel the request.`,
                      `اعتذر ${candidates[0]} عن هذه السيارة${declineWhy ? `: ${declineWhy}` : ""}. اختر سيارة مشابهة أدناه أو ألغِ الطلب.`,
                      ar,
                    )
                  : T(
                      "None of the offices could take your request right now. You can search other offices again, or cancel the request.",
                      "لم يتمكن أي مكتب من قبول طلبك الآن. يمكنك البحث عن مكاتب أخرى مجدداً أو إلغاء الطلب.",
                      ar,
                    )}
              </p>
            </div>
            {!oneOffice && trail.length > 0 && (
              <ul className="flex w-full flex-col gap-2 text-start">
                {trail.map((r, i) => {
                  const why = r.skipped
                    ? null
                    : rejectionReasonText(
                        (requests.find((x) => x.ref === ref)?.attempts ?? [])
                          .filter((a) => a.result === "rejected" && a.office === r.office)
                          .at(-1)?.reason,
                        ar,
                      );
                  return (
                    <li key={r.office + i} className="mk-body-sm flex items-center gap-2 rounded-md bg-mk-ink-50 px-3 py-2">
                      <XCircle size={15} className="shrink-0 text-mk-danger" aria-hidden="true" />
                      <span className="text-mk-ink-900">{r.office}</span>
                      <span className="mk-caption ms-auto text-mk-ink-500">
                        {r.skipped ? T("Skipped", "تم التخطي", ar) : (why ?? T("Didn't accept", "لم يوافق", ar))}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
            {similarBlock}
            {/* Full-width blocks, one under the other, on a phone; side by side, hugging their text, from sm up. */}
            <ModalFooter className="flex-row items-stretch">
              {oneOffice ? (
                // Asking the same office again would only get the same answer: go to the results to pick another car or office.
                <Link href="/b2c/search" onClick={onClose} className="block flex-1 no-underline">
                  <Button size="lg" className="w-full">{T("Search other offices", "البحث عن مكاتب أخرى", ar)}</Button>
                </Link>
              ) : (
                <Button size="lg" className="flex-1" onClick={() => startSearch(ref)}>{T("Search other offices", "البحث عن مكاتب أخرى", ar)}</Button>
              )}
              <Button variant="outline" size="lg" className="flex-1" onClick={cancelSearch}>
                {T("Cancel request", "إلغاء الطلب", ar)}
              </Button>
            </ModalFooter>
          </div>
        )}
      </div>
    </Modal>,
    document.body,
  );
}

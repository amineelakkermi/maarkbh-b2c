"use client";

import { useEffect, useSyncExternalStore } from "react";
import { CARS, OFFICES, carPlate } from "@/lib/b2c/data";
import { pushHandoverNotification } from "@/lib/handover";
import { seedReview } from "@/lib/b2c/reviews";
import type { ChauffeurTrip } from "@/lib/b2c/chauffeur-trip";

// The booking requests this browser's customer has sent (until requests are stored on a server): what "my requests" on the
// profile lists. Newest first.

/** The life of a request: a branch decides → the customer pays (within the payment window) → the branch hands the car over →
 *  the rental contract is active. */
export type RequestStatus =
  "processing" | "approved" | "paid" | "active" | "completed" | "cancelled" | "expired";

/** What the payment screen shows besides the title and the total: the car's facts, the trip times, and what was chosen on the way
 *  (priced extras, an offer discount, delivery / collection and other choices without a price). Amounts are before VAT, SAR. */
export type RequestDetails = {
  /** Category and seats; the transmission, colour and condition are their own lines. */
  facts?: string[];
  transmission?: string;
  color?: string;
  /** The car's condition as the branch records it (e.g. "Excellent"). */
  condition?: string;
  pickupTime?: string;
  dropoffTime?: string;
  /** Where the car is picked up and where it is returned (a branch with its address, or the customer's own spot): shown as the two stops of the trip. */
  pickupPlace?: { name: string; address?: string };
  dropoffPlace?: { name: string; address?: string };
  /** The car's rent before VAT at its list price, and the offer discount taken off it (both before VAT). */
  rent?: number;
  discount?: number;
  /** The car is rented with a driver: the office's daily fee (SAR, VAT included), the days, the amount before VAT (also listed in `items`),
   *  and the trip itself (hours or destinations). */
  driver?: { perDay: number; days: number; amount: number; trip?: ChauffeurTrip };
  /** The plate and model year of the car asked for (an office holds several cars of a model). */
  plate?: { en: string; ar: string };
  year?: number;
  /** Priced extras the customer ticked. */
  items?: { label: string; amount: number }[];
  /** Choices without a price (e.g. "Delivery to your address"). */
  notes?: string[];
};

export type SentRequest = {
  /** The reference number given when the request was sent. */
  ref: string;
  title: string;
  lines: string[];
  details?: RequestDetails;
  /** Sent without signing in: the name and mobile (9 digits) the customer typed. */
  contact?: { name: string; mobile: string };
  /** ISO timestamp. */
  at: string;
  status: RequestStatus;
  /** Total to pay, SAR (VAT included). */
  amount?: number;
  days?: number;
  from?: string;
  to?: string;
  /** Set when a branch approves: the customer pays before this (ISO). */
  approvedAt?: string;
  payBy?: string;
  paidAt?: string;
  method?: string;
  /** Set when the car is handed over and the contract goes active. */
  contractId?: string;
  activatedAt?: string;
  /** The branch that approved it. */
  office?: string;
  /** The listing (one car at one branch) that was accepted: what the office issues the contract for. */
  listingId?: string;
  /** A different car the branch proposed while the request is with it: waits for the customer's yes or no. */
  proposal?: { options: { listingId: string; title: string; amount: number }[]; office: string; at: string; fromTitle: string; fromAmount?: number };
  /** Set when the branch offered a different car than the one requested: what was asked for, so the customer sees what changed. */
  alternative?: { fromTitle: string; fromAmount?: number };
  /** The office checked the customer against the shared network before deciding (required before it can accept). */
  customerChecked?: { at: string };
  /** The marketplace listings the request is for (one for a specific branch, several for "any branch"). */
  listingIds?: string[];
  /** The branches the request is offered to, nearest first, one at a time: kept so it keeps moving on its own when the customer
   *  has left the dialog (or started another request). */
  routeOffices?: string[];
  /** The branch the request is with right now, and since when (it has {@link ROUTING_SECONDS} to answer). */
  asked?: { office: string; at: string };
  /** The last answer given by the branch that was asked, so the customer's dialog can move on. */
  answer?: { office: string; result: "rejected"; reason: string };
  /** Payment tries on an approved request: a failed one leaves the request open for another try inside the payment window. */
  payAttempts?: { at: string; method: string; result: "failed" | "paid"; reason?: string }[];
  /** Extension requests on the active contract (journey BR-08: the only operation allowed while a contract is active). */
  extensions?: ExtensionRequest[];
  /** Set when the car was returned and the office closed the contract financially (journey PR-12 → PR-14: the trip is saved). */
  completedAt?: string;
  /** What the settlement added to the contract: late-return fee and extra kilometres, SAR. */
  settlement?: { lateFee: number; extraKm: number };
  /** Set when the customer cancelled a paid contract before the handover: it stays on the profile as a cancelled contract. */
  cancelledAfterPayment?: boolean;
  /** Refund for the full days left when the car came back before the return date, SAR (already part of {@link SentRequest.refund}). */
  earlyReturnRefund?: number;
  /** Why the customer cancelled the paid contract (a {@link CANCEL_REASONS} key). */
  cancelReason?: string;
  /** Money to return to the customer: what was paid online above the issued contract's total (e.g. after a discount). */
  refund?: { amount: number; status: "pending" };
  /** The request's trail: who did what, when (journey BR-12 — important decisions and changes are audited). */
  audit?: AuditEntry[];
  /** Every branch the request went to: who accepted, who rejected (with the reason, kept internally) and who ran out of time. */
  attempts?: { office: string; result: "accepted" | "rejected" | "timeout"; reason?: string; at: string; askedAt?: string }[];
};

export type AuditEntry = {
  at: string;
  by: "customer" | "office" | "system";
  event:
    | "request_sent" | "routed" | "rejected" | "timeout" | "accepted" | "payment_failed" | "paid"
    | "customer_checked" | "late_return" | "trip_completed" | "contract_issued" | "cancelled" | "extension_requested" | "extension_approved" | "extension_declined" | "refund_due" | "alternative_offered" | "alternative_accepted" | "alternative_declined";
  detail?: string;
};

const entry = (by: AuditEntry["by"], event: AuditEntry["event"], detail?: string): AuditEntry => ({
  at: new Date().toISOString(),
  by,
  event,
  ...(detail ? { detail } : {}),
});
const logged = (r: SentRequest, ...e: AuditEntry[]) => [...(r.audit ?? []), ...e];

export type ExtensionRequest = {
  id: string;
  /** The new return date (YYYY-MM-DD). */
  newTo: string;
  extraDays: number;
  /** Extra rent for those days, SAR (VAT included). */
  amount: number;
  at: string;
  status: "pending" | "approved" | "declined";
  /** Why the office declined (shown to the customer). */
  reason?: string;
  decidedAt?: string;
};

const dayMs = 86_400_000;
/** Whole days from one YYYY-MM-DD to another. */
export const daysBetween = (from: string, to: string) =>
  Math.round((new Date(`${to}T00:00:00Z`).getTime() - new Date(`${from}T00:00:00Z`).getTime()) / dayMs);

/** Seconds each branch has to answer before the request moves on (journey BR-02). */
export const ROUTING_SECONDS = 60;
/** How long the customer has to answer an alternative the office offered; when it runs out the offer lapses and the request moves on. */
export const PROPOSAL_SECONDS = 120;

/** The office that uses the employee portal: its branch answers requests for real. Every other office is simulated. */
export const LIVE_OFFICE = { en: OFFICES.falcon.en, ar: OFFICES.falcon.ar };
export const isLiveOffice = (name: string) => name === LIVE_OFFICE.en || name === LIVE_OFFICE.ar;

/** Minutes the customer has to pay once a branch approves (also the car's hold). */
export const PAYMENT_WINDOW_MIN = 20;

/** An approved request whose payment window has passed counts as expired. */
export function requestStatus(r: SentRequest, now = Date.now()): RequestStatus {
  return r.status === "approved" && r.payBy && new Date(r.payBy).getTime() < now
    ? "expired"
    : r.status;
}

/** Still moving towards a contract — one such request at a time. */
export const isOpenRequest = (r: SentRequest) =>
  ["processing", "approved", "paid"].includes(requestStatus(r));

const KEY = "mk-b2c-requests";
const EVENT = "mk-b2c-requests-change";
const EMPTY: SentRequest[] = [];

let cachedRaw: string | null | undefined;
let cachedValue: SentRequest[] = EMPTY;

function read(): SentRequest[] {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw === cachedRaw) return cachedValue;
    cachedRaw = raw;
    cachedValue = raw ? (JSON.parse(raw) as SentRequest[]) : EMPTY;
    return cachedValue;
  } catch {
    return EMPTY;
  }
}

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

function write(next: SentRequest[]) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* private mode: not persisted */
  }
  window.dispatchEvent(new Event(EVENT));
}

function update(ref: string, fn: (r: SentRequest) => SentRequest) {
  write(read().map((r) => (r.ref === ref ? fn(r) : r)));
}

export function addRequest(r: Omit<SentRequest, "at" | "status">) {
  const created: SentRequest = {
    ...r,
    at: new Date().toISOString(),
    status: "processing",
    audit: [entry("customer", "request_sent", r.title)],
  };
  write([created, ...read()].slice(0, 50));
}

const withAttempt = (r: SentRequest, office: string, result: "accepted" | "rejected" | "timeout", reason?: string) => ({
  office,
  result,
  ...(reason ? { reason } : {}),
  at: new Date().toISOString(),
  // When the branch was asked: the response time is the answer's time minus this.
  ...(r.asked ? { askedAt: r.asked.at } : {}),
});

/** The request reaches a branch: its minute starts. */
export function askOffice(ref: string, office: string) {
  // A car the office set to accept automatically needs no receptionist: the request is accepted the moment it reaches the office.
  if (isLiveOffice(office)) {
    const pending = read().find((x) => x.ref === ref && x.status === "processing");
    const auto = pending?.listingIds?.map((id) => CARS.find((c) => c.id === id)).find((c) => c?.autoAccept && isLiveOffice(OFFICES[c.office].en));
    if (pending && auto) {
      approveRequest(ref, office, auto.id, true);
      return;
    }
  }
  // The office finds out through its bell as well as the requests screen (journey PR-05: an internal notice for a new request).
  if (isLiveOffice(office) && read().find((x) => x.ref === ref && x.status === "processing")) {
    try {
      pushHandoverNotification("platform_request", ref);
    } catch {
      /* the notification is a convenience — the request is routed regardless */
    }
  }
  update(ref, (r) =>
    r.status === "processing"
      ? { ...r, asked: { office, at: new Date().toISOString() }, answer: undefined, audit: logged(r, entry("system", "routed", office)) }
      : r,
  );
}

/** The customer was looked up in the shared network: recorded on the request and in its audit trail. The system does it the moment the
 *  request is sent, so the office does not have to ask for it before deciding; the office can still open the details itself. */
export function markCustomerChecked(ref: string, by: "office" | "system" = "office") {
  update(ref, (r) =>
    r.customerChecked
      ? r
      : { ...r, customerChecked: { at: new Date().toISOString() }, audit: logged(r, entry(by, "customer_checked")) },
  );
}

/** A new search round for the request: forgets which branch was being asked and the last answer (the attempts stay on record). */
export function resetRouting(ref: string) {
  update(ref, (r) => ({ ...r, asked: undefined, answer: undefined }));
}

/** Why an office turns a request down: picked by the office, and shown to the customer with the branch's name. */
export const REJECTION_REASONS: { key: string; en: string; ar: string }[] = [
  { key: "unavailable", en: "The vehicle is no longer available", ar: "المركبة لم تعد متاحة" },
  { key: "category", en: "The vehicle / category is not available for this period", ar: "المركبة أو الفئة غير متاحة في هذه الفترة" },
  { key: "eligibility", en: "The customer's eligibility or risk data", ar: "بيانات أهلية العميل أو المخاطر" },
  { key: "other", en: "Other", ar: "سبب آخر" },
];

/** Until real branches answer, a simulated branch that declines gives one of the stock reasons (the same one for the same branch). */
export function simulatedRejectionReason(office: string) {
  let h = 0;
  for (const ch of office) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return REJECTION_REASONS[h % 3].key;
}

/** A stored rejection reason as text for the customer; null when none was given. */
export function rejectionReasonText(reason: string | undefined, ar: boolean): string | null {
  if (!reason || reason === "—") return null;
  const known = REJECTION_REASONS.find((x) => x.key === reason);
  if (known) return ar ? known.ar : known.en;
  if (reason === "customer skipped") return ar ? "تخطّيتَ هذا المكتب" : "You skipped this office";
  if (reason === "customer declined the alternatives") return ar ? "رفضتَ المركبات البديلة المقترحة" : "You declined the suggested alternatives";
  return reason;
}

/** The branch refuses, with a reason (the customer sees it). The request moves on to the next branch. */
export function rejectRequest(ref: string, office: string, reason: string) {
  update(ref, (r) =>
    r.status === "processing"
      ? {
          ...r,
          asked: undefined,
          answer: { office, result: "rejected", reason },
          attempts: [...(r.attempts ?? []), withAttempt(r, office, "rejected", reason)],
          audit: logged(r, entry("office", "rejected", `${office} — ${reason}`)),
        }
      : r,
  );
}

/** The branch's minute ran out with no reply — recorded as a timeout, not as a refusal. */
export function timeoutRequest(ref: string, office: string) {
  update(ref, (r) =>
    // Only while that branch is the one being asked — so the customer's dialog and the office screen can both notice the
    // timeout without recording it twice.
    r.status === "processing" && r.asked?.office === office
      ? {
          ...r,
          asked: undefined,
          attempts: [...(r.attempts ?? []), withAttempt(r, office, "timeout")],
          audit: logged(r, entry("system", "timeout", office)),
        }
      : r,
  );
}

/** A branch accepts the request: the payment window starts. */
export function approveRequest(ref: string, office?: string, listingId?: string, auto = false) {
  update(ref, (r) =>
    r.status === "processing"
      ? {
          ...r,
          status: "approved",
          listingId,
          details: detailsForCar(r, listingId),
          asked: undefined,
          attempts: office ? [...(r.attempts ?? []), withAttempt(r, office, "accepted")] : r.attempts,
          audit: logged(r, entry(auto ? "system" : "office", "accepted", auto ? `${office} · auto` : office)),
          office,
          approvedAt: new Date().toISOString(),
          payBy: new Date(
            Date.now() + PAYMENT_WINDOW_MIN * 60_000,
          ).toISOString(),
        }
      : r,
  );
}

/** The branch can't give the car that was requested: it sends the customer one or more other cars to choose from. The branch has
 *  approved renting any of them; nothing is booked until the customer picks one (the branch's clock is paused meanwhile). */
export function proposeAlternative(
  ref: string,
  office: string,
  options: { listingId: string; title: string; amount: number }[],
) {
  if (!options.length) return;
  update(ref, (r) =>
    r.status === "processing" && !r.proposal
      ? {
          ...r,
          proposal: { options, office, at: new Date().toISOString(), fromTitle: r.title, fromAmount: r.amount },
          audit: logged(r, entry("office", "alternative_offered", `${r.title} → ${options.map((o) => `${o.title} · ${o.amount}`).join(" | ")}`)),
        }
      : r,
  );
}

/** The customer picks one of the proposed cars: the request is accepted with it, at its total, and the payment window starts. */
/** What a request says about its car, when it becomes another car than the one asked for: that car's plate and year (its colour is
 *  then read from its listing, in whichever language the screen is in). */
function detailsForCar(r: SentRequest, listingId: string | undefined): RequestDetails | undefined {
  if (!r.details || !listingId || listingId === r.listingIds?.[0]) return r.details;
  const car = CARS.find((c) => c.id === listingId);
  return { ...r.details, plate: car ? carPlate(car) : undefined, year: car?.year, color: undefined };
}

export function acceptProposal(ref: string, listingId: string) {
  update(ref, (r) => {
    const p = r.proposal;
    const chosen = p?.options.find((o) => o.listingId === listingId);
    if (r.status !== "processing" || !p || !chosen) return r;
    return {
      ...r,
      status: "approved",
      listingId: chosen.listingId,
      details: detailsForCar(r, chosen.listingId),
      title: chosen.title,
      amount: chosen.amount,
      alternative: { fromTitle: p.fromTitle, fromAmount: p.fromAmount },
      proposal: undefined,
      asked: undefined,
      attempts: [...(r.attempts ?? []), withAttempt(r, p.office, "accepted")],
      audit: logged(r, entry("customer", "alternative_accepted", chosen.title), entry("office", "accepted", p.office)),
      office: p.office,
      approvedAt: new Date().toISOString(),
      payBy: new Date(Date.now() + PAYMENT_WINDOW_MIN * 60_000).toISOString(),
    };
  });
}

/** The customer wants none of the proposed cars: it counts as that branch not being able to serve the request, so it moves on. */
export function declineProposal(ref: string) {
  update(ref, (r) => {
    const p = r.proposal;
    if (r.status !== "processing" || !p) return r;
    return {
      ...r,
      proposal: undefined,
      asked: undefined,
      answer: { office: p.office, result: "rejected", reason: "customer declined the alternatives" },
      attempts: [...(r.attempts ?? []), withAttempt(r, p.office, "rejected", "customer declined the alternatives")],
      audit: logged(r, entry("customer", "alternative_declined", p.options.map((o) => o.title).join(" | "))),
    };
  });
}

/** The customer didn't answer the alternative in time: the offer lapses. For the office that offered it, it counts as a request that ran out of
 *  time with no action (the "expired" list), and the request moves on to the next branch. */
export function expireProposal(ref: string, now = Date.now()) {
  update(ref, (r) => {
    const p = r.proposal;
    if (r.status !== "processing" || !p || now - new Date(p.at).getTime() < PROPOSAL_SECONDS * 1000) return r;
    return {
      ...r,
      proposal: undefined,
      asked: undefined,
      answer: { office: p.office, result: "rejected", reason: "customer didn't answer the alternatives" },
      attempts: [...(r.attempts ?? []), { ...withAttempt(r, p.office, "timeout"), askedAt: p.at }],
      audit: logged(r, entry("system", "timeout", `${p.office} — alternative not answered`)),
    };
  });
}

/** The customer pays (while the window is open). Only an approved request can become paid, so a repeated call never charges twice. */
export function payRequest(ref: string, method: string) {
  update(ref, (r) =>
    requestStatus(r) === "approved"
      ? {
          ...r,
          status: "paid",
          paidAt: new Date().toISOString(),
          method,
          payAttempts: [...(r.payAttempts ?? []), { at: new Date().toISOString(), method, result: "paid" }],
          audit: logged(r, entry("customer", "paid", `${method} · ${r.amount ?? 0}`)),
        }
      : r,
  );
}

/** The gateway declined the payment: nothing was charged, the request stays approved and the car stays held until the window ends. */
export function failPayment(ref: string, method: string, reason: string) {
  update(ref, (r) =>
    requestStatus(r) === "approved"
      ? {
          ...r,
          payAttempts: [...(r.payAttempts ?? []), { at: new Date().toISOString(), method, result: "failed", reason }],
          audit: logged(r, entry("system", "payment_failed", `${method} — ${reason}`)),
        }
      : r,
  );
}

/** The contract is issued: it goes active (with the number Tajeer gave it when there is one). */
export function activateRequest(ref: string, contractId?: string, contractTotal?: number) {
  update(ref, (r) => {
    if (r.status !== "paid") return r;
    const id = contractId ?? `MK-${Math.floor(3000 + Math.random() * 6999)}`;
    // The customer paid in full before the contract; if the issued contract came out lower (e.g. a discount), the difference is owed back.
    const owed = contractTotal !== undefined && r.amount !== undefined ? Math.round((r.amount - contractTotal) * 100) / 100 : 0;
    return {
      ...r,
      status: "active",
      activatedAt: new Date().toISOString(),
      contractId: id,
      ...(owed > 0 ? { refund: { amount: owed, status: "pending" as const } } : {}),
      audit: logged(
        r,
        entry("office", "contract_issued", id),
        ...(owed > 0 ? [entry("system", "refund_due", String(owed))] : []),
      ),
    };
  });
}

/** The office closed the contract financially after the return: the request completes, the trip is saved to the customer's history
 *  and any late-return fee is recorded on it (journey PR-10 exception → PR-13 → PR-14). A car returned before the return date refunds
 *  the full days left, on top of anything already owed back (the refund is owed, as for any other money returned). */
export function completeRequestForContract(contractId: string, settlement: { lateFee: number; extraKm: number }) {
  const found = read().find((r) => r.contractId === contractId && r.status === "active");
  if (!found) return;
  update(found.ref, (r) => {
    const early = cancellationRefund(r);
    const owed = Math.round(((r.refund?.amount ?? 0) + early) * 100) / 100;
    return {
      ...r,
      status: "completed",
      completedAt: new Date().toISOString(),
      settlement,
      ...(early > 0 ? { earlyReturnRefund: early, refund: { amount: owed, status: "pending" as const } } : {}),
      audit: logged(
        r,
        ...(settlement.lateFee > 0 ? [entry("office", "late_return", String(settlement.lateFee))] : []),
        entry("office", "trip_completed", contractId),
        ...(early > 0 ? [entry("system", "refund_due", String(early))] : []),
      ),
    };
  });
}

/** Withdraws a request that has not been paid yet. */
export function cancelRequest(ref: string, by: "customer" | "system" = "customer") {
  update(ref, (r) =>
    r.status === "processing" || r.status === "approved"
      ? { ...r, status: "cancelled", audit: logged(r, entry(by, "cancelled", by === "system" ? "no branch accepted" : undefined)) }
      : r,
  );
}

/** Why a closed request ended, for the customer: they withdrew it, no branch accepted it, or the payment window ran out. */
export function closedReason(r: SentRequest): "withdrawn" | "no_branch" | "payment_expired" | null {
  const st = requestStatus(r);
  if (st === "expired") return "payment_expired";
  if (st !== "cancelled") return null;
  const last = [...(r.audit ?? [])].reverse().find((a) => a.event === "cancelled");
  return last?.by === "system" ? "no_branch" : "withdrawn";
}

/** Why the customer cancels a paid contract: picked in the cancel dialog and kept on the contract's trail. */
export const CANCEL_REASONS: { key: string; en: string; ar: string }[] = [
  { key: "plans_changed", en: "My plans changed", ar: "تغيّرت خططي" },
  { key: "found_other", en: "I found another car or offer", ar: "وجدت سيارة أو عرضًا آخر" },
  { key: "car_issue", en: "A problem with the car", ar: "مشكلة في السيارة" },
  { key: "service_issue", en: "A problem with the office's service", ar: "مشكلة في خدمة المكتب" },
  { key: "other", en: "Other", ar: "سبب آخر" },
];

/** What cancelling the contract returns to the customer: everything before the handover; once the car is with them, only the full
 *  days still left (from tomorrow to the return date) at the contract's daily rate. */
export function cancellationRefund(r: SentRequest, today = new Date().toISOString().slice(0, 10)): number {
  if (!r.amount) return 0;
  if (r.status === "paid") return r.amount;
  if (r.status !== "active" || !r.to || !r.days) return 0;
  const left = Math.min(r.days, Math.max(0, daysBetween(today, r.to)));
  return Math.round((r.amount / r.days) * left * 100) / 100;
}

/** Cancels a paid contract. Before the handover everything paid is refunded; after it (the contract is active) the unused days are
 *  refunded and the customer returns the car (the refund is owed, as for any other money returned). The contract stays on the profile
 *  as cancelled. */
export function cancelContract(ref: string, reason?: string) {
  update(ref, (r) => {
    if (r.status !== "paid" && r.status !== "active") return r;
    const refund = cancellationRefund(r);
    return {
      ...r,
      status: "cancelled",
      cancelledAfterPayment: true,
      ...(reason ? { cancelReason: reason } : {}),
      ...(refund > 0 ? { refund: { amount: refund, status: "pending" as const } } : {}),
      audit: logged(r, entry("customer", "cancelled", reason), ...(refund > 0 ? [entry("system", "refund_due", String(refund))] : [])),
    };
  });
}

/** Deletes a closed request (cancelled or expired) from the profile; one still in progress, and any contract, is never removed. */
export function removeRequest(ref: string) {
  write(read().filter((r) => !(r.ref === ref && isClosedRequest(r))));
}

/** Deletes every closed request (the previous ones) at once. */
export function removeClosedRequests() {
  write(read().filter((r) => !isClosedRequest(r)));
}

const isClosedRequest = (r: SentRequest) => !r.cancelledAfterPayment && (requestStatus(r) === "cancelled" || requestStatus(r) === "expired");

/** Minutes a cancelled or expired request stays on the profile before it is removed. */
export const CLOSED_REQUEST_TTL_MIN = 30;

/** Removes cancelled / expired requests that closed more than the TTL ago (an expired one closed when its payment window ended). */
function purgeClosed(now = Date.now()) {
  const cur = read();
  const keep = cur.filter((r) => {
    const st = requestStatus(r, now);
    if (st !== "cancelled" && st !== "expired") return true;
    if (r.cancelledAfterPayment) return true;
    const closed = new Date(r.payBy ?? r.at).getTime();
    return now - closed < CLOSED_REQUEST_TTL_MIN * 60_000;
  });
  if (keep.length !== cur.length) write(keep);
}

/** The customer asks to extend an active contract to a later return date: one pending extension at a time. */
export function requestExtension(ref: string, newTo: string) {
  update(ref, (r) => {
    if (r.status !== "active" || !r.to || !r.days || !r.amount) return r;
    if ((r.extensions ?? []).some((x) => x.status === "pending")) return r;
    const extraDays = daysBetween(r.to, newTo);
    if (extraDays < 1) return r;
    const ext: ExtensionRequest = {
      id: `EXT-${Math.floor(1000 + Math.random() * 9000)}`,
      newTo,
      extraDays,
      amount: Math.round((r.amount / r.days) * extraDays),
      at: new Date().toISOString(),
      status: "pending",
    };
    return { ...r, extensions: [...(r.extensions ?? []), ext], audit: logged(r, entry("customer", "extension_requested", `${ext.id} → ${newTo}`)) };
  });
}

/** The office decides an extension: approved moves the contract's return date and total; declined carries a reason for the customer. */
export function decideExtension(ref: string, id: string, accept: boolean, reason?: string) {
  update(ref, (r) => {
    const ext = (r.extensions ?? []).find((x) => x.id === id);
    if (!ext || ext.status !== "pending") return r;
    const decided: ExtensionRequest = {
      ...ext,
      status: accept ? "approved" : "declined",
      decidedAt: new Date().toISOString(),
      ...(accept ? {} : { reason }),
    };
    const extensions = (r.extensions ?? []).map((x) => (x.id === id ? decided : x));
    return accept
      ? {
          ...r,
          extensions,
          to: ext.newTo,
          days: (r.days ?? 0) + ext.extraDays,
          amount: (r.amount ?? 0) + ext.amount,
          audit: logged(r, entry("office", "extension_approved", `${ext.id} → ${ext.newTo}`)),
        }
      : { ...r, extensions, audit: logged(r, entry("office", "extension_declined", `${ext.id}${reason ? ` — ${reason}` : ""}`)) };
  });
}

/** How many units of each car a branch has: a listing stays bookable until this many accepted requests overlap its dates. */
export const UNITS_PER_LISTING = 3;

/** Listings with no unit left over `from`–`to`: {@link UNITS_PER_LISTING} requests are accepted for it (awaiting payment, paid, or an
 *  active contract) over overlapping dates (journey BR-04: acceptance holds a unit, so nobody can take the last one twice). */
export function heldListingIds(from: string, to: string): Set<string> {
  const held = new Set<string>();
  if (!from || !to) return held;
  const counts = new Map<string, number>();
  for (const r of read()) {
    if (!r.listingId || !r.from || !r.to) continue;
    if (!["approved", "paid", "active"].includes(requestStatus(r))) continue;
    if (r.from <= to && from <= r.to) counts.set(r.listingId, (counts.get(r.listingId) ?? 0) + 1);
  }
  for (const [id, n] of counts) if (n >= UNITS_PER_LISTING) held.add(id);
  return held;
}

/* ── Routing in the background ─────────────────────────────────────────────────────────────────────────────────────────
   A customer can have several requests going at once. The dialog drives the request it is showing (one clock, its own steps);
   every other request in "processing" is driven here, with the same rules: the branches one at a time, a minute each, up to five.
   Until branches are connected, the simulated ones answer after a few seconds; the live office answers from its requests screen. */

/** Simulated branches: when one "responds" within its minute, and whether it accepts. */
export const respondAfter = (i: number, total: number) => (i === 0 && total > 1 ? 5 : 6);
export const acceptsAt = (i: number, total: number) => !(i === 0 && total > 1);

/** Refs the dialog is driving right now: the background leaves them alone. */
const foreground = new Set<string>();
export function setForegroundRequest(ref: string, on: boolean) {
  if (!ref) return;
  if (on) foreground.add(ref);
  else foreground.delete(ref);
}

const clocks = new Map<string, { attempt: number; elapsed: number; asked: boolean }>();
let ticker: number | undefined;

function tickBackground() {
  const all = read();
  // An alternative the customer let lapse, wherever it is being shown.
  for (const r of all) if (r.proposal) expireProposal(r.ref);
  const live = new Set<string>();
  for (const r of all) {
    if (r.status !== "processing" || !r.routeOffices?.length || foreground.has(r.ref)) continue;
    if (r.proposal) continue; // waits for the customer's answer, the clock is paused
    live.add(r.ref);
    const offices = r.routeOffices;
    const c = clocks.get(r.ref) ?? { attempt: r.attempts?.length ?? 0, elapsed: 0, asked: false };
    clocks.set(r.ref, c);
    const office = offices[c.attempt];
    if (!office) {
      // Every branch has been tried: the request closes.
      clocks.delete(r.ref);
      cancelRequest(r.ref, "system");
      continue;
    }
    const isLive = isLiveOffice(office);
    if (isLive && !c.asked) {
      askOffice(r.ref, office);
      c.asked = true;
    }
    c.elapsed += 1;
    const answered = isLive
      ? !!r.answer && isLiveOffice(r.answer.office)
      : c.elapsed >= respondAfter(c.attempt, offices.length);
    const timedOut = c.elapsed >= ROUTING_SECONDS;
    if (!answered && !timedOut) continue;
    const ok = !isLive && answered && acceptsAt(c.attempt, offices.length);
    if (ok) {
      approveRequest(r.ref, office);
      clocks.delete(r.ref);
      continue;
    }
    if (isLive && !answered) timeoutRequest(r.ref, office);
    else if (!isLive) rejectRequest(r.ref, office, simulatedRejectionReason(office));
    c.attempt += 1;
    c.elapsed = 0;
    c.asked = false;
  }
  for (const ref of [...clocks.keys()]) if (!live.has(ref)) clocks.delete(ref);
}

/** Starts the background clock (once, for the whole session). */
function ensureTicker() {
  if (typeof window === "undefined" || ticker !== undefined) return;
  ticker = window.setInterval(tickBackground, 1000);
}

/** One contract at a time: requests saved before that rule can still hold several paid / active contracts. Only the newest stays
 *  open; the older ones are closed as completed, so what the profile shows and what blocks a new request agree (and cancelling the
 *  newest one frees the customer instead of bringing an old one back). */
function closeOlderOpenContracts() {
  const cur = read();
  const open = cur.filter((r) => r.status === "paid" || r.status === "active");
  if (open.length < 2) return;
  const keep = open[0].ref;
  write(
    cur.map((r) =>
      (r.status === "paid" || r.status === "active") && r.ref !== keep
        ? { ...r, status: "completed" as const, completedAt: r.completedAt ?? new Date().toISOString() }
        : r,
    ),
  );
}

/** The contract records were emptied once (the test data that had piled up): paid, active, completed and cancelled contracts are
 *  removed from the browser's store a single time, flagged so it never runs again. Requests still in progress are kept. */
function emptyContractRecordsOnce() {
  const FLAG = "mk-b2c-contracts-emptied-v1";
  try {
    if (window.localStorage.getItem(FLAG)) return;
    window.localStorage.setItem(FLAG, "1");
  } catch {
    return;
  }
  const cur = read();
  const keep = cur.filter((r) => !(r.status === "paid" || r.status === "active" || r.status === "completed" || r.cancelledAfterPayment));
  if (keep.length !== cur.length) write(keep);
}

/** Demo data, added once: two completed rentals, one still waiting for the customer's rating and one already reviewed (comment shown,
 *  editable and deletable). Flagged so deleting them (or the review) later sticks. */
function seedCompletedDemoOnce() {
  const FLAG = "mk-b2c-demo-completed-v2";
  try {
    if (window.localStorage.getItem(FLAG)) return;
    window.localStorage.setItem(FLAG, "1");
  } catch {
    return;
  }
  const day = (n: number) => {
    const d = new Date();
    d.setDate(d.getDate() - n);
    return d.toISOString().slice(0, 10);
  };
  const demo = (ref: string, contractId: string, title: string, listingId: string, from: number, to: number, amount: number): SentRequest => ({
    ref,
    listingId,
    office: OFFICES.falcon.ar,
    title,
    lines: [],
    at: new Date(Date.now() - (from + 2) * dayMs).toISOString(),
    status: "completed",
    amount,
    days: from - to,
    from: day(from),
    to: day(to),
    contractId,
    activatedAt: new Date(Date.now() - from * dayMs).toISOString(),
    completedAt: new Date(Date.now() - to * dayMs).toISOString(),
  });
  const cur = read();
  const add = [
    demo("REQ-DEMO-1", "MK-612408", "تويوتا كامري 2024", "toyota-camry-falcon", 12, 10, 700),
    demo("REQ-DEMO-2", "MK-590317", "هيونداي سوناتا", "hyundai-sonata-falcon", 30, 27, 780),
  ];
  // Replaces the first version of the demo rows (they had no branch).
  write([...cur.filter((c) => !add.some((a) => a.ref === c.ref)), ...add]);
  seedReview({
    id: "R-DEMO-1",
    key: "hyundai-sonata",
    rating: 4,
    author: "عميل",
    date: day(26),
    text: "سيارة مريحة ونظيفة، والاستلام كان سريع. أنصح بها للسفر.",
    contractId: "MK-590317",
  });
}

/** Demo data, added once: two requests the live office let time out without answering, for the "Expired — no action" tab. They are
 *  closed (nobody can act on them) and kept clear of the closed-request cleanup, so they stay as examples. */
function seedExpiredDemoOnce() {
  const FLAG = "mk-b2c-demo-expired-v1";
  try {
    if (window.localStorage.getItem(FLAG)) return;
    window.localStorage.setItem(FLAG, "1");
  } catch {
    return;
  }
  const day = (n: number) => new Date(Date.now() + n * dayMs).toISOString().slice(0, 10);
  const farFuture = new Date(Date.now() + 3650 * dayMs).toISOString(); // keeps purgeClosed from removing the example
  const demo = (ref: string, title: string, listingId: string, hoursAgo: number, startIn: number, days: number, amount: number): SentRequest => {
    const asked = new Date(Date.now() - hoursAgo * 3_600_000).toISOString();
    return {
      ref,
      listingId,
      office: OFFICES.falcon.ar,
      title,
      lines: [],
      at: asked,
      status: "cancelled",
      amount,
      days,
      from: day(startIn),
      to: day(startIn + days),
      payBy: farFuture,
      attempts: [{ office: OFFICES.falcon.ar, result: "timeout", at: new Date(new Date(asked).getTime() + ROUTING_SECONDS * 1000).toISOString(), askedAt: asked }],
      audit: [entry("customer", "request_sent", title), entry("system", "timeout", OFFICES.falcon.ar), entry("system", "cancelled", "no branch accepted")],
    };
  };
  const add = [
    demo("MK-481726", "تويوتا كامري 2024", "toyota-camry-falcon", 3, 2, 3, 520),
    demo("MK-390854", "هيونداي سوناتا", "hyundai-sonata-falcon", 26, 1, 5, 1450),
  ];
  const cur = read();
  write([...cur.filter((c) => !add.some((a) => a.ref === c.ref)), ...add]);
}

export function useRequests() {
  useEffect(() => {
    ensureTicker();
    emptyContractRecordsOnce();
    seedCompletedDemoOnce();
    seedExpiredDemoOnce();
    closeOlderOpenContracts();
    purgeClosed();
    const id = window.setInterval(purgeClosed, 60_000);
    return () => window.clearInterval(id);
  }, []);
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}

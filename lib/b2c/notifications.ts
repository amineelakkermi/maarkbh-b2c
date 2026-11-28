"use client";

import { useSyncExternalStore } from "react";
import { PAYMENT_WINDOW_MIN, rejectionReasonText, requestStatus, useRequests, type AuditEntry, type SentRequest } from "@/lib/b2c/requests";
import { CLIENTS, type ClientDebt } from "@/lib/data";
import { DEMO_MOBILE, useCustomer } from "@/lib/b2c/session";

// The customer's notifications about the status of booking requests, contracts and debts — at most NOTIFICATIONS_SHOWN, newest first. They are not stored on their own: each one is read
// off the request's audit trail (until a server sends them), so they appear as the request moves. Which were read is kept in this browser.

export type NotificationKind = "request" | "contract" | "debt";

export const NOTIFICATIONS_SHOWN = 5;
export type NotificationTone = "info" | "success" | "warning" | "danger" | "neutral";

export type CustomerNotification = {
  id: string;
  kind: NotificationKind;
  tone: NotificationTone;
  titleAr: string;
  titleEn: string;
  messageAr: string;
  messageEn: string;
  /** ISO timestamp. */
  at: string;
  /** The request it is about. */
  ref: string;
};

type Draft = Omit<CustomerNotification, "id" | "at" | "ref">;

function fromEvent(e: AuditEntry, r: SentRequest): Draft[] {
  const car = r.title;
  switch (e.event) {
    case "request_sent":
      return [{
        kind: "request", tone: "info",
        titleAr: "تم إرسال طلبك", titleEn: "Request sent",
        messageAr: `أُرسل طلب ${car} إلى الفروع وننتظر ردّها.`,
        messageEn: `Your request for ${car} was sent to the branches; we're waiting for a reply.`,
      }];
    case "rejected": {
      // The audit detail is "<branch> — <reason>".
      const [office, ...rest] = (e.detail ?? "").split(" — ");
      const why = (ar: boolean) => rejectionReasonText(rest.join(" — ") || undefined, ar);
      const whyAr = why(true);
      const whyEn = why(false);
      return [{
        kind: "request", tone: "warning",
        titleAr: "اعتذر أحد الفروع", titleEn: "A branch declined",
        messageAr: `اعتذر ${office || "فرع"} عن طلب ${car}${whyAr ? ` — السبب: ${whyAr}` : ""}. نرسله الآن إلى أقرب فرع آخر.`,
        messageEn: `${office || "A branch"} declined your request for ${car}${whyEn ? ` — reason: ${whyEn}` : ""}. We're sending it to the next nearest branch.`,
      }];
    }
    case "accepted":
      return [{
        kind: "request", tone: "success",
        titleAr: "تمت الموافقة على طلبك", titleEn: "Request accepted",
        messageAr: `وافق الفرع على طلب ${car}. ادفع خلال ${PAYMENT_WINDOW_MIN} دقيقة لتأكيد الحجز.`,
        messageEn: `The branch accepted your request for ${car}. Pay within ${PAYMENT_WINDOW_MIN} minutes to confirm the booking.`,
      }];
    case "alternative_offered":
      return [{
        kind: "request", tone: "info",
        titleAr: "عرض سيارة بديلة", titleEn: "Alternative car offered",
        messageAr: `اقترح الفرع سيارة بديلة عن ${car}، بانتظار قرارك.`,
        messageEn: `The branch proposed a different car instead of ${car}; it's waiting for your decision.`,
      }];
    case "cancelled":
      return [{
        kind: "request", tone: "neutral",
        titleAr: "تم إلغاء الطلب", titleEn: "Request cancelled",
        messageAr: `ألغيت طلب ${car}.`,
        messageEn: `You cancelled your request for ${car}.`,
      }];
    case "paid":
      return [{
        kind: "request", tone: "success",
        titleAr: "تم الدفع", titleEn: "Payment received",
        messageAr: `استلمنا دفعتك لطلب ${car}. بانتظار تسليم المركبة وإصدار العقد.`,
        messageEn: `We received your payment for ${car}. Waiting for handover and the contract.`,
      }];
    case "contract_issued":
      return [{
        kind: "contract", tone: "success",
        titleAr: "العقد جاهز وموقّع", titleEn: "Contract ready and signed",
        messageAr: `صدر العقد ${e.detail ?? ""} لـ ${car}، ويمكنك الاطلاع عليه من تبويب العقود.`,
        messageEn: `Contract ${e.detail ?? ""} for ${car} is issued; view it under Contracts.`,
      }];
    case "trip_completed":
      return [{
        kind: "contract", tone: "neutral",
        titleAr: "أُغلق العقد", titleEn: "Contract closed",
        messageAr: `اكتملت رحلتك بالعقد ${e.detail ?? ""}. شكرًا لاختيارك مركبة.`,
        messageEn: `Your trip on contract ${e.detail ?? ""} is complete. Thanks for choosing Maarkbh.`,
      }];
    default:
      return [];
  }
}

/** An unpaid debt on the customer's record, as a notification (overdue ones are red). */
function fromDebt(d: ClientDebt, now: number): CustomerNotification {
  const overdue = d.dueDate ? new Date(d.dueDate).getTime() < now : false;
  return {
    id: `debt:${d.id}`, ref: d.id, at: d.date, kind: "debt", tone: overdue ? "danger" : "warning",
    titleAr: overdue ? "مديونية متأخرة" : "مديونية مستحقة", titleEn: overdue ? "Overdue debt" : "Debt due",
    messageAr: `${d.typeAr} بقيمة ${d.amount} ريال${overdue ? "، تجاوزت موعد السداد" : ""}.`,
    messageEn: `${d.type}: ${d.amount} SAR${overdue ? ", past its due date" : ""}.`,
  };
}

export function buildNotifications(requests: SentRequest[], debts: ClientDebt[] = [], now = Date.now()): CustomerNotification[] {
  const out: CustomerNotification[] = debts.filter((d) => d.status !== "paid").map((d) => fromDebt(d, now));
  for (const r of requests) {
    (r.audit ?? []).forEach((e, i) =>
      fromEvent(e, r).forEach((d, j) => out.push({ ...d, id: `${r.ref}:${i}:${j}`, at: e.at, ref: r.ref })),
    );
    if (requestStatus(r, now) === "expired" && r.payBy) {
      out.push({
        id: `${r.ref}:expired`, ref: r.ref, at: r.payBy, kind: "request", tone: "danger",
        titleAr: "انتهت مهلة الدفع", titleEn: "Payment window ended",
        messageAr: `انتهت مهلة الـ ${PAYMENT_WINDOW_MIN} دقيقة ولم يتم الدفع، وأُفرجت المركبة. أرسل طلبًا جديدًا.`,
        messageEn: `The ${PAYMENT_WINDOW_MIN}-minute window passed without payment and the car was released. Send a new request.`,
      });
    }
  }
  return out.sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime()).slice(0, NOTIFICATIONS_SHOWN);
}

const READ_KEY = "mk-b2c-notifications-read";
const NO_READ: string[] = [];
const NO_DEBTS: ClientDebt[] = [];
let readIds: string[] | null = null;
const listeners = new Set<() => void>();
function getReadIds(): string[] {
  if (readIds === null) {
    try { readIds = JSON.parse(localStorage.getItem(READ_KEY) ?? "[]"); } catch { readIds = []; }
  }
  return readIds!;
}
export function markNotificationsRead(ids: string[]) {
  readIds = [...new Set([...getReadIds(), ...ids])];
  try { localStorage.setItem(READ_KEY, JSON.stringify(readIds)); } catch { /* keep in memory */ }
  listeners.forEach((fn) => fn());
}
const subscribe = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };

/** The customer's notifications with their read state, newest first. */
export function useCustomerNotifications() {
  const requests = useRequests();
  // Debts come from the system's record of the test account (a new customer has none), so the header badge and the profile agree.
  const { customer } = useCustomer();
  const debts = customer && customer.mobile === DEMO_MOBILE ? (CLIENTS.find((c) => c.id === "C-01")?.debts ?? NO_DEBTS) : NO_DEBTS;
  const read = useSyncExternalStore(subscribe, getReadIds, () => NO_READ);
  const items = buildNotifications(requests, debts).map((n) => ({ ...n, read: read.includes(n.id) }));
  return { items, unread: items.filter((n) => !n.read).length };
}

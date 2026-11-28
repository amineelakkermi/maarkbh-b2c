"use client";

import Link from "next/link";
import { Bell, CheckCheck, CheckCircle2, FileSignature, FileText, Send, Sparkles, TriangleAlert, Wallet } from "lucide-react";
import { Badge, Button, EmptyState, ScrollArea } from "@/components/ui";
import {
  markNotificationsRead,
  type CustomerNotification,
  type NotificationTone,
} from "@/lib/b2c/notifications";

type Item = CustomerNotification & { read: boolean };

const TONE_CLS: Record<NotificationTone, string> = {
  info: "bg-mk-blue-50 text-mk-blue-700",
  success: "bg-mk-mint-100 text-mk-mint-700",
  warning: "bg-mk-warning-100 text-mk-warning-700",
  danger: "bg-mk-danger-100 text-mk-danger-700",
  neutral: "bg-mk-ink-100 text-mk-ink-600",
};

function iconFor(n: Item) {
  if (n.kind === "debt") return Wallet;
  if (n.kind === "contract") return n.tone === "success" ? FileSignature : FileText;
  return n.tone === "success" ? CheckCircle2 : n.tone === "warning" || n.tone === "neutral" ? TriangleAlert : Send;
}

function timeAgo(iso: string, ar: boolean) {
  const mins = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60_000));
  if (mins < 1) return ar ? "الآن" : "Just now";
  if (mins < 60) return ar ? `منذ ${mins} دقيقة` : `${mins}m ago`;
  const h = Math.round(mins / 60);
  if (h < 24) return ar ? `منذ ${h} ساعة` : `${h}h ago`;
  const d = Math.round(h / 24);
  return ar ? `منذ ${d} يوم` : `${d}d ago`;
}

/** The customer's notifications about the status of requests, contracts and debts: icon, read / unread, and a mark-all-read action. */
/** The header dropdown's layout — the same one as the admin's notifications popover: title row with a "new" badge and mark-all, all / unread
 *  tabs, divided rows with a tonal icon tile and a tinted unread row. */
function NotificationsPopover({ items, unread, ar, onNavigate }: { items: Item[]; unread: number; ar: boolean; onNavigate?: () => void }) {
  const shown = items;
  return (
    <div className="flex flex-col">
      <div className="flex items-center justify-between gap-2 border-b border-mk-border/50 px-4 py-3">
        <div className="flex min-w-0 items-center gap-2">
          <span className="text-sm font-bold text-mk-ink-900">{ar ? "الإشعارات" : "Notifications"}</span>
          {unread > 0 && (
            <span className="rounded-pill bg-mk-blue-50 px-2 py-0.5 text-[11px] font-semibold text-mk-blue-700">{ar ? `${unread} جديدة` : `${unread} new`}</span>
          )}
        </div>
        {unread > 0 && (
          <button
            type="button"
            onClick={() => markNotificationsRead(items.map((n) => n.id))}
            className="flex cursor-pointer items-center gap-2 rounded border-0 bg-transparent px-1.5 py-1 text-xs text-mk-ink-500 transition-colors hover:text-mk-ink-900"
          >
            <CheckCheck size={13} />
            <span>{ar ? "تحديد الكل كمقروء" : "Mark all read"}</span>
          </button>
        )}
      </div>
      <ScrollArea className="max-h-[360px]" contentClassName="divide-y divide-mk-border/40">
        {shown.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 px-4 py-10 text-center text-mk-ink-400">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-mk-ink-100/70 text-mk-ink-400">
              <Sparkles size={18} />
            </div>
            <div className="text-xs font-semibold text-mk-ink-700">{ar ? "لا توجد إشعارات حالياً" : "No notifications found"}</div>
            <div className="max-w-[220px] text-[11px] text-mk-ink-400">
              {ar ? "ستصلك هنا تحديثات طلباتك وعقودك ومديونياتك" : "Updates on your requests, contracts and debts will appear here"}
            </div>
          </div>
        ) : (
          shown.map((n) => {
            const Icon = iconFor(n);
            return (
              <Link
                key={n.id}
                href={`/b2c/account?tab=${n.kind === "contract" ? "contracts" : n.kind === "debt" ? "debts" : "requests"}`}
                onClick={() => {
                  markNotificationsRead([n.id]);
                  onNavigate?.();
                }}
                className={`flex items-start gap-3 p-3.5 text-start no-underline transition-colors ${n.read ? "hover:bg-mk-ink-50/60" : "bg-mk-blue-50 hover:bg-mk-blue-100/70"}`}
              >
                <div className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md ${TONE_CLS[n.tone]}`}>
                  <Icon size={15} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="mb-1 flex items-baseline justify-between gap-2">
                    <span className={`truncate text-[13px] leading-snug ${n.read ? "font-medium text-mk-ink-700" : "font-bold text-mk-ink-900"}`}>{ar ? n.titleAr : n.titleEn}</span>
                    <span suppressHydrationWarning className="shrink-0 text-[11px] font-normal text-mk-ink-400">{timeAgo(n.at, ar)}</span>
                  </div>
                  <p className="m-0 line-clamp-2 text-[12px] font-normal leading-relaxed text-mk-ink-600">{ar ? n.messageAr : n.messageEn}</p>
                </div>
                {!n.read && <span title={ar ? "غير مقروء" : "Unread"} className="mt-2 h-2 w-2 shrink-0 rounded-full bg-mk-blue-500" />}
              </Link>
            );
          })
        )}
      </ScrollArea>
    </div>
  );
}

export function NotificationsPanel({ items, unread, ar, embedded = false, onNavigate }: { items: Item[]; unread: number; ar: boolean; /** Inside the header dropdown: no card chrome of its own. */ embedded?: boolean; onNavigate?: () => void }) {
  if (embedded) return <NotificationsPopover items={items} unread={unread} ar={ar} onNavigate={onNavigate} />;
  return (
    <div className="mk-surface mk-card mk-card--frosted rounded-lg p-4">
      <div className="mb-4 flex min-h-8 px-2 flex-wrap items-center justify-between gap-3">
        <div className="mk-card-title text-mk-ink-900">
          {ar ? "الإشعارات" : "Notifications"}
          {unread > 0 && (
            <Badge variant="danger" size="sm" className="ms-2 align-middle">
              {ar ? `${unread} جديد` : `${unread} new`}
            </Badge>
          )}
        </div>
        <Button
          variant="ghost"
          size="sm"
          className="!px-0 hover:!bg-transparent hover:opacity-80"
          disabled={unread === 0}
          onClick={() => markNotificationsRead(items.map((n) => n.id))}
        >
          <CheckCheck size={14} /> {ar ? "تحديد الكل كمقروء" : "Mark all as read"}
        </Button>
      </div>

      {items.length === 0 ? (
        <EmptyState
          icon={Bell}
          tone="blue"
          title={ar ? "لا توجد إشعارات بعد" : "No notifications yet"}
          description={ar ? "ستصلك هنا تحديثات حالة طلباتك وعقودك ومديونياتك." : "Updates on the status of your requests, contracts and debts will show up here."}
        />
      ) : (
        <ul className="-mt-2 flex flex-col">
          {items.map((n) => {
            const Icon = iconFor(n);
            return (
              <li key={n.id} className="relative rounded-md px-2 py-3.5 transition-colors after:absolute after:inset-x-2 after:bottom-0 after:h-px after:bg-mk-ink-100 last:after:hidden hover:bg-black/[0.04] hover:after:opacity-0 [[data-theme=dark]_&]:hover:bg-white/[0.06]">
                <Link
                  href={`/b2c/account?tab=${n.kind === "contract" ? "contracts" : n.kind === "debt" ? "debts" : "requests"}`}
                  onClick={() => {
                    markNotificationsRead([n.id]);
                    onNavigate?.();
                  }}
                  className="flex items-start gap-3 before:absolute before:inset-0 before:rounded-md focus-visible:outline-none focus-visible:before:ring-2 focus-visible:before:ring-mk-blue-500"
                >
                  <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${TONE_CLS[n.tone]}`}>
                    <Icon size={16} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-3">
                      <span className={`mk-label text-mk-ink-900 ${n.read ? "" : "font-semibold"}`}>{ar ? n.titleAr : n.titleEn}</span>
                      <span className="mk-caption shrink-0 text-mk-ink-400">{timeAgo(n.at, ar)}</span>
                    </span>
                    <span className="mk-body-sm mt-1 block text-mk-ink-600">{ar ? n.messageAr : n.messageEn}</span>
                  </span>
                  {!n.read && <span aria-label={ar ? "غير مقروء" : "Unread"} className="mt-2 h-2 w-2 shrink-0 rounded-full bg-mk-blue-600" />}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

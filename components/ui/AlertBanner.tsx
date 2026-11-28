"use client";

import { useState, useSyncExternalStore } from "react";
import { AlertTriangle, CheckCircle, Clock, Info, X, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

type AlertKind = "danger" | "warning" | "success" | "info";
/** "outline" (default) — the original look: plain white/elevated card, only
 * the icon and colored border carry the kind's tone (see the comment on
 * `KIND` below for why the background itself stays neutral).
 * "tonal" — the card's own background takes a soft tint of the kind color.
 * "filled" — solid kind-color fill, white text/icon; reserve for banners
 * that need to read as unmissable (mirrors Button/Badge/Tabs `filled`). */
type AlertVariant = "outline" | "tonal" | "filled";

interface AlertBannerProps {
  id?: string;
  title: string;
  sub?: string;
  /** Rich text under the title, for a line that needs more than a string (an amount with the riyal symbol): shown before `sub`, in the same type. */
  body?: ReactNode;
  /** Replaces the kind's own icon (info, warning…) when another one says it better. */
  icon?: LucideIcon;
  kind?: AlertKind;
  variant?: AlertVariant;
  action?: ReactNode;
  /** Put the action under the text, at the end edge (the left in Arabic), instead of beside it. */
  actionBelow?: boolean;
  /** Full-size banner with a smaller title (body-sm instead of body): between the default and `compact`. */
  smallTitle?: boolean;
  /** A slim banner for inside a dense card or dialog: one line, a small icon chip, no bottom margin. */
  compact?: boolean;
  /** Show a close (×) trigger that hides the banner for the current session. Defaults to true. */
  dismissible?: boolean;
  /** Show a "Don't show again" (عدم الإظهار مرة أخرى) button that permanently saves to localStorage. Defaults to true. */
  allowPermanentDismiss?: boolean;
}

const STORAGE_KEY = "mk_dismissed_alerts";

function getAlertKey(id?: string, title?: string): string {
  if (id) return `mk_alert_${id}`;
  if (!title) return "mk_alert_generic";
  return `mk_alert_${title.trim().toLowerCase().replace(/[\s\W]+/g, "_").slice(0, 64)}`;
}

const subscribeNever = () => () => {};

function isAlertPermanentlyDismissed(key: string): boolean {
  if (typeof window === "undefined") return false;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return false;
    const dismissedKeys: string[] = JSON.parse(raw);
    return Array.isArray(dismissedKeys) && dismissedKeys.includes(key);
  } catch {
    return false;
  }
}

function dismissAlertPermanently(key: string): void {
  if (typeof window === "undefined") return;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const dismissedKeys: string[] = raw ? JSON.parse(raw) : [];
    if (!dismissedKeys.includes(key)) {
      dismissedKeys.push(key);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(dismissedKeys));
    }
  } catch {}
}

// "outline" (the original, default look): background stays a plain card
// (white/elevated), not tonal-tinted — only the icon and text carry the
// kind's -700 tone. A colored border keeps the card visible as its own
// surface (the same "needs its own boundary, not just a matching fill"
// lesson as .mk-view-toggle — see globals.css).
const KIND: Record<AlertKind, { border: string; iconBg: string; text: string; Icon: typeof AlertTriangle }> = {
  danger: { border: "border-mk-danger/20", iconBg: "bg-mk-danger/10", text: "text-mk-danger-700", Icon: AlertTriangle },
  warning: { border: "border-mk-warning/25", iconBg: "bg-mk-warning/12", text: "text-mk-warning-700", Icon: Clock },
  success: { border: "border-mk-success/25", iconBg: "bg-mk-success/10", text: "text-mk-success-700", Icon: CheckCircle },
  info: { border: "border-mk-blue-500/20", iconBg: "bg-mk-blue-500/10", text: "text-mk-blue-700", Icon: Info },
};

// "tonal" — the whole card takes the kind's soft tint (same bg as Badge's
// default/tonal variant). The icon chip itself is filled solid (matching
// the Iconography "Filled" tile) so it reads clearly against the tint,
// rather than the washed-out translucent-white chip a lighter fill gives.
const KIND_TONAL: Record<AlertKind, { bg: string; border: string; iconBg: string; iconText: string; text: string }> = {
  danger: { bg: "bg-mk-danger-100", border: "border-mk-danger/20", iconBg: "bg-mk-danger", iconText: "text-white", text: "text-mk-danger-700" },
  warning: { bg: "bg-mk-warning-100", border: "border-mk-warning/25", iconBg: "bg-mk-warning", iconText: "text-white", text: "text-mk-warning-700" },
  success: { bg: "bg-mk-success-100", border: "border-mk-success/25", iconBg: "bg-mk-success", iconText: "text-white", text: "text-mk-success-700" },
  info: { bg: "bg-mk-blue-50", border: "border-mk-blue-500/20", iconBg: "bg-mk-blue-500", iconText: "text-white", text: "text-mk-blue-700" },
};

// "filled" — solid kind-color fill, white text/icon; reserve for banners
// that must read as unmissable, never a resting/default state.
const KIND_FILLED: Record<AlertKind, { bg: string; Icon: typeof AlertTriangle }> = {
  danger: { bg: "bg-mk-danger", Icon: AlertTriangle },
  warning: { bg: "bg-mk-warning", Icon: Clock },
  success: { bg: "bg-mk-success", Icon: CheckCircle },
  info: { bg: "bg-mk-blue-500", Icon: Info },
};

export function AlertBanner({
  id,
  title,
  sub,
  body,
  icon: IconProp,
  kind = "danger",
  variant = "outline",
  action,
  actionBelow = false,
  smallTitle = false,
  compact = false,
  dismissible = true,
  allowPermanentDismiss = true,
}: AlertBannerProps) {
  const alertKey = getAlertKey(id, title);
  const [dismissed, setDismissed] = useState(false);
  // The saved "don't show again" lives in localStorage: read after hydration (the server snapshot is "not dismissed").
  const dismissedForever = useSyncExternalStore(subscribeNever, () => isAlertPermanentlyDismissed(alertKey), () => false);

  // A banner that offers no "don't show again" can't have been hidden that way: a stale saved dismissal of the same text must not hide it.
  if (dismissed || (allowPermanentDismiss && dismissedForever)) return null;

  const handleDismissForever = () => {
    dismissAlertPermanently(alertKey);
    setDismissed(true);
  };

  const isRtl = /[؀-ۿ]/.test(title + (sub || ""));
  const isFilled = variant === "filled";

  let cardClass: string, iconBoxClass: string, iconColorClass: string, titleClass: string, subClass: string, Icon: typeof AlertTriangle;
  if (variant === "filled") {
    const f = KIND_FILLED[kind];
    cardClass = `${f.bg} border-transparent`;
    iconBoxClass = "bg-white/20";
    iconColorClass = "text-white";
    titleClass = "text-white";
    subClass = "text-white/80";
    Icon = f.Icon;
  } else if (variant === "tonal") {
    const t = KIND_TONAL[kind];
    cardClass = `${t.bg} ${t.border}`;
    iconBoxClass = t.iconBg;
    iconColorClass = t.iconText;
    titleClass = "text-mk-ink-900";
    subClass = "text-mk-ink-600";
    Icon = KIND[kind].Icon;
  } else {
    const k = KIND[kind];
    cardClass = `bg-white ${k.border}`;
    iconBoxClass = k.iconBg;
    iconColorClass = k.text;
    titleClass = "text-mk-ink-900";
    subClass = "text-mk-ink-600";
    Icon = k.Icon;
  }

  return (
    <div
      className={
        compact
          ? `flex items-center gap-3 rounded-md border px-3 py-2 ${cardClass}`
          : `flex items-start gap-3 rounded-lg px-4 sm:px-4 ${actionBelow ? "py-3" : "py-3.5 sm:py-4"} mb-4 border ${cardClass} flex-wrap sm:flex-nowrap`
      }
    >
      <div className={`${compact ? "w-6 h-6" : "w-9 h-9"} rounded-md flex items-center justify-center shrink-0 ${iconBoxClass} ${iconColorClass}`}>
        {IconProp ? <IconProp size={compact ? 14 : 18} /> : <Icon size={compact ? 14 : 18} />}
      </div>
      <div className={compact ? "flex-1 min-w-0" : "flex-1 min-w-[200px]"}>
        <div className={`${compact ? "mk-caption" : smallTitle ? "mk-body-sm" : "mk-body"} ${titleClass}`}>{title}</div>
        {body && <div className={`mk-caption mt-1 leading-relaxed ${subClass}`}>{body}</div>}
        {sub && <div className={`mk-caption mt-1 leading-relaxed ${subClass}`}>{sub}</div>}
        {actionBelow && action && <div className="mt-3 flex flex-wrap items-center justify-end gap-2">{action}</div>}
      </div>

      {/* With the action under the text and no close buttons, this column would be an empty strip of white space: leave it out. */}
      {!(actionBelow && !allowPermanentDismiss && !dismissible) && (
      <div className="flex items-center gap-2 shrink-0 ms-auto sm:ms-0 self-center">
        {!actionBelow && action}
        {allowPermanentDismiss && (
          <button
            type="button"
            onClick={handleDismissForever}
            className={
              isFilled
                ? "mk-overline normal-case tracking-normal px-2.5 py-1 rounded-pill text-white/90 hover:text-white hover:bg-white/15 border border-white/30 bg-transparent cursor-pointer transition-colors shrink-0 whitespace-nowrap"
                : "mk-overline normal-case tracking-normal px-2.5 py-1 rounded-pill text-mk-ink-500 hover:text-mk-ink-900 hover:bg-mk-ink-100/70 border border-mk-ink-200/70 bg-transparent cursor-pointer transition-colors shrink-0 whitespace-nowrap"
            }
          >
            {isRtl ? "عدم الإظهار مرة أخرى" : "Don't show again"}
          </button>
        )}
        {dismissible && (
          <button
            type="button"
            onClick={() => setDismissed(true)}
            aria-label={isRtl ? "إغلاق مؤقت" : "Dismiss"}
            title={isRtl ? "إغلاق" : "Dismiss"}
            className={
              isFilled
                ? "w-7 h-7 rounded-full flex items-center justify-center shrink-0 border-0 bg-transparent text-white/70 hover:text-white hover:bg-white/15 cursor-pointer transition-colors"
                : "w-7 h-7 rounded-full flex items-center justify-center shrink-0 border-0 bg-transparent text-mk-ink-400 hover:text-mk-ink-700 hover:bg-mk-ink-50 cursor-pointer transition-colors"
            }
          >
            <X size={14} />
          </button>
        )}
      </div>
      )}
    </div>
  );
}

"use client";

import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { Bell, ClipboardList, Languages, LogOut, Moon, Sun, UserRound } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ChevronDown } from "lucide-react";
import { useAdmin } from "@/contexts/AdminContext";
import { Badge, IconButton } from "@/components/ui";
import { requestStatus, useRequests } from "@/lib/b2c/requests";
import {
  announceDropdownOpen,
  useDropdownCoordinator,
} from "@/components/ui/useDropdownCoordinator";
import { CustomerAvatar } from "@/components/b2c/CustomerAvatar";
import { customerName, useCustomer } from "@/lib/b2c/session";
import { useCustomerNotifications } from "@/lib/b2c/notifications";
import { NotificationsPanel } from "@/components/b2c/NotificationsPanel";

const T = (en: string, ar: string, isAr: boolean) => (isAr ? ar : en);

/* The pieces every B2C header is made of — the landing page, the results page and the car screens — so the logo pill and the
   sign-in / language / theme group are one thing, not three copies. Pages differ only in what sits between them. */

/** The logo pill. `onClick` turns it into a plain anchor (the landing page scrolls to its hero); otherwise it links home. */
export function HeaderLogo({
  href = "/b2c",
  onClick,
  plain = false,
}: {
  href?: string;
  onClick?: () => void;
  /** Kept for callers: header actions are one size now, so it no longer changes anything. */
  compact?: boolean;
  /** Larger, with no glass pill (no outline or fill) — for the mark standing alone, e.g. above the sign-in form. */
  plain?: boolean;
}) {
  const cls = plain
    ? "pointer-events-auto flex shrink-0 items-center gap-2 no-underline"
    : // 40px high — the same as the account avatar and the sign-in button beside it.
      `pointer-events-auto mk-glass-strong mk-glass-static flex h-10 shrink-0 items-center gap-1.5 rounded-pill px-3 no-underline max-md:gap-1.5 max-md:px-2.5`;
  const inner = (
    <>
      <Image
        src="/assets/logo-symbol-v2.png"
        alt=""
        width={458}
        height={200}
        unoptimized
        className={`w-auto shrink-0 object-contain ${plain ? "h-7" : "h-4"}`}
      />
      <span
        className={`${plain ? "mk-h2" : "mk-wordmark max-md:hidden"} font-normal leading-none tracking-tight text-mk-ink-900`}
      >
        مركبة
      </span>
    </>
  );
  return onClick ? (
    <a
      href={href}
      onClick={(e) => {
        e.preventDefault();
        onClick();
      }}
      className={cls}
    >
      {inner}
    </a>
  ) : (
    <Link href={href} className={cls}>
      {inner}
    </Link>
  );
}

/** The customer's entry in the header: a sign-in button that returns them to the page they opened it from, or — once signed in —
 *  their name with a small menu of their account data and sign-out. */
function AccountEntry({ ar }: { ar: boolean }) {
  // Requests still in play (with an office, or approved and waiting for payment): the count on "My requests".
  const openRequests = useRequests().filter((r) => {
    const st = requestStatus(r);
    return st === "processing" || st === "approved";
  }).length;
  const { customer, signOut } = useCustomer();
  const notifications = useCustomerNotifications();
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  // Phones: the bell is not in the header row, so the account menu carries the notifications, opened as a sheet under the header.
  const [sheet, setSheet] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const instanceId = useDropdownCoordinator(open, () => setOpen(false));

  useEffect(() => {
    if (!open && !sheet) return;
    const close = (e: MouseEvent) => {
      if (!box.current?.contains(e.target as Node)) {
        setOpen(false);
        setSheet(false);
      }
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open, sheet]);

  // On the sign-in page itself there is nothing to show: the form is right there.
  if (!customer && pathname === "/b2c/login") return null;

  if (!customer) {
    return (
      <Link
        href="/b2c/login"
        className="flex shrink-0"
        title={T("Sign in", "تسجيل الدخول", ar)}
        aria-label={T("Sign in", "تسجيل الدخول", ar)}
        onClick={(e) => {
          // Come back here after signing in.
          e.preventDefault();
          const here = `${window.location.pathname}${window.location.search}`;
          router.push(`/b2c/login?next=${encodeURIComponent(here)}`);
        }}
      >
        {/* The same glass pill as the language / theme switches beside it (40px, p-1) holding one ghost icon button of the same size and icon colour; the word "Sign In" stays for screen readers
            (shown as a word it made the side column wide enough to squeeze the search capsule between it and the logo). */}
        <span className="mk-header-glass flex h-10 shrink-0 items-center justify-center rounded-pill p-1 backdrop-blur-md">
          <span className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-pill text-mk-ink-600 transition-colors duration-base ease-standard hover:bg-mk-bg-elevated">
            <UserRound size={17} aria-hidden="true" />
            <span className="sr-only">{T("Sign In", "تسجيل الدخول", ar)}</span>
          </span>
        </span>
      </Link>
    );
  }

  // First name only: the header is tight on space.
  const name = customerName(customer).trim().split(/\s+/)[0];
  return (
    <div className="flex items-center gap-2">
      <div ref={box} className="relative">
        <button
          type="button"
          onClick={() => {
            const next = !open;
            setOpen(next);
            if (next) announceDropdownOpen(instanceId);
          }}
          aria-expanded={open}
          aria-haspopup="menu"
          className="mk-glass-strong mk-glass-static relative flex h-10 cursor-pointer items-center justify-center gap-2 rounded-pill border-0 p-0 ps-0.5 text-mk-ink-900 transition-[color] duration-base ease-standard hover:!bg-mk-bg-elevated hover:!text-mk-ink-900 max-md:w-10 max-md:p-0 md:pe-3"
        >
          {/* On a phone the button is 40px with the 36px avatar scaled up to 38px: a 1px ring of glass around it instead of 4px. */}
          <span className="relative flex max-md:scale-[1.0556]">
            <CustomerAvatar customer={customer} size="md" />
            {/* Unread notifications: a dot on the avatar corner (the same on phones and wide screens). */}
            {notifications.unread > 0 && <span aria-hidden="true" className="absolute end-0 top-0 h-2 w-2 rounded-full bg-mk-danger ring-[1.5px] ring-white" />}
          </span>
          <span className="mk-body-sm max-w-[9rem] truncate font-medium max-md:hidden">
            {name}
          </span>
          <ChevronDown
            size={14}
            className="text-mk-ink-500 max-md:hidden"
            aria-hidden="true"
          />
        </button>
        {/* A small list in the header pills' own look (mk-glass-strong: same fill, shadow and radius family, p-1 with rounded rows), no data header — just the actions. */}
        <div
          role="menu"
          className={`mk-header-pill mk-menu-motion absolute z-50 flex w-full min-w-40 flex-col gap-0 overflow-hidden rounded-xl p-1 ${open ? "open" : ""}`}
          style={{ top: "calc(100% + 6px)", insetInlineEnd: 0 }}
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              setSheet(true);
            }}
            className="mk-label-muted flex w-full cursor-pointer items-center gap-3 border-0 bg-transparent rounded-pill px-3 py-1.5 text-start text-mk-ink-800 transition-colors duration-base ease-standard hover:bg-mk-ink-100 hover:text-mk-ink-900"
          >
            <span className="flex flex-1 items-center gap-3">
              <Bell size={16} aria-hidden="true" />
              {T("Notifications", "الإشعارات", ar)}
            </span>
            {notifications.unread > 0 && (
              <Badge variant="danger" size="sm" className="-me-[var(--space-md)] min-w-5 justify-center">
                {notifications.unread}
              </Badge>
            )}
          </button>
          <Link
            href="/b2c/account"
            role="menuitem"
            onClick={() => setOpen(false)}
            className="mk-label-muted flex w-full cursor-pointer items-center gap-3 border-0 bg-transparent rounded-pill px-3 py-1.5 text-start text-mk-ink-800 no-underline transition-colors duration-base ease-standard hover:bg-mk-ink-100 hover:text-mk-ink-900"
          >
            <span className="flex flex-1 items-center gap-3">
              <UserRound size={16} aria-hidden="true" />
              {T("My account", "حسابي", ar)}
            </span>
          </Link>
          <Link
            href="/b2c/account?tab=requests"
            role="menuitem"
            onClick={() => setOpen(false)}
            className="mk-label-muted flex w-full cursor-pointer items-center gap-3 border-0 bg-transparent rounded-pill px-3 py-1.5 text-start text-mk-ink-800 no-underline transition-colors duration-base ease-standard hover:bg-mk-ink-100 hover:text-mk-ink-900"
          >
            <span className="flex flex-1 items-center gap-3">
              <ClipboardList size={16} aria-hidden="true" />
              {T("My requests", "طلباتي", ar)}
            </span>
            {openRequests > 0 && (
              <Badge variant="danger" size="sm" className="-me-[var(--space-md)] min-w-5 justify-center" aria-label={T(`${openRequests} requests in progress`, `${openRequests} طلبات جارية`, ar)}>
                {openRequests}
              </Badge>
            )}
          </Link>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              signOut();
              setOpen(false);
            }}
            className="mk-label-muted flex w-full cursor-pointer items-center gap-3 border-0 bg-transparent rounded-pill px-3 py-1.5 text-start text-mk-danger transition-colors duration-base ease-standard hover:bg-mk-ink-100"
          >
            <span className="flex flex-1 items-center gap-3">
              <LogOut size={16} aria-hidden="true" />
              {T("Sign out", "تسجيل الخروج", ar)}
            </span>
          </button>
        </div>
        <div
        role="dialog"
        aria-hidden={!sheet}
        inert={!sheet}
        className={`mk-header-pill mk-menu-motion fixed inset-x-3 top-[3.25rem] z-50 max-h-[calc(100dvh-5rem)] overflow-y-auto overflow-x-hidden rounded-2xl md:absolute md:inset-x-auto md:end-0 md:top-[calc(100%+10px)] md:w-[420px] md:max-h-[70dvh] ${sheet ? "open" : ""}`}
      >
        <NotificationsPanel items={notifications.items} unread={notifications.unread} ar={ar} embedded onNavigate={() => setSheet(false)} />
        </div>
      </div>
    </div>
  );
}

/** Sign-in button plus the language and theme switches. `children` (e.g. the landing page's mobile menu button) go after them. */
export function HeaderActions({
  children,
}: {
  /** Kept for callers: header actions are one size now, so it no longer changes anything. */
  compact?: boolean;
  children?: ReactNode;
}) {
  const { dir, toggleDir, isDark, toggleDark } = useAdmin();
  const ar = dir === "rtl";
  return (
    <div className="pointer-events-auto flex shrink-0 items-center gap-2">
      <AccountEntry ar={ar} />
      {/* The B2B header's language and theme switches: its header glass and two ghost icon buttons that turn white under the pointer. */}
      <div className="mk-header-glass flex h-10 shrink-0 items-center gap-0 rounded-pill p-1 backdrop-blur-md max-md:hidden">
        <IconButton
          size="sm"
          variant="ghost"
          className="text-mk-ink-600 hover:!bg-mk-bg-elevated active:!bg-mk-bg-elevated"
          onClick={toggleDir}
          title={ar ? "English" : "العربية"}
          aria-label={ar ? "Switch to English" : "التبديل إلى العربية"}
        >
          <Languages size={17} />
        </IconButton>
        <IconButton
          size="sm"
          variant="ghost"
          className="text-mk-ink-600 hover:!bg-mk-bg-elevated active:!bg-mk-bg-elevated"
          onClick={toggleDark}
          title={
            isDark
              ? T("Light mode", "الوضع الفاتح", ar)
              : T("Dark mode", "الوضع الليلي", ar)
          }
          aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
        >
          {isDark ? <Sun size={17} /> : <Moon size={17} />}
        </IconButton>
      </div>
      {children}
    </div>
  );
}

/** Language and theme switches as two labelled buttons, for the phone menu (the header row itself only has room for the menu button). */
export function MenuSwitches({ className = "" }: { className?: string }) {
  const { dir, toggleDir, isDark, toggleDark } = useAdmin();
  const ar = dir === "rtl";
  const btn =
    "mk-caption inline-flex h-9 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-pill border-0 bg-mk-ink-100/60 px-3 text-mk-ink-900 transition-colors duration-base ease-standard hover:bg-mk-blue-500/10 hover:text-mk-blue-600 active:bg-mk-blue-500/15 active:text-mk-blue-600 [[data-theme=dark]_&]:hover:bg-mk-blue-500/20 [[data-theme=dark]_&]:hover:text-mk-blue-500 [[data-theme=dark]_&]:active:bg-mk-blue-500/25";
  return (
    <div
      className={`flex flex-wrap items-center justify-center gap-2 ${className}`}
    >
      <button type="button" className={btn} onClick={toggleDir}>
        <Languages size={15} aria-hidden="true" />
        {ar ? "English" : "العربية"}
      </button>
      <button type="button" className={btn} onClick={toggleDark}>
        {isDark ? (
          <Sun size={15} aria-hidden="true" />
        ) : (
          <Moon size={15} aria-hidden="true" />
        )}
        {isDark
          ? T("Light mode", "الوضع الفاتح", ar)
          : T("Dark mode", "الوضع الليلي", ar)}
      </button>
    </div>
  );
}

export type MobileMenuItem = {
  key: string;
  label: string;
  href: string;
  /** The current section: filled in blue. */
  active?: boolean;
  /** Replaces plain navigation (e.g. the landing page's smooth scroll). */
  onSelect?: () => void;
};

/** The phone menu of every B2C header: full screen, under the header row (which stays on top, with its close button), fading in and out.
 *  Links, the language / theme switches, and a sign-in button only while nobody is signed in (once signed in, the avatar in the header is the
 *  account entry). The page owns `open`; outside clicks and Escape are handled by the page via the `[data-header-menu]` marker. */
export function MobileMenu({
  open,
  onClose,
  items,
}: {
  open: boolean;
  onClose: () => void;
  items: MobileMenuItem[];
}) {
  // A full-screen menu leaves nothing to scroll behind it.
  useEffect(() => {
    if (!open) return;
    const root = document.documentElement;
    const prev = root.style.overflow;
    root.style.overflow = "hidden";
    return () => {
      root.style.overflow = prev;
    };
  }, [open]);
  return (
    <div data-header-menu="" aria-hidden={!open} className="pointer-events-none fixed inset-0 z-[109] md:hidden">
      <nav
        className={`mk-menu-motion relative flex h-full w-full flex-col items-center justify-center gap-1 overflow-y-auto mk-menu-brand px-4 pb-24 pt-24 backdrop-blur-xl ${open ? "open" : ""}`}
      >
        {/* The menu is a slightly see-through sheet in the brand's colours (blue, mint and violet washes over the page colour) with a strong blur, so it reads as the brand, not a pale veil. */}
        {items.map((l) => (
          <Link
            key={l.key}
            href={l.href}
            tabIndex={open ? 0 : -1}
            onClick={(e) => {
              if (l.onSelect) {
                e.preventDefault();
                l.onSelect();
              } else onClose();
            }}
            className={`mk-body relative w-full max-w-sm rounded-pill px-4 py-3.5 text-center no-underline transition-[color,background-color] duration-base ease-standard ${
              l.active
                ? "bg-mk-blue-500 font-medium text-white"
                : "text-mk-ink-600 hover:bg-mk-bg-elevated hover:text-mk-ink-900 active:bg-mk-bg-elevated"
            }`}
          >
            {l.label}
          </Link>
        ))}
        <div className="relative mt-4 flex w-full max-w-sm flex-col items-center gap-2 border-t border-mk-border/60 pt-5">
          <MenuSwitches />
        </div>
      </nav>
    </div>
  );
}

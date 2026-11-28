"use client";

import Image from "next/image";
import Link from "next/link";
import { useAdmin } from "@/contexts/AdminContext";

const T = (en: string, ar: string, isAr: boolean) => (isAr ? ar : en);

function XIcon({ size = 16 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}

function InstagramIcon({ size = 16 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="2" y="2" width="20" height="20" rx="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
    </svg>
  );
}

function LinkedInIcon({ size = 16 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.446-2.136 2.94v5.666H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 1 1 0-4.124 2.062 2.062 0 0 1 0 4.124zM7.114 20.452H3.558V9h3.556v11.452z" />
    </svg>
  );
}

/* Social handles and legal pages don't exist yet — "#" placeholders. */
const SOCIAL_LINKS: { label: string; href: string; Icon: typeof XIcon }[] = [
  { label: "X (Twitter)", href: "#", Icon: XIcon },
  { label: "Instagram", href: "#", Icon: InstagramIcon },
  { label: "LinkedIn", href: "#", Icon: LinkedInIcon },
];

const FOOTER_LINKS: { labelEn: string; labelAr: string; href: string }[] = [
  { labelEn: "Cars", labelAr: "السيارات", href: "#fleet" },
  { labelEn: "FAQ", labelAr: "الأسئلة الشائعة", href: "#faq" },
  { labelEn: "For Rental Offices", labelAr: "لمكاتب التأجير", href: "#" },
  { labelEn: "About Maarkbh", labelAr: "عن مركبة", href: "#" },
  { labelEn: "Contact Us", labelAr: "اتصل بنا", href: "#" },
  { labelEn: "Terms", labelAr: "الشروط", href: "#" },
  { labelEn: "Privacy", labelAr: "الخصوصية", href: "#" },
];

function Socials({ className = "" }: { className?: string }) {
  return (
    <div className={`flex items-center gap-2 ${className}`}>
      {SOCIAL_LINKS.map(({ label, href, Icon }) => (
        <a
          key={label}
          href={href}
          aria-label={label}
          title={label}
          className="flex h-10 w-10 items-center justify-center rounded-pill bg-mk-ink-100 text-mk-ink-500 transition-colors duration-base ease-standard hover:bg-mk-ink-200 hover:text-mk-ink-900"
        >
          <Icon size={16} />
        </a>
      ))}
    </div>
  );
}

export function Footer({
  homeHref = "",
}: {
  /** Prefix for the in-page anchors (e.g. "/b2c" when the footer sits on another page). */ homeHref?: string;
}) {
  const { dir, isDark } = useAdmin();
  const ar = dir === "rtl";
  return (
    <footer className="relative z-20 w-full border-t border-mk-ink-200 bg-mk-bg md:border-t-0">
      <div className="mx-auto w-full max-w-7xl px-4 md:px-6">
        <div className="pb-4 pt-8 md:py-12">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between lg:gap-8">
            <div className="max-lg:flex max-lg:flex-col max-lg:items-center max-lg:text-center">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-mk-bg-elevated p-2">
                  <Image
                    src={
                      isDark
                        ? "/assets/logo-symbol-white-v2.png"
                        : "/assets/logo-symbol-v2.png"
                    }
                    alt=""
                    width={28}
                    height={12}
                    className="object-contain"
                  />
                </span>
                <span>
                  <span className="mk-wordmark block font-normal leading-none tracking-tight text-mk-ink-900">
                    {ar ? "مركبة" : "Maarkbh"}
                  </span>
                  <span className="mk-overline mt-1 block normal-case text-mk-ink-500">
                    {ar ? "Maarkbh" : "مركبة"}
                  </span>
                </span>
              </div>
              <p className="mk-body-sm mt-3 max-w-xs text-mk-ink-500 lg:mt-4">
                {T(
                  "Car rental across Saudi Arabia, in one place.",
                  "تأجير السيارات في أنحاء المملكة، في مكان واحد.",
                  ar,
                )}
              </p>
              <Socials className="mt-4 max-lg:justify-center" />
            </div>

            <nav className="flex flex-wrap items-center justify-center gap-x-6 gap-y-0 sm:grid sm:grid-cols-3 sm:justify-items-center sm:gap-x-8 sm:gap-y-3 lg:justify-items-start lg:gap-x-12">
              {FOOTER_LINKS.map((link) =>
                link.href.startsWith("/") ? (
                  <Link
                    key={link.labelEn}
                    href={link.href}
                    className="mk-body-sm py-1.5 text-mk-ink-600 no-underline transition-colors duration-base ease-standard hover:text-mk-ink-900 sm:py-0"
                  >
                    {T(link.labelEn, link.labelAr, ar)}
                  </Link>
                ) : (
                  <a
                    key={link.labelEn}
                    href={
                      link.href.startsWith("#") && link.href.length > 1
                        ? `${homeHref}${link.href}`
                        : link.href
                    }
                    className="mk-body-sm py-1.5 text-mk-ink-600 no-underline transition-colors duration-base ease-standard hover:text-mk-ink-900 sm:py-0"
                  >
                    {T(link.labelEn, link.labelAr, ar)}
                  </a>
                ),
              )}
            </nav>
          </div>

          <div className="mt-6 border-t border-mk-border pt-5 md:mt-8 md:pt-6">
            <p className="mk-caption text-center text-mk-ink-500 lg:text-start">
              {T(
                `© ${new Date().getFullYear()} Maarkbh · All rights reserved.`,
                `© ${new Date().getFullYear()} مركبة · جميع الحقوق محفوظة.`,
                ar,
              )}
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}

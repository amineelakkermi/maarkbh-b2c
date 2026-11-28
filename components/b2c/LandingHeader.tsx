"use client";

import { HeaderBlur } from "@/components/b2c/HeaderBlur";
import { useEffect, useRef, useState, type MutableRefObject } from "react";
import { useRouter } from "next/navigation";
import { useAdmin } from "@/contexts/AdminContext";
import { Menu, X } from "lucide-react";
import { HeaderActions, HeaderLogo, MobileMenu } from "@/components/b2c/HeaderParts";
import { scrollToSection, useActiveSection, useAutoHideOnScroll } from "@/lib/landing-scroll";

const T = (en: string, ar: string, isAr: boolean) => (isAr ? ar : en);

/* Anchors live on the sections themselves; each carries scroll-mt-20 so the
   fixed header never covers a heading it jumps to. */
export const NAV_LINKS = [
  { href: "#hero", labelEn: "Home", labelAr: "الرئيسية" },
  { href: "#why", labelEn: "Why Maarkbh?", labelAr: "لماذا مركبة؟" },
  { href: "#faq", labelEn: "FAQ", labelAr: "الأسئلة الشائعة" },
  { href: "#partners", labelEn: "Our partners", labelAr: "شركاؤنا" },
];
const NAV_IDS = NAV_LINKS.map((l) => l.href.slice(1));

/* ── Header ────────────────────────────────────────────────────────── */

/** The landing page's floating header: logo, section links, sign-in, language and theme (a menu button on phones).
 *  On the landing page it hides on scroll-down and highlights the section in view. Elsewhere (`standalone`, e.g. the profile)
 *  it stays put and its links open those sections on the landing page. */
export function LandingHeader({
  hidden = false,
  hoverRef,
  standalone = false,
}: {
  hidden?: boolean;
  hoverRef?: MutableRefObject<boolean>;
  standalone?: boolean;
}) {
  const { dir } = useAdmin();
  const ar = dir === "rtl";
  const router = useRouter();
  // On the landing page the page owns the auto-hide (it passes `hidden`); elsewhere (`standalone`) the header hides itself the
  // same way: away on scroll-down, back on scroll-up, never while the pointer is over it or the menu is open.
  const ownPin = useRef(false);
  const selfHidden = useAutoHideOnScroll(ownPin);
  const setPin = (v: boolean) => {
    if (hoverRef) hoverRef.current = v;
    ownPin.current = v;
  };
  const isHidden = standalone ? selfHidden : hidden;
  const sectionInView = useActiveSection(NAV_IDS);
  const active = standalone ? null : sectionInView;
  const [menuOpen, setMenuOpen] = useState(false);
  const headerRef = useRef<HTMLElement>(null);
  // Same as the B2B header: slides away on scroll-down, back on scroll-up, and
  // never hides while the pointer is over it or the mobile menu is open.
  useEffect(() => {
    if (hoverRef) hoverRef.current = menuOpen;
    ownPin.current = menuOpen;
  }, [menuOpen, hoverRef]);

  useEffect(() => {
    if (!menuOpen) return;
    function onDown(e: MouseEvent) {
      const t = e.target as Node;
      if (
        !headerRef.current?.contains(t) &&
        !(t as HTMLElement).closest?.("[data-header-menu]")
      )
        setMenuOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setMenuOpen(false);
    }
    // Tied to the header: a bigger scroll folds the menu away.
    const startY = window.scrollY;
    function onScroll() {
      if (Math.abs(window.scrollY - startY) > 48) setMenuOpen(false);
    }
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  function go(id: string) {
    setMenuOpen(false);
    if (standalone) router.push(`/b2c#${id}`);
    else scrollToSection(id);
  }

  return (
    <>
      <HeaderBlur hidden={isHidden} />
      <header
        ref={headerRef}
        onMouseEnter={() => {
          setPin(true);
        }}
        onMouseLeave={() => {
          setPin(menuOpen);
        }}
        className={`fixed inset-x-0 top-4 z-[110] transition-transform duration-slow ease-standard ${
          isHidden ? "-translate-y-[calc(100%+1rem)]" : "translate-y-0"
        }`}
      >
        <div className="pointer-events-none relative mx-auto flex w-full max-w-7xl items-center justify-between gap-3 px-4 py-2 md:px-6 md:py-3">
          {/* On the landing page the header's parts drop in first, in order: logo, menu, then the account/language/theme actions
              (the page content follows, see Hero). --o is the step in the shared entrance order (220ms + 80ms per step). */}
          <div className={standalone ? "contents" : "mk-enter-drop"} style={standalone ? undefined : ({ "--o": -2.75 } as React.CSSProperties)}>
            <HeaderLogo href={standalone ? "/b2c" : "#hero"} onClick={() => go("hero")} />
          </div>

          <nav
            className={`pointer-events-auto hidden h-10 flex-1 items-center justify-center md:flex ${standalone ? "" : "mk-enter-drop"}`}
            style={standalone ? undefined : ({ "--o": -2 } as React.CSSProperties)}
          >
            <div className="mk-glass-strong flex h-10 items-center gap-1 rounded-pill p-1">
              {NAV_LINKS.map((link) => {
                const id = link.href.slice(1);
                const isActive = active === id || (id === "hero" && !active);
                return (
                  <a
                    key={link.href}
                    href={link.href}
                    onClick={(e) => {
                      e.preventDefault();
                      go(id);
                    }}
                    className={`mk-body-sm flex h-8 items-center whitespace-nowrap rounded-pill px-4 no-underline transition-[color,background-color] duration-base ease-standard active:scale-[0.98] ${
                      isActive
                        ? "bg-mk-blue-500 font-medium text-white"
                        : "text-mk-ink-600 hover:bg-mk-bg-elevated"
                    }`}
                  >
                    {T(link.labelEn, link.labelAr, ar)}
                  </a>
                );
              })}
            </div>
          </nav>

          <div className={standalone ? "contents" : "mk-enter-drop"} style={standalone ? undefined : ({ "--o": -1.25 } as React.CSSProperties)}>
          <HeaderActions>
            <button
              type="button"
              className="mk-glass-strong mk-glass-static flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full text-mk-ink-600 transition-[color] md:hidden"
              onClick={() => setMenuOpen((o) => !o)}
              aria-expanded={menuOpen}
              aria-label={menuOpen ? (ar ? "إغلاق القائمة" : "Close menu") : ar ? "فتح القائمة" : "Open menu"}
            >
              {menuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </HeaderActions>
          </div>
        </div>
      </header>

      {/* Mobile menu: full screen under the header row. Outside <header> because its transform would make a fixed child size to the header. */}
      <MobileMenu
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        items={NAV_LINKS.map((link) => {
          const id = link.href.slice(1);
          return {
            key: link.href,
            href: link.href,
            label: T(link.labelEn, link.labelAr, ar),
            active: active === id || (id === "hero" && !active),
            onSelect: () => go(id),
          };
        })}
      />
    </>
  );
}


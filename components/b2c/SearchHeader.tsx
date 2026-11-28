"use client";

import { HeaderBlur } from "@/components/b2c/HeaderBlur";
import { useEffect, useRef, useState } from "react";
import { useAutoHideOnScroll } from "@/lib/landing-scroll";
import { useAdmin } from "@/contexts/AdminContext";
import { Menu, X } from "lucide-react";
import { HeaderActions, HeaderLogo, MobileMenu } from "./HeaderParts";
import { NAV_LINKS } from "./LandingHeader";
import { SearchFields, SearchSummary, type SearchMode, type SearchValues } from "./SearchBar";

/** Scrolled past this, the wide-screen form folds into its compact pill. */
const COLLAPSE_AT = 24;

/** The floating header of every B2C page that carries the trip: logo, the search form (city + dates), sign-in, language and theme.
 *  One component for the results page and the car screens. On wide screens (xl+) the full form sits in the header and folds into
 *  a pill once the page scrolls; below xl it is always the pill, and tapping it drops the form down under the header. The form is
 *  controlled by the page, which decides what "search" does (new results, or updating the page in place). */
export function SearchHeader({
  values,
  onChange,
  onSearch,
  mode = "search",
  fluid = false,
  onEdit,
}: {
  values: SearchValues;
  onChange: (patch: Partial<SearchValues>) => void;
  onSearch: () => void;
  mode?: SearchMode;
  /** Full-width edges (the results page) instead of the centred max-w-7xl column. */
  fluid?: boolean;
  /** When set (e.g. with-driver search), clicking the summary pill calls this instead of expanding the self-drive bar. */
  onEdit?: () => void;
}) {
  const { dir } = useAdmin();
  const ar = dir === "rtl";
  const [expanded, setExpanded] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const compact = scrolled && !expanded;
  // Same as the landing header: slides away on scroll-down, back on scroll-up; never while the pointer is over it or the
  // search form is open.
  const pinned = useRef(false);
  useEffect(() => {
    pinned.current = expanded;
  }, [expanded]);
  const hidden = useAutoHideOnScroll(pinned);

  // Sticky side panels (the price card) sit just under the header while it shows and slide up to the top edge when it hides, so
  // no empty band is left above them.
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty("--mk-sticky-top", hidden && !expanded ? "16px" : "112px");
    return () => {
      root.style.removeProperty("--mk-sticky-top");
    };
  }, [hidden, expanded]);

  useEffect(() => {
    const onScroll = () => {
      const past = window.scrollY > COLLAPSE_AT;
      setScrolled(past);
      if (!past) setExpanded(false);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // An expanded form folds back on a bigger scroll, Escape, or a click outside it (the city / date panels are portaled, so they count as inside).
  useEffect(() => {
    if (!expanded) return;
    const startY = window.scrollY;
    const collapse = () => setExpanded(false);
    const onScroll = () => Math.abs(window.scrollY - startY) > 48 && collapse();
    const onDown = (e: MouseEvent) => {
      if (!(e.target as HTMLElement).closest("[data-search-bar], .mk-menu-motion")) collapse();
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && collapse();
    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [expanded]);

  // The phone menu (the same one as the landing header's): Escape closes it, and opening it folds the search form away.
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMenuOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  const search = () => {
    setExpanded(false);
    onSearch();
  };

  // Any change in the form updates the results by itself (no need to press the search / edit button). A short pause lets a
  // two-step pick (pick-up day, then return day) settle first, and nothing runs until the trip is complete.
  const onSearchRef = useRef(onSearch);
  useEffect(() => {
    onSearchRef.current = onSearch;
  });
  const tripKey = [values.city, values.near, values.pickup, values.dropoff, values.pickupTime, values.dropoffTime, values.returnCity].join("|");
  const appliedKey = useRef(tripKey);
  useEffect(() => {
    if (tripKey === appliedKey.current) return;
    if (!values.city || !values.pickup || !values.dropoff || values.returnCity === "") return;
    const t = setTimeout(() => {
      appliedKey.current = tripKey;
      onSearchRef.current();
    }, 450);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tripKey]);

  // Any button on the page can open the search form with `window.dispatchEvent(new Event("mk-open-search"))` (e.g. "Edit" on a notice about
  // the dates). It opens in place: the header is fixed, so the page is not scrolled (a scroll would fold the form straight back).
  useEffect(() => {
    const open = () => (onEdit ? onEdit() : setExpanded(true));
    window.addEventListener("mk-open-search", open);
    return () => window.removeEventListener("mk-open-search", open);
  }, [onEdit]);

  return (
    <>
      <HeaderBlur hidden={hidden && !expanded} />
      <header
        onMouseEnter={() => {
          pinned.current = true;
        }}
        onMouseLeave={() => {
          pinned.current = expanded;
        }}
        className={`fixed inset-x-0 top-4 z-[110] transition-transform duration-slow ease-standard ${
          hidden && !expanded ? "-translate-y-[calc(100%+1rem)]" : "translate-y-0"
        }`}
      >
        {/* The side columns never get narrower than their content (the logo, the signed-in actions), so when the row is tight it is the form in the
            middle that gives way, not the logo. max-w-7xl px-4/6: the same edges as these pages' content, so the logo and the actions line up with it; `fluid` (the results page) drops the cap. */}
        <div className={`pointer-events-none grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center xl:grid-cols-[minmax(max-content,1fr)_minmax(0,62rem)_minmax(max-content,1fr)] gap-3 px-4 py-2 max-md:gap-2 md:px-6 md:py-3 ${fluid ? "xl:px-10" : "mx-auto max-w-7xl"}`}>
          <div className="flex justify-start">
            <HeaderLogo compact />
          </div>

          {/* xl+: the full form lives in the header and folds into the pill once the page scrolls (unless `onEdit` handles editing externally). */}
          <div className="pointer-events-auto hidden min-w-0 justify-center xl:flex">
            <div
              data-search-bar=""
              className={`mk-glass-strong mk-search-bar !rounded-pill p-1 transition-[width] duration-slow ease-standard ${compact || onEdit ? "w-fit" : "w-full max-w-[62rem]"}`}
            >
              <div key={String(compact || Boolean(onEdit))} className="mk-search-pinned">
                {compact || onEdit ? (
                  <SearchSummary values={values} ar={ar} mode={mode} onClick={() => (onEdit ? onEdit() : setExpanded(true))} />
                ) : (
                  <SearchFields values={values} onChange={onChange} onSearch={search} ar={ar} dense mode={mode} splitPickers />
                )}
              </div>
            </div>
          </div>

          {/* Below xl: always the pill; tapping it drops the form down (or calls `onEdit`). */}
          <div className="pointer-events-auto flex min-w-0 justify-center xl:hidden">
            <div data-search-bar="" className="mk-glass-strong mk-search-bar mk-search-pinned min-w-0 max-w-full !rounded-pill p-1">
              <SearchSummary values={values} ar={ar} mode={mode} onClick={() => (onEdit ? onEdit() : setExpanded((v) => !v))} />
            </div>
          </div>

          <div className="flex justify-end">
            <HeaderActions compact>
              <button
                type="button"
                className="mk-glass-strong mk-glass-static flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full text-mk-ink-600 transition-[color] md:hidden"
                onClick={() => {
                  setExpanded(false);
                  setMenuOpen((o) => !o);
                }}
                aria-expanded={menuOpen}
                aria-label={menuOpen ? (ar ? "إغلاق القائمة" : "Close menu") : ar ? "فتح القائمة" : "Open menu"}
              >
                {menuOpen ? <X size={20} /> : <Menu size={20} />}
              </button>
            </HeaderActions>
          </div>
        </div>
      </header>

      <MobileMenu
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        items={NAV_LINKS.map((link) => ({
          key: link.href,
          href: `/b2c${link.href}`,
          label: ar ? link.labelAr : link.labelEn,
        }))}
      />

      {/* The dropdown form moves like the menu: it fades and slides in (and out) with the same shadow, instead of popping in. */}
      {!onEdit && (
        <div aria-hidden={!expanded} className="pointer-events-none fixed inset-x-0 top-[76px] z-[111] px-4 md:top-[84px] md:px-6 xl:hidden">
          <div
            data-search-bar=""
            inert={!expanded}
            className={`mk-glass-strong mk-search-bar mk-menu-motion mx-auto w-full max-w-3xl !rounded-[2rem] p-1 md:!rounded-pill ${expanded ? "open" : ""}`}
          >
            <SearchFields idSuffix="-drop" values={values} onChange={onChange} onSearch={search} ar={ar} dense mode={mode} splitPickers />
          </div>
        </div>
      )}
    </>
  );
}

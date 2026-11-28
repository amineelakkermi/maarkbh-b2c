import { useEffect, useRef, useState, type MutableRefObject } from "react";
import Lenis from "lenis";

/* Scroll behaviour for the B2C marketing landing (app/b2c):
   Lenis inertia, eased section jumps, header auto-hide, active-section
   tracking. Extracted from the marketing pages so they feel the same. */

/** Evaluates a CSS cubic-bezier(x1,y1,x2,y2) curve at a given progress —
 *  binary search on t (8 iterations is plenty for a scroll animation,
 *  well past the point of any visible difference). Lets scrollToSection ride
 *  its own tuned curve (see scrollEase below) instead of the browser's
 *  native (and non-brand) smooth-scroll timing, which isn't configurable to
 *  match it. */
export function cubicBezier(x1: number, y1: number, x2: number, y2: number) {
  function componentAt(t: number, a: number, b: number) {
    const mt = 1 - t;
    return 3 * mt * mt * t * a + 3 * mt * t * t * b + t * t * t;
  }
  return (x: number) => {
    let lo = 0;
    let hi = 1;
    let t = x;
    for (let i = 0; i < 8; i++) {
      const guess = componentAt(t, x1, x2) - x;
      if (Math.abs(guess) < 1e-4) break;
      if (guess > 0) hi = t;
      else lo = t;
      t = (lo + hi) / 2;
    }
    return componentAt(t, y1, y2);
  };
}

// Deliberately its own curve now, not --ease-standard (which became
// ease-in-out for hover/click transitions per feedback) — ease-in-out felt
// wrong specifically for the scroll motion, so scroll kept this original
// cubic-bezier(0.2, 0.8, 0.2, 1) instead of following that change.
export const scrollEase = cubicBezier(0.2, 0.8, 0.2, 1);
// --dur-slow (globals.css Motion spec) — 360ms, the slowest of the three
// durations the design system actually defines for interaction motion
// (120/220/360); a scroll spanning a full section is the "biggest" motion
// on the page, so it takes the top end of that range rather than
// introducing a fourth duration value the spec doesn't have.
const SCROLL_DURATION_MS = 360;

/** Set by useSmoothScroll while it owns the page's scroll (i.e. whenever
 *  Lenis is running) so animateScrollTo can hand jumps to it instead of
 *  calling window.scrollTo directly. Lenis lerps toward its own internal
 *  target every animation frame; a raw window.scrollTo during that loop
 *  only wins for one frame; before its own next tick reasserts the old
 *  target and snaps the page back. Routing through lenis.scrollTo keeps
 *  both the click-triggered jumps here and Lenis's wheel/touch smoothing
 *  on the same single source of truth for the scroll position. */
let lenisInstance: Lenis | null = null;

/** The eased-scroll primitive scrollToSection (and the pinned "How It
 *  Works" tab strip) both ride — factored out so a target Y position
 *  computed any other way (not just "this element's top") can use the same
 *  brand-cubic-bezier animation instead of a second copy of it. */
export function animateScrollTo(targetY: number, durationMs: number = SCROLL_DURATION_MS) {
  // Reduced motion: useSmoothScroll never spins up a Lenis instance in
  // that case (see below), so lenisInstance is always null here too — a
  // single plain jump either way.
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    window.scrollTo(0, targetY);
    return;
  }

  if (lenisInstance) {
    lenisInstance.scrollTo(targetY, { duration: durationMs / 1000, easing: scrollEase });
    return;
  }

  const startY = window.scrollY;
  const distance = targetY - startY;
  if (distance === 0) return;

  const startTime = performance.now();
  function step(now: number) {
    const progress = Math.min((now - startTime) / durationMs, 1);
    window.scrollTo(0, startY + distance * scrollEase(progress));
    if (progress < 1) requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
}

/**
 * getzeal.io's global scroll feel: every wheel/touch input gets smoothed
 * into inertia instead of the browser's stock 1:1 scroll — Lenis is the
 * same library that site itself runs (confirmed via its own bundle:
 * cdn.jsdelivr.net/npm/lenis@1.0.23). This is a different technique from
 * the wheel-hijacking reverted earlier on this page (animated-cycle-blocks-
 * and-wheel-driven-stack, and the horizontal operational-strip before it):
 * those redirected a vertical gesture into scrolling a *different* axis on
 * a *specific* section. Lenis never changes what a gesture does or which
 * element it scrolls — it only smooths the deceleration curve of the
 * page's own normal vertical scroll, uniformly, everywhere. It still
 * drives window.scrollTo under the hood (no CSS transform on the
 * document), so every rect-based measurement already on this page
 * (useAutoHideOnScroll, useActiveSection, HowItWorksSection's pinned-
 * progress math) keeps reading real values and needs no changes.
 *
 * Scoped to this page only (the effect lives in this file, not the root
 * layout) — the admin/employee panels are dense data tables where eased
 * momentum scrolling fights more than it helps.
 */
export function useSmoothScroll() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const lenis = new Lenis({
      duration: 1.1,
      easing: scrollEase,
      smoothWheel: true,
    });
    lenisInstance = lenis;

    let rafId: number;
    function raf(time: number) {
      lenis.raf(time);
      rafId = requestAnimationFrame(raf);
    }
    rafId = requestAnimationFrame(raf);

    return () => {
      cancelAnimationFrame(rafId);
      lenis.destroy();
      lenisInstance = null;
    };
  }, []);
}

export function scrollToSection(id: string) {
  const el = document.getElementById(id);
  if (!el) return;

  // Reads the element's own scroll-margin-top (the scroll-mt-16 every
  // section already carries) instead of a hardcoded offset, so this stays
  // correct if that value ever changes.
  const scrollMarginTop = parseFloat(getComputedStyle(el).scrollMarginTop) || 0;
  const targetY = Math.max(0, window.scrollY + el.getBoundingClientRect().top - scrollMarginTop);
  // Section jumps can span thousands of px: scale the duration with the distance (0.9s to 1.6s) so they glide instead of snapping
  const distance = Math.abs(targetY - window.scrollY);
  animateScrollTo(targetY, Math.min(1600, Math.max(900, 500 + distance * 0.12)));
}

/** Set on <html> by HowItWorksSection for exactly as long as its pinned
 *  section is actually pinned. That section can scroll the document by
 *  hundreds of vh while visually nothing but its own step/tab changes — by
 *  scrollY-delta logic alone the header would read that as "scrolling
 *  down" and hide, disappearing for the entire time the section stays
 *  pinned, which is exactly the "header goes missing mid-section" bug this
 *  class exists to prevent. */
export const HEADER_FORCE_VISIBLE_CLASS = "mk-header-force-visible";

/** Hides the header on scroll-down, reveals it on scroll-up — never hides
 *  near the very top (y < 80) or the very bottom of the page, so it doesn't
 *  flicker on tiny scroll jitter at page load or on the rubber-band
 *  overscroll bounce most browsers/trackpads play at either end.
 *
 *  lastY is the scroll position *at the last decision* (the last time the
 *  header actually flipped or got force-shown), not "last frame" — it only
 *  moves when a branch below fires. That distinction is deliberate: an
 *  earlier version reset it every single scroll event, so the ±delta
 *  threshold was being measured frame-to-frame (a few px each under
 *  Lenis's eased scrolling) instead of accumulating, so it rarely crossed
 *  10px except on a big single jump — which read as the header reacting
 *  late. Anchoring lastY only at decision points lets small same-direction
 *  frames accumulate toward the threshold, so a real scroll-up/down is
 *  caught promptly, while a bounce that reverses within the threshold
 *  still can't retrigger the transition mid-flight.
 *
 *  rAF-batched (like Hero's own scroll handler below) so this runs at most
 *  once per frame no matter how many scroll events Lenis's smoothing
 *  fires, and scrollHeight is read only here (once per frame) rather than
 *  on every raw event, to avoid forcing a layout read that could add to
 *  the jank scrolling was already producing.
 *
 *  A plain ref for lastY (not React state) since only the boolean needs a
 *  re-render. */
/** `pinnedRef` is true while the pointer is over the header: it never hides then, even while a nav click scrolls the page down. */
export function useAutoHideOnScroll(pinnedRef: MutableRefObject<boolean>) {
  const [hidden, setHidden] = useState(false);
  const lastY = useRef(0);

  useEffect(() => {
    let ticking = false;

    function evaluate() {
      ticking = false;
      const y = window.scrollY;
      if (pinnedRef.current || document.documentElement.classList.contains(HEADER_FORCE_VISIBLE_CLASS)) {
        setHidden(false);
        lastY.current = y;
        return;
      }
      const maxY = document.documentElement.scrollHeight - window.innerHeight;
      if (y < 80 || y > maxY - 80) {
        setHidden(false);
        lastY.current = y;
      } else if (y > lastY.current + 10) {
        setHidden(true);
        lastY.current = y;
      } else if (y < lastY.current - 10) {
        setHidden(false);
        lastY.current = y;
      }
    }

    function onScroll() {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(evaluate);
    }

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [pinnedRef]);

  return hidden;
}

/** Which NAV_LINKS section is currently in view, for the active nav-link
 *  highlight — an IntersectionObserver per section (not a scroll-position
 *  calculation) watching a thin horizontal band around the header's own
 *  height, so a section counts as "active" once it's actually the one
 *  sitting behind the header, not merely somewhere on screen. */
export function useActiveSection(ids: string[]) {
  const [active, setActive] = useState<string | null>(null);

  useEffect(() => {
    const elements = ids
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => el !== null);
    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((entry) => entry.isIntersecting);
        if (visible.length > 0) {
          setActive(visible[0].target.id);
        }
      },
      { rootMargin: "-96px 0px -70% 0px" }
    );
    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [ids]);

  return active;
}

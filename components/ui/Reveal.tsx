"use client";

import { forwardRef, useEffect, useRef, useState, type HTMLAttributes } from "react";

type RevealDirection = "up" | "none";

interface RevealProps extends HTMLAttributes<HTMLDivElement> {
  /** "up" (default) fades in while rising a short distance; "none" fades
   *  in place — for content too wide/short to read a rise (a full-bleed
   *  band, a single-line strip). */
  direction?: RevealDirection;
  /** Stagger multiple Reveals in the same group (e.g. a card grid) by
   *  passing the item's index — each step adds this many ms. */
  delayMs?: number;
  /** Skip re-observing once shown — the default (reverted per feedback,
   *  after a brief stint as page-wide bidirectional reveal): a marketing
   *  section should fade in once, the first time it's scrolled into view,
   *  not fade back out and re-in on every pass. Set false on a specific
   *  Reveal to opt a given element into the bidirectional behavior
   *  instead. */
  once?: boolean;
}

const RISE_PX = 24;

/**
 * Fades (and optionally rises) its children into place the first time they
 * scroll into view, via IntersectionObserver — no scroll-position math, no
 * per-frame work. Respects prefers-reduced-motion (shows immediately, no
 * animation). The transition itself rides the design system's own Motion
 * spec exactly — duration-slow (360ms, the slowest of the three defined
 * durations: 120/220/360) and ease-emphasis — as Tailwind utilities; only
 * the two JS-driven end states (opacity, transform) are inline style, the
 * same pattern CollapsibleCard/Accordion already use for their own dynamic
 * height/opacity transitions.
 */
const Reveal = forwardRef<HTMLDivElement, RevealProps>(
  ({ direction = "up", delayMs = 0, once = true, className = "", style, children, ...props }, forwardedRef) => {
    const localRef = useRef<HTMLDivElement | null>(null);
    const [visible, setVisible] = useState(false);
    const [reducedMotion, setReducedMotion] = useState(false);

    useEffect(() => {
      const query = window.matchMedia("(prefers-reduced-motion: reduce)");
      setReducedMotion(query.matches);
      const onChange = () => setReducedMotion(query.matches);
      query.addEventListener("change", onChange);
      return () => query.removeEventListener("change", onChange);
    }, []);

    useEffect(() => {
      const node = localRef.current;
      if (!node || reducedMotion) return;

      const observer = new IntersectionObserver(
        ([entry]) => {
          if (entry.isIntersecting) {
            setVisible(true);
            if (once) observer.disconnect();
          } else if (!once) {
            setVisible(false);
          }
        },
        { threshold: 0.15, rootMargin: "0px 0px -10% 0px" }
      );
      observer.observe(node);
      return () => observer.disconnect();
    }, [reducedMotion, once]);

    const shown = reducedMotion || visible;

    return (
      <div
        ref={(node) => {
          localRef.current = node;
          if (typeof forwardedRef === "function") forwardedRef(node);
          else if (forwardedRef) forwardedRef.current = node;
        }}
        className={`transition-[opacity,transform] duration-slow ease-emphasis ${className}`}
        style={{
          opacity: shown ? 1 : 0,
          transform: shown || direction === "none" ? "translateY(0)" : `translateY(${RISE_PX}px)`,
          transitionDelay: shown ? `${delayMs}ms` : "0ms",
          ...style,
        }}
        {...props}
      >
        {children}
      </div>
    );
  }
);

Reveal.displayName = "Reveal";
export { Reveal };
export type { RevealProps, RevealDirection };

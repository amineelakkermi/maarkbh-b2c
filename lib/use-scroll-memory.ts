"use client";

import { useEffect } from "react";

const POS = "mk-scroll-pos:";
const FROM = "mk-scroll-from";

/** Remembers how far a list page was scrolled, and puts the customer back there when they return from one of its detail pages (the back
 *  button, a breadcrumb, a back arrow). `key` names the page state (its URL); `leaveTo` matches the links that leave it for a detail page.
 *  Only a return from such a link restores: opening the same URL fresh (the home page's search) starts at the top. */
export function useScrollMemory(key: string, leaveTo: RegExp) {
  // Save the position while scrolling, and mark the page as "left for a detail page" when one of those links is followed.
  useEffect(() => {
    let raf = 0;
    const save = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        try {
          sessionStorage.setItem(POS + key, String(Math.round(window.scrollY)));
        } catch {
          /* storage unavailable: no memory */
        }
      });
    };
    const onClick = (e: MouseEvent) => {
      const a = (e.target as HTMLElement | null)?.closest?.("a[href]");
      const href = a?.getAttribute("href") ?? "";
      if (!leaveTo.test(href)) return;
      try {
        sessionStorage.setItem(POS + key, String(Math.round(window.scrollY)));
        sessionStorage.setItem(FROM, key);
      } catch {
        /* ignore */
      }
    };
    window.addEventListener("scroll", save, { passive: true });
    document.addEventListener("click", onClick, true);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", save);
      document.removeEventListener("click", onClick, true);
    };
  }, [key, leaveTo]);

  // On arrival: if we came back from a detail page, scroll to the saved spot once the list is tall enough to reach it.
  useEffect(() => {
    let y = 0;
    try {
      if (sessionStorage.getItem(FROM) !== key) return;
      sessionStorage.removeItem(FROM);
      y = Number(sessionStorage.getItem(POS + key)) || 0;
    } catch {
      return;
    }
    if (y <= 0) return;
    const until = performance.now() + 2500;
    let raf = 0;
    const tryScroll = () => {
      if (document.documentElement.scrollHeight >= y + window.innerHeight || performance.now() > until) {
        window.scrollTo({ top: y, behavior: "instant" as ScrollBehavior });
        return;
      }
      raf = requestAnimationFrame(tryScroll);
    };
    raf = requestAnimationFrame(tryScroll);
    return () => cancelAnimationFrame(raf);
    // Only on arrival (the key is the page state at that moment).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}

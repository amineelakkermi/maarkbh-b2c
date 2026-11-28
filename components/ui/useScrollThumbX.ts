"use client";

import { useEffect, useState } from "react";

interface ScrollThumbX {
  left: number;
  width: number;
}

const MIN_THUMB_WIDTH = 24;
// Same reasoning as useScrollThumb's MIN_OVERFLOW — a few px of rounding
// noise shouldn't count as "this actually scrolls."
const MIN_OVERFLOW = 24;

/**
 * Horizontal counterpart to useScrollThumb (see that file for the full
 * rationale) — tracks scroll position on `el` and returns the left/width a
 * custom thumb should render at, or `null` when there's nothing to scroll.
 * Used to give <Table>'s horizontal overflow the same decorative overlay
 * scrollbar the Drawer body uses, instead of each scroll surface in the app
 * rendering its own differently-styled native rail.
 *
 * RTL note: Chrome/Firefox report `scrollLeft` as 0..-scrollable in a
 * right-to-left container (LTR is 0..+scrollable) — `Math.abs` normalizes
 * either into a plain "how far scrolled from the start edge" value, which
 * is all a symmetric thumb needs regardless of direction.
 */
export function useScrollThumbX(el: HTMLDivElement | null): ScrollThumbX | null {
  const [thumb, setThumb] = useState<ScrollThumbX | null>(null);

  useEffect(() => {
    if (!el) return;

    function update() {
      if (!el) return;
      const { scrollLeft, scrollWidth, clientWidth } = el;
      if (scrollWidth <= clientWidth + MIN_OVERFLOW) {
        setThumb(null);
        return;
      }
      const thumbWidth = Math.max((clientWidth / scrollWidth) * clientWidth, MIN_THUMB_WIDTH);
      const maxLeft = clientWidth - thumbWidth;
      const scrollable = scrollWidth - clientWidth;
      const progress = scrollable > 0 ? Math.abs(scrollLeft) / scrollable : 0;
      setThumb({ left: progress * maxLeft, width: thumbWidth });
    }

    update();
    el.addEventListener("scroll", update);
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => {
      el.removeEventListener("scroll", update);
      ro.disconnect();
    };
  }, [el]);

  return thumb;
}

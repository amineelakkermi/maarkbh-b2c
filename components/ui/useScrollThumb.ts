"use client";

import { useEffect, useState } from "react";

interface ScrollThumb {
  top: number;
  height: number;
}

const MIN_THUMB_HEIGHT = 24;
// Anything less than this isn't meaningfully "scrollable content" worth
// showing a rail for — it's sub-pixel/rounding noise from borders, font
// metrics, etc. Without this floor, a form that's short enough to fit
// (but off by a few px of noise) produced a thumb whose height formula
// (clientHeight/scrollHeight) * clientHeight came out nearly equal to
// clientHeight — i.e. a bar spanning almost the entire drawer, which read
// as a broken/stuck full-length scrollbar rather than "no scrollbar".
const MIN_OVERFLOW = 24;

/**
 * Tracks scroll position on `el` and returns the top/height a custom thumb
 * should render at — or `null` when the content doesn't overflow, so no
 * thumb should show at all.
 *
 * Takes the DOM node itself (from a callback-ref/state pair in the caller)
 * rather than a `useRef` RefObject — a RefObject's identity never changes
 * across renders, so an effect depending on it only ever runs once. For a
 * conditionally-rendered container (like a drawer's body, which doesn't
 * exist in the DOM until the drawer opens), that first run happens before
 * the node exists and never fires again once it does. Depending on the
 * node value itself makes the effect correctly re-attach exactly when the
 * node mounts.
 *
 * This exists so a scrollbar can be a purely decorative, absolutely
 * positioned overlay (see Drawer.tsx) instead of the browser's native
 * scrollbar, which — even styled thin via .mk-scrollbar — still reserves
 * real box-model space that has to match padding on the *other* side to
 * look symmetric, and that reservation is inconsistent enough across
 * browsers/platforms that it kept throwing padding off by a few px no
 * matter how it was compensated. An overlay thumb has no box-model
 * footprint at all, so this problem doesn't exist to begin with.
 */
export function useScrollThumb(el: HTMLDivElement | null): ScrollThumb | null {
  const [thumb, setThumb] = useState<ScrollThumb | null>(null);

  useEffect(() => {
    if (!el) return;

    function update() {
      if (!el) return;
      const { scrollTop, scrollHeight, clientHeight } = el;
      if (scrollHeight <= clientHeight + MIN_OVERFLOW) {
        setThumb(null);
        return;
      }
      const thumbHeight = Math.max((clientHeight / scrollHeight) * clientHeight, MIN_THUMB_HEIGHT);
      const maxTop = clientHeight - thumbHeight;
      const scrollable = scrollHeight - clientHeight;
      const top = scrollable > 0 ? (scrollTop / scrollable) * maxTop : 0;
      setThumb({ top, height: thumbHeight });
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

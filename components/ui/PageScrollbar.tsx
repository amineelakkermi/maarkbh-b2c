"use client";

import { useEffect, useState } from "react";
import { startThumbDrag, THUMB_DRAG_Y } from "./scrollThumbDrag";

const MIN_HEIGHT = 24;
const MIN_OVERFLOW = 24;

/** The page's own scrollbar, for every interface (platform, admin, employee, B2B, B2C): the browser's rail on <html> is hidden (globals.css),
 *  so it takes no width, and this thin thumb is drawn over the page's end edge instead (fixed, no box-model footprint, draggable) —
 *  the same overlay thumb ScrollArea, Drawer and Table use. Mounted once, in the root layout. */
export function PageScrollbar() {
  const [thumb, setThumb] = useState<{ top: number; height: number } | null>(null);
  // A drawer is open (it marks <html>): the page behind is locked and the drawer draws its own thumb, so this one hides.
  const [locked, setLocked] = useState(false);

  useEffect(() => {
    const root = document.documentElement;
    const sync = () => setLocked(root.hasAttribute("data-drawer-open"));
    sync();
    const mo = new MutationObserver(sync);
    mo.observe(root, { attributes: true, attributeFilter: ["data-drawer-open"] });
    return () => mo.disconnect();
  }, []);

  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const root = document.documentElement;
      const view = root.clientHeight;
      const total = root.scrollHeight;
      if (total - view < MIN_OVERFLOW) return setThumb(null);
      const height = Math.max(MIN_HEIGHT, (view / total) * view);
      const top = (window.scrollY / (total - view)) * (view - height);
      setThumb((p) => (p && Math.abs(p.top - top) < 0.5 && Math.abs(p.height - height) < 0.5 ? p : { top, height }));
    };
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    const ro = new ResizeObserver(schedule);
    ro.observe(document.body);
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      ro.disconnect();
      cancelAnimationFrame(raf);
    };
  }, []);

  if (!thumb || locked) return null;
  return (
    <div
      aria-hidden="true"
      className={`fixed z-[100] w-[4px] rounded-pill bg-mk-ink-300 ${THUMB_DRAG_Y}`}
      style={{ insetInlineEnd: 3, top: thumb.top, height: thumb.height }}
      onPointerDown={(e) => startThumbDrag(e, document.documentElement, "y")}
    />
  );
}

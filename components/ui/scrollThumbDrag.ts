import type { PointerEvent as ReactPointerEvent } from "react";

/** Classes that make an overlay scroll thumb draggable: it takes pointer events, darkens on hover / while held, and has an
 *  invisible, wider hit area (the ::before) so a 4px bar is still easy to grab. */
export const THUMB_DRAG_CLASS =
  "cursor-grab touch-none select-none before:absolute before:content-[''] hover:bg-mk-ink-400 active:cursor-grabbing active:bg-mk-ink-400";
export const THUMB_DRAG_Y = `${THUMB_DRAG_CLASS} before:-inset-x-2.5 before:inset-y-0`;
export const THUMB_DRAG_X = `${THUMB_DRAG_CLASS} before:-inset-y-2.5 before:inset-x-0`;

/** pointerdown handler for an overlay thumb: dragging it scrolls `scroller` by the same fraction the thumb travels along its track.
 *  `scroller` is the scrolling element (document.documentElement for the page). scrollLeft already carries the direction's sign
 *  (negative in RTL) and so does the pointer's dx, so one formula covers both. */
export function startThumbDrag(e: ReactPointerEvent<HTMLElement>, scroller: HTMLElement | null, axis: "x" | "y") {
  if (!scroller || e.button > 0) return;
  e.preventDefault();
  e.stopPropagation();
  const thumb = e.currentTarget;
  const y = axis === "y";
  const track = y ? scroller.clientHeight : scroller.clientWidth;
  const size = y ? thumb.offsetHeight : thumb.offsetWidth;
  const scrollable = (y ? scroller.scrollHeight : scroller.scrollWidth) - track;
  const free = track - size;
  if (free <= 0 || scrollable <= 0) return;
  const ratio = scrollable / free;
  const start = y ? e.clientY : e.clientX;
  const from = y ? scroller.scrollTop : scroller.scrollLeft;
  thumb.setPointerCapture(e.pointerId);
  const prevSelect = document.body.style.userSelect;
  document.body.style.userSelect = "none";
  const move = (ev: PointerEvent) => {
    const delta = ((y ? ev.clientY : ev.clientX) - start) * ratio;
    // "instant": the page may set scroll-behavior: smooth, which would make the content trail behind the pointer.
    scroller.scrollTo(y ? { top: from + delta, behavior: "instant" } : { left: from + delta, behavior: "instant" });
  };
  const end = () => {
    thumb.removeEventListener("pointermove", move);
    thumb.removeEventListener("pointerup", end);
    thumb.removeEventListener("pointercancel", end);
    document.body.style.userSelect = prevSelect;
  };
  thumb.addEventListener("pointermove", move);
  thumb.addEventListener("pointerup", end);
  thumb.addEventListener("pointercancel", end);
}

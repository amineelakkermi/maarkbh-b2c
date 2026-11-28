"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

const TARGET = "[title], [data-mk-tip]";

/** One tooltip for the whole app, in the design system's look (the same surface as <Tooltip>: .mk-surface + .mk-shadow-menu).
 *  Any element that carries a native `title` gets it: the first time the pointer or keyboard focus reaches the element, its `title` is
 *  moved to `data-mk-tip` (so the browser's own grey bubble never appears) and this bubble is shown instead. An element left with no
 *  text of its own keeps its accessible name through `aria-label`. Touch screens have no hover, so nothing shows there. */
export function GlobalTooltip() {
  // `tip` stays set after the bubble closes so the dropdown's exit motion can play; `shown` is what opens and closes it.
  const [tip, setTip] = useState<{ text: string; rect: { left: number; right: number; top: number; bottom: number } } | null>(null);
  const [shown, setShown] = useState(false);
  const bubble = useRef<HTMLDivElement>(null);
  const current = useRef<Element | null>(null);

  useEffect(() => {
    const canHover = window.matchMedia("(hover: hover)");
    const show = (el: Element) => {
      const text = el.getAttribute("title") ?? el.getAttribute("data-mk-tip") ?? "";
      if (el.hasAttribute("title")) {
        el.setAttribute("data-mk-tip", text);
        if (!el.hasAttribute("aria-label") && !(el.textContent ?? "").trim()) el.setAttribute("aria-label", text);
        el.removeAttribute("title");
      }
      if (!text.trim() || !canHover.matches) return;
      current.current = el;
      const r = el.getBoundingClientRect();
      setTip({ text, rect: { left: r.left, right: r.right, top: r.top, bottom: r.bottom } });
      // One frame closed, then open: the bubble arrives with the dropdown's motion.
      requestAnimationFrame(() => (current.current === el ? setShown(true) : undefined));
    };
    const hide = () => {
      current.current = null;
      setShown(false);
    };
    // A bubble only follows a pointer that is really moving: after a page change or a re-layout the browser re-fires "over" for a pointer that
    // is just resting on a control (the back button after navigating), which would pop the tip up with nobody asking for it.
    let lastMove = 0;
    let autoHide = 0;
    let dismissed: Element | null = null; // timed out while the pointer stayed on it: not shown again until the pointer leaves
    const reach = (e: Event) => {
      const el = (e.target as Element | null)?.closest?.(TARGET) ?? null;
      if (!el) return hide();
      if (el === current.current || el === dismissed) return;
      if (e.type === "pointerover" && performance.now() - lastMove > 300) return;
      // Keyboard focus only counts when it came from the keyboard (not from a tap or click that left the focus behind).
      if (e.type === "focusin" && !(e.target as Element).matches?.(":focus-visible")) return;
      show(el);
      // Like a native tooltip, it goes away by itself after a few seconds.
      window.clearTimeout(autoHide);
      autoHide = window.setTimeout(() => {
        dismissed = current.current;
        hide();
      }, 4000);
    };
    const onMove = (e: PointerEvent) => {
      if (!e.movementX && !e.movementY) return;
      lastMove = performance.now();
      // "over" can fire before the first real move of a pointer coming from rest, so a move onto a control shows its tip too.
      const el = (e.target as Element | null)?.closest?.(TARGET);
      if (el && el !== current.current) reach(e);
    };
    const leave = (e: Event) => {
      const to = (e as PointerEvent).relatedTarget as Node | null;
      if (dismissed && !(to && dismissed.contains(to))) dismissed = null;
      if (current.current && to && current.current.contains(to)) return;
      hide();
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && hide();
    document.addEventListener("pointermove", onMove);
    document.addEventListener("pointerover", reach);
    document.addEventListener("focusin", reach);
    document.addEventListener("pointerout", leave);
    document.addEventListener("focusout", hide);
    document.addEventListener("pointerdown", hide);
    // A press that opens something (a menu) closes the tip too: the focus it leaves behind would show it again over the opened panel.
    document.addEventListener("click", hide);
    document.addEventListener("keydown", onKey);
    window.addEventListener("scroll", hide, { capture: true, passive: true });
    return () => {
      document.removeEventListener("pointermove", onMove);
      window.clearTimeout(autoHide);
      document.removeEventListener("pointerover", reach);
      document.removeEventListener("focusin", reach);
      document.removeEventListener("pointerout", leave);
      document.removeEventListener("focusout", hide);
      document.removeEventListener("pointerdown", hide);
      document.removeEventListener("click", hide);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", hide, { capture: true });
    };
  }, []);

  // Placed from its real size: under the element, or above it when there is no room below and more above (the same rule as every dropdown);
  // centred on the element and nudged back when it would run past an edge.
  useLayoutEffect(() => {
    const el = bubble.current;
    if (!tip || !el) return;
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    const { rect } = tip;
    const spaceBelow = window.innerHeight - rect.bottom;
    const above = spaceBelow < h + 8 && rect.top > spaceBelow;
    el.style.left = `${Math.min(Math.max((rect.left + rect.right) / 2 - w / 2, 8), window.innerWidth - w - 8)}px`;
    el.style.top = `${above ? rect.top - 8 - h : rect.bottom + 8}px`;
  }, [tip]);

  if (!tip) return null;
  return createPortal(
    <div
      ref={bubble}
      role="tooltip"
      className={`mk-surface mk-shadow-menu mk-menu-motion mk-caption pointer-events-none fixed z-[400] w-max max-w-[min(20rem,calc(100vw-1rem))] rounded-md px-2.5 py-1.5 text-[13px] text-mk-ink-900 ${shown ? "open" : ""}`}
      style={{ left: 0, top: tip.rect.bottom + 8 }}
    >
      {tip.text}
    </div>,
    document.body,
  );
}

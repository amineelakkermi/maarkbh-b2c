"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Hand } from "lucide-react";

/** The full-bleed car carousel of the landing page, shared by every row of cars: swipe or drag, the card nearest the middle is the biggest while
 *  the others shrink, dim and blur, with a "drag" bubble that follows the mouse and dots below to jump to a card. */
export function CarCarousel<T>({
  items,
  keyOf,
  labelOf,
  renderItem,
  ariaLabel,
  hint,
  className = "mt-8 md:mt-10",
  compact = false,
  crisp = false,
}: {
  items: T[];
  keyOf: (item: T) => string;
  labelOf: (item: T) => string;
  renderItem: (item: T, index: number) => ReactNode;
  /** Names the row of dots. */
  ariaLabel: string;
  /** The standing "swipe or drag" line under the row (left out on a repeated row). */
  hint?: string;
  /** Spacing above the row. */
  className?: string;
  /** Less room above and below the row (a row among others on a page, not a section of its own). */
  compact?: boolean;
  /** For photos: no faded edges and no blur; the middle photo is in full colour, the others smaller and washed out. */
  crisp?: boolean;
}) {
  // Touch carousel: native scroll-snap (swipe on phones), plus drag with the mouse. The card nearest the middle is the active one: full
  // size while the others shrink and dim, which is what gives the row its depth. Dots below jump to a card.
  const trackRef = useRef<HTMLUListElement | null>(null);
  const [active, setActive] = useState(0);
  const drag = useRef({ down: false, moved: false, x: 0, left: 0 });
  function centerOf(i: number) {
    const el = trackRef.current;
    const li = el?.children[i] as HTMLElement | undefined;
    if (!el || !li) return 0;
    // offsetLeft and scrollLeft share one coordinate space (both run negative to the left in RTL), so no direction handling is needed.
    return li.offsetLeft + li.offsetWidth / 2 - el.clientWidth / 2;
  }
  // Glides the list to a scroll position with our own easing (the browser's snapping and smooth-scroll fight a hand drag and make the
  // landing jerk); snapping is switched off while it runs and restored at the end.
  const glide = useRef(0);
  function stopGlide() {
    cancelAnimationFrame(glide.current);
    glide.current = 0;
    if (trackRef.current) trackRef.current.style.scrollSnapType = "";
  }
  function glideTo(target: number) {
    const el = trackRef.current;
    if (!el) return;
    cancelAnimationFrame(glide.current);
    const from = el.scrollLeft;
    const dist = target - from;
    if (Math.abs(dist) < 1) {
      el.style.scrollSnapType = "";
      return;
    }
    const duration = Math.min(700, 320 + Math.abs(dist) * 0.45);
    const t0 = performance.now();
    el.style.scrollSnapType = "none";
    const ease = (t: number) => 1 - Math.pow(1 - t, 3); // ease-out cubic: fast start, long soft landing
    const frame = (now: number) => {
      const t = Math.min((now - t0) / duration, 1);
      el.scrollLeft = from + dist * ease(t);
      if (t < 1) glide.current = requestAnimationFrame(frame);
      else stopGlide();
    };
    glide.current = requestAnimationFrame(frame);
  }
  function goTo(i: number) {
    glideTo(centerOf(i));
  }
  // Which card is nearest the middle: runs on the list's own scroll event (and on resize).
  const nearest = useCallback((at?: number) => {
    const el = trackRef.current;
    if (!el) return 0;
    const mid = (at ?? el.scrollLeft) + el.clientWidth / 2;
    let best = 0;
    let dist = Infinity;
    Array.from(el.children).forEach((c, idx) => {
      const li = c as HTMLElement;
      const d = Math.abs(li.offsetLeft + li.offsetWidth / 2 - mid);
      if (d < dist) {
        dist = d;
        best = idx;
      }
    });
    return best;
  }, []);
  // Depth follows the scroll continuously (not in steps): each card's size, opacity and layer are worked out from its distance to the
  // middle on every scroll frame, so a card grows as it comes to the centre and shrinks as it leaves, with nothing to jump.
  const rafDepth = useRef(0);
  const applyDepth = useCallback(() => {
    rafDepth.current = 0;
    const el = trackRef.current;
    if (!el || el.children.length === 0) return;
    const first = el.children[0] as HTMLElement;
    const second = el.children[1] as HTMLElement | undefined;
    // One step between neighbours (the cards overlap a little, so it is narrower than a card).
    const pitch = second ? Math.abs(second.offsetLeft - first.offsetLeft) : first.offsetWidth;
    const mid = el.scrollLeft + el.clientWidth / 2;
    Array.from(el.children).forEach((c) => {
      const li = c as HTMLElement;
      // q: distance from the middle in card steps (0 = centre, 1 = next to it, 2 = the one after).
      const q = Math.abs(li.offsetLeft + li.offsetWidth / 2 - mid) / pitch;
      // Five cards read at once: the centre one big, two on each side smaller, softer and blurrier; the next ones are gone.
      // `crisp` (photos): the same continuous depth as the other rows — worked out from the distance to the middle on every scroll frame, so
      // nothing steps or jumps: the photo grows to full size and colour as it arrives and shrinks and washes out as it leaves.
      const t = Math.min(1, q);
      const scale = crisp ? Math.max(0.7, 1 - 0.16 * Math.min(q, 1.9)) : Math.max(0.78, 1.04 - 0.1 * q);
      const opacity = crisp
        ? q <= 1 ? 1 - 0.4 * q : q <= 2 ? 0.6 - 0.3 * (q - 1) : Math.max(0, 0.3 - 0.6 * (q - 2))
        : q <= 1 ? 1 - 0.2 * q : q <= 2 ? 0.8 - 0.35 * (q - 1) : Math.max(0, 0.45 - 0.75 * (q - 2));
      const blur = crisp ? 0 : q <= 1 ? 0 : Math.min(8, (q - 1) * 3);
      li.style.transform = `scale(${scale.toFixed(3)})`;
      li.style.opacity = opacity.toFixed(3);
      // `crisp`: no blur — the other photos read as a washed, matte print (lighter, flatter, less colour), eased in with the distance.
      li.style.filter = crisp
        ? t > 0.02
          ? `saturate(${(1 - 0.55 * t).toFixed(3)}) brightness(${(1 + 0.1 * t).toFixed(3)}) contrast(${(1 - 0.12 * t).toFixed(3)})`
          : ""
        : blur > 0.05
          ? `blur(${blur.toFixed(2)}px)`
          : "";
      // Lets a card's content react to being the centre one (e.g. a photo's name rising in): `[[data-active='1']_&]:…`.
      li.dataset.active = q < 0.5 ? "1" : "0";
      li.style.zIndex = String(Math.round(10 * (1 - Math.min(q, 1))));
      li.style.pointerEvents = opacity < 0.05 ? "none" : "";
    });
  }, [crisp]);
  // Runs on every scroll frame, in the same frame as the scroll itself, so a card's size never lags behind its position.
  const updateActive = useCallback(() => {
    applyDepth();
    setActive(nearest());
  }, [nearest, applyDepth]);
  useEffect(() => {
    window.addEventListener("resize", updateActive);
    const id = requestAnimationFrame(applyDepth);
    return () => {
      window.removeEventListener("resize", updateActive);
      cancelAnimationFrame(id);
      cancelAnimationFrame(rafDepth.current);
    };
  }, [updateActive, applyDepth, items.length]);

  // Mouse drag. Move / up are listened for on the window, so a drag that leaves the list (or runs over a card) keeps going; touch scrolls natively.
  // The "drag" bubble follows the mouse over the list (the native cursor is hidden there), so it is obvious the row can be dragged.
  const bubbleRef = useRef<HTMLDivElement>(null);
  // The bubble eases toward the mouse every frame (so it glides instead of snapping) and sleeps once it has settled.
  const bubble = useRef({ x: 0, y: 0, tx: 0, ty: 0, raf: 0, placed: false });
  const showBubble = (on: boolean) => {
    const b = bubbleRef.current;
    if (!b) return;
    if (on) b.setAttribute("data-show", "");
    else b.removeAttribute("data-show");
  };
  function tickBubble() {
    const st = bubble.current;
    const b = bubbleRef.current;
    if (!b) return;
    st.x += (st.tx - st.x) * 0.18;
    st.y += (st.ty - st.y) * 0.18;
    b.style.transform = `translate3d(${st.x.toFixed(1)}px, ${st.y.toFixed(1)}px, 0) translate(-50%, -50%)`;
    st.raf = Math.abs(st.tx - st.x) > 0.3 || Math.abs(st.ty - st.y) > 0.3 ? requestAnimationFrame(tickBubble) : 0;
  }
  useEffect(() => () => cancelAnimationFrame(bubble.current.raf), []);
  function moveBubble(e: React.PointerEvent<HTMLElement>) {
    const wrap = trackRef.current?.parentElement;
    if (!bubbleRef.current || !wrap || e.pointerType !== "mouse") return;
    const r = wrap.getBoundingClientRect();
    const st = bubble.current;
    st.tx = e.clientX - r.left;
    st.ty = e.clientY - r.top;
    if (!st.placed) {
      // First time: appear where the mouse is instead of flying in from the corner.
      st.x = st.tx;
      st.y = st.ty;
      st.placed = true;
    }
    if (!st.raf) st.raf = requestAnimationFrame(tickBubble);
    // Over a control (the heart) the real cursor comes back and the bubble steps aside.
    const onControl = !!(e.target as HTMLElement).closest("button");
    showBubble(!onControl || drag.current.down);
  }
  function onPointerDown(e: React.PointerEvent<HTMLUListElement>) {
    if (e.pointerType !== "mouse" || e.button !== 0) return;
    const el = trackRef.current!;
    stopGlide();
    drag.current = { down: true, moved: false, x: e.clientX, left: el.scrollLeft };
    el.style.scrollSnapType = "none";
    el.style.scrollBehavior = "auto";
    bubbleRef.current?.setAttribute("data-grabbing", "");
    // Pointer speed (px per ms, smoothed) so a flick carries on a little before the card settles.
    let lastX = e.clientX;
    let lastT = performance.now();
    let v = 0;
    const move = (ev: PointerEvent) => {
      const dx = ev.clientX - drag.current.x;
      if (Math.abs(dx) > 5) drag.current.moved = true;
      el.scrollLeft = drag.current.left - dx;
      const now = performance.now();
      const dt = Math.max(now - lastT, 1);
      v = 0.8 * v + 0.2 * ((ev.clientX - lastX) / dt);
      lastX = ev.clientX;
      lastT = now;
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      drag.current.down = false;
      el.style.scrollBehavior = "";
      bubbleRef.current?.removeAttribute("data-grabbing");
      // The card the drag was heading for: where it would coast to, at most two cards away from where it is.
      const idle = performance.now() - lastT > 80;
      const projected = el.scrollLeft - (idle ? 0 : v) * 260;
      const here = nearest();
      const there = nearest(projected);
      goTo(Math.max(here - 2, Math.min(here + 2, there)));
      // The click that follows a drag is swallowed in onClickCapture; clear the flag if no click comes.
      window.setTimeout(() => (drag.current.moved = false), 0);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  }
  if (items.length === 0) return null;
  // One card: nothing to swipe, so no track to scroll to the middle. It is simply centred, at the size the middle card of a longer row has
  // (the depth effect would otherwise leave it shrunken and off to one side).
  if (items.length === 1) {
    return (
      <div className={`relative w-screen ms-[calc(50%-50vw)] ${className}`}>
        <ul className={`m-0 flex list-none items-stretch justify-center overflow-x-clip px-4 ${compact ? "pb-16 pt-8 -mb-14" : "pb-[72px] pt-10 -mb-8"}`}>
          <li
            className={`mk-card-solid relative flex shrink-0 ${compact ? "w-[86vw] sm:w-[calc(30vw+2rem)] xl:w-[calc(18vw+2rem)]" : "w-[86vw] sm:w-[calc(33.333vw+2rem)] xl:w-[calc(20vw+2rem)]"}`}
            style={{ transform: "scale(1.04)" }}
          >
            {renderItem(items[0], 0)}
          </li>
        </ul>
      </div>
    );
  }

  return (
    <>
        <div className={`relative w-screen ms-[calc(50%-50vw)] ${className}`}>
          <ul
            ref={(el) => {
              trackRef.current = el;
              // The list mounts inside <Reveal>, so centring the first card (the cards overlap by a negative margin, which leaves scroll
              // position 0 slightly off) and setting the starting depth happen when the element really attaches.
              if (el && !el.dataset.ready) {
                el.dataset.ready = "1";
                requestAnimationFrame(() => {
                  el.scrollTo({ left: centerOf(0), behavior: "instant" });
                  applyDepth();
                  setActive(nearest());
                });
              }
            }}
            onScroll={updateActive}
            onTouchStart={stopGlide}
            onWheel={stopGlide}
            onPointerDown={onPointerDown}
            onPointerMove={moveBubble}
            onPointerEnter={(e) => {
              bubble.current.placed = false;
              moveBubble(e);
            }}
            onPointerLeave={() => {
              if (!drag.current.down) showBubble(false);
            }}
            onDragStart={(e) => e.preventDefault()}
            onClickCapture={(e) => {
              // A drag is not a click on the card under the pointer.
              if (drag.current.moved) {
                e.preventDefault();
                e.stopPropagation();
              }
            }}
            className={`mk-scrollbar-none relative flex touch-pan-x touch-pan-y snap-x snap-mandatory items-stretch gap-0 overflow-x-auto ${compact ? "px-[calc(7vw+1rem)] sm:px-[35vw] xl:px-[41vw]" : "px-[calc(7vw+1rem)] sm:px-[33.333vw] xl:px-[40vw]"} ${compact ? "pb-16 pt-8 -mb-14" : "pb-[72px] pt-10 -mb-8"} sm:[@media(hover:hover)_and_(pointer:fine)]:cursor-none sm:[@media(hover:hover)_and_(pointer:fine)]:[&_a]:!cursor-none sm:[@media(hover:hover)_and_(pointer:fine)]:[&_button]:!cursor-pointer ${crisp ? "" : "[mask-image:linear-gradient(to_right,transparent,black_5%,black_95%,transparent)]"} [&_a]:[-webkit-user-drag:none] [&_img]:[-webkit-user-drag:none]`}
          >
            {items.map((item, idx) => (
              <li
                key={keyOf(item)}
                className={`mk-card-solid relative -mx-4 flex shrink-0 snap-center select-none will-change-transform ${compact ? "w-[86vw] sm:w-[calc(30vw+2rem)] xl:w-[calc(18vw+2rem)]" : "w-[86vw] sm:w-[calc(33.333vw+2rem)] xl:w-[calc(20vw+2rem)]"}`}
              >
                {renderItem(item, idx)}
              </li>
            ))}
          </ul>
          {/* Follows the mouse over the row (hidden on touch screens): a hand and "drag", pressed in while dragging. */}
          <div
            ref={bubbleRef}
            aria-hidden="true"
            className="group pointer-events-none absolute left-0 top-0 z-20 hidden h-14 w-14 items-center justify-center rounded-full bg-mk-blue-500 text-white opacity-0 shadow-xl scale-50 transition-[opacity,scale] duration-300 ease-out data-[show]:scale-100 data-[show]:opacity-100 data-[grabbing]:!scale-90 sm:[@media(hover:hover)_and_(pointer:fine)]:flex"
          >
            <Hand size={22} className="transition-transform duration-300 group-data-[grabbing]:scale-90" />
          </div>
        </div>
        {/* A standing hint for everyone (touch screens included): the hand swipes sideways. */}
        {hint && (
          <p className="mk-caption mt-3 flex items-center justify-center gap-2 text-mk-ink-500">
            <Hand size={14} className="animate-[mk-hand-swipe_1.8s_ease-in-out_infinite]" aria-hidden="true" />
            {hint}
          </p>
        )}
        {items.length > 1 && (
        <div className={`flex items-center justify-center gap-2 ${compact ? "mt-4" : "mt-5"}`} role="tablist" aria-label={ariaLabel}>
          {items.map((it, idx) => (
            <button
              key={keyOf(it)}
              type="button"
              role="tab"
              aria-selected={idx === active}
              aria-label={labelOf(it)}
              onClick={() => goTo(idx)}
              className={`cursor-pointer rounded-pill border-0 p-0 transition-[width,background-color] duration-300 ease-out ${compact ? "h-1.5" : "h-2"} ${idx === active ? `${compact ? "w-7" : "w-9"} bg-mk-blue-500 shadow-md shadow-mk-blue-500/30` : `${compact ? "w-1.5" : "w-2"} bg-mk-ink-300 hover:bg-mk-ink-400`}`}
            />
          ))}
        </div>
        )}
    </>
  );
}

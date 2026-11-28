"use client";

import { forwardRef, useState, type HTMLAttributes, type ReactNode } from "react";
import { useScrollThumb } from "./useScrollThumb";
import { useScrollThumbX } from "./useScrollThumbX";
import { startThumbDrag, THUMB_DRAG_X, THUMB_DRAG_Y } from "./scrollThumbDrag";

interface ScrollAreaProps extends HTMLAttributes<HTMLDivElement> {
  /** The direction that scrolls. Default "y". */
  axis?: "x" | "y";
  /** Class names for the scrolling element itself (padding, gap, divide-…). The wrapper takes `className` — its size. */
  contentClassName?: string;
  children: ReactNode;
}

/** The app's scroll surface: the content scrolls natively (so wheel, touch, keyboard and find-in-page all work) with the browser's
 *  rail hidden, and a thin thumb is drawn over its edge — absolutely positioned, so it has no box-model footprint and padding
 *  stays exactly as authored. Same thumb the Drawer and Table use (useScrollThumb / useScrollThumbX), as one component.
 *
 *  `className` sizes the wrapper (`max-h-64`, `flex-1 min-h-0`, `h-80`…); the scrolling element fills it and honours a max
 *  height. The thumb only exists while the content actually overflows. The page's own scroll stays the browser's. */
const ScrollArea = forwardRef<HTMLDivElement, ScrollAreaProps>(function ScrollArea({ axis = "y", className = "", contentClassName = "", children, ...props }, ref) {
  const [el, setEl] = useState<HTMLDivElement | null>(null);
  const v = useScrollThumb(axis === "y" ? el : null);
  const h = useScrollThumbX(axis === "x" ? el : null);

  return (
    // `relative` is only the default: a caller that positions the wrapper itself (absolute / fixed / sticky) must not lose to it.
    <div ref={ref} className={`${/(^|\s)(absolute|fixed|sticky|relative)(\s|$)/.test(className) ? "" : "relative"} flex flex-col ${className}`} {...props}>
      <div
        ref={setEl}
        className={`mk-scrollbar-none min-h-0 ${axis === "y" ? "flex-1 overflow-y-auto" : "overflow-x-auto"} ${contentClassName}`}
      >
        {children}
      </div>
      {axis === "y" && v && (
        <div
          aria-hidden="true"
          className={`absolute w-[4px] rounded-pill bg-mk-ink-300 transition-colors duration-base ease-standard ${THUMB_DRAG_Y}`}
          style={{ insetInlineEnd: 4, top: v.top, height: v.height }}
          onPointerDown={(e) => startThumbDrag(e, el, "y")}
        />
      )}
      {axis === "x" && h && (
        <div
          aria-hidden="true"
          className={`absolute bottom-1 h-[4px] rounded-pill bg-mk-ink-300 transition-colors duration-base ease-standard ${THUMB_DRAG_X}`}
          style={{ insetInlineStart: h.left, width: h.width }}
          onPointerDown={(e) => startThumbDrag(e, el, "x")}
        />
      )}
    </div>
  );
});

export { ScrollArea };
export type { ScrollAreaProps };

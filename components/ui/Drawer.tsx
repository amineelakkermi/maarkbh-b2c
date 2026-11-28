"use client";

import { createContext, useContext, useEffect, useState, ReactNode, HTMLAttributes } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { IconButton } from "./IconButton";
import { useScrollThumb } from "./useScrollThumb";
import { startThumbDrag, THUMB_DRAG_Y } from "./scrollThumbDrag";

/** Keep in sync with the mk-drawer-out duration (180ms) in app/globals.css. */
const DRAWER_EXIT_MS = 180;

interface DrawerProps {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  /** Disable the Escape-to-close and backdrop-click-to-close behavior. */
  dismissible?: boolean;
}

/** The drawer's header and footer bands, outside the part that scrolls: DrawerHeader and DrawerFooter move themselves there from
 *  wherever they are written inside the drawer. */
const DrawerBands = createContext<{ head: HTMLElement | null; foot: HTMLElement | null } | null>(null);

/** Backdrop + slide-in panel, built on the existing .mk-drawer /
 * .mk-drawer-backdrop CSS (see app/globals.css) so it matches every
 * hand-rolled drawer already in the app. .mk-drawer only owns position/
 * shape; .mk-drawer-body (inner) owns padding + scrolling. The scrollbar
 * itself is a decorative, absolutely positioned overlay thumb (see
 * useScrollThumb) rather than the browser's native rail — a native
 * scrollbar, even hidden or thin-styled, still reserves real box-model
 * space that has to be compensated on the opposite side to look
 * symmetric, and that reservation is inconsistent enough across
 * browsers/platforms that every compensation attempt threw padding off
 * by a few px somewhere. An overlay thumb has no box-model footprint, so
 * padding stays exactly as authored no matter what. */
function Drawer({ open, onClose, children, dismissible = true }: DrawerProps) {
  const [bodyEl, setBodyEl] = useState<HTMLDivElement | null>(null);
  const thumb = useScrollThumb(bodyEl);
  const [head, setHead] = useState<HTMLDivElement | null>(null);
  const [foot, setFoot] = useState<HTMLDivElement | null>(null);

  // Stay mounted for the exit animation (same slide as the entrance, reversed).
  // The last rendered children are kept so the panel doesn't go blank while it
  // slides out (callers often unmount their content the moment they close).
  // Both are adjusted while rendering (React's "derive state from props" pattern), not from an effect.
  const [mounted, setMounted] = useState(open);
  const [lastChildren, setLastChildren] = useState<ReactNode>(children);
  if (open && !mounted) setMounted(true);
  if (open && lastChildren !== children) setLastChildren(children);

  useEffect(() => {
    if (open) return;
    const t = setTimeout(() => setMounted(false), DRAWER_EXIT_MS);
    return () => clearTimeout(t);
  }, [open]);

  // The page behind must not scroll (or show its own scrollbar next to the drawer's thumb) while the drawer is open.
  useEffect(() => {
    if (!open) return;
    const root = document.documentElement;
    const prev = root.style.overflow;
    const prevGutter = root.style.scrollbarGutter;
    root.style.overflow = "hidden";
    // Some pages reserve the scrollbar's gutter (scrollbar-gutter: stable): release it too, or an empty strip is left beside the drawer.
    root.style.scrollbarGutter = "auto";
    // The page's own overlay thumb (PageScrollbar) hides while the drawer is open, so only the drawer's thumb shows.
    root.dataset.drawerOpen = "";
    return () => {
      delete root.dataset.drawerOpen;
      root.style.overflow = prev;
      root.style.scrollbarGutter = prevGutter;
    };
  }, [open]);

  useEffect(() => {
    if (!open || !dismissible) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, dismissible, onClose]);

  if (!open && !mounted) return null;

  const state = open ? "open" : "closed";

  return (
    <>
      <div className="mk-drawer-backdrop" data-state={state} onClick={dismissible && open ? onClose : undefined} />
      <div className="mk-drawer" data-state={state} role="dialog" aria-modal="true">
        <DrawerBands.Provider value={{ head, foot }}>
          <div ref={setHead} className="mk-drawer-head" />
          <div className="mk-drawer-main">
            <div ref={setBodyEl} className="mk-drawer-body mk-scrollbar-none flex flex-col">{open ? children : lastChildren}</div>
            {thumb && (
              <div
                className={`absolute w-[4px] rounded-pill bg-mk-ink-300 transition-colors duration-base ease-standard ${THUMB_DRAG_Y}`}
                style={{ insetInlineEnd: 10, top: thumb.top, height: thumb.height }}
                onPointerDown={(e) => startThumbDrag(e, bodyEl, "y")}
              />
            )}
          </div>
          <div ref={setFoot} className="mk-drawer-foot border-t border-mk-border" />
        </DrawerBands.Provider>
      </div>
    </>
  );
}

interface DrawerHeaderProps extends Omit<HTMLAttributes<HTMLDivElement>, "title"> {
  title: ReactNode;
  sub?: ReactNode;
  onClose: () => void;
}

function DrawerHeader({ title, sub, onClose, className = "", ...props }: DrawerHeaderProps) {
  const bands = useContext(DrawerBands);
  const header = (
    // Default bottom margin only when the caller doesn't set its own: two mb-*
    // classes on one element resolve by stylesheet order, not class order, so
    // "mb-0" passed in used to lose to the built-in mb-5.
    <div className={`flex items-start justify-between gap-3 shrink-0 ${/(^|\s)mb-/.test(className) ? "" : "mb-4"} ${className}`} {...props}>
      <div className="min-w-0">
        <div className="mk-card-title text-mk-fg">{title}</div>
        {sub && <div className="mk-caption text-mk-fg-elevated mt-1">{sub}</div>}
      </div>
      <IconButton size="sm" variant="tonal" onClick={onClose} aria-label="Close">
        <X size={16} />
      </IconButton>
    </div>
  );
  if (!bands) return header;
  return bands.head ? createPortal(header, bands.head) : null;
}

type DrawerFooterProps = HTMLAttributes<HTMLDivElement>;

function DrawerFooter({ className = "", children, ...props }: DrawerFooterProps) {
  const bands = useContext(DrawerBands);
  const footer = (
    <div className={`flex items-center justify-end gap-3 mt-6 pt-4 border-t border-mk-border shrink-0 ${className}`} {...props}>
      {children}
    </div>
  );
  if (!bands) return footer;
  return bands.foot ? createPortal(footer, bands.foot) : null;
}

export { Drawer, DrawerHeader, DrawerFooter };
export type { DrawerProps };

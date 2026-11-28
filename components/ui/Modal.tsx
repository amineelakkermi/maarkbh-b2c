"use client";

import { createContext, useContext, useEffect, useState, useSyncExternalStore, HTMLAttributes, ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { IconButton } from "./IconButton";
import { ScrollArea } from "./ScrollArea";

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  children: ReactNode;
  /** Extra controls rendered in the header, before the close button. */
  headerActions?: ReactNode;
  className?: string;
  variant?: "fullscreen" | "centered";
  /** Centered only: no body padding, for content that runs edge to edge (a table picker, a map, a photo, a document preview). Every other body
   *  gets the one standard padding (16px, 24px from sm up) on all four sides, so call sites add none of their own. */
  flush?: boolean;
  /** Centered only: the header floats over the content (a photo viewer) instead of taking its own row: white title and close button on a soft
   *  dark fade, so the image runs to the top edge. */
  overlayHeader?: boolean;
  /** Centered only: a click outside the dialog closes it. Off by default — a dialog with actions (a form, a confirmation, a payment) is only left through its own
   *  buttons or the close button, so a stray click never loses what was typed. On for the ones that only show something (a preview, a photo). */
  dismissOnOutside?: boolean;
  /** Centered only: wrap the body in a ScrollArea (default true). Set false when the child manages its own internal scroll region (e.g. fixed tabs above a scrolling form body). */
  scrollable?: boolean;
  /** Centered, without a title: leave out the floating close button, for a step whose own "back" row takes its place (Escape still
   *  closes). */
  hideClose?: boolean;
  size?: "sm" | "md" | "lg" | "xl" | "2xl" | "3xl" | "4xl" | "5xl" | "6xl" | "full" | "contract";
}

/** The dialog's footer band, below the part that scrolls. `undefined` outside a Modal. */
const ModalBand = createContext<HTMLElement | null | undefined>(undefined);

/** A dialog's actions. Written anywhere inside a Modal's content, they show in a band pinned under the scrolling body, so the body
 *  scrolls between the header and the actions. Lay them out with `className` (a row with a 12px gap by default). A submit button
 *  in here names its form with the `form` attribute, as it is no longer inside it. */
function ModalFooter({ className = "", children, ...props }: HTMLAttributes<HTMLDivElement>) {
  const band = useContext(ModalBand);
  const row = (
    <div className={`flex gap-3 ${className}`} {...props}>
      {children}
    </div>
  );
  if (band === undefined) return row;
  return band ? createPortal(row, band) : null;
}

/** How long the exit motion lasts (the .mk-dialog-out / .mk-backdrop-out durations in globals.css). */
const EXIT_MS = 220;

/** Full-screen overlay or centered modal dialog: backdrop + header (title + close) + body slot. */
function Modal({
  open,
  onClose,
  title: titleProp,
  children: childrenProp,
  headerActions: actionsProp,
  className = "",
  variant = "fullscreen",
  size = "4xl",
  flush = false,
  overlayHeader = false,
  dismissOnOutside = false,
  scrollable = true,
  hideClose = false,
}: ModalProps) {
  useEffect(() => {
    if (!open) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  // Drawn on <body>, outside whatever stacking context the page puts it in: a dialog must sit over everything, headers included.
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );

  // It leaves the way it arrived: after `open` turns false the dialog stays mounted for the exit motion, showing what it showed last (its
  // callers often empty the content the moment they close it, which would otherwise collapse it while it fades).
  const [band, setBand] = useState<HTMLDivElement | null>(null);
  const [present, setPresent] = useState(open);
  const [snap, setSnap] = useState({ title: titleProp, children: childrenProp, headerActions: actionsProp });
  if (open) {
    if (!present) setPresent(true);
    if (snap.title !== titleProp || snap.children !== childrenProp || snap.headerActions !== actionsProp) {
      setSnap({ title: titleProp, children: childrenProp, headerActions: actionsProp });
    }
  }
  useEffect(() => {
    if (open || !present) return;
    const t = window.setTimeout(() => setPresent(false), EXIT_MS);
    return () => window.clearTimeout(t);
  }, [open, present]);
  const leaving = !open;
  const { title, children, headerActions } = open ? { title: titleProp, children: childrenProp, headerActions: actionsProp } : snap;
  if (!present || !mounted) return null;

  if (variant === "centered") {
    const sizeClasses: Record<string, string> = {
      sm: "max-w-sm",
      md: "max-w-md",
      lg: "max-w-lg",
      xl: "max-w-xl",
      "2xl": "max-w-2xl",
      "3xl": "max-w-3xl",
      "4xl": "max-w-4xl",
      "5xl": "max-w-5xl",
      "6xl": "max-w-6xl",
      // One contract page (794px) + 24px gutters on each side + the dialog's 1px borders.
      contract: "max-w-[844px]",
      full: "max-w-[95vw]",
    };

    const maxW = sizeClasses[size] || "max-w-4xl";

    return createPortal(
      <div data-lenis-prevent className={`fixed inset-0 z-[200] flex items-center justify-center p-2 sm:p-4 md:p-6 bg-black/65 backdrop-blur-md ${leaving ? "mk-backdrop-out pointer-events-none" : "mk-backdrop-in"}`}>
        <div className="fixed inset-0" onClick={dismissOnOutside ? onClose : undefined} />
        <div
          role="dialog"
          aria-modal="true"
          aria-label={typeof title === "string" ? title : undefined}
          className={`${leaving ? "mk-dialog-out" : "mk-dialog-in"} relative flex flex-col w-full ${maxW} max-h-[96vh] sm:max-h-[92vh] mk-surface rounded-2xl shadow-xl overflow-hidden border border-mk-border ${className}`}
          onClick={(e) => e.stopPropagation()}
        >
          {title || headerActions ? (
            <div
              className={
                overlayHeader
                  ? "absolute inset-x-0 top-0 z-20 flex items-center justify-between gap-2 bg-gradient-to-b from-black/45 to-transparent px-4 pb-8 pt-4 sm:px-6 sm:pt-6"
                  : "flex items-center justify-between px-4 sm:px-6 pt-4 sm:pt-6 pb-0 shrink-0 gap-2"
              }
            >
              <div className={`mk-card-title truncate min-w-0 ${overlayHeader ? "text-white [text-shadow:0_1px_8px_rgba(0,0,0,0.35)]" : "text-mk-fg"}`}>{title}</div>
              <div className="flex items-center gap-2 shrink-0">
                {headerActions}
                <IconButton
                  size="sm"
                  variant="tonal"
                  className={overlayHeader ? "!bg-white/20 !text-white backdrop-blur-md hover:!bg-white/30 hover:!text-white" : ""}
                  onClick={onClose}
                  aria-label="Close"
                >
                  <X size={16} />
                </IconButton>
              </div>
            </div>
          ) : hideClose ? null : (
            // No title: no header row at all — just the close button floating in the corner.
            <div className="absolute top-4 end-4 sm:top-6 sm:end-6 z-10">
              <IconButton size="sm" variant="tonal" onClick={onClose} aria-label="Close">
                <X size={16} />
              </IconButton>
            </div>
          )}
          <ModalBand.Provider value={band}>
            {scrollable ? (
              <ScrollArea className="flex-1 min-h-0">
                <div className={flush ? undefined : "p-4 sm:p-6"}>{children}</div>
              </ScrollArea>
            ) : (
              <div className={`flex-1 min-h-0 flex flex-col overflow-hidden ${flush ? "" : "p-4 sm:p-6"}`}>
                {children}
              </div>
            )}
          </ModalBand.Provider>
          <div ref={setBand} className="shrink-0 border-t border-mk-border px-4 py-3 empty:hidden sm:px-6 sm:py-4" />
        </div>
      </div>
    ,
      document.body,
    );
  }

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={typeof title === "string" ? title : undefined}
      data-lenis-prevent
      className={`fixed inset-0 z-[200] flex flex-col mk-surface ${leaving ? "mk-backdrop-out pointer-events-none" : "mk-backdrop-in"}`}
    >
      <div className={`flex items-center justify-between px-4 sm:px-6 pt-4 sm:pt-6 pb-3 sm:pb-4 shrink-0 gap-2 ${className}`}>
        <div className="mk-card-title text-mk-fg truncate min-w-0">{title}</div>
        <div className="flex items-center gap-2 shrink-0">
          {headerActions}
          <IconButton size="sm" variant="tonal" onClick={onClose} aria-label="Close">
            <X size={16} />
          </IconButton>
        </div>
      </div>
      <ModalBand.Provider value={band}>
        <div className="flex-1 min-h-0 relative">{children}</div>
      </ModalBand.Provider>
      <div ref={setBand} className="shrink-0 border-t border-mk-border px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 empty:hidden sm:px-6" />
    </div>,
    document.body,
  );
}

export { Modal, ModalFooter };
export type { ModalProps };

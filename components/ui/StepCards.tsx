import { forwardRef, type HTMLAttributes, type ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { Card } from "./Card";

interface StepCardItem {
  icon: LucideIcon;
  label: string;
  /** Optional one-line supporting copy under the label. */
  description?: string;
  /** Illustrative UI thumbnail for this step — a simplified mockup, never a
   *  real screenshot. Falls back to a generic placeholder frame. */
  thumbnail?: ReactNode;
}

interface StepCardsProps extends Omit<HTMLAttributes<HTMLOListElement>, "children"> {
  steps: StepCardItem[];
  /** Column count from `lg` up. 3 (default) is the original "9 items → 3
   *  even rows" layout; 2 suits a smaller group (e.g. 3 items → a 2-up row
   *  plus one) where a wider card with more room for its description reads
   *  better than a third, narrower column. Single column below `lg`
   *  either way. Ignored when `layout="track"`. */
  columns?: 2 | 3;
  /** "grid" (default): wraps into `columns` at `lg`, single column below —
   *  every card the same width, sized to fill its row.
   *  "track": a single non-wrapping row of fixed-width cards at every
   *  breakpoint (per feedback — an earlier version of this fell back to a
   *  plain stacked column below `lg`; the caller now decides how many cards
   *  fit per page at each width via --step-card-w instead, so the row
   *  itself no longer needs its own breakpoint). Meant to sit inside a
   *  parent that clips it (`overflow-hidden`) and drives it with its own
   *  `transform: translateX(...)` — e.g. a horizontal reveal tied to how
   *  far the page has scrolled through a pinned section — rather than
   *  wrapping like a normal grid. The component itself has no opinion on
   *  what drives that transform; it only lays the cards out so one exists
   *  to apply. */
  layout?: "grid" | "track";
}

function PlaceholderThumbnail() {
  return (
    <div className="flex flex-col gap-2 p-3">
      <div className="h-2 w-2/3 rounded-pill bg-mk-ink-200" />
      <div className="h-2 w-full rounded-pill bg-mk-ink-100" />
      <div className="h-2 w-1/2 rounded-pill bg-mk-ink-100" />
    </div>
  );
}

/** The 3-dot window chrome above every thumbnail — generic app-window
 *  furniture (not a real title bar, no traffic-light colors), just enough
 *  to read the box below it as "a screen", the same clarifying job a
 *  number badge used to do, without claiming to be an actual screenshot
 *  (OQ-B08). */
function ThumbnailFrame({ children }: { children: ReactNode }) {
  return (
    <div className="mt-auto overflow-hidden rounded-md border border-mk-border">
      <div className="flex items-center gap-1 border-b border-mk-border bg-mk-bg-elevated px-2.5 py-2" aria-hidden="true">
        <span className="h-1.5 w-1.5 rounded-pill bg-mk-ink-200" />
        <span className="h-1.5 w-1.5 rounded-pill bg-mk-ink-200" />
        <span className="h-1.5 w-1.5 rounded-pill bg-mk-ink-200" />
      </div>
      {children}
    </div>
  );
}

/**
 * A journey of self-contained cards (icon + label + description + a small
 * illustrative thumbnail framed as a mini app window), instead of an
 * abstract rail — each step reads as a real screen rather than a bare
 * milestone. No number badge: the window-chrome frame around the thumbnail
 * is what marks it as "a screen", not a count. Single column below lg, a
 * 3-wide (or `columns={2}`) grid from lg up.
 */
const StepCards = forwardRef<HTMLOListElement, StepCardsProps>(
  ({ steps, columns = 3, layout = "grid", className = "", ...props }, ref) => {
    const listClassName =
      layout === "track"
        ? "flex flex-row flex-nowrap gap-4 p-0"
        : `grid grid-cols-1 gap-4 p-0 ${columns === 2 ? "lg:grid-cols-2" : "lg:grid-cols-3"}`;

    return (
      <ol ref={ref} className={`list-none ${listClassName} ${className}`} {...props}>
        {steps.map((step) => {
          const Icon = step.icon;
          // Falls back to 320px so the track layout still renders sanely if
          // a caller doesn't set --step-card-w (e.g. before its own
          // measurement effect runs, or a caller that never measures at
          // all) — a caller that wants an exact N-per-page fit should set
          // it via the `<ol>`'s own inline style.
          return (
            <li key={step.label} className={layout === "track" ? "w-[var(--step-card-w,320px)] shrink-0" : ""}>
              <Card hover={false} shadow={false} className="flex h-full flex-col gap-3">
                <div className="flex items-center gap-2">
                  <Icon size={16} className="shrink-0 text-mk-blue-500" />
                  <div className="mk-label text-pretty text-mk-ink-900">{step.label}</div>
                </div>
                {step.description && <p className="mk-caption text-mk-ink-600">{step.description}</p>}
                <ThumbnailFrame>{step.thumbnail ?? <PlaceholderThumbnail />}</ThumbnailFrame>
              </Card>
            </li>
          );
        })}
      </ol>
    );
  }
);

StepCards.displayName = "StepCards";
export { StepCards };
export type { StepCardsProps, StepCardItem };

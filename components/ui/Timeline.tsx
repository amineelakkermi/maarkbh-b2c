import { forwardRef, type HTMLAttributes } from "react";
import type { LucideIcon } from "lucide-react";
import { ScrollArea } from "./ScrollArea";

type TimelineTone = "light" | "dark";

interface TimelineStage {
  label: string;
  /** Optional supporting line under the stage name. */
  caption?: string;
  icon?: LucideIcon;
}

interface TimelineProps extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  stages: TimelineStage[];
  /** "dark" is for a fixed-dark surface (mk-midnight — see globals.css'
   *  own dark-mode override on .bg-mk-midnight, which keeps it dark
   *  regardless of the page's own light/dark toggle). No dedicated dark-
   *  band tokens: the same primary blue as the light tone for the
   *  node/icon (the brand accent stays present on dark surfaces, not
   *  swapped for a neutral), and white at full/reduced opacity — on the
   *  existing tokens only — for the text, which needs to hold contrast
   *  reliably rather than lean on blue's own. */
  tone?: TimelineTone;
}

const TONE: Record<TimelineTone, { track: string; node: string; label: string; caption: string; icon: string }> = {
  light: {
    track: "bg-mk-ink-200",
    node: "bg-mk-blue-500",
    label: "text-mk-ink-900",
    caption: "text-mk-ink-600",
    icon: "text-mk-blue-500",
  },
  dark: {
    track: "bg-mk-white/15",
    node: "bg-mk-blue-500",
    label: "text-mk-white",
    caption: "text-mk-white/70",
    icon: "text-mk-blue-500",
  },
};

/**
 * Horizontal stage track: a continuous hairline threaded through one node per
 * stage, with the stage name beneath it. Distinct on purpose from Stepper's
 * numbered rail — this shows a repeating cycle, not an ordered setup journey.
 *
 * The track is drawn as two half-segments either side of each node inside the
 * same flex row, so adjacent stages' segments meet exactly with no absolute
 * positioning, and the run stops cleanly at the first and last node. Below lg
 * the stages keep their width and the track scrolls sideways rather than
 * collapsing into a vertical list, which would read as a second Stepper.
 */
const Timeline = forwardRef<HTMLDivElement, TimelineProps>(
  ({ stages, tone = "light", className = "", ...props }, ref) => {
    const t = TONE[tone];

    return (
      <ScrollArea ref={ref} axis="x" className={className} contentClassName="pb-3" {...props}>
        <ol className="flex min-w-full list-none p-0">
          {stages.map((stage, index) => {
            const Icon = stage.icon;
            const isFirst = index === 0;
            const isLast = index === stages.length - 1;

            return (
              <li key={stage.label} className="flex w-28 shrink-0 flex-col items-center lg:w-auto lg:flex-1">
                <div className="flex h-3 w-full items-center" aria-hidden="true">
                  <span className={`h-px flex-1 ${isFirst ? "bg-transparent" : t.track}`} />
                  <span className={`h-3 w-3 shrink-0 rounded-pill ${t.node}`} />
                  <span className={`h-px flex-1 ${isLast ? "bg-transparent" : t.track}`} />
                </div>

                {Icon && <Icon size={16} className={`mt-4 shrink-0 ${t.icon}`} />}
                <div className={`mk-label mt-3 px-2 text-center text-pretty ${t.label}`}>{stage.label}</div>
                {stage.caption && (
                  <p className={`mk-caption mt-1 px-2 text-center ${t.caption}`}>{stage.caption}</p>
                )}
              </li>
            );
          })}
        </ol>
      </ScrollArea>
    );
  }
);

Timeline.displayName = "Timeline";
export { Timeline };
export type { TimelineProps, TimelineStage, TimelineTone };

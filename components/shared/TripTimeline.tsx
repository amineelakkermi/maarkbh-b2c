import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

/** The trip inside a request's summary card, one look for every kind of booking: stops joined by a line (a filled dot for the first,
 *  a ring for the ones after it), and under them one line that says how long or how much the trip is. */
export function TimelineStop({
  first,
  last,
  label,
  title,
  caption,
  end,
}: {
  first: boolean;
  last: boolean;
  label: ReactNode;
  title: ReactNode;
  caption?: ReactNode;
  /** What this stop costs, at the far end of its label. */
  end?: ReactNode;
}) {
  return (
    <div className="flex gap-3">
      {/* The dot and the line to the next stop: the line starts and ends the same 6px from the dots it joins. */}
      <div className="flex w-3 shrink-0 flex-col items-center">
        <span className={`mt-1.5 h-3 w-3 shrink-0 rounded-full border-2 border-mk-ink-700 ${first ? "bg-mk-ink-700" : "bg-transparent"}`} aria-hidden="true" />
        {!last && <span className="mt-1.5 w-0.5 flex-1 rounded-full bg-mk-ink-500" aria-hidden="true" />}
      </div>
      <div className={`flex min-w-0 flex-1 flex-col gap-1 ${last ? "" : "pb-4"}`}>
        <p className="mk-caption text-mk-ink-500">{label}</p>
        <p className="mk-body-sm flex flex-wrap items-center gap-x-2 font-medium text-mk-ink-900">{title}</p>
        {caption && <p className="mk-caption text-mk-ink-600">{caption}</p>}
      </div>
      {end && <span className="mk-label shrink-0 whitespace-nowrap text-mk-ink-900">{end}</span>}
    </div>
  );
}

/** The line under the stops: its icon sits in the timeline's own column, so it starts where the stops' text does. */
export function TimelineFact({ icon: Icon, label, value, caption }: { icon: LucideIcon; label: ReactNode; value: ReactNode; caption?: ReactNode }) {
  return (
    <div className="mt-3 flex items-start gap-3 border-t border-mk-border pt-3">
      <span className="mt-1 flex w-3 shrink-0 justify-center text-mk-ink-700">
        <Icon size={12} aria-hidden="true" />
      </span>
      <div className="flex min-w-0 flex-col gap-1">
        <p className="flex flex-wrap items-baseline gap-x-2">
          <span className="mk-caption text-mk-ink-500">{label}</span>
          <span className="mk-body-sm font-medium text-mk-ink-900">{value}</span>
        </p>
        {caption && <p className="mk-caption text-mk-ink-600">{caption}</p>}
      </div>
    </div>
  );
}

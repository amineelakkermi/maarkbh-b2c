import { ReactNode } from "react";

/** Stacked label over value — the cell of a 2-column info grid (contract details, customer facts…). */
function InfoCell({ label, value }: { label: ReactNode; value: ReactNode }) {
  return (
    <div className="min-w-0">
      <div className="mk-caption text-mk-ink-500 mb-1">{label}</div>
      <div className="mk-label text-mk-ink-900">{value}</div>
    </div>
  );
}

/** One label/value line of a price breakdown — borderless; spacing comes from the parent's gap.
 *  tone="blue" highlights a pending / live line (e.g. a contract extension being configured). */
function PriceLine({ label, value, tone }: { label: ReactNode; value: ReactNode; tone?: "blue" }) {
  return (
    <div className={`flex items-center justify-between gap-3 mk-caption ${tone === "blue" ? "text-mk-blue-500" : ""}`}>
      <span className={tone === "blue" ? "" : "text-mk-ink-500"}>{label}</span>
      <span className={tone === "blue" ? "" : "mk-label text-mk-ink-900"}>{value}</span>
    </div>
  );
}

export { InfoCell, PriceLine };

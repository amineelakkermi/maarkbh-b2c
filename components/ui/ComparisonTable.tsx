import { forwardRef, type HTMLAttributes, type ReactNode } from "react";
import { Check, X } from "lucide-react";

interface ComparisonRow {
  label: string;
  legacy: string;
  maarkbh: string;
}

interface ComparisonTableProps extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  rows: ComparisonRow[];
  /** First-column header, e.g. "العنصر". */
  itemHeader: string;
  legacyHeader: string;
  maarkbhHeader: string;
}

function LegacyMark({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-center gap-2">
      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-pill bg-mk-danger-100 text-mk-danger-700">
        <X size={12} strokeWidth={2.5} />
      </span>
      <span className="mk-body-sm text-mk-ink-500">{children}</span>
    </div>
  );
}

function MaarkbhMark({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-center gap-2">
      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-pill bg-mk-success-100 text-mk-success-700">
        <Check size={12} strokeWidth={2.5} />
      </span>
      <span className="mk-body-sm font-medium text-mk-ink-900">{children}</span>
    </div>
  );
}

/**
 * Feature-by-feature comparison against the legacy/incumbent way of working.
 * A real table from md up; below that, one stacked card per row with the two
 * columns labeled and stacked inside it — a table forced to scroll
 * horizontally on a narrow screen is worse than just not using one.
 */
const ComparisonTable = forwardRef<HTMLDivElement, ComparisonTableProps>(
  ({ rows, itemHeader, legacyHeader, maarkbhHeader, className = "", ...props }, ref) => {
    return (
      <div ref={ref} className={className} {...props}>
        <div className="mk-surface hidden overflow-hidden rounded-lg md:block">
          <table className="w-full border-collapse">
            <thead>
              <tr className="border-b border-mk-border">
                <th className="mk-overline p-4 text-start font-normal text-mk-ink-500">{itemHeader}</th>
                <th className="mk-overline p-4 text-start font-normal text-mk-ink-500">{legacyHeader}</th>
                <th className="mk-overline p-4 text-start font-normal text-mk-blue-500">{maarkbhHeader}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, i) => (
                <tr key={row.label} className={i !== rows.length - 1 ? "border-b border-mk-border" : ""}>
                  <td className="mk-label p-4 text-mk-ink-900">{row.label}</td>
                  <td className="p-4"><LegacyMark>{row.legacy}</LegacyMark></td>
                  <td className="p-4"><MaarkbhMark>{row.maarkbh}</MaarkbhMark></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex flex-col gap-3 md:hidden">
          {rows.map((row) => (
            <div key={row.label} className="mk-surface rounded-lg p-4">
              <div className="mk-label text-mk-ink-900">{row.label}</div>
              <div className="mt-3 flex flex-col gap-3">
                <div>
                  <div className="mk-overline text-mk-ink-400">{legacyHeader}</div>
                  <div className="mt-1.5"><LegacyMark>{row.legacy}</LegacyMark></div>
                </div>
                <div>
                  <div className="mk-overline text-mk-blue-500">{maarkbhHeader}</div>
                  <div className="mt-1.5"><MaarkbhMark>{row.maarkbh}</MaarkbhMark></div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }
);

ComparisonTable.displayName = "ComparisonTable";
export { ComparisonTable };
export type { ComparisonTableProps, ComparisonRow };

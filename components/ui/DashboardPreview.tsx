import { forwardRef, type HTMLAttributes, type ReactNode } from "react";
import { AlertTriangle, ClipboardCheck, KeyRound } from "lucide-react";
import { Badge, type BadgeVariant } from "./Badge";
import { Spark } from "./Spark";

interface DashboardPreviewFleetRow {
  label: string;
  count: number;
  variant: BadgeVariant;
}

interface DashboardPreviewBooking {
  time: string;
  label: string;
  kind: "pickup" | "return";
}

interface DashboardPreviewProps extends HTMLAttributes<HTMLDivElement> {
  /** Panel title, e.g. the dashboard's own name. */
  title: string;
  /** Short label marking the panel as illustrative (e.g. "نموذج توضيحي"). */
  note: string;
  fleet: { title: string; rows: DashboardPreviewFleetRow[] };
  revenue: { title: string; value: string; caption: string; trend: number[] };
  contracts: { title: string; value: string; caption: string };
  bookings: { title: string; items: DashboardPreviewBooking[] };
  alert: { title: string; sub?: string };
}

const BOOKING_ICON = { pickup: KeyRound, return: ClipboardCheck } as const;

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mk-surface rounded-md p-4">
      <div className="mk-overline text-mk-ink-500">{title}</div>
      <div className="mt-3">{children}</div>
    </div>
  );
}

/**
 * Static, illustrative preview of the operator dashboard — fleet status,
 * today's pickups and returns, a revenue snapshot, active contracts and one
 * alert strip. Every value is passed in by the caller: this renders a mockup
 * for a marketing surface, it never reads live data, and it is deliberately
 * not a screenshot of the admin panel (spec OQ-B06).
 *
 * Single-tone on purpose — it mirrors the real product's own surfaces, so it
 * rides mk-surface / ink-* and follows the app into dark mode with them.
 */
const DashboardPreview = forwardRef<HTMLDivElement, DashboardPreviewProps>(
  ({ title, note, fleet, revenue, contracts, bookings, alert, className = "", ...props }, ref) => {
    return (
      <div
        ref={ref}
        className={`rounded-lg border border-mk-border bg-mk-bg p-4 ${className}`}
        {...props}
      >
        <div className="flex items-center gap-3 pb-4">
          <div className="mk-card-title flex-1 text-mk-ink-900">{title}</div>
          <Badge variant="neutral" size="sm">{note}</Badge>
        </div>

        <div className="grid gap-3 lg:grid-cols-3">
          <Panel title={fleet.title}>
            <div className="flex flex-col gap-2">
              {fleet.rows.map((row) => (
                <div key={row.label} className="flex items-center gap-2">
                  <Badge variant={row.variant} size="sm">{row.label}</Badge>
                  <span className="mk-card-title ms-auto text-mk-ink-900">{row.count}</span>
                </div>
              ))}
            </div>
          </Panel>

          <Panel title={revenue.title}>
            <div className="mk-h2 leading-none text-mk-ink-900">{revenue.value}</div>
            <div className="mk-caption mt-1 text-mk-ink-500">{revenue.caption}</div>
            <Spark data={revenue.trend} className="mt-2" />
          </Panel>

          <Panel title={contracts.title}>
            <div className="mk-h2 leading-none text-mk-ink-900">{contracts.value}</div>
            <div className="mk-caption mt-1 text-mk-ink-500">{contracts.caption}</div>
          </Panel>
        </div>

        <div className="mt-3">
          <Panel title={bookings.title}>
            <div className="flex flex-col gap-2">
              {bookings.items.map((item) => {
                const Icon = BOOKING_ICON[item.kind];
                return (
                  <div key={`${item.time}-${item.label}`} className="mk-row-bg flex items-center gap-3 rounded-md p-2.5">
                    <span
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-md ${
                        item.kind === "pickup" ? "bg-mk-blue-50 text-mk-blue-700" : "bg-mk-mint-100 text-mk-mint-700"
                      }`}
                    >
                      <Icon size={16} />
                    </span>
                    <span className="mk-body-sm min-w-0 flex-1 text-mk-ink-900">{item.label}</span>
                    <span className="mk-caption shrink-0 text-mk-ink-500">{item.time}</span>
                  </div>
                );
              })}
            </div>
          </Panel>
        </div>

        {/* Same visual language as AlertBanner (plain card surface, colored
            border + icon chip), but static — a mockup shouldn't carry the
            real banner's dismiss state. */}
        <div className="mt-3 flex items-start gap-3 rounded-md border border-mk-warning/25 bg-white p-3">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-mk-warning/12 text-mk-warning-700">
            <AlertTriangle size={16} />
          </span>
          <div className="min-w-0">
            <div className="mk-body-sm text-mk-ink-900">{alert.title}</div>
            {alert.sub && <div className="mk-caption mt-1 text-mk-ink-600">{alert.sub}</div>}
          </div>
        </div>
      </div>
    );
  }
);

DashboardPreview.displayName = "DashboardPreview";
export { DashboardPreview };
export type { DashboardPreviewProps, DashboardPreviewFleetRow, DashboardPreviewBooking };

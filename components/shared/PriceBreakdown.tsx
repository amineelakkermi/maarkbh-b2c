import type { ReactNode } from "react";
import { Money } from "@/components/ui";

export type PriceRow = { key?: string; label: string; amount: number };

interface PriceBreakdownProps {
  ar: boolean;
  /** قيمة إيجار السيارة */
  rent: { label?: string; note?: string; amount: number };
  /** خدمات إضافية أساسية */
  essential?: PriceRow[];
  /** خدمات تكميلية */
  supplementary?: PriceRow[];
  /** رسوم أخرى (سائق إضافي، نقل، تفويض، تغطية، وقود…) */
  other?: PriceRow[];
  /** Discount line (a positive amount, shown as a deduction). */
  discount?: { label?: string; amount: number };
  /** Replaces the discount line entirely (e.g. an inline editor). */
  discountSlot?: ReactNode;
  /** Rows between the discount and the totals (e.g. a contract extension). */
  extra?: PriceRow[];
  subtotal: number;
  vat: number;
  total: number;
  /** Optional label overrides for the final line. */
  totalLabel?: string;
  /** Show the "total before VAT" line (default). Hide it where it would only repeat the single rent line above it. */
  showSubtotal?: boolean;
  /** How the final total line is set apart: "surface" (default) is a filled, padded well; "plain" is just the line — no fill, border or padding. */
  totalVariant?: "surface" | "plain";
  /** Rendered under the totals (advance / paid / remaining …). */
  children?: ReactNode;
}

const T = (en: string, ar: string, isAr: boolean) => (isAr ? ar : en);
const fmt = (n: number) => n.toLocaleString(undefined, { maximumFractionDigits: 2 });

/** The one price-summary layout used everywhere a contract's price is shown: rent, essential add-ons, supplementary
 *  services, other fees, discount, total before VAT, VAT and total incl. VAT. */
export function PriceBreakdown({
  ar, rent, essential = [], supplementary = [], other = [], discount, discountSlot, extra = [], subtotal, vat, total, totalLabel, totalVariant = "surface", showSubtotal = true, children,
}: PriceBreakdownProps) {
  const sar = T("SAR", "ريال", ar);
  const row = (label: ReactNode, amount: number, key?: string, note?: string) => (
    <div key={key} className="flex justify-between items-center gap-3 mk-body-sm text-mk-ink-700 py-1">
      <span className="min-w-0">
        {label}
        {note && <span className="block mk-caption text-mk-ink-400">{note}</span>}
      </span>
      <span className="shrink-0 text-mk-ink-900">{fmt(amount)} {sar}</span>
    </div>
  );
  const heading = (t: string) => <div className="mk-overline uppercase text-mk-ink-400 mk-tracking-wide mt-3 mb-1">{t}</div>;

  return (
    <div className="flex flex-col">
      {row(rent.label ?? T("Car rental", "قيمة إيجار السيارة", ar), rent.amount, "rent", rent.note)}
      {essential.length > 0 && heading(T("Essential add-ons", "خدمات إضافية أساسية", ar))}
      {essential.map((r, i) => row(r.label, r.amount, r.key ?? `e${i}`))}
      {supplementary.length > 0 && heading(T("Supplementary services", "خدمات تكميلية", ar))}
      {supplementary.map((r, i) => row(r.label, r.amount, r.key ?? `s${i}`))}
      {other.length > 0 && heading(T("Other fees", "رسوم أخرى", ar))}
      {other.map((r, i) => row(r.label, r.amount, r.key ?? `o${i}`))}
      {extra.map((r, i) => row(r.label, r.amount, r.key ?? `x${i}`))}
      {discountSlot ?? (discount && discount.amount > 0 && (
        <div className="text-mk-blue-600 mt-1">{row(discount.label ?? T("Discount", "الخصم", ar), -discount.amount, "discount")}</div>
      ))}
      <div className="border-t border-mk-border mt-3 pt-3 flex flex-col gap-1">
        {showSubtotal && (
          <div className="flex justify-between items-center mk-body text-mk-ink-700">
            <span>{T("Total before VAT", "إجمالي المبالغ بدون الضريبة", ar)}</span>
            <span className="text-mk-ink-900">{fmt(subtotal)} {sar}</span>
          </div>
        )}
        <div className="flex justify-between items-center mk-caption text-mk-ink-500">
          <span>{T("VAT · 15%", "ضريبة القيمة المضافة · 15٪", ar)}</span>
          <span>{fmt(vat)} {sar}</span>
        </div>
        <div className={`flex justify-between items-center gap-3 mt-2 ${totalVariant === "plain" ? "" : "px-4 py-4 rounded-lg bg-mk-ink-50"}`}>
          <span className="mk-body text-mk-ink-700">{totalLabel ?? T("Total incl. 15% VAT", "إجمالي المبلغ شامل الضريبة 15٪", ar)}</span>
          <Money size={20} className="mk-h3 text-mk-ink-900">{fmt(total)}</Money>
        </div>
      </div>
      {children}
    </div>
  );
}

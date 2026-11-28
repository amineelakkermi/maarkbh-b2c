"use client";

import { Info } from "lucide-react";
import { DELIVERY_BASE_FEE, DELIVERY_MAX_KM, DELIVERY_PER_KM } from "@/lib/b2c/data";

const T = (en: string, ar: string, isAr: boolean) => (isAr ? ar : en);
const EXAMPLE_KM = 10;

/** The delivery fee rule, set the way the receive bar (ReceiveBar) shows a fee: a dashed rule, the caption "Delivery fee" with an (i) that explains how it is
 *  worked out, and the figure at the other end in the label style. Under it, one short line for the part a customer must not miss: the exact amount comes
 *  once a car is chosen. */
export function DeliveryFeeNote({ ar }: { ar: boolean }) {
  const sar = (n: number) => T(`SAR ${n}`, `${n} ريال`, ar);
  const how = T(
    `${sar(DELIVERY_BASE_FEE)} flat + ${sar(DELIVERY_PER_KM)} per km from the branch. For example ${EXAMPLE_KM} km = ${sar(DELIVERY_BASE_FEE + EXAMPLE_KM * DELIVERY_PER_KM)}.`,
    `${sar(DELIVERY_BASE_FEE)} ثابتة + ${sar(DELIVERY_PER_KM)} لكل كم من الفرع. مثال: ${EXAMPLE_KM} كم = ${sar(DELIVERY_BASE_FEE + EXAMPLE_KM * DELIVERY_PER_KM)}.`,
    ar,
  );
  return (
    <div className="flex flex-col gap-1 border-t border-dashed border-mk-ink-300 pt-3">
      <div className="flex items-center justify-between gap-2">
        <span className="mk-caption flex items-center gap-1 text-mk-ink-500">
          {T("Delivery fee", "رسوم التوصيل", ar)}
          <span tabIndex={0} role="img" title={how} aria-label={how} className="inline-flex cursor-help text-mk-ink-400 hover:text-mk-ink-700">
            <Info size={14} aria-hidden="true" />
          </span>
        </span>
        <span className="mk-label text-mk-ink-900">{T(`${sar(DELIVERY_BASE_FEE)} + ${sar(DELIVERY_PER_KM)} / km`, `${sar(DELIVERY_BASE_FEE)} + ${sar(DELIVERY_PER_KM)} / كم`, ar)}</span>
      </div>
      <p className="mk-caption m-0 text-mk-ink-500">
        {T(`Up to ${DELIVERY_MAX_KM} km · the exact amount shows once you choose a car.`, `حتى ${DELIVERY_MAX_KM} كم · يظهر المبلغ الدقيق بعد اختيار المركبة.`, ar)}
      </p>
    </div>
  );
}

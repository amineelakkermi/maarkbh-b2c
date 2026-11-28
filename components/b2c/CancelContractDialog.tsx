"use client";

import { useState } from "react";
import { Button, Modal, ModalFooter, Money, Radio } from "@/components/ui";
import { CANCEL_REASONS, cancelContract, cancellationRefund, type SentRequest } from "@/lib/b2c/requests";

const T = (en: string, ar: string, isAr: boolean) => (isAr ? ar : en);

/** Asks why before cancelling a paid contract. Before the handover what was paid is refunded; once the car is with the customer
 *  only the unused days are, and the car goes back to the office. */
export function CancelContractDialog({
  open,
  onClose,
  ar,
  request,
  car,
}: {
  open: boolean;
  onClose: () => void;
  ar: boolean;
  request?: SentRequest;
  car: string;
}) {
  const [reason, setReason] = useState("");
  // Reset the picked reason each time the dialog opens (state adjusted during render, not in an effect).
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setReason("");
  }

  const active = request?.status === "active";
  const refund = request ? cancellationRefund(request) : 0;
  const fmt = (n: number) => n.toLocaleString("en-US");
  return (
    <Modal open={open && Boolean(request)} onClose={onClose} variant="centered" size="sm" title={T("Cancel this contract?", "إلغاء العقد؟", ar)}>
      <div dir={ar ? "rtl" : "ltr"} className="flex flex-col gap-5">
        <p className="mk-body-sm text-mk-ink-600">
          {active
            ? T(`The contract for ${car} ends today and you return the car to the office.`, `ينتهي عقد ${car} اليوم وتُعيد السيارة إلى المكتب.`, ar)
            : T(`${car} will be released and the booking cancelled.`, `سيتم إلغاء الحجز وتحرير ${car}.`, ar)}
        </p>

        <div className="flex items-center justify-between gap-3 rounded-md bg-mk-success-50 px-4 py-3">
          <span className="mk-body-sm text-mk-ink-700">
            {refund > 0
              ? active
                ? T("Refund for the unused days", "المبلغ المردود مقابل الأيام المتبقية", ar)
                : T("Refund of what you paid", "المبلغ المردود لك", ar)
              : T("No full days are left, so nothing is refunded", "لا توجد أيام كاملة متبقية، فلا يوجد مبلغ يُردّ", ar)}
          </span>
          {refund > 0 && (
            <Money size={15} className="mk-label font-semibold text-mk-success-700">
              {fmt(refund)}
            </Money>
          )}
        </div>

        <div role="radiogroup" aria-label={T("Why are you cancelling?", "ما سبب الإلغاء؟", ar)} className="flex flex-col gap-2">
          <div className="mk-label text-mk-ink-900">{T("Why are you cancelling?", "ما سبب الإلغاء؟", ar)}</div>
          {CANCEL_REASONS.map((x) => (
            <Radio
              key={x.key}
              id={`cancel-reason-${x.key}`}
              name="cancel-reason"
              checked={reason === x.key}
              onChange={() => setReason(x.key)}
              className={`w-full rounded-md border px-3 py-2.5 transition-colors duration-base ease-standard ${reason === x.key ? "border-mk-blue-500 bg-mk-blue-50" : "border-mk-border hover:bg-mk-ink-50"}`}
              label={<span className="mk-body-sm text-mk-ink-800">{ar ? x.ar : x.en}</span>}
            />
          ))}
        </div>

        <ModalFooter>
          <Button variant="outline" className="flex-1 justify-center" onClick={onClose}>
            {T("Keep the contract", "إبقاء العقد", ar)}
          </Button>
          <Button
            variant="danger"
            className="flex-1 justify-center"
            disabled={!reason}
            onClick={() => {
              if (request) cancelContract(request.ref, reason);
              onClose();
            }}
          >
            {T("Cancel contract", "إلغاء العقد", ar)}
          </Button>
        </ModalFooter>
      </div>
    </Modal>
  );
}

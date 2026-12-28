"use client";

/* Payment return landing — where the Moyasar-hosted checkout brings the
 * customer back. Two backend-configured URLs exist (SuccessUrl /payment/
 * success, BackUrl /payment/back), plus the older /b2c/payment entry —
 * all share this component.
 *
 * mode="success": re-finds the pending payment (sessionStorage context set
 *   before checkout, or a numeric ?paymentId= param) and calls the backend
 *   confirm endpoint, whose response is the only verdict trusted. Moyasar's
 *   own query params (id/status/message) are never read.
 * mode="back": the customer left the checkout without paying — no confirm
 *   call, nothing is marked paid, and the pending context is kept (the
 *   payment may still resolve). Offers a link back and an explicit
 *   status check (which runs the success flow). */

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAdmin } from "@/contexts/AdminContext";
import { Button, Modal } from "@/components/ui";
import { LandingHeader } from "@/components/b2c/LandingHeader";
import { InlineSignIn } from "@/components/b2c/InlineSignIn";
import { isApiHttpError } from "@/lib/b2c/api";
import {
  confirmPayment,
  paymentIsPaid,
  PENDING_PAYMENT_KEY,
  type PendingPayment,
} from "@/lib/b2c/payments-api";
import { AlertTriangle, CheckCircle2, Clock4, LoaderCircle, XCircle } from "lucide-react";

const T = (en: string, ar: string, isAr: boolean) => (isAr ? ar : en);

type PayResult = "verifying" | "paid" | "unconfirmed" | "error";

function readPending(): PendingPayment | null {
  try {
    const raw = window.sessionStorage.getItem(PENDING_PAYMENT_KEY);
    const p = raw ? (JSON.parse(raw) as Partial<PendingPayment>) : null;
    return p && Number.isInteger(p.paymentId) && (p.paymentId ?? 0) >= 1
      ? (p as PendingPayment)
      : null;
  } catch {
    return null;
  }
}

export function PaymentReturn({ mode }: { mode: "success" | "back" }) {
  const { dir } = useAdmin();
  const ar = dir === "rtl";
  const router = useRouter();
  const [result, setResult] = useState<PayResult>("verifying");
  const [signInOpen, setSignInOpen] = useState(false);
  const [signInCode, setSignInCode] = useState(false);
  /* The pending payment is identified once: the stored context carries our
   * own ids + the page to return to; a numeric ?paymentId= is accepted too.
   * Lazy init so the browser-only lookup doesn't run on the server. */
  const [{ paymentId, returnTo }] = useState<{
    paymentId: number | null;
    returnTo: string;
  }>(() => {
    const fallback = { paymentId: null, returnTo: "/b2c/account" };
    if (typeof window === "undefined") return fallback;
    const q = Number(new URLSearchParams(window.location.search).get("paymentId"));
    const stored = readPending();
    return {
      paymentId: Number.isInteger(q) && q >= 1 ? q : stored?.paymentId ?? null,
      returnTo: stored?.returnTo ?? "/b2c/account",
    };
  });
  const seq = useRef(0);

  /* Pure async — callers set "verifying" themselves, so the mount effect
   * can run this without a synchronous setState. */
  const verify = useCallback(async (id: number) => {
    const my = ++seq.current;
    try {
      const res = await confirmPayment(id);
      if (my !== seq.current) return;
      if (paymentIsPaid(res.data)) {
        try {
          window.sessionStorage.removeItem(PENDING_PAYMENT_KEY);
        } catch { /* storage may be unavailable — the verdict still stands */ }
        setResult("paid");
      } else {
        setResult("unconfirmed");
      }
    } catch (err) {
      if (my !== seq.current) return;
      if (isApiHttpError(err) && (err.status === 401 || err.code === "B2C.Unauthorized")) {
        setSignInOpen(true);
      } else {
        setResult("error");
      }
    }
  }, []);

  /* The back URL means the checkout was left — nothing is verified or
   * marked there; only the success URL confirms. */
  useEffect(() => {
    if (mode !== "success" || paymentId == null) return;
    // Deferred — no synchronous setState in the effect body (the verify
    // itself is async); cleanup kills a stale kick-off on unmount.
    const t = setTimeout(() => void verify(paymentId), 0);
    return () => clearTimeout(t);
  }, [mode, paymentId, verify]);

  // No payment identified at all — nothing to verify, link back instead.
  const view: PayResult | "unidentified" =
    mode === "back" ? "unidentified" : paymentId == null ? "unidentified" : result;

  const checkAgain = () => {
    if (paymentId != null) {
      setResult("verifying");
      void verify(paymentId);
    }
  };

  const backLink = (
    <Link href={returnTo} className="mk-caption font-medium text-mk-blue-600 no-underline hover:underline">
      {T("Back to my booking", "العودة إلى حجزي", ar)}
    </Link>
  );

  return (
    <div className="mk-b2b-page mk-glow-page isolate flex min-h-screen flex-col bg-mk-bg">
      <div aria-hidden="true" className="mk-page-glow pointer-events-none fixed inset-x-0 top-0 -z-10" />
      <LandingHeader standalone />
      <main className="flex flex-1 items-center justify-center px-4 pb-16 pt-24 sm:px-6">
        <div className="mk-surface mk-card mk-card--frosted w-full max-w-[440px] !rounded-2xl !border-transparent !p-8 !shadow-[var(--shadow-xs)]">
          {mode === "back" ? (
            /* BackUrl: left checkout without paying — never marked paid; the
             * pending context stays in storage so an explicit check can
             * still pick it up. */
            <div className="flex flex-col items-center gap-3 text-center">
              <XCircle size={28} className="text-mk-warning" aria-hidden="true" />
              <h1 className="mk-h3 text-mk-ink-900">{T("Payment not completed", "لم يكتمل الدفع", ar)}</h1>
              <p className="mk-body-sm text-mk-ink-500">
                {T(
                  "You left the payment page — your booking isn't paid yet.",
                  "غادرت صفحة الدفع — حجزك غير مدفوع بعد.",
                  ar,
                )}
              </p>
              <div className="mt-1 flex flex-col items-center gap-3">
                {paymentId != null && (
                  <Link href="/payment/success" className="mk-caption font-medium text-mk-blue-600 no-underline hover:underline">
                    {T("Already paid? Check the payment status", "دفعت مسبقاً؟ تحقق من حالة الدفع", ar)}
                  </Link>
                )}
                {backLink}
              </div>
            </div>
          ) : view === "verifying" ? (
            <div className="flex flex-col items-center gap-3 text-center">
              <LoaderCircle size={28} className="animate-spin text-mk-blue-600" aria-hidden="true" />
              <h1 className="mk-h3 text-mk-ink-900">{T("Verifying your payment…", "جارٍ التحقق من الدفع…", ar)}</h1>
              <p className="mk-body-sm text-mk-ink-500">
                {T("We're confirming the payment with the office — this takes a moment.", "نؤكد الدفع مع المكتب — يستغرق هذا لحظة.", ar)}
              </p>
            </div>
          ) : view === "paid" ? (
            <div className="flex flex-col items-center gap-3 text-center">
              <CheckCircle2 size={28} className="text-mk-success" aria-hidden="true" />
              <h1 className="mk-h3 text-mk-ink-900">{T("Payment confirmed", "تم تأكيد الدفع", ar)}</h1>
              <p className="mk-body-sm text-mk-ink-500">
                {T("Your booking is paid — the office will follow up with the details.", "حجزك مدفوع — سيتواصل المكتب معك بالتفاصيل.", ar)}
              </p>
              {backLink}
            </div>
          ) : view === "unconfirmed" ? (
            <div className="flex flex-col items-center gap-3 text-center">
              <Clock4 size={28} className="text-mk-warning" aria-hidden="true" />
              <h1 className="mk-h3 text-mk-ink-900">{T("Payment not confirmed yet", "لم يُؤكد الدفع بعد", ar)}</h1>
              <p className="mk-body-sm text-mk-ink-500">
                {T("The payment hasn't been confirmed — it may still be processing. Check again in a moment.", "لم يُؤكد الدفع — قد يكون قيد المعالجة. تحقق مجدداً بعد قليل.", ar)}
              </p>
              <div className="mt-1 flex flex-col items-center gap-3">
                <Button size="sm" onClick={checkAgain}>{T("Check again", "تحقق مجدداً", ar)}</Button>
                {backLink}
              </div>
            </div>
          ) : view === "unidentified" ? (
            <div className="flex flex-col items-center gap-3 text-center">
              <AlertTriangle size={28} className="text-mk-warning" aria-hidden="true" />
              <h1 className="mk-h3 text-mk-ink-900">{T("No payment to verify", "لا يوجد دفع للتحقق منه", ar)}</h1>
              <p className="mk-body-sm text-mk-ink-500">
                {T("We couldn't find a payment linked to this visit — check your requests instead.", "لم نجد دفعاً مرتبطاً بهذه الزيارة — راجع طلباتك.", ar)}
              </p>
              {backLink}
            </div>
          ) : (
            <div className="flex flex-col items-center gap-3 text-center">
              <AlertTriangle size={28} className="text-mk-danger" aria-hidden="true" />
              <h1 className="mk-h3 text-mk-ink-900">{T("Couldn't verify the payment", "تعذّر التحقق من الدفع", ar)}</h1>
              <p className="mk-body-sm text-mk-ink-500">
                {T("The payment status couldn't be checked — try again. Money is only counted once the backend confirms it.", "تعذّر التحقق من حالة الدفع — حاول مجدداً. لا يُحتسب المبلغ إلا بعد تأكيد الخادم.", ar)}
              </p>
              <div className="mt-1 flex flex-col items-center gap-3">
                <Button size="sm" onClick={checkAgain}>{T("Try again", "حاول مجدداً", ar)}</Button>
                {backLink}
              </div>
            </div>
          )}
        </div>
      </main>

      {/* A dead session mid-flow: sign back in, then the same verify runs. */}
      {mode === "success" && (
        <Modal
          open={signInOpen}
          onClose={() => {
            setSignInOpen(false);
            setSignInCode(false);
            setResult("error");
          }}
          variant="centered"
          size="md"
          className="!max-w-[440px] !border-0"
          hideClose={signInCode}
        >
          <InlineSignIn
            ar={ar}
            onCodeStep={setSignInCode}
            onSignedIn={() => {
              setSignInOpen(false);
              checkAgain();
            }}
            onNew={() =>
              router.push(
                `/b2c/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`,
              )
            }
            newLabel={T("Create an account", "إنشاء حساب", ar)}
          />
        </Modal>
      )}
    </div>
  );
}

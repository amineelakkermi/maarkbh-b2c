"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui";
import { BackButton } from "@/components/b2c/BackNav";
import { WhatsAppIcon } from "@/components/shared/WhatsAppIcon";
import {
  OTP_CODE_LENGTH as CODE_LENGTH,
  OTP_MAX_RESENDS as MAX_RESENDS,
  OTP_VALID_SECONDS as VALID_SECONDS,
  lockOtp,
  otpLockedUntil,
  requestOtp,
  verifyOtp,
} from "@/lib/b2c/otp";
import type { OtpProvider } from "@/lib/b2c/auth-client";

const T = (en: string, ar: string, isAr: boolean) => (isAr ? ar : en);

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/** The one "enter the code" step of the customer side (sign-in, booking, changing the number): the number it was sent to (only its
 *  last 3 digits), with a way to change it, four boxes, the time left, resending, and help for a lost number. */
export function CodeStep({
  ar,
  mobile,
  heading = true,
  submitLabel,
  onVerified,
  onChangeNumber,
  onHelp,
  otp,
  initialExpirySeconds,
}: {
  ar: boolean;
  /** The Saudi mobile the code went to, 9 digits. */
  mobile: string;
  /** Off where the dialog's own title already says what the step is. */
  heading?: boolean;
  submitLabel: string;
  onVerified: (code: string) => void;
  /** Back to typing the number; left out where it can't be changed here. */
  onChangeNumber?: () => void;
  onHelp?: () => void;
  /** Real provider: the code was already sent by the caller, so the step only
   *  re-sends on demand and verifies. Absent → the mock provider sends on mount. */
  otp?: OtpProvider;
  /** TTL from the caller's send result (used only with `otp`). */
  initialExpirySeconds?: number;
}) {
  const [digits, setDigits] = useState<string[]>(Array(CODE_LENGTH).fill(""));
  const [now, setNow] = useState(() => Date.now());
  const [expiresAt, setExpiresAt] = useState(() =>
    otp
      ? Date.now() + (initialExpirySeconds ?? VALID_SECONDS) * 1000
      : requestOtp(mobile).expiresAt,
  );
  const [resends, setResends] = useState(0);
  const [lockedUntil, setLockedUntil] = useState(() => otpLockedUntil(mobile));
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const verifying = useRef<number | undefined>(undefined);

  useEffect(() => {
    refs.current[0]?.focus();
    const tick = window.setInterval(() => setNow(Date.now()), 1000);
    return () => {
      window.clearInterval(tick);
      verifying.current = undefined;
    };
  }, []);

  const expiresIn = Math.min(VALID_SECONDS, Math.max(0, Math.ceil((expiresAt - now) / 1000)));
  const lockedFor = Math.max(0, Math.ceil((lockedUntil - now) / 1000));
  const locked = lockedFor > 0;
  const code = digits.join("");

  function setDigit(i: number, value: string) {
    const clean = value.replace(/\D/g, "");
    setError("");
    // A pasted or auto-filled full code lands in one box: spread it across all of them.
    if (clean.length > 1) {
      const next = Array(CODE_LENGTH).fill("");
      clean
        .slice(0, CODE_LENGTH)
        .split("")
        .forEach((d, k) => (next[k] = d));
      setDigits(next);
      refs.current[Math.min(clean.length, CODE_LENGTH) - 1]?.focus();
      return;
    }
    setDigits((prev) => prev.map((d, k) => (k === i ? clean : d)));
    if (clean && i < CODE_LENGTH - 1) refs.current[i + 1]?.focus();
  }

  function resend() {
    if (locked) return;
    if (resends >= MAX_RESENDS) {
      const until = lockOtp(mobile);
      setNow(Date.now());
      setLockedUntil(until);
      return;
    }
    if (otp) {
      otp
        .requestOtp(mobile)
        .then(({ expiresInSeconds }) => {
          setResends((n) => n + 1);
          setNow(Date.now());
          setExpiresAt(Date.now() + expiresInSeconds * 1000);
          setDigits(Array(CODE_LENGTH).fill(""));
          setError("");
          refs.current[0]?.focus();
        })
        .catch(() =>
          setError(
            T(
              "The code could not be sent — try again.",
              "تعذّر إرسال الرمز — حاول مجدداً.",
              ar,
            ),
          ),
        );
      return;
    }
    setResends((n) => n + 1);
    setNow(Date.now());
    setExpiresAt(requestOtp(mobile).expiresAt);
    setDigits(Array(CODE_LENGTH).fill(""));
    setError("");
    refs.current[0]?.focus();
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy || locked || code.length < CODE_LENGTH) return;
    if (expiresIn === 0) {
      setError(T("This code has expired — request a new one.", "انتهت صلاحية الرمز — اطلب رمزاً جديداً.", ar));
      return;
    }
    // The provider verifies the code (the mock accepts any complete one; the real one hits the backend).
    setBusy(true);
    const token = (verifying.current = Date.now());
    (otp?.verifyOtp ?? verifyOtp)(mobile, code)
      .then(() => {
        if (verifying.current !== token) return;
        verifying.current = undefined;
        setBusy(false);
        onVerified(code);
      })
      .catch(() => {
        if (verifying.current !== token) return;
        verifying.current = undefined;
        setBusy(false);
        setError(T("The code could not be verified — try again.", "تعذّر التحقق من الرمز — حاول مجدداً.", ar));
      });
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-6">
      <div className="mb-3">
        {onChangeNumber && (
          <div className="mb-4 flex items-center gap-3">
            <BackButton ar={ar} label={T("Change number", "تغيير الرقم", ar)} onClick={onChangeNumber} />
            <span className="mk-body-sm text-mk-ink-500">{T("Change number", "تغيير الرقم", ar)}</span>
          </div>
        )}
        {heading && <h2 className="mk-h3 mb-1 text-mk-ink-900">{T("Enter the code", "أدخل رمز التحقق", ar)}</h2>}
        <p className="mk-body-sm leading-relaxed text-mk-ink-500">
          {T("We sent a 4-digit code on WhatsApp to", "أرسلنا رمزاً من 4 أرقام عبر واتساب إلى", ar)}{" "}
          {/* The WhatsApp mark leads the number from the left, and stays with it on whichever line it falls. */}
          <span dir="ltr" className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <WhatsAppIcon size={16} />
            <bdi dir="ltr" className="font-mono text-mk-ink-900">
              +966 *** *** {mobile.slice(-3)}
            </bdi>
          </span>
        </p>
      </div>

      {/* dir="ltr": digits read left to right in both languages */}
      <div className="flex justify-center gap-3" dir="ltr">
        {digits.map((d, i) => (
          <input
            key={i}
            ref={(el) => {
              refs.current[i] = el;
            }}
            value={d}
            onChange={(e) => setDigit(i, e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Backspace" && !digits[i] && i > 0) refs.current[i - 1]?.focus();
            }}
            onFocus={(e) => e.target.select()}
            inputMode="numeric"
            autoComplete={i === 0 ? "one-time-code" : "off"}
            maxLength={CODE_LENGTH}
            disabled={locked}
            aria-label={T(`Digit ${i + 1}`, `الرقم ${i + 1}`, ar)}
            className={`mk-h3 h-14 w-14 rounded-md border bg-mk-ink-50 text-center font-mono text-mk-fg transition-[border-color,box-shadow] duration-base ease-standard focus:border-mk-blue-500 focus:shadow-[var(--shadow-focus)] focus:outline-none disabled:opacity-50 ${
              error ? "border-mk-danger" : "border-mk-ink-100"
            }`}
          />
        ))}
      </div>

      {error && <p className="mk-caption text-center text-mk-danger">{error}</p>}

      {locked ? (
        <p className="mk-caption rounded-md bg-mk-danger-50 px-3 py-2.5 text-center text-mk-danger-700">
          {T("Too many resends. Try again in", "تجاوزت عدد مرات الإرسال. حاول مجدداً بعد", ar)}{" "}
          <span className="font-mono" dir="ltr">
            {clock(lockedFor)}
          </span>
        </p>
      ) : (
        <p className="mk-caption text-center text-mk-ink-500">
          {expiresIn > 0 ? (
            <>
              {T("Code expires in", "تنتهي صلاحية الرمز خلال", ar)}{" "}
              <span className="font-mono text-mk-ink-900" dir="ltr">
                {clock(expiresIn)}
              </span>
            </>
          ) : (
            T("Code expired.", "انتهت صلاحية الرمز.", ar)
          )}
        </p>
      )}

      <Button type="submit" size="lg" className="w-full" disabled={busy || locked || code.length < CODE_LENGTH}>
        {busy ? T("Verifying...", "جاري التحقق...", ar) : submitLabel}
      </Button>

      <Button type="button" variant="ghost" size="sm" className="w-full" onClick={resend} disabled={locked}>
        {T("Resend code", "إعادة إرسال الرمز", ar)}
        <span className="text-mk-ink-400">
          ({MAX_RESENDS - resends} {T("left", "متبقية", ar)})
        </span>
      </Button>

      {onHelp && (
        <button type="button" onClick={onHelp} className="mk-caption cursor-pointer self-center border-0 bg-transparent text-mk-blue-600 underline">
          {T("Can't access your number or WhatsApp?", "لا تستطيع الوصول إلى رقمك أو واتساب؟", ar)}
        </button>
      )}
    </form>
  );
}

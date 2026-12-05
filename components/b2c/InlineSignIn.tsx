"use client";

import { useState } from "react";
import { WhatsAppIcon } from "@/components/shared/WhatsAppIcon";
import { Button, Input } from "@/components/ui";
import { CodeStep } from "@/components/b2c/CodeStep";
import { AuthHeading, AuthNote, AuthSheet, AuthSwitch } from "@/components/b2c/AuthSheet";
import { LostPhoneHelpModal } from "@/components/b2c/AccountSettings";
import { normalizeMobile } from "@/lib/b2c/customer";
import { refreshCustomerSession, type CustomerSession } from "@/lib/b2c/session";
import { isApiHttpError } from "@/lib/b2c/api";
import { isNotRegistered, loginOtp, sendLoginOtp } from "@/lib/b2c/auth-client";

const T = (en: string, ar: string, isAr: boolean) => (isAr ? ar : en);

/** The sign-in (mobile number, then the code) inside a dialog, so a returning customer doesn't leave the booking.
 *  Same rule as the sign-in page: the real B2C APIs (send → verify → /api/me). */
export function InlineSignIn({
  ar,
  onSignedIn,
  onNew,
  newLabel,
  onCodeStep,
}: {
  ar: boolean;
  onSignedIn: (c: CustomerSession) => void;
  /** The customer has no account. */
  onNew: () => void;
  /** What that way on is called; by default, completing the details as a new customer. */
  newLabel?: string;
  /** Told when the code step opens and closes: the dialog drops its close button there. */
  onCodeStep?: (open: boolean) => void;
}) {
  const [step, setStep] = useState<"mobile" | "otp">("mobile");
  const [mobile, setMobile] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [otpSeconds, setOtpSeconds] = useState<number>();
  const normalized = normalizeMobile(mobile);

  async function sendCode(e: React.FormEvent) {
    e.preventDefault();
    if (!normalized) {
      setError(T("Enter a valid Saudi mobile number, e.g. 05XXXXXXXX", "أدخل رقم جوال سعودي صحيح، مثال: 05XXXXXXXX", ar));
      return;
    }
    setSending(true);
    try {
      const { expiresInSeconds } = await sendLoginOtp(normalized);
      setError(null);
      setOtpSeconds(expiresInSeconds);
      setStep("otp");
      onCodeStep?.(true);
    } catch (err) {
      // The documented signal for a number with no account: complete the details instead.
      if (isNotRegistered(err)) onNew();
      else
        setError(
          isApiHttpError(err) &&
            (err.code === "B2C.RateLimited" || err.code === "B2C.OtpLocked")
            ? T("Too many attempts — try again later.", "محاولات كثيرة — حاول لاحقاً.", ar)
            : T("The code could not be sent — try again.", "تعذّر إرسال الرمز — حاول مجدداً.", ar),
        );
    } finally {
      setSending(false);
    }
  }

  const [help, setHelp] = useState(false);

  // The code step is the same one as on the sign-in page (real provider).
  if (step === "otp" && normalized)
    return (
      <AuthSheet backRow>
        <CodeStep
          ar={ar}
          mobile={normalized}
          otp={loginOtp}
          initialExpirySeconds={otpSeconds}
          onChangeNumber={() => {
            setStep("mobile");
            setError(null);
            onCodeStep?.(false);
          }}
          submitLabel={T("Verify & sign in", "تحقق وسجّل الدخول", ar)}
          onVerified={() => {
            // Verify already created the server session; hydrate the profile through it.
            refreshCustomerSession()
              .catch(() => null)
              .then((c) => onSignedIn(c ?? { mobile: normalized }));
          }}
          onHelp={() => setHelp(true)}
        />
        <LostPhoneHelpModal open={help} onClose={() => setHelp(false)} ar={ar} />
      </AuthSheet>
    );

  return (
    <AuthSheet>
      <div className="flex flex-col gap-5">
        <AuthHeading title={T("Sign In", "تسجيل الدخول", ar)}>
          {T("Enter your mobile number and we'll send you a verification code on WhatsApp.", "أدخل رقم جوالك وسنرسل لك رمز التحقق عبر واتساب.", ar)}
        </AuthHeading>
        <form onSubmit={sendCode} className="flex flex-col gap-4">
          <Input
            label={T("Mobile number", "رقم الجوال", ar)}
            type="tel"
            inputMode="numeric"
            autoComplete="tel"
            placeholder="05XXXXXXXX"
            dir="ltr"
            variant="muted"
            className="text-start font-mono"
            icon={<WhatsAppIcon size={16} />}
            value={mobile}
            onChange={(e) => {
              setMobile(e.target.value);
              setError(null);
            }}
            error={error ?? undefined}
            autoFocus
          />
          <Button type="submit" size="lg" className="mt-1 w-full" disabled={sending}>
            {sending ? T("Sending…", "جارٍ الإرسال…", ar) : T("Send code", "أرسل الرمز", ar)}
          </Button>
        </form>
        <AuthNote ar={ar} />
        <AuthSwitch question={T("New here?", "جديد عندنا؟", ar)} action={newLabel ?? T("Complete your details", "أكمل بياناتك", ar)} onClick={onNew} />
      </div>
    </AuthSheet>
  );
}

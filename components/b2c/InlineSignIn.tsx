"use client";

import { useState } from "react";
import { WhatsAppIcon } from "@/components/shared/WhatsAppIcon";
import { Button, Input } from "@/components/ui";
import { CodeStep } from "@/components/b2c/CodeStep";
import { AuthHeading, AuthNote, AuthSheet, AuthSwitch } from "@/components/b2c/AuthSheet";
import { LostPhoneHelpModal } from "@/components/b2c/AccountSettings";
import { normalizeMobile } from "@/lib/b2c/customer";
import { DEMO_ACCOUNT, DEMO_MOBILE, type CustomerSession } from "@/lib/b2c/session";

const T = (en: string, ar: string, isAr: boolean) => (isAr ? ar : en);

/** The sign-in (mobile number, then the code) inside a dialog, so a returning customer doesn't leave the booking.
 *  Same rule as the sign-in page: no auth backend yet, any complete code passes. */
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
  const normalized = normalizeMobile(mobile);

  function sendCode(e: React.FormEvent) {
    e.preventDefault();
    if (!normalized) {
      setError(T("Enter a valid Saudi mobile number, e.g. 05XXXXXXXX", "أدخل رقم جوال سعودي صحيح، مثال: 05XXXXXXXX", ar));
      return;
    }
    setError(null);
    setStep("otp");
    onCodeStep?.(true);
  }

  const [help, setHelp] = useState(false);

  // The code step is the same one as on the sign-in page.
  if (step === "otp" && normalized)
    return (
      <AuthSheet backRow>
        <CodeStep
          ar={ar}
          mobile={normalized}
          onChangeNumber={() => {
            setStep("mobile");
            setError(null);
            onCodeStep?.(false);
          }}
          submitLabel={T("Verify & sign in", "تحقق وسجّل الدخول", ar)}
          onVerified={() => onSignedIn(normalized === DEMO_MOBILE ? DEMO_ACCOUNT : { mobile: normalized })}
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
          <Button type="submit" size="lg" className="mt-1 w-full">
            {T("Send code", "أرسل الرمز", ar)}
          </Button>
        </form>
        <AuthNote ar={ar} />
        <AuthSwitch question={T("New here?", "جديد عندنا؟", ar)} action={newLabel ?? T("Complete your details", "أكمل بياناتك", ar)} onClick={onNew} />
      </div>
    </AuthSheet>
  );
}

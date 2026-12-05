"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useAdmin } from "@/contexts/AdminContext";
import { Button, Input, ScrollArea } from "@/components/ui";
import { CodeStep } from "@/components/b2c/CodeStep";
import { AuthNote, AuthSwitch } from "@/components/b2c/AuthSheet";
import { LandingHeader } from "@/components/b2c/LandingHeader";
import { WhatsAppIcon } from "@/components/shared/WhatsAppIcon";
import { LostPhoneHelpModal } from "@/components/b2c/AccountSettings";
import { CustomerDataFields } from "@/components/b2c/CustomerDataFields";
import {
  LICENSE_PHOTO_KEY,
  normalizeMobile,
  validateCustomer,
  type CustomerForm,
  type CustomerType,
} from "@/lib/b2c/customer";
import { refreshCustomerSession, useCustomer } from "@/lib/b2c/session";
import { isApiHttpError } from "@/lib/b2c/api";
import {
  buildProfileCompletionDto,
  buildRegisterDto,
  getMyProfile,
  isMobileAlreadyRegistered,
  isNotRegistered,
  loginOtp,
  putMyProfile,
  registerCustomer,
  sendLoginOtp,
  uploadLicenseImage,
} from "@/lib/b2c/auth-client";
import { ArrowLeft, ArrowRight } from "lucide-react";

const T = (en: string, ar: string, isAr: boolean) => (isAr ? ar : en);

/** Replays the error shake on an element each time `shake()` is called (restart by reflow, no remount, so focus stays). */
function useShake<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const shake = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    el.classList.remove("mk-shake");
    void el.offsetWidth;
    el.classList.add("mk-shake");
  }, []);
  return [ref, shake] as const;
}

function LoginForm() {
  const { dir } = useAdmin();
  const router = useRouter();
  const params = useSearchParams();
  useCustomer();
  // Where to go back to after signing in: the page the customer opened sign-in from (same-site paths only).
  const rawNext = params.get("next");
  const next =
    rawNext && rawNext.startsWith("/") && !rawNext.startsWith("//")
      ? rawNext
      : "/b2c";
  const ar = dir === "rtl";

  const [step, setStep] = useState<"mobile" | "otp" | "register" | "done">(
    "mobile",
  );
  // Steps swap like a dropdown opens and closes: the shown step fades and slides out, the next one in (the card's height follows).
  const [shown, setShown] = useState(step);
  const [entered, setEntered] = useState(true);
  // Closed while the requested step differs from the shown one (that is the fade-out), and again right after the swap until it has painted.
  const stepOpen = step === shown && entered;
  useEffect(() => {
    if (step === shown) return;
    const swap = setTimeout(() => {
      setEntered(false);
      setShown(step);
      requestAnimationFrame(() => requestAnimationFrame(() => setEntered(true)));
    }, 160);
    return () => clearTimeout(swap);
  }, [step, shown]);
  // New customers register: the same mobile + code steps, then their details (the onboarding document's data) before the account exists.
  const [mode, setMode] = useState<"login" | "register">("login");
  const [custType, setCustType] = useState<CustomerType>("saudi");
  const [profile, setProfile] = useState<CustomerForm>({});
  const [profileErrors, setProfileErrors] = useState<Record<string, string>>(
    {},
  );
  const [mobile, setMobile] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [lostHelp, setLostHelp] = useState(false);
  const [sending, setSending] = useState(false);
  // The TTL the backend reported for the code it sent (drives the code step's timer).
  const [otpSeconds, setOtpSeconds] = useState<number>();
  const [mobileFieldRef, shakeMobile] = useShake<HTMLDivElement>();

  const normalized = normalizeMobile(mobile);

  async function submitMobile(e: React.FormEvent) {
    e.preventDefault();
    if (!normalized) {
      setError(
        T(
          "Enter a valid Saudi mobile number, e.g. 05XXXXXXXX",
          "أدخل رقم جوال سعودي صحيح، مثال: 05XXXXXXXX",
          ar,
        ),
      );
      shakeMobile();
      return;
    }
    setSending(true);
    try {
      const { expiresInSeconds } = await sendLoginOtp(normalized);
      setError(null);
      setOtpSeconds(expiresInSeconds);
      setStep("otp");
    } catch (err) {
      // The documented signal for a number with no account: switch to registration.
      if (isNotRegistered(err)) {
        setMode("register");
        setProfile((f) => ({ ...f, phone: normalized }));
        setError(null);
        setStep("register");
      } else {
        setError(
          isApiHttpError(err) &&
            (err.code === "B2C.RateLimited" || err.code === "B2C.OtpLocked")
            ? T(
                "Too many attempts — try again later.",
                "محاولات كثيرة — حاول لاحقاً.",
                ar,
              )
            : T(
                "The code could not be sent — try again.",
                "تعذّر إرسال الرمز — حاول مجدداً.",
                ar,
              ),
        );
        shakeMobile();
      }
    } finally {
      setSending(false);
    }
  }

  /** The code was accepted: verify already created the server session — hydrate
   *  the profile through it. Registration only completes the profile when the
   *  backend says it is incomplete and the required data is at hand. */
  async function finishSignIn() {
    if (mode === "register") {
      const me = await getMyProfile().catch(() => null);
      if (me && me.isProfileComplete === false) {
        const completion = buildProfileCompletionDto({ type: custType, form: profile });
        if (completion) await putMyProfile(completion).catch(() => {});
      }
    }
    await refreshCustomerSession().catch(() => null);
    router.push(next);
  }

  /** Backend 422 fields → this form's keys (the rest fall back to the general error). */
  function registerFieldErrors(err: unknown): boolean {
    if (!isApiHttpError(err) || !err.fieldErrors) return false;
    const ID_KEYS: Record<CustomerType, string> = {
      saudi: "idNo",
      resident: "iqamaNo",
      gcc: "gccIdNo",
      visitor: "passportNo",
    };
    const EXP_KEYS: Record<CustomerType, string> = {
      saudi: "licExp",
      resident: "iqamaExp",
      gcc: "gccIdExp",
      visitor: "passportExp",
    };
    const MAP: Record<string, string> = {
      mobile: "phone",
      firstName: "first",
      lastName: "last",
      birthDate: "dob",
      hijriBirthDate: "dob",
      email: "email",
      nationalityName: "nationality",
      passportNumber: "passportNo",
      licenseExpiryDate: "licExp",
      licenseNumber: "licNo",
      licenseAttachmentId: LICENSE_PHOTO_KEY,
      idNumber: ID_KEYS[custType],
      identityExpiryDate: EXP_KEYS[custType],
      identityType: ID_KEYS[custType],
    };
    const mapped: Record<string, string> = {};
    for (const [field, msgs] of Object.entries(err.fieldErrors)) {
      const key = MAP[field];
      if (key && msgs.length) mapped[key] = msgs[0];
    }
    if (!Object.keys(mapped).length) return false;
    setProfileErrors((e) => ({ ...e, ...mapped }));
    return true;
  }

  // Registration: the details (with the mobile number) first, then the number
  // is verified with the code — the account only exists after verify.
  async function submitRegister(e: React.FormEvent) {
    e.preventDefault();
    const errs = validateCustomer(custType, profile, ar, true);
    setProfileErrors(errs);
    if (Object.values(errs).some(Boolean)) return;
    const mobile = normalizeMobile(profile.phone ?? "");
    if (!mobile) return;
    setSending(true);
    try {
      // A licence photo chosen in the form uploads first; its id joins the register body.
      const licenseAttachmentId = profile[LICENSE_PHOTO_KEY]
        ? await uploadLicenseImage(profile[LICENSE_PHOTO_KEY])
        : null;
      const dto = buildRegisterDto({ type: custType, form: profile, mobile });
      dto.licenseAttachmentId = licenseAttachmentId;
      const { expiresInSeconds } = await registerCustomer(dto);
      setMobile(mobile);
      setOtpSeconds(expiresInSeconds);
      setError(null);
      setStep("otp");
    } catch (err) {
      if (isMobileAlreadyRegistered(err)) {
        // The documented handoff: this number has an account — sign in instead.
        setMode("login");
        setMobile(mobile);
        setStep("mobile");
        setError(
          T(
            "This number already has an account — sign in instead.",
            "هذا الرقم لديه حساب — سجّل الدخول بدلاً منه.",
            ar,
          ),
        );
      } else if (!registerFieldErrors(err)) {
        setError(
          isApiHttpError(err) && err.code === "B2C.LicenseAttachmentInvalid"
            ? T(
                "The licence photo expired — attach it again.",
                "انتهت صلاحية صورة الرخصة — أرفقها مجدداً.",
                ar,
              )
            : isApiHttpError(err) && err.code === "B2C.OtpSendFailed"
              ? T(
                  "The code could not be sent — try again.",
                  "تعذّر إرسال الرمز — حاول مجدداً.",
                  ar,
                )
            : isApiHttpError(err) &&
                (err.code === "B2C.OtpLocked" ||
                  err.code === "B2C.OtpDailyLimit" ||
                  err.status === 429)
              ? T(
                  "Too many attempts — try again later.",
                  "محاولات كثيرة — حاول لاحقاً.",
                  ar,
                )
              : T(
                  "Registration could not be completed — try again.",
                  "تعذّر إتمام التسجيل — حاول مجدداً.",
                  ar,
                ),
        );
      }
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="mk-b2b-page mk-glow-page isolate flex min-h-screen bg-mk-bg">
      <div aria-hidden="true" className="mk-page-glow pointer-events-none fixed inset-x-0 top-0 -z-10" />
      {/* The same brand wash as the rest of the B2C pages (blue and mint glow), behind everything. */}
      {/* The form, centred on its own — no brand panel beside it. */}
      <div className="relative flex flex-1 flex-col">
        {/* The platform's own header (logo, section links, account, language and theme), fixed over the page like on the profile. */}
        <LandingHeader standalone />

        {/* Pinned to the viewport and centred with m-auto (which falls back to scrolling when a step is taller than the screen),
            so nothing above or around it can push the form off the middle. */}
        <main>
        <ScrollArea className="fixed inset-0 z-0" contentClassName={`flex px-4 pt-20 sm:px-6 sm:pt-24 ${step === "register" ? "pb-10" : "pb-40 sm:pb-64"}`}>
          <div
            className={`m-auto w-full transition-[max-width] duration-slow ease-standard ${step === "register" ? "max-w-[640px]" : "max-w-[440px]"}`}
          >
            {/* The form in its own bordered box. */}
            <div className="mk-surface mk-card mk-card--frosted !rounded-2xl !border-transparent !p-8 !shadow-[var(--shadow-xs)]">
              <AutoHeight>
              <div className={`mk-step-motion ${stepOpen ? "open" : ""}`}>
              {shown === "mobile" && (
                <form
                  key="mobile"
                  onSubmit={submitMobile}
                  className="flex flex-col gap-5"
                >
                  <div>
                    <h2 className="mk-h3 mb-1 text-mk-ink-900">
                      {T("Sign In", "تسجيل الدخول", ar)}
                    </h2>
                    <p className="mk-body-sm leading-relaxed text-mk-ink-500">
                      {T(
                        "Enter your mobile number and we'll send you a verification code on WhatsApp.",
                        "أدخل رقم جوالك وسنرسل لك رمز التحقق عبر واتساب.",
                        ar,
                      )}
                    </p>
                  </div>

                  <div ref={mobileFieldRef}>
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
                  </div>


                  <Button
                    type="submit"
                    size="lg"
                    className="w-full"
                    disabled={sending}
                  >
                    {sending
                      ? T("Sending…", "جارٍ الإرسال…", ar)
                      : T("Send code", "أرسل الرمز", ar)}
                  </Button>

                  <AuthNote ar={ar} />

                  <AuthSwitch
                    question={T("New user?", "مستخدم جديد؟", ar)}
                    action={T("Register now", "سجّل الآن", ar)}
                    onClick={() => {
                      // Registration opens on its own fields (with the mobile number); the code comes after.
                      setMode("register");
                      setStep("register");
                      setError(null);
                    }}
                  />
                </form>
              )}

              {shown === "otp" && normalized && (
                <CodeStep
                  key="otp"
                  ar={ar}
                  mobile={normalized}
                  submitLabel={T("Verify & sign in", "تحقق وسجّل الدخول", ar)}
                  otp={loginOtp}
                  initialExpirySeconds={otpSeconds}
                  onChangeNumber={() => {
                    setStep(mode === "register" ? "register" : "mobile");
                    setError(null);
                  }}
                  onVerified={finishSignIn}
                  onHelp={() => setLostHelp(true)}
                />
              )}

              {shown === "register" && (
                <form
                  key="register"
                  onSubmit={submitRegister}
                  className="flex flex-col gap-6"
                >
                  <div className="mb-3">
                    <h2 className="mk-h3 mb-1 text-mk-ink-900">
                      {T("Create an account", "إنشاء حساب جديد", ar)}
                    </h2>
                    <p className="mk-body-sm leading-relaxed text-mk-ink-500">
                      {T(
                        "Enter your details once — we'll then verify your mobile number with a code.",
                        "أدخل بياناتك مرة واحدة — ثم نتحقق من رقم جوالك برمز.",
                        ar,
                      )}
                    </p>
                  </div>
                  <CustomerDataFields
                    type={custType}
                    onTypeChange={(t) => {
                      setCustType(t);
                      setProfileErrors({});
                    }}
                    form={profile}
                    onChange={(k, v) => {
                      setProfile((f) => ({ ...f, [k]: v }));
                      if (profileErrors[k])
                        setProfileErrors((e) => ({ ...e, [k]: "" }));
                    }}
                    errors={profileErrors}
                    showPhone
                    ar={ar}
                  />
                  {error && (
                    <p className="mk-caption text-center text-mk-danger">
                      {error}
                    </p>
                  )}
                  <Button
                    type="submit"
                    size="lg"
                    className="w-full"
                    disabled={sending}
                  >
                    {sending
                      ? T("Registering…", "جارٍ التسجيل…", ar)
                      : T("Continue", "متابعة", ar)}
                  </Button>
                  <p className="mk-body-sm border-t border-mk-border pt-8 text-center text-mk-ink-600">
                    {T("Already have an account?", "لديك حساب بالفعل؟", ar)}{" "}
                    <button
                      type="button"
                      onClick={() => {
                        setMode("login");
                        setStep("mobile");
                        setError(null);
                      }}
                      className="cursor-pointer border-0 bg-transparent p-0 font-normal text-mk-blue-500 hover:underline"
                    >
                      {T("Sign in", "سجّل الدخول", ar)}
                    </button>
                  </p>
                </form>
              )}

              {shown === "done" && (
                <div
                  key="done"
                  className="flex flex-col items-center gap-4 text-center"
                >
                  <span className="mk-success-check flex h-14 w-14 items-center justify-center rounded-full bg-mk-success-100 text-mk-success-700">
                    <svg
                      width="32"
                      height="32"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <circle
                        className="c1"
                        cx="12"
                        cy="12"
                        r="9"
                        pathLength="1"
                      />
                      <path
                        className="c2"
                        d="M7.5 12.5l3 3 6-6.5"
                        pathLength="1"
                      />
                    </svg>
                  </span>
                  <div>
                    <h2 className="mk-h3 mb-1 text-mk-ink-900">
                      {mode === "register"
                        ? T("Your account is ready", "تم إنشاء حسابك", ar)
                        : T("You're signed in", "تم تسجيل الدخول", ar)}
                    </h2>
                    <p className="mk-body-sm leading-relaxed text-mk-ink-500">
                      {T(
                        "Manage your profile, bookings and account settings from your account page.",
                        "يمكنك إدارة ملفك الشخصي وحجوزاتك وإعدادات حسابك من صفحة حسابي.",
                        ar,
                      )}
                    </p>
                  </div>
                  <Link href="/b2c/account" className="w-full no-underline">
                    <Button size="lg" className="w-full">
                      {T("Go to my account", "الذهاب إلى حسابي", ar)}
                    </Button>
                  </Link>
                  <Link href="/b2c" className="w-full no-underline">
                    <Button size="lg" variant="secondary" className="w-full">
                      {T("Back to home", "العودة للرئيسية", ar)}
                    </Button>
                  </Link>
                </div>
              )}
              </div>
              </AutoHeight>
            </div>
            {/* Under the form: back to the page the customer came from (the header has no button here). */}
            {(step === "mobile" || step === "register") && (
              <button
                type="button"
                onClick={() => (window.history.length > 1 ? router.back() : router.push("/b2c"))}
                className="mk-body-sm mx-auto mt-8 flex cursor-pointer items-center gap-2 border-0 bg-transparent p-2 font-medium text-mk-ink-600 transition-colors hover:text-mk-ink-900"
              >
                {ar ? <ArrowRight size={16} /> : <ArrowLeft size={16} />}
                {T("Back", "الرجوع", ar)}
              </button>
            )}
          </div>
        </ScrollArea>
      </main>
      </div>
      <LostPhoneHelpModal open={lostHelp} onClose={() => setLostHelp(false)} ar={ar} />
    </div>
  );
}

/** Animates the card's height to follow whichever step is showing, so switching steps resizes the box smoothly instead of jumping. */
function AutoHeight({ children }: { children: React.ReactNode }) {
  const inner = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number | undefined>(undefined);
  useEffect(() => {
    const el = inner.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setHeight(el.offsetHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  // The -m-1 / p-1 pair keeps the inputs' focus rings from being clipped by overflow-hidden.
  return (
    <div
      style={height === undefined ? undefined : { height }}
      className="-m-1 overflow-hidden transition-[height] duration-slow ease-standard motion-reduce:transition-none"
    >
      <div ref={inner} className="p-1">
        {children}
      </div>
    </div>
  );
}

export default function B2CLoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginForm />
    </Suspense>
  );
}

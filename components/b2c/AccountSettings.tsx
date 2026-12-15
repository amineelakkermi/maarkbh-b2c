"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Headset, Info, Loader2, Smartphone, TriangleAlert, Phone, ShieldAlert, Trash2 } from "lucide-react";
import { Button, Checkbox, Input, Modal, ModalFooter, useToast } from "@/components/ui";
import { WhatsAppIcon } from "@/components/shared/WhatsAppIcon";
import { CodeStep } from "@/components/b2c/CodeStep";
import { normalizeMobile } from "@/lib/b2c/customer";
import { clearFavorites } from "@/lib/b2c/favorites";
import { requestStatus, useRequests } from "@/lib/b2c/requests";
import {
  deleteAccount,
  mobileTaken,
  officialName,
  refreshCustomerSession,
  useCustomer,
  type CustomerSession,
} from "@/lib/b2c/session";
import {
  deleteMyAccount,
  isDeleteBlockedByContract,
  isDeleteBlockedByDebt,
  isMobileAlreadyUsed,
  isMobileChangeTicketInvalid,
  isMobileInvalid,
  isMobileUnchanged,
  sendMobileOtpCurrent,
  sendMobileOtpNew,
  verifyMobileOtpCurrent,
  verifyMobileOtpNew,
  type OtpProvider,
} from "@/lib/b2c/auth-client";
import { useContracts } from "@/lib/b2c/contracts";

const T = (en: string, ar: string, isAr: boolean) => (isAr ? ar : en);

/** The channel the customer is sent to when they cannot reach their number or WhatsApp. Placeholder until the real one is confirmed. */
export const SUPPORT = { phone: "920000000", days: { en: "Sun–Thu", ar: "الأحد–الخميس" }, time: "9:00–18:00" };

/* ------------------------------------------------------------------ pieces */

function IconBadge({ tone, children }: { tone: "default" | "danger"; children: ReactNode }) {
  return (
    <span
      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-md ${tone === "danger" ? "bg-mk-danger-50 text-mk-danger" : "bg-mk-blue-50 text-mk-blue-500"}`}
    >
      {children}
    </span>
  );
}

function SettingsCard({
  icon,
  title,
  description,
  value,
  action,
  tone = "default",
  layout = "header",
  children,
}: {
  icon: ReactNode;
  title: string;
  description?: string;
  value?: ReactNode;
  action?: ReactNode;
  tone?: "default" | "danger";
  layout?: "header" | "side";
  children?: ReactNode;
}) {
  if (layout === "side") {
    return (
      <div className="mk-surface mk-card mk-card--frosted rounded-lg p-4">
        <div className="flex items-start gap-3 sm:px-2">
          <IconBadge tone={tone}>{icon}</IconBadge>
          <div className="min-w-0 flex-1">
            <div className="mk-card-title text-mk-ink-900">{title}</div>
            {description && <p className="mk-body-sm mt-1 text-mk-ink-500">{description}</p>}
            {value && <div className="mk-body-sm mt-3 text-mk-ink-900">{value}</div>}
            {children}
            {action && <div className="mt-4 max-sm:[&>*]:w-full max-sm:[&>*]:justify-center">{action}</div>}
          </div>
        </div>
      </div>
    );
  }
  return (
    <div className="mk-surface mk-card mk-card--frosted rounded-lg p-4">
      <div className="flex items-center gap-3 sm:px-2">
        <IconBadge tone={tone}>{icon}</IconBadge>
        <div className="mk-card-title min-w-0 flex-1 text-mk-ink-900">{title}</div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
      {(description || value || children) && (
        <div className="mt-2.5 sm:px-2">
          {description && <p className="mk-body-sm m-0 text-mk-ink-500">{description}</p>}
          {value && <div className="mk-body-sm mt-3 text-mk-ink-900">{value}</div>}
          {children}
        </div>
      )}
    </div>
  );
}

const Note = ({ children, tone = "info" }: { children: ReactNode; tone?: "info" | "warning" | "danger" }) => {
  const Icon = tone === "danger" ? ShieldAlert : tone === "warning" ? TriangleAlert : Info;
  const box = tone === "danger" ? "bg-mk-danger-50 text-mk-danger-700" : tone === "warning" ? "bg-mk-warning-50 text-mk-warning-700" : "bg-mk-blue-50 text-mk-blue-700";
  const badge = tone === "danger" ? "text-mk-danger" : tone === "warning" ? "text-mk-warning-600" : "text-mk-blue-500";
  return (
    <div className={`mk-caption flex items-center gap-3 rounded-md px-3 py-3 leading-relaxed ${box}`}>
      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-white/70 ${badge}`}>
        <Icon size={16} aria-hidden="true" />
      </span>
      <p className="m-0 min-w-0 flex-1">{children}</p>
    </div>
  );
};

function ModalActions({ children }: { children: ReactNode }) {
  return <ModalFooter className="[&>*]:flex-1 [&>*]:justify-center">{children}</ModalFooter>;
}

/* --------------------------------------------------- lost-phone help (US-009) */

/** For a customer who lost their number or WhatsApp: how to reach support. Nothing is changed or recovered automatically, and no
 *  verification is bypassed (the identity-proof procedure is still pending). Also opened from the sign-in page. */
export function LostPhoneHelpModal({ open, onClose, ar }: { open: boolean; onClose: () => void; ar: boolean }) {
  return (
    <Modal open={open} onClose={onClose} variant="centered" size="sm" title={T("Lost access to your number?", "فقدت الوصول إلى رقمك؟", ar)}>
      <div dir={ar ? "rtl" : "ltr"} className="flex flex-col gap-4">
        <span className="relative mx-auto flex h-14 w-14 items-center justify-center rounded-lg bg-mk-blue-50 text-mk-blue-500">
          <Smartphone size={28} strokeWidth={1.5} aria-hidden="true" />
          {/* A slash over the phone: the number is unavailable. */}
          <svg viewBox="0 0 24 24" width={28} height={28} fill="none" strokeLinecap="round" aria-hidden="true" className="absolute">
            <line x1="4" y1="4" x2="20" y2="20" stroke="var(--color-mk-blue-50)" strokeWidth="5" />
            <line x1="4" y1="4" x2="20" y2="20" stroke="currentColor" strokeWidth="1.5" />
          </svg>
          <span className="absolute -bottom-1.5 -end-1.5 flex h-6 w-6 items-center justify-center rounded-md bg-white shadow-sm ring-2 ring-white">
            <WhatsAppIcon size={16} />
          </span>
        </span>
        <p className="mk-body-sm m-0 text-center text-mk-ink-600">
          {T(
            "Can't receive codes on your number or its WhatsApp? Contact support. Your number can't be changed without verifying your identity first.",
            "لا تصلك الرموز على رقمك أو واتساب؟ تواصل مع الدعم. لا يمكن تغيير الرقم قبل التحقق من هويتك.",
            ar,
          )}
        </p>
        <a
          href={`tel:${SUPPORT.phone}`}
          className="flex items-center gap-3 rounded-md border border-mk-blue-100 bg-mk-blue-50 px-4 py-3 no-underline transition-colors duration-base ease-standard hover:bg-mk-blue-100/60"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-white text-mk-blue-500 [[data-theme=dark]_&]:bg-mk-blue-500/15">
            <Headset size={16} aria-hidden="true" />
          </span>
          <span className="flex min-w-0 flex-1 flex-col items-start gap-0.5 text-start">
            <span className="mk-caption text-mk-blue-700">{T("Support", "الدعم", ar)}</span>
            <bdi dir="ltr" className="mk-label text-mk-ink-900">
              {SUPPORT.phone}
            </bdi>
          </span>
          <span className="mk-caption shrink-0 text-end text-mk-blue-700">
            {T(SUPPORT.days.en, SUPPORT.days.ar, ar)}
            <br />
            <bdi dir="ltr">{SUPPORT.time}</bdi>
          </span>
        </a>
        <ModalActions>
          <Button onClick={() => (window.location.href = `tel:${SUPPORT.phone}`)}>
            <Headset size={16} /> {T("Call support", "اتصل بالدعم", ar)}
          </Button>
        </ModalActions>
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------ display name */

/** "" when the display name is fine (empty means "use the official name"), otherwise the error to show. */
export function displayNameError(raw: string, ar: boolean): string {
  const v = raw.trim().replace(/\s+/g, " ");
  if (!v || (v.length >= 2 && v.length <= 40 && /[\p{L}]/u.test(v) && /^[\p{L}\p{N} '.-]+$/u.test(v))) return "";
  return T(
    "Use 2–40 characters: letters, numbers, spaces, apostrophes, dots or hyphens.",
    "استخدم من 2 إلى 40 حرفاً: حروف أو أرقام أو مسافات أو علامات (' . -) فقط.",
    ar,
  );
}

export function DisplayNameModal({ open, onClose, ar, customer }: { open: boolean; onClose: () => void; ar: boolean; customer: CustomerSession }) {
  const { signIn } = useCustomer();
  const { showToast } = useToast();
  const [name, setName] = useState(customer.displayName ?? "");
  const [error, setError] = useState("");

  function save() {
    const v = name.trim().replace(/\s+/g, " ");
    if (v && (v.length < 2 || v.length > 40 || !/[\p{L}]/u.test(v) || !/^[\p{L}\p{N} '.-]+$/u.test(v))) {
      setError(
        T(
          "Use 2–40 characters: letters, numbers, spaces, apostrophes, dots or hyphens.",
          "استخدم من 2 إلى 40 حرفاً: حروف أو أرقام أو مسافات أو علامات (' . -) فقط.",
          ar,
        ),
      );
      return;
    }
    signIn({ ...customer, displayName: v || undefined });
    showToast(v ? T("Display name updated", "تم تحديث اسم العرض", ar) : T("Display name reset to your official name", "عاد اسم العرض إلى اسمك الرسمي", ar), { variant: "outline", kind: "success" });
    onClose();
  }

  return (
    <Modal open={open} onClose={onClose} variant="centered" size="sm" title={T("Edit display name", "تعديل اسم العرض", ar)}>
      <div dir={ar ? "rtl" : "ltr"} className="flex flex-col gap-4">
        <Input
          label={T("Display name", "اسم العرض", ar)}
          variant="muted"
          value={name}
          maxLength={40}
          placeholder={officialName(customer)}
          error={error || undefined}
          onChange={(e) => {
            setName(e.target.value);
            setError("");
          }}
        />
        <Note>
          {T(
            "This name appears on all your bookings, including past ones. The official name on your rental contracts doesn't change. Leave it empty to use your official name.",
            "يظهر هذا الاسم في جميع حجوزاتك بما فيها السابقة. الاسم الرسمي في عقود التأجير لا يتغير. اتركه فارغاً لاستخدام اسمك الرسمي.",
            ar,
          )}
        </Note>
        <ModalActions>
          <Button variant="outline" onClick={onClose}>
            {T("Cancel", "إلغاء", ar)}
          </Button>
          <Button onClick={save}>{T("Save", "حفظ", ar)}</Button>
        </ModalActions>
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------ change phone */

type PhoneStep = "old" | "new" | "newOtp" | "done";

/** Changing the mobile: a code to the current number, then a different code to the new one (both on WhatsApp). On success this device
 *  stays signed in and the others are signed out. */
export function ChangePhoneModal({
  open,
  onClose,
  ar,
  customer,
  onLost,
}: {
  open: boolean;
  onClose: () => void;
  ar: boolean;
  customer: CustomerSession;
  onLost: () => void;
}) {
  const { signIn } = useCustomer();
  const backend = customer.backend === true;
  const [step, setStep] = useState<PhoneStep>("old");
  const [raw, setRaw] = useState("");
  const [newMobile, setNewMobile] = useState("");
  const [error, setError] = useState("");
  // §3.5 backend flow: send-current fires on open; the ticket verify-current
  // returns unlocks send-new; verify-new rotates the session server-side.
  const [ticket, setTicket] = useState("");
  const [sendSec, setSendSec] = useState<number | undefined>();
  const [sendState, setSendState] = useState<"busy" | "ready" | "failed">("ready");
  const [newBusy, setNewBusy] = useState(false);
  // Bumping this restarts the whole chain (fresh send-current + ticket).
  const [flowNo, setFlowNo] = useState(0);

  // State resets happen during render (open/restart transitions); the effect
  // below only issues the send-current call — no synchronous setState there.
  const [prevOpen, setPrevOpen] = useState(open);
  const [prevFlow, setPrevFlow] = useState(flowNo);
  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open && backend) {
      setStep("old");
      setRaw("");
      setNewMobile("");
      setError("");
      setTicket("");
      setSendSec(undefined);
      setSendState("busy");
    }
  }
  if (flowNo !== prevFlow) {
    setPrevFlow(flowNo);
    setStep("old");
    setError("");
    setTicket("");
    setSendState("busy");
  }

  useEffect(() => {
    if (!open || !backend || sendState !== "busy") return;
    let live = true;
    sendMobileOtpCurrent()
      .then((s) => {
        if (!live) return;
        setSendSec(s.expiresInSeconds);
        setSendState("ready");
      })
      .catch(() => {
        if (live) setSendState("failed");
      });
    return () => {
      live = false;
    };
  }, [open, backend, sendState, flowNo]);

  // The OTP providers CodeStep calls for each code entry (backend flow).
  const currentOtp: OtpProvider = {
    requestOtp: () => sendMobileOtpCurrent(),
    verifyOtp: async (_m, code) => {
      const r = await verifyMobileOtpCurrent(code);
      setTicket(r.mobileChangeTicket);
    },
  };
  const newOtp: OtpProvider = {
    requestOtp: () => sendMobileOtpNew(ticket, newMobile),
    verifyOtp: (_m, code) =>
      verifyMobileOtpNew(ticket, newMobile, code).then(() => undefined),
  };

  function submitNew(e: React.FormEvent) {
    e.preventDefault();
    const n = normalizeMobile(raw);
    if (!n) return setError(T("Enter a valid Saudi mobile number, e.g. 05XXXXXXXX", "أدخل رقم جوال سعودي صحيح، مثال: 05XXXXXXXX", ar));
    if (n === customer.mobile) return setError(T("This is already your current number.", "هذا هو رقمك الحالي بالفعل.", ar));
    if (!backend) {
      if (mobileTaken(n)) return setError(T("This number is already used by another account.", "هذا الرقم مستخدم في حساب آخر.", ar));
      setNewMobile(n);
      setStep("newOtp");
      return;
    }
    if (newBusy) return;
    setNewBusy(true);
    setError("");
    sendMobileOtpNew(ticket, n)
      .then((s) => {
        setSendSec(s.expiresInSeconds);
        setNewMobile(n);
        setStep("newOtp");
      })
      .catch((err) => {
        if (isMobileChangeTicketInvalid(err)) {
          setError(T("The verification expired — confirm your current number again.", "انتهت صلاحية التحقق — أكّد رقمك الحالي مجدداً.", ar));
          setFlowNo((x) => x + 1);
        } else if (isMobileAlreadyUsed(err)) {
          setError(T("This number is already used by another account.", "هذا الرقم مستخدم في حساب آخر.", ar));
        } else if (isMobileUnchanged(err)) {
          setError(T("This is already your current number.", "هذا هو رقمك الحالي بالفعل.", ar));
        } else if (isMobileInvalid(err)) {
          setError(T("Enter a valid Saudi mobile number, e.g. 05XXXXXXXX", "أدخل رقم جوال سعودي صحيح، مثال: 05XXXXXXXX", ar));
        } else {
          setError(T("The code could not be sent — try again.", "تعذّر إرسال الرمز — حاول مجدداً.", ar));
        }
      })
      .finally(() => setNewBusy(false));
  }

  const stepNo = step === "old" ? 1 : step === "new" ? 2 : 3;
  return (
    <Modal open={open} onClose={onClose} variant="centered" size="sm" title={T("Change mobile number", "تغيير رقم الجوال", ar)}>
      <div dir={ar ? "rtl" : "ltr"} className="flex flex-col gap-5">
        {step !== "done" && (
          <div className="flex flex-col gap-3" role="progressbar" aria-valuemin={1} aria-valuemax={3} aria-valuenow={stepNo}>
            <div className="flex items-baseline justify-between gap-3">
              <span className="mk-label text-mk-ink-900">
                {[T("Confirm current number", "تأكيد الرقم الحالي", ar), T("New number", "الرقم الجديد", ar), T("Confirm new number", "تأكيد الرقم الجديد", ar)][stepNo - 1]}
              </span>
              <span className="mk-caption shrink-0 text-mk-ink-500">{T(`${stepNo} of 3`, `${stepNo} من 3`, ar)}</span>
            </div>
            <div className="flex gap-2" aria-hidden="true">
              {[1, 2, 3].map((n) => (
                <span key={n} className={`h-1.5 flex-1 rounded-full transition-colors duration-base ease-standard ${n <= stepNo ? "bg-mk-blue-500" : "bg-mk-ink-100"}`} />
              ))}
            </div>
          </div>
        )}

        {step === "old" && (
          <>
            {backend && sendState === "busy" && (
              <div className="flex items-center justify-center gap-2 py-8 text-mk-ink-500">
                <Loader2 size={18} className="animate-spin" aria-hidden="true" />
                <span className="mk-body-sm">{T("Sending the code…", "جارٍ إرسال الرمز…", ar)}</span>
              </div>
            )}
            {backend && sendState === "failed" && (
              <div className="flex flex-col items-center gap-3 text-center">
                <p className="mk-body-sm text-mk-ink-600">
                  {T("The code could not be sent — try again.", "تعذّر إرسال الرمز — حاول مجدداً.", ar)}
                </p>
                <Button variant="outline" className="w-full justify-center" onClick={() => setFlowNo((x) => x + 1)}>
                  {T("Try again", "حاول مجدداً", ar)}
                </Button>
              </div>
            )}
            {(!backend || sendState === "ready") && (
              <>
                {backend && error && <p className="mk-caption text-mk-danger">{error}</p>}
                <CodeStep
                  key={`old-${flowNo}`}
                  ar={ar}
                  mobile={customer.mobile}
                  heading={false}
                  submitLabel={T("Verify", "تحقق", ar)}
                  otp={backend ? currentOtp : undefined}
                  initialExpirySeconds={sendSec}
                  onVerified={() => setStep("new")}
                  onHelp={onLost}
                />
              </>
            )}
          </>
        )}

        {step === "new" && (
          <form onSubmit={submitNew} className="flex flex-col gap-4">
            <Input
              label={T("New mobile number", "رقم الجوال الجديد", ar)}
              variant="muted"
              inputMode="tel"
              dir="ltr"
              placeholder="05XXXXXXXX"
              value={raw}
              error={error || undefined}
              onChange={(e) => {
                setRaw(e.target.value);
                setError("");
              }}
              autoFocus
            />
            <Note>
              {T(
                "It must not belong to another account. We'll send a code to this number on WhatsApp.",
                "يجب ألا يكون مستخدماً في حساب آخر. سنرسل رمزاً إلى هذا الرقم عبر واتساب.",
                ar,
              )}
            </Note>
            <Button type="submit" className="w-full justify-center" disabled={newBusy}>
              {newBusy ? <Loader2 size={15} className="animate-spin" aria-hidden="true" /> : null}
              {T("Send code", "أرسل الرمز", ar)}
            </Button>
          </form>
        )}

        {step === "newOtp" && (
          <CodeStep
            ar={ar}
            mobile={newMobile}
            heading={false}
            submitLabel={T("Verify", "تحقق", ar)}
            otp={backend ? newOtp : undefined}
            initialExpirySeconds={sendSec}
            onVerified={() => {
              if (backend) {
                // Tokens were already rotated server-side; re-hydrating the
                // session pulls the new mobile from GET /api/me.
                refreshCustomerSession()
                  .catch(() => {})
                  .finally(() => setStep("done"));
                return;
              }
              // The number is swapped in this browser's session (other devices' sessions would be revoked by the backend).
              signIn({ ...customer, mobile: newMobile });
              setStep("done");
            }}
          />
        )}

        {step === "done" && (
          <div className="flex flex-col items-center gap-4 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-lg bg-mk-success/10 text-mk-success">
              <Phone size={28} strokeWidth={1.75} />
            </span>
            <div className="flex flex-col gap-2">
              <div className="mk-card-title text-mk-ink-900">{T("Your number was changed", "تم تغيير رقمك", ar)}</div>
              <p className="mk-body-sm text-mk-ink-500">
                {T(
                  "Use the new number to sign in from now on. You stay signed in here; all your other sessions were signed out.",
                  "استخدم الرقم الجديد لتسجيل الدخول من الآن. تبقى مسجلاً هنا، وتم إنهاء جميع جلساتك الأخرى.",
                  ar,
                )}
              </p>
              <span className="font-mono text-mk-ink-900" dir="ltr">
                +966 {newMobile}
              </span>
            </div>
            <ModalFooter>
              <Button className="w-full justify-center" onClick={onClose}>
                {T("Done", "تم", ar)}
              </Button>
            </ModalFooter>
          </div>
        )}
      </div>
    </Modal>
  );
}

/* ---------------------------------------------------------- delete account */

export type DeleteCheck = { key: string; ok: boolean; pass: { en: string; ar: string }; fail: { en: string; ar: string } };

export function DeleteAccountModal({
  open,
  onClose,
  ar,
  checks,
}: {
  open: boolean;
  onClose: () => void;
  ar: boolean;
  checks: DeleteCheck[];
}) {
  const router = useRouter();
  const { customer } = useCustomer();
  const [sure, setSure] = useState(false);
  const deleting = useRef(false);
  const [busy, setBusy] = useState(false);
  // The backend's own block answer (B2C.AccountDeleteBlocked.*), or a generic failure.
  const [serverError, setServerError] = useState("");
  const blockers = checks.filter((c) => !c.ok).map((c) => c.fail);
  const blocked = blockers.length > 0;

  return (
    <Modal open={open} onClose={onClose} variant="centered" size="sm" title={blocked ? T("Can't delete your account yet", "لا يمكن حذف حسابك الآن", ar) : T("Delete your account?", "حذف حسابك؟", ar)}>
      <div dir={ar ? "rtl" : "ltr"} className="flex flex-col gap-4">
        {blocked ? (
          <>
            <ul className="m-0 flex list-none flex-col gap-2 p-0">
              {blockers.map((b) => (
                <li key={b.en} className="mk-body-sm flex items-start gap-2 rounded-md bg-mk-danger-50 px-3 py-2 text-mk-danger-700">
                  <ShieldAlert size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
                  {T(b.en, b.ar, ar)}
                </li>
              ))}
            </ul>
            <p className="mk-body-sm text-mk-ink-600">
              {T("Finish or close the above first, then try again.", "أنهِ أو أغلق ما سبق أولاً، ثم حاول مجدداً.", ar)}
            </p>
            <Button variant="outline" className="w-full justify-center" onClick={onClose}>
              {T("Close", "إغلاق", ar)}
            </Button>
          </>
        ) : (
          <>
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-lg bg-mk-danger-50 text-mk-danger">
              <TriangleAlert size={28} strokeWidth={1.5} aria-hidden="true" />
            </span>
            <ul className="mk-body-sm m-0 flex list-disc flex-col gap-2 ps-5 text-mk-ink-600">
              <li>{T("Sessions, codes and saved cars are removed.", "تُحذف جلساتك ورموزك وسياراتك المحفوظة.", ar)}</li>
              <li>{T("Past contracts and payments are kept as required by law.", "تُحفظ العقود والمدفوعات السابقة وفق الأنظمة.", ar)}</li>
              <li>{T("Registering again creates a new account.", "التسجيل مجدداً ينشئ حساباً جديداً.", ar)}</li>
            </ul>
            <Checkbox
              checked={sure}
              onChange={setSure}
              label={T("I understand this can't be undone", "أفهم أنه لا يمكن التراجع عن هذا الإجراء", ar)}
            />
            {serverError && (
              <p className="mk-body-sm m-0 flex items-start gap-2 rounded-md bg-mk-danger-50 px-3 py-2 text-mk-danger-700">
                <ShieldAlert size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
                {serverError}
              </p>
            )}
            <ModalActions>
              <Button variant="outline" onClick={onClose}>
                {T("Keep my account", "إبقاء حسابي", ar)}
              </Button>
              <Button
                variant="danger"
                disabled={!sure || busy}
                onClick={() => {
                  // One delete only (a second click does nothing), and never if something blocking appeared since the screen was shown.
                  if (deleting.current || checks.some((c) => !c.ok)) return;
                  deleting.current = true;
                  if (customer?.backend !== true) {
                    clearFavorites();
                    deleteAccount();
                    router.replace("/b2c");
                    return;
                  }
                  // Backend session — DELETE /api/me decides; the dedicated
                  // route ends the server session + cookie on success.
                  setBusy(true);
                  setServerError("");
                  deleteMyAccount()
                    .then(() => {
                      clearFavorites();
                      deleteAccount();
                      router.replace("/b2c");
                    })
                    .catch((err) => {
                      deleting.current = false;
                      setBusy(false);
                      if (isDeleteBlockedByContract(err)) {
                        setServerError(T(
                          "You still have an active or paid contract — finish or close it first.",
                          "ما زال لديك عقد نشط أو مدفوع — أنهِه أو أغلقه أولاً.",
                          ar,
                        ));
                      } else if (isDeleteBlockedByDebt(err)) {
                        setServerError(T(
                          "You have an outstanding debt — settle it before deleting your account.",
                          "لديك مديونية غير مسددة — سوِّها قبل حذف حسابك.",
                          ar,
                        ));
                      } else {
                        setServerError(T(
                          "The account couldn't be deleted — try again.",
                          "تعذّر حذف الحساب — حاول مجدداً.",
                          ar,
                        ));
                      }
                    });
                }}
              >
                {busy ? <Loader2 size={15} className="animate-spin" aria-hidden="true" /> : null}
                {T("Delete account", "حذف الحساب", ar)}
              </Button>
            </ModalActions>
          </>
        )}
      </div>
    </Modal>
  );
}

/** The deletion rules, each with its result right now (the account can be deleted when all pass). `unpaidDebts` is the number of open
 *  claims on the customer. "Payment verification" has no state of its own yet (a payment succeeds or fails at once), so it always passes. */
export function useDeleteBlockers(unpaidDebts: number): DeleteCheck[] {
  const requests = useRequests();
  const contracts = useContracts();
  const statuses = requests.map((r) => requestStatus(r));
  const check = (key: string, bad: boolean, pass: [string, string], fail: [string, string]): DeleteCheck => ({
    key,
    ok: !bad,
    pass: { en: pass[0], ar: pass[1] },
    fail: { en: fail[0], ar: fail[1] },
  });
  return [
    check("accept", statuses.includes("processing"), ["No request is waiting for an office to accept it", "لا يوجد طلب بانتظار قبول المكتب"], ["A booking request is waiting for an office to accept it", "لديك طلب حجز بانتظار قبول المكتب"]),
    check("pay", statuses.includes("approved"), ["No booking is waiting for your payment", "لا يوجد حجز بانتظار الدفع"], ["A booking is waiting for your payment", "لديك حجز بانتظار الدفع"]),
    check("verify", false, ["No payment is being verified", "لا توجد دفعة قيد التحقق"], ["A payment is being verified", "لديك دفعة قيد التحقق"]),
    check("confirmed", statuses.includes("paid") || contracts.some((c) => c.status === "pending"), ["No confirmed booking", "لا يوجد حجز مؤكد"], ["You have a confirmed booking", "لديك حجز مؤكد"]),
    check("rental", statuses.includes("active") || contracts.some((c) => c.status === "active"), ["No rental in progress", "لا يوجد إيجار جارٍ"], ["You have a rental in progress", "لديك إيجار جارٍ"]),
    check("debt", unpaidDebts > 0, ["No open financial obligation", "لا يوجد التزام مالي مفتوح"], ["You have an unsettled financial obligation", "لديك التزام مالي غير مسوّى"]),
  ];
}

/* ------------------------------------------------------------------- screen */

/** The "Security & account" tab: display name, mobile number, email, lost-number help and account deletion. `unpaidDebts` is the number
 *  of open claims on the customer (from the branches), which block deletion. */
export function AccountSettings({
  ar,
  unpaidDebts,
  part = "all",
}: {
  customer: CustomerSession;
  ar: boolean;
  unpaidDebts: number;
  /** "main" / "aside" render only that half, so the page can place them in its two columns. */
  part?: "all" | "main" | "aside";
}) {
  const blockers = useDeleteBlockers(unpaidDebts);
  const [dialog, setDialog] = useState<null | "delete" | "lost">(null);
  const close = () => setDialog(null);

  return (
    <div className={part === "all" ? "grid grid-cols-1 items-start gap-4 lg:grid-cols-[3fr_2fr]" : "contents"}>
      {part !== "main" && (
      <div className="flex min-w-0 flex-col gap-4 lg:col-start-2 lg:row-start-1">
      <SettingsCard
        layout="side"
        icon={<Headset size={16} />}
        title={T("Lost access to your number or WhatsApp?", "فقدت الوصول إلى رقمك أو واتساب؟", ar)}
        description={T("See how to reach support. Nothing is recovered or bypassed automatically.", "اعرف كيف تتواصل مع الدعم. لا تتم أي استعادة أو تجاوز للتحقق تلقائياً.", ar)}
        action={
          <Button variant="outline" size="sm" onClick={() => setDialog("lost")}>
            {T("Contact support", "تواصل مع الدعم", ar)}
          </Button>
        }
      />

      <SettingsCard
        layout="side"
        tone="danger"
        icon={<Trash2 size={16} />}
        title={T("Delete account", "حذف الحساب", ar)}
        description={T(
          "Possible only with no active bookings and no open financial obligations. You can register again later with a new, separate account.",
          "ممكن فقط إذا لم تكن لديك حجوزات نشطة أو التزامات مالية مفتوحة. يمكنك التسجيل لاحقاً بحساب جديد ومستقل.",
          ar,
        )}
        action={
          <Button variant="danger" size="sm" onClick={() => setDialog("delete")}>
            {T("Delete", "حذف", ar)}
          </Button>
        }
      />
      </div>
      )}

      {dialog === "delete" && <DeleteAccountModal open onClose={close} ar={ar} checks={blockers} />}
      <LostPhoneHelpModal open={dialog === "lost"} onClose={close} ar={ar} />
    </div>
  );
}

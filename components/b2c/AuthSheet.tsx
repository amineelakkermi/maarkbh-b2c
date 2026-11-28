import { ShieldCheck } from "lucide-react";
import type { ReactNode } from "react";

/* The pieces of a sign-in step as the sign-in card shows it, so the same steps inside a dialog (signing in, sending a request with
   a name and mobile, entering the code) look the same: its padding, heading, privacy note and the way to the other path. */

const T = (en: string, ar: string, isAr: boolean) => (isAr ? ar : en);

/** In a dialog: the sign-in card's padding (with the dialog's own, 32px all round). Without `backRow`, there is room on top for the
 *  dialog's close button; with it, the step's "change number" row sits where the card has it and the dialog has no close button. */
export function AuthSheet({ backRow = false, children }: { backRow?: boolean; children: ReactNode }) {
  return <div className={`px-4 pb-4 sm:px-2 sm:pb-2 ${backRow ? "pt-4 sm:pt-2" : "pt-10"}`}>{children}</div>;
}

export function AuthHeading({ title, children }: { title: ReactNode; children: ReactNode }) {
  return (
    <div>
      <h2 className="mk-h3 mb-1 text-mk-ink-900">{title}</h2>
      <p className="mk-body-sm leading-relaxed text-mk-ink-500">{children}</p>
    </div>
  );
}

/* The rhythm of a sign-in step, the same on the sign-in page and in a dialog: 20px between its parts (`gap-5`), 16px between fields
   (`gap-4`), the privacy note 12px under the button it speaks of. */
export function AuthNote({ ar }: { ar: boolean }) {
  return (
    <p className="mk-caption -mt-2 flex items-center justify-center gap-2 text-mk-ink-400">
      <ShieldCheck size={13} aria-hidden="true" />
      {T("We only use your number to verify it's you.", "نستخدم رقمك للتحقق من هويتك فقط.", ar)}
    </p>
  );
}

export function AuthSwitch({ question, action, onClick }: { question: string; action: string; onClick: () => void }) {
  // The button is 44px tall to be easy to tap: the negative margin takes its spare height back from the padding under it.
  return (
    <p className="mk-body-sm -mb-3 border-t border-mk-border pt-2 text-center text-mk-ink-600">
      {question}{" "}
      <button type="button" onClick={onClick} className="inline-flex min-h-11 cursor-pointer items-center border-0 bg-transparent px-1 text-mk-blue-500 hover:underline">
        {action}
      </button>
    </p>
  );
}

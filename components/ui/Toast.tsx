"use client";

import { createContext, useCallback, useContext, useRef, useState, ReactNode } from "react";
import { CheckCircle, XCircle, AlertTriangle, Info } from "lucide-react";

type ToastVariant = "filled" | "outline" | "tonal";
type ToastKind = "success" | "danger" | "warning" | "info";

interface ToastOptions {
  variant?: ToastVariant;
  kind?: ToastKind;
}

interface ToastState extends ToastOptions {
  id: number;
  message: string;
}

interface ToastContextValue {
  showToast: (message: string, options?: ToastOptions) => void;
}

const ToastContext = createContext<ToastContextValue>({ showToast: () => {} });

// kind is optional (existing call sites pass none) — omitting it keeps the
// original neutral midnight pill + mint check exactly as it always was,
// so nothing that already calls showToast(message) changes look.
const FILLED_CLASSES: Record<ToastKind, string> = {
  success: "bg-mk-success text-white", danger: "bg-mk-danger text-white",
  warning: "bg-mk-warning text-white", info: "bg-mk-blue-500 text-white",
};
const OUTLINE_CLASSES: Record<ToastKind, string> = {
  success: "bg-white border border-mk-success/40 text-mk-success-700", danger: "bg-white border border-mk-danger/40 text-mk-danger-700",
  warning: "bg-white border border-mk-warning/40 text-mk-warning-700", info: "bg-white border border-mk-blue-500/40 text-mk-blue-700",
};
const TONAL_CLASSES: Record<ToastKind, string> = {
  success: "bg-mk-success-100 text-mk-success-700", danger: "bg-mk-danger-100 text-mk-danger-700",
  warning: "bg-mk-warning-100 text-mk-warning-700", info: "bg-mk-blue-50 text-mk-blue-700",
};
const ICON_CLASSES: Record<ToastVariant, Record<ToastKind, string>> = {
  filled: { success: "text-white", danger: "text-white", warning: "text-white", info: "text-white" },
  outline: { success: "text-mk-success", danger: "text-mk-danger", warning: "text-mk-warning", info: "text-mk-blue-500" },
  tonal: { success: "text-mk-success", danger: "text-mk-danger", warning: "text-mk-warning", info: "text-mk-blue-500" },
};
const KIND_ICON: Record<ToastKind, typeof CheckCircle> = {
  success: CheckCircle, danger: XCircle, warning: AlertTriangle, info: Info,
};

/** Fixed-position confirmation pill + provider. Replaces the one-off
 * toast pattern hand-rolled in customers/page.tsx. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastState | null>(null);
  const [closing, setClosing] = useState(false);
  // Tracks which toast is current so a stale timer from a replaced toast
  // can't close (or animate out) a newer one that reused the same slot.
  const currentIdRef = useRef<number | null>(null);

  const showToast = useCallback((message: string, options?: ToastOptions) => {
    const id = Date.now();
    currentIdRef.current = id;
    setClosing(false);
    setToast({ id, message, ...options });
    window.setTimeout(() => {
      if (currentIdRef.current !== id) return;
      setClosing(true);
      window.setTimeout(() => {
        if (currentIdRef.current !== id) return;
        setToast(null);
      }, 240);
    }, 2600);
  }, []);

  const surfaceClasses = toast?.kind
    ? (toast.variant === "outline" ? OUTLINE_CLASSES : toast.variant === "tonal" ? TONAL_CLASSES : FILLED_CLASSES)[toast.kind]
    : "bg-mk-midnight text-white";
  const iconClasses = toast?.kind
    ? ICON_CLASSES[toast.variant ?? "filled"][toast.kind]
    : "text-mk-mint-500";
  const Icon = toast?.kind ? KIND_ICON[toast.kind] : CheckCircle;

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      {toast && (
        <div className="fixed top-6 inset-x-0 z-[300] flex justify-center pointer-events-none">
          <div
            key={toast.id}
            role={toast.kind === "danger" ? "alert" : "status"}
            className={`flex items-center gap-2 px-4 py-3 rounded-pill mk-body-sm shadow-lg pointer-events-auto ${surfaceClasses} ${closing ? "mk-toast-out" : "mk-toast-in"}`}
          >
            <Icon size={16} className={`shrink-0 ${iconClasses}`} />
            {toast.message}
          </div>
        </div>
      )}
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}

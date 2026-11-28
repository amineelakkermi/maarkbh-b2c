"use client";

import { useState, useEffect, type ReactNode } from "react";
import { X } from "lucide-react";
import { IconButton } from "./IconButton";
import { ScrollArea } from "./ScrollArea";

type SuccessTone = "mint" | "blue" | "violet";

interface SuccessDetail {
  label: ReactNode;
  value: ReactNode;
}

interface SuccessCardProps {
  /** Replaces the badge (and its animated check) entirely; shown as given. */
  icon?: ReactNode;
  tone?: SuccessTone;
  title: ReactNode;
  /** One line under the title (e.g. contract number, plate). */
  subtitle?: ReactNode;
  description?: ReactNode;
  /** Key facts shown as a compact list that rises in after the title. */
  details?: SuccessDetail[];
  /** Buttons row. */
  actions?: ReactNode;
  /** "Next step" hint rendered under the actions. */
  next?: ReactNode;
  className?: string;
}

const TONES: Record<SuccessTone, { badge: string; dots: string[]; accent: string }> = {
  mint: {
    badge: "bg-mk-mint-surface text-mk-mint-600",
    accent: "var(--color-mk-mint-500)",
    dots: ["var(--color-mk-mint-500)", "var(--color-mk-blue-500)", "var(--color-mk-violet-500)"],
  },
  blue: {
    badge: "bg-mk-blue-100 text-mk-blue-600",
    accent: "var(--color-mk-blue-500)",
    dots: ["var(--color-mk-blue-500)", "var(--color-mk-mint-500)", "var(--color-mk-violet-500)"],
  },
  violet: {
    badge: "bg-mk-violet-100 text-mk-violet-600",
    accent: "var(--color-mk-violet-500)",
    dots: ["var(--color-mk-violet-500)", "var(--color-mk-blue-500)", "var(--color-mk-mint-500)"],
  },
};

const BURST_PIECES = 36;

/** Confetti that explodes outward from the icon once its motion has played. It is anchored to the icon (a zero-size origin at its
 *  centre), so it always goes off from the mark. Nothing on the card clips it; the dialog's own edge does. The travel is kept short
 *  (≈150px out, a little fall) so it stays within the content's height and never makes the dialog scroll. */
function BurstConfetti({ colors }: { colors: string[] }) {
  return (
    <div className="mk-succ-burst-clip" aria-hidden="true">
      {Array.from({ length: BURST_PIECES }, (_, i) => {
        const ang = (i / BURST_PIECES) * Math.PI * 2 + (i % 3) * 0.17;
        const dist = 70 + ((i * 53) % 80);
        return (
          <span
            key={i}
            className="mk-succ-burst-piece"
            style={{
              background: colors[i % colors.length],
              "--bx": `${Math.cos(ang) * dist}px`,
              "--by": `${Math.sin(ang) * dist}px`,
              "--r": `${(i % 2 ? 1 : -1) * (240 + ((i * 53) % 400))}deg`,
              "--du": `${1100 + ((i * 67) % 600)}ms`,
            } as React.CSSProperties}
          />
        );
      })}
    </div>
  );
}

/** Animated confirmation: confetti bursts out of the icon and stays inside the card, the thin check draws itself (click it to replay), then content rises in order. */
function SuccessCard({ icon, tone = "mint", title, subtitle, description, details, actions, next, className = "" }: SuccessCardProps) {
  const [burst, setBurst] = useState(0);
  const t = TONES[tone];
  let order = 0;
  const rise = () => ({ "--rd": `${300 + 70 * order++}ms` }) as React.CSSProperties;

  return (
    <div className={`relative flex flex-col items-center text-center ${className}`}>
      {icon ? (
        // A custom icon brings its own shape and motion, so it is shown as given (no badge, rings or replay).
        <div className="relative mb-4 flex items-center justify-center"><BurstConfetti key={burst} colors={t.dots} />{icon}</div>
      ) : (
        // The system's success mark: a soft badge with the thin check drawing itself, two rings widening out of it and
        // eight thin ticks shooting outward (tone-coloured). Click the badge to replay it with the confetti.
        <div key={`b${burst}`} className="relative mb-4 flex h-16 w-16 items-center justify-center" style={{ "--succ-accent": t.accent } as React.CSSProperties}>
          <BurstConfetti colors={t.dots} />
          <i className="mk-success-ring" aria-hidden="true" />
          <i className="mk-success-ring mk-success-ring--2" aria-hidden="true" />
          {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
            <i key={a} className="mk-success-spark" style={{ "--a": `${a}deg` } as React.CSSProperties} aria-hidden="true" />
          ))}
          <button
            type="button"
            onClick={() => setBurst((n) => n + 1)}
            aria-label="Replay"
            className={`mk-succ-badge relative h-16 w-16 rounded-full flex items-center justify-center border-0 ${t.badge}`}
          >
            <svg className="mk-success-check" width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle className="c1" cx="12" cy="12" r="9.5" pathLength="1" />
              <path className="c2" d="M8 12.4l2.8 2.8L16.2 9.6" pathLength="1" />
            </svg>
          </button>
        </div>
      )}

      <div className="mk-succ-rise mk-card-title mb-1 text-mk-ink-900" style={rise()}>{title}</div>
      {subtitle && <div className="mk-succ-rise mk-label text-mk-ink-500 mb-1" style={rise()}>{subtitle}</div>}
      {description && <p className="mk-succ-rise mk-caption text-mk-ink-400 m-0 mb-4" style={rise()}>{description}</p>}

      {details && details.length > 0 && (
        <div className="mk-succ-rise w-full rounded-lg border border-mk-border bg-mk-bg-muted px-4 py-1 mb-4 text-start" style={rise()}>
          {details.map((d, i) => (
            <div key={i} className="flex items-center justify-between gap-3 py-2 border-b border-mk-border last:border-b-0 mk-caption">
              <span className="text-mk-ink-500">{d.label}</span>
              <strong className="text-mk-ink-900 text-end">{d.value}</strong>
            </div>
          ))}
        </div>
      )}

      {actions && <div className="mk-succ-rise flex flex-wrap items-center justify-center gap-2" style={rise()}>{actions}</div>}
      {next && <div className="mk-succ-rise w-full mt-4" style={rise()}>{next}</div>}
    </div>
  );
}

interface SuccessDialogProps extends Omit<SuccessCardProps, "className"> {
  open: boolean;
  onClose: () => void;
}

/** SuccessCard in a small centered dialog with no header bar — just a close button in the corner (Esc / backdrop closes). */
function SuccessDialog({ open, onClose, ...card }: SuccessDialogProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/65 backdrop-blur-md animate-[fi_0.2s_ease-out]" onClick={onClose}>
      <ScrollArea
        role="dialog"
        aria-modal="true"
        className="relative w-full max-w-md max-h-[92vh] overflow-hidden mk-surface rounded-2xl shadow-xl border border-mk-border"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="absolute top-4 end-4 sm:top-6 sm:end-6">
          <IconButton size="sm" variant="tonal" onClick={onClose} aria-label="Close"><X size={16} /></IconButton>
        </div>
        <SuccessCard {...card} className="p-6 sm:p-8" />
      </ScrollArea>
    </div>
  );
}

export { SuccessCard, SuccessDialog };
export type { SuccessCardProps, SuccessDialogProps, SuccessDetail, SuccessTone };

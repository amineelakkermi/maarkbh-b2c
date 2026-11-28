import { forwardRef, type HTMLAttributes } from "react";
import type { LucideIcon } from "lucide-react";

type StepperOrientation = "vertical" | "responsive";
type StepperTone = "light" | "dark";

interface StepperStep {
  label: string;
  /** Optional second line. Omit for a compact, one-line-per-step rail. */
  description?: string;
  icon?: LucideIcon;
}

interface StepperProps extends Omit<HTMLAttributes<HTMLOListElement>, "children"> {
  steps: StepperStep[];
  /** "responsive" (default): numbered vertical rail on mobile, horizontal
   *  rail from lg up. "vertical" keeps the mobile form at every width. */
  orientation?: StepperOrientation;
  /** "dark" is for a fixed-dark surface (mk-midnight — see globals.css'
   *  own dark-mode override on .bg-mk-midnight, which keeps it dark
   *  regardless of the page's own light/dark toggle), where the ink-*
   *  scale would disappear. No dedicated dark-band tokens: the same
   *  primary-blue bubble as the light tone (the brand accent stays
   *  present on dark surfaces), and white at full/reduced opacity for
   *  the text, which needs to hold contrast reliably. */
  tone?: StepperTone;
}

// Same tonal pairing the rest of the app uses for a numbered/active marker
// (see .mk-step-num in globals.css): solid brand fill, inverse text.
const TONE: Record<StepperTone, { bubble: string; label: string; description: string; rail: string; icon: string }> = {
  light: {
    bubble: "bg-mk-blue-500 text-mk-fg-on-brand",
    label: "text-mk-ink-900",
    description: "text-mk-ink-600",
    rail: "bg-mk-ink-200",
    icon: "text-mk-blue-500",
  },
  dark: {
    bubble: "bg-mk-blue-500 text-mk-fg-on-brand",
    label: "text-mk-white",
    description: "text-mk-white/70",
    rail: "bg-mk-white/15",
    icon: "text-mk-blue-500",
  },
};

/**
 * Numbered journey rail. One markup for both orientations: the marker column
 * is a flex column (bubble above a connector that grows to fill the row's
 * height) that flips to a flex row at lg, where the same connector grows
 * sideways between bubbles instead. Spacing uses logical properties, so the
 * rail runs right-to-left in RTL without a mirrored variant.
 */
const Stepper = forwardRef<HTMLOListElement, StepperProps>(
  ({ steps, orientation = "responsive", tone = "light", className = "", ...props }, ref) => {
    const t = TONE[tone];
    const wide = orientation === "responsive";

    return (
      <ol ref={ref} className={`flex list-none flex-col p-0 ${wide ? "lg:flex-row" : ""} ${className}`} {...props}>
        {steps.map((step, index) => {
          const Icon = step.icon;
          const isLast = index === steps.length - 1;

          return (
            <li key={step.label} className={`flex gap-3 ${wide ? "lg:min-w-0 lg:flex-1 lg:flex-col lg:gap-3" : ""}`}>
              <div className={`flex flex-col items-center ${wide ? "lg:w-full lg:flex-row" : ""}`}>
                <span
                  className={`mk-label flex h-9 w-9 shrink-0 items-center justify-center rounded-pill font-bold ${t.bubble}`}
                >
                  {index + 1}
                </span>
                {!isLast && (
                  <span
                    aria-hidden="true"
                    className={`my-2 w-px flex-1 ${t.rail} ${wide ? "lg:my-0 lg:ms-3 lg:h-px lg:w-auto" : ""}`}
                  />
                )}
              </div>

              <div className={`min-w-0 pb-6 ${wide ? "lg:pb-0 lg:pe-3" : ""}`}>
                <div className={`mk-label flex items-start gap-2 text-pretty ${t.label}`}>
                  {Icon && <Icon size={14} className={`mt-1 shrink-0 ${t.icon}`} />}
                  <span>{step.label}</span>
                </div>
                {step.description && (
                  <p className={`mk-caption mt-1 ${t.description}`}>{step.description}</p>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    );
  }
);

Stepper.displayName = "Stepper";
export { Stepper };
export type { StepperProps, StepperStep, StepperOrientation, StepperTone };

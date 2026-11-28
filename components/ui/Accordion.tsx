"use client";

import { forwardRef, useId, useState, type HTMLAttributes, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";

interface AccordionItem {
  question: string;
  answer: ReactNode;
}

interface AccordionProps extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  items: AccordionItem[];
  /** Index open on first render; null opens none. Defaults to the first item. */
  defaultOpenIndex?: number | null;
  /** Let several items stay open at once. Single-open (an accordion proper)
   *  by default. */
  allowMultiple?: boolean;
  /** CSS max-height of an expanded answer — keep it close to the real content
   *  height so the transition doesn't snap. Same reasoning as
   *  CollapsibleCard's own maxHeight prop. */
  maxHeight?: string;
  /** 2 lays items out with CSS multi-column (column-count), which fills the
   *  first column top-to-bottom before wrapping to the second — a plain,
   *  unequal split (e.g. 4 items then 3) rather than alternating rows across
   *  columns, and one that self-balances by each item's real height. Single
   *  column below md either way. Defaults to 1. */
  columns?: 1 | 2;
  /** "card" (default): each item is its own mk-surface box, the original
   *  look. "divided": no per-item surface at all — a plain list separated
   *  by a hairline, bolder question text, answer flush under it instead of
   *  indented past the chevron. A minimal, editorial FAQ treatment (seen on
   *  getzeal.io, among others) rather than a stack of cards. */
  variant?: "card" | "divided";
}

/**
 * Question/answer list where opening one item closes the others. Shares
 * CollapsibleCard's visual language (rotating chevron, height + opacity
 * transition) but owns the set's exclusive open state, which a stack of
 * independent CollapsibleCards can't express.
 */
const Accordion = forwardRef<HTMLDivElement, AccordionProps>(
  (
    {
      items,
      defaultOpenIndex = 0,
      allowMultiple = false,
      maxHeight = "600px",
      columns = 1,
      variant = "card",
      className = "",
      ...props
    },
    ref
  ) => {
    const baseId = useId();
    const isDivided = variant === "divided";
    const [open, setOpen] = useState<number[]>(
      defaultOpenIndex === null || defaultOpenIndex === undefined ? [] : [defaultOpenIndex]
    );

    function toggle(index: number) {
      setOpen((current) => {
        const isOpen = current.includes(index);
        if (allowMultiple) {
          return isOpen ? current.filter((i) => i !== index) : [...current, index];
        }
        return isOpen ? [] : [index];
      });
    }

    return (
      <div
        ref={ref}
        className={`${
          columns === 2 ? "md:columns-2 md:gap-4" : `flex flex-col ${isDivided ? "" : "gap-3"}`
        } ${className}`}
        {...props}
      >
        {items.map((item, index) => {
          const isOpen = open.includes(index);
          const triggerId = `${baseId}-trigger-${index}`;
          const panelId = `${baseId}-panel-${index}`;

          return (
            <div
              key={item.question}
              className={`${
                isDivided ? "border-b border-mk-border last:border-b-0" : "mk-surface overflow-hidden rounded-md"
              } ${columns === 2 ? "mb-3 break-inside-avoid-column md:mb-4" : ""}`}
            >
              <button
                type="button"
                id={triggerId}
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => toggle(index)}
                className={`flex w-full cursor-pointer select-none items-center border-0 bg-transparent text-start focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mk-blue-500/50 ${
                  isDivided
                    ? `justify-between gap-6 pt-6 transition-[padding] duration-slow ease-standard ${isOpen ? "pb-2" : "pb-6"}`
                    : "gap-3 p-4"
                }`}
              >
                {isDivided ? (
                  <>
                    <span className={`mk-card-title transition-colors duration-base ease-standard ${isOpen ? "text-mk-blue-500" : "text-mk-ink-900"}`}>{item.question}</span>
                    <ChevronDown
                      size={24}
                      className={`shrink-0 transition-[transform,color] duration-slow ease-standard ${
                        isOpen ? "rotate-180 text-mk-blue-500" : "text-mk-ink-400"
                      }`}
                    />
                  </>
                ) : (
                  <>
                    <ChevronDown
                      size={16}
                      className={`shrink-0 transition-[transform,color] duration-slow ease-standard ${
                        isOpen ? "rotate-180 text-mk-blue-500" : "text-mk-ink-400"
                      }`}
                    />
                    <span className={`mk-card-title flex-1 transition-colors duration-base ease-standard ${isOpen ? "text-mk-blue-500" : "text-mk-ink-900"}`}>{item.question}</span>
                  </>
                )}
              </button>

              {/* Height animates for real (grid rows 0fr -> 1fr), not via a max-height guess, so open and close
                  take the same time whatever the answer's length. The text itself fades and slides in a beat later. */}
              <div
                id={panelId}
                role="region"
                aria-labelledby={triggerId}
                aria-hidden={!isOpen}
                className="grid"
                style={{
                  gridTemplateRows: isOpen ? "1fr" : "0fr",
                  opacity: isOpen ? 1 : 0,
                  transitionTimingFunction: "var(--ease-emphasis)",
                  visibility: isOpen ? "visible" : "hidden",
                  // keep it rendered until the collapse finishes, then hide it from focus/AT
                  transitionProperty: "grid-template-rows, opacity, visibility",
                  transitionDuration: "500ms",
                  transitionDelay: isOpen ? "0ms" : "0ms, 0ms, 500ms",
                }}
              >
                <div className="min-h-0 overflow-hidden">
                  <div
                    className={`mk-body text-mk-ink-600 transition-[transform,opacity] ${isDivided ? "pb-6 pe-10" : "px-4 pb-4 ps-12"}`}
                    style={{
                      transform: isOpen ? "translateY(0)" : "translateY(-8px)",
                      opacity: isOpen ? 1 : 0,
                      transitionTimingFunction: "var(--ease-emphasis)",
                      transitionDuration: "500ms",
                      transitionDelay: isOpen ? "100ms" : "0ms",
                    }}
                  >
                    {item.answer}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    );
  }
);

Accordion.displayName = "Accordion";
export { Accordion };
export type { AccordionProps, AccordionItem };

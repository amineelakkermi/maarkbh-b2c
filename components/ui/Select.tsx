"use client";

import { forwardRef, useState, useRef, useEffect, Children, isValidElement, type ReactNode, type ReactElement } from "react";
import { ChevronDown, Check } from "lucide-react";
import { useDropdownPlacement } from "./useDropdownPlacement";
import { announceDropdownOpen, useDropdownCoordinator } from "./useDropdownCoordinator";
import { DropdownPortal } from "./DropdownPortal";
import { ScrollArea } from "./ScrollArea";

type SelectSize = "sm" | "md" | "lg";
type SelectVariant = "default" | "muted" | "search" | "outline";

interface OptionElementProps {
  /** Shown beside the label in the open list only (not in the closed trigger). */
  icon?: ReactNode;
  value?: string | number;
  children?: ReactNode;
  disabled?: boolean;
}

interface SelectProps {
  label?: ReactNode;
  /** Renders `label` inside the field as a floating label: it rests where the value sits and shrinks up to the top edge once there is a value or the list is open. Replaces the label above the field. */
  floatingLabel?: boolean;
  /** Airbnb-style search segment: borderless pill with a small bold label pinned above the value, grey wash on hover/open. Meant to sit inside a shared pill bar. Implies an in-field label. */
  segment?: boolean;
  /** Segment only: a shorter field (44px instead of 56px) for tighter bars. */
  dense?: boolean;
  /** Segment only: icon vertically centred at the start of the field. */
  icon?: ReactNode;
  /** Max height (px) of the open list before it scrolls. Default 180 (≈5 rows). */
  menuMaxHeight?: number;
  helpText?: string;
  size?: SelectSize;
  /** Matches Input's variant — "muted" is the filled-well look used
   * throughout drawers/forms, so a Select sitting next to muted Inputs
   * doesn't stand out as a stark white box among gray ones. */
  variant?: SelectVariant;
  /** variant="search" only — fill with the Tabs tray color (same as Input's `tray`), for a Select beside a tray search field. */
  tray?: boolean;
  /** Size the trigger to the longest option's label, so the control keeps one fixed width as the selection changes (use with a `w-fit` wrapper). */
  fitWidth?: boolean;
  className?: string;
  id?: string;
  value?: string | number;
  /** Uncontrolled fallback — used only when `value` isn't provided. */
  defaultValue?: string | number;
  onChange?: (e: { target: { value: string } }) => void;
  disabled?: boolean;
  required?: boolean;
  /** `<option value="...">Label</option>` elements — same shape as a native select. */
  children?: ReactNode;
}

// Same rule as Button: sm/md share one type-scale rung (only padding/height
// grow), lg steps up one rung.
const sizeClasses: Record<SelectSize, string> = {
  sm: "h-8 px-2.5 mk-body-sm",
  md: "h-10 px-3 mk-body-sm",
  lg: "h-12 px-4 mk-body",
};

const chevronSizeClasses: Record<SelectSize, number> = {
  sm: 12,
  md: 14,
  lg: 16,
};

const variantClasses: Record<SelectVariant, string> = {
  default: "bg-white border-mk-ink-200",
  muted: "bg-mk-ink-50 border-mk-ink-100",
  // Matches Input's search pill — same mk-surface fill, fully rounded, no
  // resting border — for a Select sitting directly beside a search field.
  search: "mk-surface rounded-pill! border-transparent",
  // Outline pill variant — transparent background (no surface fill), ink-300 border, rounded pill
  outline: "bg-transparent border-mk-ink-300 hover:border-mk-ink-400 text-mk-ink-900 rounded-pill! shadow-none",
};

// Custom-styled dropdown standing in for a native <select> everywhere in the
// app — a native select's open option-list chrome (checkmark alignment, row
// padding, entrance motion) is drawn entirely by the browser/OS and isn't
// reachable with our CSS. Parses `<option>` children the same way a native
// select would, so every existing call site keeps working unchanged.
const Select = forwardRef<HTMLButtonElement, SelectProps>(
  ({ label, floatingLabel = false, segment = false, dense = false, icon, menuMaxHeight = 180, helpText, size = "md", variant = "default", tray, fitWidth, className = "", id, value, defaultValue, onChange, disabled, children }, ref) => {
    const selectId = id ?? (typeof label === "string" ? label.toLowerCase().replace(/\s+/g, "-") : undefined);
    const chevronSize = chevronSizeClasses[size];
    const [open, setOpen] = useState(false);
    const rootRef = useRef<HTMLDivElement>(null);
    // Uncontrolled fallback — only engaged when the caller never passes `value`.
    const [internalValue, setInternalValue] = useState(defaultValue);
    const isControlled = value !== undefined;
    const currentValue = isControlled ? value : internalValue;

    const options = Children.toArray(children).filter(isValidElement) as ReactElement<OptionElementProps>[];
    // Matches native <option> semantics: when no value attribute is given,
    // the option's value falls back to its own text content. Without this,
    // every value-less option collapses to the same "" key and they all
    // read as selected/checked at once instead of just the real match.
    const optionValue = (opt: ReactElement<OptionElementProps>) =>
      String(opt.props.value ?? (typeof opt.props.children === "string" ? opt.props.children : ""));
    const selected = options.find((o) => optionValue(o) === String(currentValue ?? ""));
    const selectedOptionRef = useRef<HTMLButtonElement>(null);
    const panelRef = useRef<HTMLDivElement>(null);
    const { style: panelStyle } = useDropdownPlacement(open, rootRef, panelRef);
    const instanceId = useDropdownCoordinator(open, () => setOpen(false));

    useEffect(() => {
      if (!open) return;
      selectedOptionRef.current?.scrollIntoView({ block: "nearest" });
      function handlePointerDown(e: MouseEvent) {
        // The panel is portaled to document.body (see DropdownPortal), so
        // it's no longer a DOM descendant of rootRef — without also
        // excluding panelRef here, every click inside the open panel would
        // register as "outside" and close it before the option's own click
        // handler can run.
        const target = e.target as Node;
        if (rootRef.current?.contains(target) || panelRef.current?.contains(target)) return;
        setOpen(false);
      }
      function handleKey(e: KeyboardEvent) {
        if (e.key === "Escape") setOpen(false);
      }
      document.addEventListener("mousedown", handlePointerDown);
      document.addEventListener("keydown", handleKey);
      return () => {
        document.removeEventListener("mousedown", handlePointerDown);
        document.removeEventListener("keydown", handleKey);
      };
    }, [open]);

    const floated = open || selected !== undefined;

    return (
      <div className="flex flex-col gap-1">
        {label && !floatingLabel && !segment && (
          <label htmlFor={selectId} className="mk-label-muted mk-field-label">
            {label}
          </label>
        )}
        <div className="group relative" ref={rootRef}>
          {segment && icon && (
            <span className={`pointer-events-none absolute ${dense ? "start-4" : "start-5"} top-1/2 z-10 -translate-y-1/2 transition-colors duration-base ease-standard group-hover:text-mk-blue-500 ${open ? "text-mk-blue-500" : "text-mk-ink-400"}`}>
              {icon}
            </span>
          )}
          {label && segment && (
            <label htmlFor={selectId} className={`max-md:hidden pointer-events-none absolute ${dense ? "top-1" : "top-2"} ${icon ? (dense ? "start-11" : "start-12") : "start-4"} z-10 max-w-[calc(100%-3rem)] truncate mk-caption font-semibold text-mk-ink-900`}>
              {label}
            </label>
          )}
          {label && floatingLabel && !segment && (
            <label htmlFor={selectId} className={`pointer-events-none absolute top-0 ${size === "lg" ? "start-4" : "start-3"} ${floatingLabel ? "!start-4" : ""} z-10 max-w-[calc(100%-3rem)] truncate origin-top-left rtl:origin-top-right transition-[translate,scale,color] duration-base ease-standard mk-body-sm ${floated ? "translate-y-[0.4rem] scale-[0.8] text-mk-blue-500" : "translate-y-[1.05rem] scale-100 text-mk-ink-500"}`}>
              {label}
            </label>
          )}
          <button
            ref={ref}
            type="button"
            id={selectId}
            disabled={disabled}
            onClick={() => {
              const next = !open;
              setOpen(next);
              if (next) announceDropdownOpen(instanceId);
            }}
            className={`
              font-body w-full text-start
              rounded-md border text-mk-fg
              ${variantClasses[variant]}${variant === "search" && tray ? " mk-view-toggle--reversed !shadow-none" : ""}
              transition-[border-color,box-shadow,padding,background-color] duration-base ease-standard
              focus:outline-none focus:border-mk-blue-500 focus:shadow-focus
              cursor-pointer flex items-center justify-between gap-2
              disabled:opacity-50 disabled:cursor-not-allowed
              ${open ? "border-mk-blue-500 shadow-focus" : ""}
              ${sizeClasses[size]}
              ${segment ? `${dense ? "!h-11 !pt-4" : "!h-14 !pt-[1.125rem]"} max-md:!pt-0 max-md:!pe-4 !rounded-pill ${icon ? (dense ? "!ps-11 !pe-4" : "!ps-12 !pe-3") : "!px-4"} !border-transparent !bg-transparent !shadow-none hover:!bg-mk-ink-100 ${open ? "!bg-mk-ink-100" : ""}` : ""}
              ${floatingLabel && !segment ? `!h-14 !rounded-pill !px-4 ${floated ? "!pt-4" : ""}` : ""}
              ${className}
            `}
          >
            {/* Phones: the segment is one row — its label at the start, the chosen value at the end (the left in Arabic). */}
            {segment && label && <span className="shrink-0 mk-caption font-semibold text-mk-ink-900 md:hidden">{label}</span>}
            {fitWidth ? (
              // Every label is stacked in one grid cell (hidden ones are zero-height) so the widest sets the width; the selected one shows.
              <span className="grid flex-1 min-w-0">
                {options.map((o, i) => (
                  <span key={o.key ?? i} aria-hidden={o !== selected} className={`col-start-1 row-start-1 whitespace-nowrap ${o === selected ? "" : "invisible h-0 overflow-hidden"}`}>
                    {o.props.children}
                  </span>
                ))}
              </span>
            ) : (
              <span className={`truncate flex-1 min-w-0 ${segment ? "max-md:text-end" : ""}`}>{selected?.props.children}</span>
            )}
            <ChevronDown
              size={chevronSize}
              className={`${segment ? "absolute end-4 top-1/2 -translate-y-1/2 max-md:hidden" : "shrink-0"} text-mk-ink-400 pointer-events-none transition-[transform,rotate] duration-base ease-standard ${open ? "rotate-180" : ""}`}
            />
          </button>
          <DropdownPortal>
            <div
              ref={panelRef}
              style={panelStyle}
              className={`z-[250] rounded-lg mk-surface mk-shadow-menu overflow-hidden mk-menu-motion ${open ? "open" : ""}`}
            >
              {/* Capped to ~5 rows (each ~36px) — longer lists (years, etc.)
                  scroll inside the panel instead of growing past the viewport. */}
              {/* data-lenis-prevent: the landing pages run Lenis smooth scroll, which would otherwise swallow the wheel and scroll the page instead of this list. */}
              <ScrollArea data-lenis-prevent contentClassName="py-1 overscroll-contain" style={{ maxHeight: menuMaxHeight }}>
                {options.map((opt, i) => {
                  const optValue = optionValue(opt);
                  const isSelected = optValue === String(currentValue ?? "");
                  return (
                    <button
                      key={opt.key ?? i}
                      ref={isSelected ? selectedOptionRef : undefined}
                      type="button"
                      disabled={opt.props.disabled}
                      onClick={() => {
                        if (!isControlled) setInternalValue(optValue);
                        onChange?.({ target: { value: optValue } });
                        setOpen(false);
                      }}
                      className={`w-full flex items-center gap-2 px-3 py-2 text-start mk-body-sm cursor-pointer border-0 transition-colors duration-base ease-standard disabled:opacity-40 disabled:cursor-not-allowed ${isSelected ? "bg-mk-blue-50 text-mk-blue-700" : "bg-transparent text-mk-ink-900 hover:bg-mk-ink-50"}`}
                    >
                      <span className="flex flex-1 items-center gap-2 whitespace-nowrap">
                        {opt.props.icon}
                        {opt.props.children}
                      </span>
                      {/* Only rendered for the selected row — an invisible placeholder on every row reserved width the panel never needed. */}
                      {isSelected && <Check size={13} className="shrink-0 text-mk-blue-500" />}
                    </button>
                  );
                })}
              </ScrollArea>
            </div>
          </DropdownPortal>
        </div>
        {helpText && (
          <p className="mk-caption text-mk-fg-elevated">{helpText}</p>
        )}
      </div>
    );
  }
);

/** Drop-in for `<option>` when an item needs an `icon` in the open list (rendered by Select itself; this renders nothing). */
function SelectOption(props: OptionElementProps) {
  void props;
  return null;
}

Select.displayName = "Select";
export { Select, SelectOption };
export type { SelectProps, SelectSize, SelectVariant };

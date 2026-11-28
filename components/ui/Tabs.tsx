"use client";

import { useLayoutEffect, useRef, type ReactNode, type CSSProperties } from "react";

export interface TabItem {
  value: string;
  /** Omit to render an icon-only tab (needs `aria-label`) — works in any variant. */
  label?: ReactNode;
  icon?: ReactNode;
  /** Optional count pill rendered after the label — e.g. "Pending 3". Tabs
   * owns the count's styling so a forced `tone` can recolor it too;
   * embedding your own <Badge> in `label` can't. */
  count?: number;
  /** Accessible name for icon-only tabs, since there's no visible label. */
  "aria-label"?: string;
}

type TabsVariant = "default" | "outline" | "tonal" | "filled";
type TabsTone = "auto" | "light" | "dark";
// "md" (default) is fixed-height to line up with Input/Select's own h-10,
// so Tabs can sit in the same toolbar row as a search field or a status
// Select without looking mismatched. "sm"/"xs" are more compact
// counterparts (matching Select's own sm/xs). "lg" is the odd one out —
// there's no h-12 Input/Select to match, it exists purely for a
// standalone, larger tab strip (e.g. a marketing-page section switcher)
// where the toolbar-row alignment the other three sizes are tuned for
// doesn't apply.
type TabsSize = "xs" | "sm" | "md" | "lg";

interface TabsProps {
  items: TabItem[];
  value: string;
  onChange: (value: string) => void;
  /** "md" (default) — h-10, same height as Input/Select's own md.
   * "sm" — h-8, same height as Select's sm.
   * "xs" — h-7, compact mini tab.
   * "lg" — h-12, standalone/larger tab strip with no Input/Select to match. */
  size?: TabsSize;
  /** "default" — the boxed segmented control (surface tray + raised active
   * tab), same `.mk-view-toggle`/`.mk-view-btn` pattern as the map/grid/list
   * view-switcher used across fleet/cars/new-contract — now also carrying
   * labeled tabs, not just icon-only ones.
   * "outline" — bordered chip strip, border/text-only distinction between
   * active and inactive, never a filled background.
   * "tonal" — borderless, brand blue-surface tint on the active tab, matching
   * Button's `tonal` variant.
   * "filled" — bordered chip strip, solid brand-blue fill on the active tab,
   * matching Button's `primary` variant — reserve for strong emphasis. */
  variant?: TabsVariant;
  /** "auto" (default) follows the page's own light/dark theme, same as
   * everything else. "light"/"dark" force one literal palette regardless
   * of the ambient theme — for a control that must always look the same
   * (e.g. an overlay on a map). Forcing a tone can't be done by nesting
   * a data-theme attribute — an ancestor further up still carries the
   * page's real theme, and the dark-mode CSS overrides key off "does any
   * ancestor have data-theme=dark", not "the nearest one" — so a forced
   * tone renders with literal colors instead of the theme-reactive
   * mk-ink/mk-blue/mk-chip classes. */
  tone?: TabsTone;
  /** "default"-variant only: the tray/tab corner radius. Pick whichever
   * matches the radius of the elements it sits beside (a pill search bar
   * next to it → "full"; a boxed rounded-lg/xl card → "lg") — deliberately
   * a closed set of exact single classes rather than accepting an arbitrary
   * radius via `className`, since two competing `rounded-*` utilities on
   * the same element race on Tailwind's generated-CSS order, not on
   * source order (the same class of bug `border`/`border-0` had — see
   * Button.tsx). */
  rounded?: "lg" | "full";
  /** "default" variant only: wraps the tray in a `w-full overflow-x-auto`
   * scroller so it can hold more tabs than the container is wide (e.g. the
   * category-chips strip). Set to `false` for a small, fixed-count tray
   * (an icon-only view switcher) that should stay intrinsically sized
   * (`w-fit`) instead of stretching to fill its flex row. Defaults to
   * `true` to keep every existing "default"-variant call site's behavior
   * unchanged. */
  scrollable?: boolean;
  /** "default" variant only: stretch the tray to the full width of its container, with the tabs sharing it equally. */
  fullWidth?: boolean;
  /** "outline" variant only: the active tab is marked by a darker neutral border and text instead of the brand blue — for a strip that should not draw focus. */
  neutral?: boolean;
  /** "outline" variant only: the active tab also gets a soft blue fill (outline + tonal), like Card/Badge's outline-tonal. */
  tonal?: boolean;
  className?: string;
}

const DEFAULT_TONE_CLASSES: Record<Exclude<TabsTone, "auto">, { toggle: string; btn: string }> = {
  light: { toggle: "mk-view-toggle--light", btn: "mk-view-btn--light" },
  dark: { toggle: "mk-view-toggle--dark", btn: "mk-view-btn--dark" },
};

// Literal (non-theme-reactive) colors for the "outline" variant's forced
// tones — "light" mirrors the app's default light-mode Chip look, "dark"
// forces the same blue-tinted look regardless of the page's own theme.
const OUTLINE_TONE_STYLES: Record<Exclude<TabsTone, "auto">, {
  inactiveText: string; inactiveBorder: string; hoverText: string; hoverBorder: string;
  activeBg: string; activeText: string; activeBorder: string;
  countInactiveBg: string; countInactiveText: string;
  countActiveBg: string; countActiveText: string;
}> = {
  light: {
    inactiveText: "#4A4F73", inactiveBorder: "#DEDFE6", hoverText: "#0F1430", hoverBorder: "#BCBFCC",
    activeBg: "#0F1430", activeText: "#FFFFFF", activeBorder: "#0F1430",
    countInactiveBg: "#E1E9FB", countInactiveText: "#1F3F95",
    countActiveBg: "rgba(255,255,255,0.22)", countActiveText: "#FFFFFF",
  },
  dark: {
    inactiveText: "#BCBFCC", inactiveBorder: "rgba(255,255,255,0.15)", hoverText: "#FFFFFF", hoverBorder: "rgba(255,255,255,0.3)",
    activeBg: "rgba(65,113,226,0.18)", activeText: "#7FAAF5", activeBorder: "rgba(65,113,226,0.35)",
    countInactiveBg: "rgba(65,113,226,0.18)", countInactiveText: "#BCBFCC",
    countActiveBg: "rgba(255,255,255,0.22)", countActiveText: "#7FAAF5",
  },
};

// Literal tones for "tonal" — same blue-surface/blue-500 pairing the token
// classes resolve to per theme, just hardcoded so a forced tone holds.
const TONAL_TONE_STYLES: Record<Exclude<TabsTone, "auto">, {
  inactiveText: string; hoverText: string; activeBg: string; activeText: string;
  countInactiveBg: string; countInactiveText: string; countActiveBg: string; countActiveText: string;
}> = {
  light: {
    inactiveText: "#4A4F73", hoverText: "#0F1430",
    activeBg: "#EEF3FC", activeText: "#4171E2",
    countInactiveBg: "#EFF0F4", countInactiveText: "#4A4F73",
    countActiveBg: "rgba(65,113,226,0.15)", countActiveText: "#4171E2",
  },
  dark: {
    inactiveText: "#BCBFCC", hoverText: "#FFFFFF",
    activeBg: "rgba(65,113,226,0.18)", activeText: "#5D8BF4",
    countInactiveBg: "rgba(255,255,255,0.08)", countInactiveText: "#BCBFCC",
    countActiveBg: "rgba(255,255,255,0.18)", countActiveText: "#5D8BF4",
  },
};

// Standalone pill buttons (outline/tonal) — fixed height to match Input/Select.
const pillSizeClasses: Record<TabsSize, string> = {
  xs: "h-7 px-2.5 mk-caption gap-2",
  sm: "h-8 px-3 mk-body-sm gap-2",
  md: "h-10 px-4 mk-body-sm gap-2",
  lg: "h-12 px-4 mk-body gap-2",
};

// Boxed tray (default variant) — tray height matches Input/Select; a fixed
// p-1 inset leaves the tab itself 8px shorter than the tray on every size.
const traySizeClasses: Record<TabsSize, string> = { xs: "h-7 p-0.5", sm: "h-8 p-1", md: "h-10 p-1", lg: "h-12 p-1.5" };
const trayTabSizeClasses: Record<TabsSize, string> = { xs: "h-6 px-2 mk-caption gap-1", sm: "h-6 px-2.5 mk-body-sm gap-2", md: "h-8 px-3 mk-body-sm gap-2", lg: "h-9 px-4 mk-body gap-2" };
const trayTabSquareClasses: Record<TabsSize, string> = { xs: "w-6 h-6", sm: "w-6 h-6", md: "w-8 h-8", lg: "w-9 h-9" };

function Tabs({ items, value, onChange, size = "md", variant = "default", tone = "auto", rounded = "lg", scrollable = true, fullWidth = false, neutral = false, tonal = false, className = "" }: TabsProps) {
  // The "default" tray (theme tone) moves its raised segment: one element slides under the active tab (see .mk-view-slide in globals.css). It is placed and
  // sized by hand from the active tab's own box, so it follows any tab width, the tray's padding and right-to-left alike, and the first placement does not animate.
  const trayRef = useRef<HTMLDivElement>(null);
  const slideRef = useRef<HTMLSpanElement>(null);
  const slides = variant === "default" && tone === "auto";
  useLayoutEffect(() => {
    if (!slides) return;
    const tray = trayRef.current;
    const slide = slideRef.current;
    if (!tray || !slide) return;
    let placed = false;
    const place = () => {
      const tab = tray.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]');
      if (!tab || tab.offsetWidth === 0) {
        slide.classList.remove("is-on");
        return;
      }
      const x = tab.offsetLeft;
      const y = tab.offsetTop;
      // The time of the slide follows how far it has to go, so it looks equally quick between two neighbouring tabs and across a long row (the contracts page has
      // many): about 220ms for a short hop, longer with distance (a long row is about 450ms), never more than 560ms.
      const lastX = Number(slide.dataset.x);
      const lastY = Number(slide.dataset.y);
      if (Number.isFinite(lastX) && Number.isFinite(lastY)) {
        const distance = Math.hypot(x - lastX, y - lastY);
        slide.style.transitionDuration = `${Math.round(Math.min(560, Math.max(220, 140 + distance * 0.6)))}ms`;
      }
      slide.dataset.x = String(x);
      slide.dataset.y = String(y);
      slide.style.width = `${tab.offsetWidth}px`;
      slide.style.height = `${tab.offsetHeight}px`;
      slide.style.transform = `translate(${x}px, ${y}px)`;
      slide.classList.add("is-on");
      // Turn the transition on only after the first placement, so the segment does not fly in from the corner on load.
      if (!placed) {
        placed = true;
        requestAnimationFrame(() => slide.classList.add("is-ready"));
      }
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(tray);
    tray.querySelectorAll('[role="tab"]').forEach((tab) => observer.observe(tab));
    return () => observer.disconnect();
  }, [slides, value, items.length]);
  // ── "default" — boxed segmented control (surface tray + raised active tab) ──
  if (variant === "default") {
    const toneClasses = tone !== "auto" ? DEFAULT_TONE_CLASSES[tone] : null;
    const toggleClass = toneClasses ? toneClasses.toggle : "mk-view-toggle";
    const btnClass = toneClasses ? toneClasses.btn : "mk-view-btn";
    const activeClass = toneClasses ? "mk-view-btn--tone-active" : "mk-view-btn--active";
    // Tray = --radius-md (12px), tab = --radius-sm (8px) — the standard
    // nested-radius pairing (outer = inner + the 4px tray inset) already
    // used for card-in-card patterns elsewhere, not a one-off number.
    const toggleRadius = rounded === "full" ? "rounded-pill" : "rounded-md";
    const btnRadius = rounded === "full" ? "rounded-pill" : "rounded-sm";

    const tray = (
      <div ref={trayRef} className={`${toggleClass} ${toggleRadius} ${traySizeClasses[size]} relative flex items-center gap-1 ${fullWidth ? "w-full" : "w-fit"} ${className}`} role="tablist">
        {slides && <span ref={slideRef} aria-hidden="true" className={`mk-view-slide ${btnRadius}`} />}
        {items.map((item) => {
          const active = item.value === value;
          const iconOnly = !!item.icon && !item.label;
          return (
            <button
              key={item.value}
              type="button"
              role="tab"
              aria-selected={active}
              aria-label={item["aria-label"]}
              className={`${btnClass} ${btnRadius} ${iconOnly ? trayTabSquareClasses[size] : trayTabSizeClasses[size]} whitespace-nowrap shrink-0 ${item.count !== undefined && !iconOnly ? "!pe-2" : ""} ${slides ? "mk-view-btn--sliding relative z-10" : ""} ${fullWidth && !iconOnly ? "flex-1 justify-center" : ""} ${active ? activeClass : ""}`}
              onClick={() => onChange(item.value)}
            >
              {item.icon}
              {item.label}
              {item.count !== undefined && (
                <span
                  className={`mk-tab-count inline-flex items-center justify-center min-w-5 px-1.5 rounded-pill mk-caption shrink-0 ${
                    active ? "bg-mk-blue-100 text-mk-blue-700" : "bg-mk-ink-100 text-mk-ink-600"
                  }`}
                >
                  {item.count}
                </span>
              )}
            </button>
          );
        })}
      </div>
    );

    if (!scrollable) return tray;

    return (
      <div className="w-full max-w-full overflow-x-auto mk-scrollbar-none">
        {tray}
      </div>
    );
  }

  // ── "outline" — bordered chip strip, forced tone ──
  if (variant === "outline" && tone !== "auto") {
    const t = OUTLINE_TONE_STYLES[tone];
    return (
      <div className={`flex flex-wrap gap-2 ${className}`} role="tablist">
        {items.map((item) => {
          const active = item.value === value;
          const style: CSSProperties = active
            ? { background: t.activeBg, color: t.activeText, borderColor: t.activeBorder }
            : { background: "transparent", color: t.inactiveText, borderColor: t.inactiveBorder };
          return (
            <button
              key={item.value}
              type="button"
              role="tab"
              aria-selected={active}
              style={style}
              className={`inline-flex items-center rounded-pill cursor-pointer border transition-[background,color,border-color] duration-base ease-standard ${pillSizeClasses[size]}`}
              onClick={() => onChange(item.value)}
            >
              {item.icon}
              {item.label}
              {item.count !== undefined && (
                <span
                  className="inline-flex items-center justify-center min-w-5 px-1.5 rounded-pill mk-caption"
                  style={{
                    background: active ? t.countActiveBg : t.countInactiveBg,
                    color: active ? t.countActiveText : t.countInactiveText,
                  }}
                >
                  {item.count}
                </span>
              )}
            </button>
          );
        })}
      </div>
    );
  }

  // ── "outline" — bordered chip strip, auto theme ──
  if (variant === "outline") {
    return (
      <div className={`flex flex-wrap gap-2 ${className}`} role="tablist">
        {items.map((item) => {
          const active = item.value === value;
          return (
            <button
              key={item.value}
              type="button"
              role="tab"
              aria-selected={active}
              className={`
                inline-flex items-center rounded-pill cursor-pointer border
                transition-[background,color,border-color] duration-base ease-standard
                ${pillSizeClasses[size]}
                ${active
                  ? neutral
                    ? "bg-transparent text-mk-ink-900 border-mk-ink-300"
                    : tonal
                    ? "bg-mk-blue-50 text-mk-blue-700 border-mk-blue-500/40"
                    : "bg-transparent text-mk-blue-500 border-mk-blue-500"
                  : "bg-transparent text-mk-ink-600 border-mk-ink-200 hover:border-mk-ink-300 hover:text-mk-ink-900"
                }
              `}
              onClick={() => onChange(item.value)}
            >
              {item.icon}
              {item.label}
              {item.count !== undefined && (
                <span
                  className={`inline-flex items-center justify-center rounded-pill mk-caption ${tonal ? "h-6 min-w-6 -me-2 px-1.5" : "min-w-5 px-1.5"} ${
                    tonal ? (active ? "bg-mk-blue-100 text-mk-blue-700" : "bg-mk-ink-100 text-mk-ink-600") : active ? (neutral ? "bg-mk-ink-100 text-mk-ink-800" : "bg-mk-blue-50 text-mk-blue-700") : "bg-mk-ink-100 text-mk-ink-600"
                  }`}
                >
                  {item.count}
                </span>
              )}
            </button>
          );
        })}
      </div>
    );
  }

  // ── "filled" — bordered chip strip, solid brand fill on the active tab ──
  if (variant === "filled") {
    return (
      <div className={`flex flex-wrap gap-2 ${className}`} role="tablist">
        {items.map((item) => {
          const active = item.value === value;
          return (
            <button
              key={item.value}
              type="button"
              role="tab"
              aria-selected={active}
              className={`
                inline-flex items-center rounded-pill cursor-pointer border
                transition-[background,color,border-color] duration-base ease-standard
                ${pillSizeClasses[size]}
                ${active
                  ? "bg-mk-blue-500 text-mk-fg-on-brand border-mk-blue-500"
                  : "bg-transparent text-mk-ink-600 border-mk-ink-200 hover:border-mk-ink-300 hover:text-mk-ink-900"
                }
              `}
              onClick={() => onChange(item.value)}
            >
              {item.icon}
              {item.label}
              {item.count !== undefined && (
                <span
                  className={`inline-flex items-center justify-center min-w-5 px-1.5 rounded-pill mk-caption ${
                    active ? "bg-white/[0.22] text-white" : "bg-mk-ink-100 text-mk-ink-600"
                  }`}
                >
                  {item.count}
                </span>
              )}
            </button>
          );
        })}
      </div>
    );
  }

  // ── "tonal" — borderless, brand blue-surface tint on the active tab ──
  const tonalStyle = tone !== "auto" ? TONAL_TONE_STYLES[tone] : null;
  return (
    <div className="w-full max-w-full overflow-x-auto mk-scrollbar-none">
      <div className={`inline-flex items-center p-0.5 rounded-pill bg-mk-bg-elevated border border-mk-border/50 shadow-xs gap-1 w-fit ${className}`} role="tablist">
        {items.map((item) => {
          const active = item.value === value;
          const style: CSSProperties | undefined = tonalStyle
            ? {
                background: active ? tonalStyle.activeBg : "transparent",
                color: active ? tonalStyle.activeText : tonalStyle.inactiveText,
              }
            : undefined;
          return (
            <button
              key={item.value}
              type="button"
              role="tab"
              aria-selected={active}
              style={style}
              className={`
                inline-flex items-center rounded-pill cursor-pointer border-0
                whitespace-nowrap shrink-0 transition-[background,color,shadow] duration-200 ease-standard
                ${pillSizeClasses[size]}
                ${!tonalStyle ? (active ? "bg-mk-blue-surface text-mk-blue-500" : "bg-transparent text-mk-ink-600 hover:text-mk-ink-900") : ""}
              `}
              onClick={() => onChange(item.value)}
            >
              {item.icon}
              {item.label}
              {item.count !== undefined && (
                <span
                  className={
                    tonalStyle
                      ? "inline-flex items-center justify-center min-w-5 px-1.5 rounded-pill mk-caption shrink-0"
                      : `inline-flex items-center justify-center min-w-5 px-1.5 rounded-pill mk-caption shrink-0 ${
                          active ? "bg-mk-blue-100 text-mk-blue-700" : "bg-mk-ink-100 text-mk-ink-600"
                        }`
                  }
                  style={
                    tonalStyle
                      ? { background: active ? tonalStyle.countActiveBg : tonalStyle.countInactiveBg, color: active ? tonalStyle.countActiveText : tonalStyle.countInactiveText }
                      : undefined
                  }
                >
                  {item.count}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export { Tabs };
export type { TabsProps, TabsVariant, TabsTone, TabsSize };

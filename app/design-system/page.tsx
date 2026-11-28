"use client";

import { PersonPickerTable } from "@/components/shared/PersonPickerTable";
import { PlaceBadge, LocationValue } from "@/components/shared/ContractPlace";
import { useState, useRef, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { Sun, Moon, LayoutDashboard, Users, MoreVertical, ChevronDown, LayoutGrid, List as ListIcon, Check, CheckCircle, CheckCircle2, XCircle, Info, Car, CalendarDays, Banknote, Clock, AlertTriangle, Search, Bell, Plus, X as XIcon, MapPin, Pencil, Copy, Share2, Trash2, Map, BarChart3, ArrowLeft, ArrowRight, ArrowLeftRight, ExternalLink, Mail, Rocket, Compass, ServerCrash, Inbox, type LucideIcon } from "lucide-react";
import {
  Button,
  Badge,
  Chip,
  Card,
  CardHeader,
  CardIcon,
  CardTitle,
  CardMeta,
  CardBody,
  CardFooter,
  Input,
  Select,
  Toggle,
  Avatar,
  KpiCard,
  Spark,
  AreaChart,
  BarStrip,
  RadarChart,
  PieChart,
  AlertBanner,
  IconButton,
  InfoCell,
  PriceLine,
  Tabs,
  Modal,
  Drawer,
  DrawerHeader,
  DrawerFooter,
  Table,
  Tr,
  Th,
  Td,
  RiyalSymbol,
  HijriDatePicker,
  DatePicker,
  DateTimePicker,
  DateRangePicker,
  useToast,
  SuccessDialog,
  ScrollArea,
  Checkbox,
  CheckboxRow,
  Radio,
  EmptyState,
} from "@/components/ui";
import { useAdmin } from "@/contexts/AdminContext";

/* ------------------------------------------------------------------ */
/* Section wrapper — View Code / Usage / Annotation tab, top-right.    */
/* "View Code" is the live demo (children, unchanged default). Usage   */
/* is a copyable JSX snippet; Annotation is the section's own prose    */
/* explanation. Either is optional — sections that don't have one yet  */
/* fall back to a plain "not documented yet" notice rather than a      */
/* broken tab, so partially-migrated sections don't look like bugs.    */
/* ------------------------------------------------------------------ */
type SectionTab = "component" | "view-code";

function SectionUsage({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="relative mk-surface rounded-lg border border-mk-border overflow-hidden">
      <div className="flex items-center justify-between px-4 py-2 border-b border-mk-border bg-mk-ink-50">
        <span className="mk-overline uppercase tracking-wider text-mk-ink-400">Code</span>
        <button
          onClick={() => {
            navigator.clipboard.writeText(code);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          }}
          className="mk-caption text-mk-blue-500 bg-transparent border-0 cursor-pointer transition-colors duration-base ease-standard hover:text-mk-blue-600"
        >
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre className="m-0 px-4 py-3 overflow-x-auto"><code className="font-mono mk-caption text-mk-ink-700 whitespace-pre">{code}</code></pre>
    </div>
  );
}

function Section({ id, title, meta, usage, children }: {
  id: string; title: string; meta?: string;
  usage?: string;
  children: React.ReactNode;
}) {
  const [tab, setTab] = useState<SectionTab>("component");
  return (
    <section id={id} className="flex flex-col gap-6 scroll-mt-20">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-mk-border pb-3">
        <div className="flex items-baseline gap-3 min-w-0">
          <h2 className="mk-card-title tracking-tight text-mk-fg shrink-0">{title}</h2>
          {meta && <code className="font-mono mk-caption text-mk-fg-elevated truncate">{meta}</code>}
        </div>
        <Tabs
          size="xs"
          rounded="full"
          scrollable={false}
          className="shrink-0"
          value={tab}
          onChange={(v) => setTab(v as SectionTab)}
          items={[
            { value: "component", label: "Component" },
            { value: "view-code", label: "View Code" },
          ]}
        />
      </div>
      {tab === "component" && children}
      {tab === "view-code" && (usage
        ? <SectionUsage code={usage} />
        : <p className="mk-caption text-mk-fg-elevated">No code example yet for this section.</p>)}
    </section>
  );
}

// Same 4-photo showcase set app/splash/page.tsx cycles through on hover —
// 3 from the login screen's curated set plus the b2b page's own hero
// tile, not the full asset list (car-catalog thumbnails and logo files
// aren't shot to fill a wide banner).
const SPLASH_SHOWCASE_IMAGES = [
  "/assets/saudi-night-mountains-suv.png",
  "/assets/saudi-desert-car.png",
  "/assets/patrol-night-mountains.png",
  "/assets/cars/hero-executive-car.jpg",
];

/* ------------------------------------------------------------------ */
/* Hub navigation — grouped sections + scrollspy                       */
/* ------------------------------------------------------------------ */
const NAV_GROUPS: { label: string; items: { id: string; label: string }[] }[] = [
  {
    label: "Foundations",
    items: [
      { id: "colours", label: "Colours" },
      { id: "typography", label: "Typography" },
      { id: "spacing", label: "Spacing" },
      { id: "radius", label: "Radius" },
      { id: "elevation", label: "Elevation" },
      { id: "surface", label: "Surface" },
      { id: "motion", label: "Motion" },
      { id: "iconography", label: "Iconography" },
    ],
  },
  {
    label: "Components",
    items: [
      { id: "buttons", label: "Buttons" },
      { id: "badges-chips", label: "Badges & Chips" },
      { id: "avatar", label: "Avatar" },
      { id: "view-toggle", label: "View Toggle" },
      { id: "list", label: "List" },
      { id: "data-table", label: "Data Table" },
      { id: "overflow-menu", label: "Overflow Menu" },
      { id: "cards", label: "Cards" },
      { id: "form-inputs", label: "Form Inputs" },
      { id: "checkbox-radio", label: "Checkbox & Radio" },
      { id: "checkbox-row", label: "Checkbox Row" },
      { id: "icon-button", label: "Icon Button" },
      { id: "info-price", label: "Info Cell & Price Line" },
      { id: "contract-place", label: "Contract Place" },
      { id: "tabs", label: "Tabs" },
      { id: "modal-drawer", label: "Modal & Drawer" },
      { id: "riyal-hijri", label: "Date Pickers" },
      { id: "kpi-card", label: "KPI Card" },
      { id: "spark", label: "Spark" },
      { id: "charts", label: "Charts" },
      { id: "alert-banner", label: "Alert Banner" },
      { id: "success-card", label: "Success Card" },
      { id: "scrollbar", label: "Scrollbar" },
    ],
  },
  {
    label: "Patterns & Audits",
    items: [
      { id: "splash-page", label: "Splash Page" },
      { id: "error-empty-states", label: "Error & Empty States" },
      { id: "logo-assets", label: "Logo Assets" },
      { id: "admin-kpi", label: "Admin KPI Cards" },
      { id: "vehicle-status", label: "Vehicle Status" },
    ],
  },
];

function SideNav() {
  const [active, setActive] = useState<string>(NAV_GROUPS[0].items[0].id);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    NAV_GROUPS.forEach((g, idx) => {
      initial[g.label] = idx === 0;
    });
    return initial;
  });

  const navRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const ids = NAV_GROUPS.flatMap((g) => g.items.map((i) => i.id));
    const els = ids.map((id) => document.getElementById(id)).filter(Boolean) as HTMLElement[];
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting);
        if (visible.length > 0) {
          const newActiveId = visible[0].target.id;
          setActive(newActiveId);
          const parentGroup = NAV_GROUPS.find((g) => g.items.some((item) => item.id === newActiveId));
          if (parentGroup) {
            setOpenGroups((prev) => ({ ...prev, [parentGroup.label]: true }));
          }
        }
      },
      { rootMargin: "-15% 0px -70% 0px", threshold: 0 }
    );
    els.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!active) return;
    const activeNavEl = document.getElementById(`nav-item-${active}`);
    if (activeNavEl) {
      activeNavEl.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
  }, [active]);

  const toggleGroup = (groupLabel: string) => {
    setOpenGroups((prev) => ({ ...prev, [groupLabel]: !prev[groupLabel] }));
  };

  return (
    <nav
      ref={navRef}
      className="sticky top-20 flex flex-col gap-3 max-h-[calc(100vh-6rem)] overflow-y-auto mk-scrollbar ps-1 pe-2"
    >
      {NAV_GROUPS.map((group) => {
        const isOpen = !!openGroups[group.label];
        const hasActive = group.items.some((i) => i.id === active);
        return (
          <div key={group.label} className="flex flex-col rounded-lg border border-mk-border/60 overflow-hidden bg-mk-surface/60 shadow-xs shrink-0">
            <button
              type="button"
              onClick={() => toggleGroup(group.label)}
              className="flex items-center justify-between px-3 py-2.5 mk-overline uppercase tracking-wider text-mk-fg-elevated hover:text-mk-fg hover:bg-mk-ink-50 border-0 bg-transparent cursor-pointer w-full text-start shrink-0"
            >
              <span className={`font-semibold mk-overline ${hasActive ? "text-mk-blue-600" : ""}`}>
                {group.label} ({group.items.length})
              </span>
              <ChevronDown
                size={14}
                className={`transition-transform duration-200 ${isOpen ? "rotate-180 text-mk-fg" : "rotate-0 text-mk-fg-elevated"}`}
              />
            </button>
            {isOpen && (
              <div className="flex flex-col gap-1 px-2 pb-2 pt-1 border-t border-mk-border/30 bg-mk-surface">
                {group.items.map((item) => {
                  const isItemActive = active === item.id;
                  return (
                    <a
                      key={item.id}
                      id={`nav-item-${item.id}`}
                      href={`#${item.id}`}
                      className={`mk-body-sm px-2.5 py-1.5 rounded-md no-underline transition-all duration-150 flex items-center justify-between shrink-0 ${isItemActive
                        ? "bg-mk-blue-50 text-mk-blue-700 font-medium shadow-xs"
                        : "text-mk-fg-muted hover:bg-mk-ink-50 hover:text-mk-fg"
                        }`}
                    >
                      <span>{item.label}</span>
                      {isItemActive && <span className="w-1.5 h-1.5 rounded-full bg-mk-blue-500 shrink-0" />}
                    </a>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </nav>
  );
}

function MobileNav() {
  return (
    <select
      className="lg:hidden mk-surface border border-mk-border rounded-md px-3 py-2 mk-body-sm text-mk-fg mb-4"
      onChange={(e) => {
        const el = document.getElementById(e.target.value);
        el?.scrollIntoView({ behavior: "smooth", block: "start" });
      }}
      defaultValue=""
    >
      <option value="" disabled>Jump to section…</option>
      {NAV_GROUPS.map((group) => (
        <optgroup key={group.label} label={group.label}>
          {group.items.map((item) => (
            <option key={item.id} value={item.id}>{item.label}</option>
          ))}
        </optgroup>
      ))}
    </select>
  );
}

/* ------------------------------------------------------------------ */
/* Colour swatch                                                        */
/* ------------------------------------------------------------------ */
function Swatch({ label, hex, bg, light = false, varName, className = "flex-1" }: { label: string; hex: string; bg?: string; light?: boolean; varName?: string; className?: string }) {
  // Renders the literal palette hex or gradient token —
  // these tiles document the brand colors & gradients with identical card dimensions.
  return (
    <div className={`${className} min-w-20 rounded-md p-4 flex flex-col justify-between min-h-28 border border-black/5`} style={{ background: bg || hex }}>
      <span className={`mk-caption ${light ? "text-black/50" : "text-white/80"}`}>{label}</span>
      <div className="flex flex-col">
        <span className={`font-mono mk-caption ${light ? "text-mk-blue-700" : "text-white"}`}>{hex}</span>
        {varName && (
          <span className={`font-mono text-[10px] ${light ? "text-black/40" : "text-white/60"}`}>{varName}</span>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Shadow tile                                                          */
/* ------------------------------------------------------------------ */
function ShadowTile({ shadow, label }: { shadow: string; label: string }) {
  return (
    <div className="flex-1 aspect-[1.5/1] mk-surface rounded-md flex flex-col justify-end px-3 py-3" style={{ boxShadow: shadow }}>
      <span className="font-mono mk-caption text-mk-fg-muted">{label}</span>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Radius tile                                                          */
/* ------------------------------------------------------------------ */
function RadiusTile({ radius, label }: { radius: string; label: string }) {
  return (
    <div className="flex-1 aspect-[1.4/1] bg-mk-blue-500 flex flex-col justify-end px-3 py-3" style={{ borderRadius: radius }}>
      <span className="font-mono mk-caption text-white/90">{label}</span>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Overflow menu demo                                                   */
/* ------------------------------------------------------------------ */
type MenuTrigger = "icon" | "pill" | "row";

const OVERFLOW_MENU_ITEMS: { Icon?: LucideIcon; label?: string; danger?: boolean; divider?: boolean }[] = [
  { Icon: Pencil, label: "Edit" },
  { Icon: Copy, label: "Duplicate" },
  { Icon: Share2, label: "Share" },
  { divider: true },
  { Icon: Trash2, label: "Delete", danger: true },
];

// Hoisted to module scope (not declared inside OverflowMenuDemo's render)
// so it isn't recreated every render — a fresh component identity there
// would defeat the always-mounted open/close motion below.
function OverflowMenu({ isOpen, onSelect, align = "end" }: { isOpen: boolean; onSelect: () => void; align?: "start" | "end" }) {
  return (
    <div className={`absolute z-50 w-[180px] mk-surface rounded-lg overflow-hidden py-1 top-[calc(100%+6px)] ${align === "start" ? "start-0" : "end-0"} mk-shadow-menu mk-menu-motion ${isOpen ? "open" : ""}`}
    >
      {OVERFLOW_MENU_ITEMS.map((item, i) =>
        "divider" in item ? (
          <div key={i} className="my-1 border-t border-mk-ink-100" />
        ) : (
          <button key={i}
            className={`w-full flex items-center gap-3 px-4 py-3 mk-label-muted text-start border-0 bg-transparent cursor-pointer transition-colors ${item.danger
              ? "text-mk-danger hover:bg-mk-danger/6"
              : "text-mk-ink-800 hover:bg-mk-ink-50"
              }`}
            onClick={onSelect}
          >
            {item.Icon && <item.Icon size={14} />}{item.label}
          </button>
        )
      )}
    </div>
  );
}

function OverflowMenuDemo() {
  const [open, setOpen] = useState<MenuTrigger | null>(null);
  const iconRef = useRef<HTMLDivElement>(null);
  const pillRef = useRef<HTMLDivElement>(null);
  const rowRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleClick = (e: MouseEvent) => {
      const ref = open === "icon" ? iconRef : open === "pill" ? pillRef : rowRef;
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(null);
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [open]);

  return (
    <div className="flex flex-wrap gap-8 items-start bg-mk-ink-50 rounded-lg p-6">
      {/* Trigger: icon only */}
      <div className="flex flex-col gap-3">
        <p className="mk-caption">Icon trigger</p>
        <div className="relative" ref={iconRef}>
          <button
            onClick={() => setOpen(open === "icon" ? null : "icon")}
            className={`w-8 h-8 rounded-full flex items-center justify-center border-0 cursor-pointer transition-colors ${open === "icon" ? "bg-mk-blue-100 text-mk-blue-500" : "bg-mk-ink-100 text-mk-ink-500 hover:bg-mk-ink-200"
              }`}
          >
            <MoreVertical size={15} />
          </button>
          <OverflowMenu isOpen={open === "icon"} onSelect={() => setOpen(null)} align="start" />
        </div>
      </div>

      {/* Trigger: pill button */}
      <div className="flex flex-col gap-3">
        <p className="mk-caption">Pill trigger</p>
        <div className="relative" ref={pillRef}>
          <button
            onClick={() => setOpen(open === "pill" ? null : "pill")}
            className="flex items-center gap-2 px-3 py-2 rounded-pill mk-label border border-mk-ink-200 text-mk-ink-700 bg-transparent hover:bg-mk-ink-50 cursor-pointer transition-colors"
          >
            Actions <ChevronDown size={13} className={`transition-transform ${open === "pill" ? "rotate-180" : ""}`} />
          </button>
          <OverflowMenu isOpen={open === "pill"} onSelect={() => setOpen(null)} align="start" />
        </div>
      </div>

      {/* Trigger: row overflow */}
      <div className="flex flex-col gap-3 flex-1">
        <p className="mk-caption">Row overflow (hover to reveal)</p>
        <div className="mk-surface rounded-md overflow-hidden">
          {["Toyota Camry 2024", "Nissan Patrol 2024", "Kia Sportage 2024"].map((car, i, arr) => (
            <div key={car}
              className={`group flex items-center gap-3 px-4 py-3 transition-colors hover:bg-mk-ink-50 ${i < arr.length - 1 ? "border-b border-mk-border" : ""}`}
            >
              <div className="w-7 h-7 rounded-md bg-mk-ink-100 flex items-center justify-center text-mk-ink-500 shrink-0"><Car size={14} /></div>
              <span className="flex-1 mk-label text-mk-ink-900">{car}</span>
              <div className="relative" ref={i === 0 ? rowRef : undefined}>
                <button
                  onClick={() => setOpen(open === "row" && i === 0 ? null : i === 0 ? "row" : null)}
                  className="w-7 h-7 rounded-full flex items-center justify-center border-0 bg-transparent cursor-pointer text-mk-ink-400 opacity-0 group-hover:opacity-100 transition-all hover:bg-mk-ink-100"
                >
                  <MoreVertical size={14} />
                </button>
                <OverflowMenu isOpen={open === "row" && i === 0} onSelect={() => setOpen(null)} />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Main page                                                            */
/* ------------------------------------------------------------------ */
/** Live demo for the Success Card section: the card is shown on demand, since it fires a confetti burst. */
function SuccessDemo() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>Play success moment</Button>
      <SuccessDialog
        open={open}
        onClose={() => setOpen(false)}
        tone="mint"
        title="Vehicle added"
        subtitle="Toyota Camry · ABC 1234"
        description="It is now part of the fleet."
        actions={<Button onClick={() => setOpen(false)}>Back to fleet</Button>}
      />
    </>
  );
}

export default function DesignSystemPage() {
  const { isDark, toggleDark } = useAdmin();
  const [activeChip, setActiveChip] = useState("All");
  const [notify, setNotify] = useState(true);
  const [share, setShare] = useState(false);
  const [activeTab, setActiveTab] = useState("all");
  const [viewMode, setViewMode] = useState("map");
  const [modalOpen, setModalOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerQuery, setPickerQuery] = useState("");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [hijriDate, setHijriDate] = useState("");
  const [gregDate, setGregDate] = useState("");
  const [dateTime, setDateTime] = useState("");
  const [rangeFrom, setRangeFrom] = useState("");
  const [rangeTo, setRangeTo] = useState("");
  const { showToast } = useToast();
  const [agree, setAgree] = useState(true);
  const [remember, setRemember] = useState(false);
  const [payMethod, setPayMethod] = useState("card");
  const [splashEmail, setSplashEmail] = useState("");
  const [splashSubmitted, setSplashSubmitted] = useState(false);
  const [splashHovering, setSplashHovering] = useState(false);
  const [splashPhotoIndex, setSplashPhotoIndex] = useState(0);
  const splashBgRef = useRef<HTMLDivElement>(null);
  const splashBoostRef = useRef(0);
  const splashLastPos = useRef<{ x: number; y: number } | null>(null);
  const splashIdleTimerRef = useRef<number | null>(null);
  const splashGlassRef = useRef<HTMLDivElement>(null);
  const splashBorderRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!splashHovering) return;
    const id = window.setInterval(() => {
      setSplashPhotoIndex((i) => (i + 1) % SPLASH_SHOWCASE_IMAGES.length);
    }, 2200);
    return () => window.clearInterval(id);
  }, [splashHovering]);

  return (
    <div className="min-h-screen bg-mk-bg" dir="ltr">

      {/* ── Header — compact docs bar, sticky (not overlaying content) ── */}
      <header className="sticky top-0 z-50 bg-mk-surface/95 backdrop-blur-lg border-b border-mk-border">
        <div className="max-w-[1440px] mx-auto flex items-center justify-between gap-4 px-6 md:px-16 h-16">
          <div className="flex items-center gap-3 min-w-0">
            <Image src="/assets/logo-symbol-v2.png" alt="Maarkbh" width={20} height={9} />
            <div className="flex flex-col leading-none min-w-0">
              <span className="mk-label text-mk-fg truncate">Maarkbh Design System</span>
              <span className="mk-caption text-mk-fg-elevated">v1.0 · Components & Usage Guide</span>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Link
              href="/dashboard"
              className="hidden sm:flex items-center gap-2 px-3 py-2 rounded-pill mk-label text-mk-fg-muted border border-mk-border hover:bg-mk-ink-50 hover:text-mk-fg transition-colors no-underline"
            >
              <LayoutDashboard size={14} />Admin Portal
            </Link>
            <Link
              href="/employee/today"
              className="hidden sm:flex items-center gap-2 px-3 py-2 rounded-pill mk-label text-mk-fg-muted border border-mk-border hover:bg-mk-ink-50 hover:text-mk-fg transition-colors no-underline"
            >
              <Users size={14} />Employee Portal
            </Link>
            <IconButton variant="surface" onClick={toggleDark} aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}>
              {isDark ? <Sun size={15} /> : <Moon size={15} />}
            </IconButton>
          </div>
        </div>
      </header>

      {/* ── Content ─────────────────────────────────────────────── */}
      <main className="max-w-[1440px] mx-auto px-6 md:px-16 py-16">
        <MobileNav />
        <div className="grid grid-cols-1 lg:grid-cols-[240px_1fr] gap-10">
          <div className="flex flex-col gap-16 min-w-0 lg:order-2">
            <div>
              <h1 className="mk-h1 text-mk-fg">Maarkbh Design System</h1>
              <p className="mk-body text-mk-fg-muted mt-2 max-w-[70ch]">
                A complete reference for components, patterns, and how to use them in code — Colours, Typography, Components, and ready-to-copy Usage examples.
              </p>
            </div>

            {/* ── Colours ──────────────────────────────────────── */}
            <Section id="colours" title="Colours" meta="--mk-*" usage={`/* app/globals.css — :root (light mode values; each has a
   :root[data-theme="dark"] counterpart that overrides it) */
--bg: #f4f5f7;
--bg-muted: #f4f5f7;
--bg-elevated: #FFFFFF;

--fg: #0F1430;
--fg-muted: #2D335A;
--fg-elevated: #6E738F;
--fg-on-brand: #FFFFFF;
--fg-on-inverse: #FFFFFF;

--border: #DEDFE6;
--border-strong: #BCBFCC;

/* Blue — primary, ~80% brand presence */
--blue-50: #F1F5FE;
--blue-100: #E1E9FB;
--blue-surface: #EEF3FC;
--blue-500: #4171E2;
--blue-600: #2E59BF;
--blue-700: #1F3F95;

/* Violet — accent, standalone/rare */
--violet-50: #F6EFFE;
--violet-100: #ECDFFB;
--violet-surface: #F0E5FC;
--violet-500: #7F43DD;
--violet-600: #6730BF;
--violet-700: #4F1F8B;

/* Mint — secondary brand color */
--mint-50: #EBFBF9;
--mint-100: #DDF6F3;
--mint-surface: #E2F8F5;
--mint-500: #69DAD1;
--mint-600: #3FB6AC;
--mint-700: #2C9087;

/* Brand gradients — sourced from mint-500 → blue-500 so they brighten
   correctly in dark mode along with the palette itself */
--gradient-brand-start: var(--mint-500);
--gradient-brand-end: var(--blue-500);
--gradient-brand: linear-gradient(90deg, var(--gradient-brand-start) 0%, var(--gradient-brand-end) 100%);
--gradient-brand-diagonal: linear-gradient(135deg, var(--gradient-brand-start) 0%, var(--gradient-brand-end) 100%);
--gradient-brand-radial: radial-gradient(circle at center, var(--gradient-brand-start) 0%, var(--gradient-brand-end) 100%);
--gradient-brand-radial-corner: radial-gradient(circle at top left, var(--gradient-brand-start) 0%, var(--gradient-brand-end) 100%);
--gradient-hero: linear-gradient(120deg, var(--violet-500) 0%, var(--blue-500) 50%, var(--mint-500) 100%);

--midnight: #180D44;
--navy: #1C2C63;
--white: #FFFFFF;

/* Ink scale — neutrals */
--ink-900: #0F1430;
--ink-800: #161C3B;
--ink-700: #2D335A;
--ink-600: #4A4F73;
--ink-500: #6E738F;
--ink-400: #71768F;
--ink-300: #BCBFCC;
--ink-200: #DEDFE6;
--ink-100: #EFF0F4;
--ink-50: #f4f5f7;

/* Semantic — Success / Warning / Danger */
--success: #3FB6AC;
--success-50: #EBFBF9;  --success-100: #DDF6F3;  --success-surface: #E2F8F5;
--success-600: #31867F; --success-700: #1F4F4A;

--warning: #E2A341;
--warning-50: #FEF7E8;  --warning-100: #FBEFD8;  --warning-surface: #FCF2DE;
--warning-600: #C08220; --warning-700: #7A5316;

--danger: #E24171;
--danger-50: #FEF0F4;   --danger-100: #FBE0E8;   --danger-surface: #FCE6EC;
--danger-600: #C82253;  --danger-700: #8B1A3B;`}>
              <div>
                <p className="mk-caption mb-3">Brand Blue — primary · ~80% brand presence · role and real usage count across the app</p>
                <div className="flex gap-3">
                  <Swatch label="50 · tiny" hex="#F1F5FE" varName="--color-mk-blue-50" light />
                  <Swatch label="100 · border" hex="#E1E9FB" varName="--color-mk-blue-100" light />
                  <Swatch label="surface · tonal bg" hex="#EEF3FC" varName="--color-mk-blue-surface" light />
                  <Swatch label="500 · primary" hex="#4171E2" varName="--color-mk-blue-500" />
                  <Swatch label="600 · hover" hex="#2E59BF" varName="--color-mk-blue-600" />
                  <Swatch label="700 · tonal text" hex="#1F3F95" varName="--color-mk-blue-700" />
                </div>
              </div>
              <div>
                <p className="mk-caption mb-3">Mint · role and real usage count across the app</p>
                <div className="flex gap-3">
                  <Swatch label="50 · tiny (new, unused)" hex="#EBFBF9" varName="--color-mk-mint-50" light />
                  <Swatch label="100 · border" hex="#DDF6F3" varName="--color-mk-mint-100" light />
                  <Swatch label="surface · tonal bg (new, unused)" hex="#E2F8F5" varName="--color-mk-mint-surface" light />
                  <Swatch label="500 · default" hex="#69DAD1" varName="--color-mk-mint-500" />
                  <Swatch label="600 · accent (standalone)" hex="#3FB6AC" varName="--color-mk-mint-600" />
                  <Swatch label="700 · tonal text" hex="#2C9087" varName="--color-mk-mint-700" />
                </div>
              </div>
              <div>
                <p className="mk-caption mb-3">Violet · role and real usage count across the app</p>
                <div className="flex gap-3">
                  <Swatch label="50 · tiny (new, unused)" hex="#F6EFFE" varName="--color-mk-violet-50" light />
                  <Swatch label="100 · border" hex="#ECDFFB" varName="--color-mk-violet-100" light />
                  <Swatch label="surface · tonal bg (new, unused)" hex="#F0E5FC" varName="--color-mk-violet-surface" light />
                  <Swatch label="500 · default" hex="#7F43DD" varName="--color-mk-violet-500" />
                  <Swatch label="600 · accent (standalone, rare)" hex="#6730BF" varName="--color-mk-violet-600" />
                  <Swatch label="700 · tonal text" hex="#4F1F8B" varName="--color-mk-violet-700" />
                </div>
              </div>
              <div>
                <p className="mk-caption mb-3">Dark surfaces</p>
                <div className="flex gap-3">
                  <Swatch label="Midnight · default" hex="#180D44" varName="--color-mk-midnight" />
                  <Swatch label="Navy · gradient end" hex="#1C2C63" varName="--color-mk-navy" />
                </div>
              </div>
              <div>
                <p className="mk-caption mb-3">Ink scale — neutrals · role and real usage count across the app (excluding this page)</p>
                <div className="flex gap-2 flex-wrap">
                  {[
                    { hex: "#0F1430", l: "900", role: "text primary", n: 391 },
                    { hex: "#161C3B", l: "800", role: "menu text", n: 8 },
                    { hex: "#2D335A", l: "700", role: "text secondary", n: 75 },
                    { hex: "#4A4F73", l: "600", role: "body text", n: 113 },
                    { hex: "#6E738F", l: "500", role: "text muted", n: 286 },
                    { hex: "#71768F", l: "400", role: "caption text", n: 350 },
                    { hex: "#BCBFCC", l: "300", role: "disabled text", n: 48, light: true },
                    { hex: "#DEDFE6", l: "200", role: "border default", n: 77, light: true },
                    { hex: "#EFF0F4", l: "100", role: "border subtle", n: 233, light: true },
                    { hex: "#f4f5f7", l: "50", role: "bg / hover", n: 168, light: true },
                  ].map(({ hex, l, role, n, light }) => (
                    <Swatch key={l} label={`${l} · ${role}`} hex={hex} varName={`--color-mk-ink-${l}`} light={light} />
                  ))}
                </div>
              </div>
              <div>
                <p className="mk-caption mb-3">Success · role and real usage count across the app</p>
                <div className="flex gap-3">
                  <Swatch label="50 · tiny (new, unused)" hex="#EBFBF9" varName="--color-mk-success-50" light />
                  <Swatch label="100 · border" hex="#DDF6F3" varName="--color-mk-success-100" light />
                  <Swatch label="surface · tonal bg (new, unused)" hex="#E2F8F5" varName="--color-mk-success-surface" light />
                  <Swatch label="500 · default" hex="#3FB6AC" varName="--color-mk-success" />
                  <Swatch label="600 · hover (new, unused)" hex="#31867F" varName="--color-mk-success-600" />
                  <Swatch label="700 · tonal text" hex="#1F4F4A" varName="--color-mk-success-700" />
                </div>
              </div>
              <div>
                <p className="mk-caption mb-3">Warning · role and real usage count across the app</p>
                <div className="flex gap-3">
                  <Swatch label="50 · tiny (new, unused)" hex="#FEF7E8" varName="--color-mk-warning-50" light />
                  <Swatch label="100 · border" hex="#FBEFD8" varName="--color-mk-warning-100" light />
                  <Swatch label="surface · tonal bg (new, unused)" hex="#FCF2DE" varName="--color-mk-warning-surface" light />
                  <Swatch label="500 · default" hex="#E2A341" varName="--color-mk-warning" />
                  <Swatch label="600 · hover (new, unused)" hex="#C08220" varName="--color-mk-warning-600" />
                  <Swatch label="700 · tonal text" hex="#7A5316" varName="--color-mk-warning-700" />
                </div>
              </div>
              <div>
                <p className="mk-caption mb-3">Danger · role and real usage count across the app</p>
                <div className="flex gap-3">
                  <Swatch label="50 · tiny (new, unused)" hex="#FEF0F4" varName="--color-mk-danger-50" light />
                  <Swatch label="100 · border" hex="#FBE0E8" varName="--color-mk-danger-100" light />
                  <Swatch label="surface · tonal bg (new, unused)" hex="#FCE6EC" varName="--color-mk-danger-surface" light />
                  <Swatch label="500 · default" hex="#E24171" varName="--color-mk-danger" />
                  <Swatch label="600 · hover (new, unused)" hex="#C82253" varName="--color-mk-danger-600" />
                  <Swatch label="700 · tonal text" hex="#8B1A3B" varName="--color-mk-danger-700" />
                </div>
              </div>
              <div>
                <p className="mk-caption mb-3">Brand Gradient — mint-500 → blue-500 · buttons, badges, accents & charts (lines, area washes, bars)</p>
                <div className="flex gap-3">
                  <Swatch label="linear · default" hex="--color-mk-mint-500 → --color-mk-blue-500" bg="var(--gradient-brand)" varName="--gradient-brand" />
                  <Swatch label="radial · centered" hex="--color-mk-mint-500 → --color-mk-blue-500" bg="var(--gradient-brand-radial)" varName="--gradient-brand-radial" />
                  <Swatch label="radial · corner" hex="--color-mk-mint-500 → --color-mk-blue-500" bg="var(--gradient-brand-radial-corner)" varName="--gradient-brand-radial-corner" />
                </div>
              </div>
              <div>
                <p className="mk-caption mb-3">Hero Gradient — violet-500 → blue-500 → mint-500 · full-bleed backgrounds only (not for charts or KPIs — its violet stop collides with the violet category color)</p>
                <div className="flex gap-3">
                  <Swatch label="linear · 120deg" hex="--color-mk-violet-500 → --color-mk-blue-500 → --color-mk-mint-500" bg="var(--gradient-hero)" varName="--gradient-hero" className="w-64 flex-none" />
                </div>
              </div>
            </Section>

            {/* ── Typography ───────────────────────────────────── */}
            <Section id="typography" title="Typography" meta="Madani Arabic · Bold −2% tracking" usage={`/* app/globals.css — @theme inline block */
--font-display: "Madani Arabic", "Inter", system-ui, -apple-system, sans-serif;
--font-body: "Madani Arabic", "Inter", system-ui, -apple-system, sans-serif;
--font-arabic: "Madani Arabic", "Geeza Pro", "Tahoma", sans-serif;
--font-mono: "JetBrains Mono", "SF Mono", ui-monospace, Menlo, monospace;

--fs-display-xl: 72px; --lh-display-xl: 76px;
--fs-display-lg: 56px; --lh-display-lg: 60px;
--fs-display: 44px;    --lh-display: 48px;
--fs-h1: 36px;         --lh-h1: 40px;
--fs-h2: 28px;         --lh-h2: 32px;
--fs-h3: 22px;         --lh-h3: 28px;
--fs-h4: 20px;         --lh-h4: 24px;
--fs-card-title: 18px;      --lh-card-title: 24px;
--fs-body-lg: 18px;    --lh-body-lg: 28px;
--fs-body: 16px;       --lh-body: 24px;
--fs-body-sm: 14px;    --lh-body-sm: 20px;
--fs-label: 13px;      --lh-label: 20px;
--fs-caption: 12px;    --lh-caption: 16px;
--fs-overline: 11px;   --lh-overline: 16px;
--fs-mono: 14px;       --lh-mono: 20px;

--fw-regular: 400;
--fw-medium: 500;
--fw-semibold: 600;
--fw-bold: 700;

--tracking-tight: -0.02em;
--tracking-normal: 0;
--tracking-wide: 0.04em;
--tracking-wider: 0.06em;
--tracking-widest: 0.08em;`}>
              <div className="bg-mk-ink-50 rounded-lg p-6" dir="rtl">
                <p className="font-mono mk-caption text-mk-fg-elevated mb-3" dir="ltr">Arabic specimen · Madani Arabic — 3 weights</p>
                <p className="mk-display-xl leading-[var(--lh-display-xl)] text-mk-fg font-arabic">مركبة</p>
                <div className="flex gap-8 mt-4">
                  {[["font-normal", "Regular · 400"], ["font-semibold", "SemiBold · 600"], ["font-bold", "Bold · 700"]].map(([cls, lbl]) => (
                    <div key={cls}>
                      <p className={`mk-h3 leading-[var(--lh-h3)] ${cls} text-mk-fg font-arabic`}>أبجد هوّز حطي كلمن</p>
                      <code className="font-mono mk-caption text-mk-fg-elevated" dir="ltr">{lbl}</code>
                    </div>
                  ))}
                </div>
              </div>
              <div className="flex flex-col gap-3">
                {[
                  { cls: "mk-display-xl", tag: "h1", label: "Compose", meta: "72/76", use: "Marketing hero only" },
                  { cls: "mk-display-lg", tag: "h1", label: "Maarkbh moves", meta: "56/60", use: "Hero, one per page" },
                  { cls: "mk-display", tag: "h1", label: "Two taps to start", meta: "44/48", use: "Page hero" },
                  { cls: "mk-h1", tag: "h1", label: "A vehicle for ideas", meta: "36/40", use: "Page title (one per page)" },
                  { cls: "mk-h2", tag: "h2", label: "Section header", meta: "28/32", use: "Major section header" },
                  { cls: "mk-h3", tag: "h3", label: "Subsection", meta: "22/28", use: "Subsection header" },
                  { cls: "mk-h4", tag: "h4", label: "Heading 4", meta: "20/24", use: "Small heading (larger than titles)" },
                  { cls: "mk-card-title", tag: "h5", label: "Card title", meta: "18/24", use: "Card / row / dialog / section titles" },
                ].map(({ cls, label, meta, use }) => (
                  <div key={cls} className="flex items-baseline justify-between gap-6 border-b border-mk-border pb-2">
                    <span className={cls}>{label}</span>
                    <span className="text-end shrink-0">
                      <code className="font-mono mk-caption text-mk-fg-elevated block" dir="ltr">.{cls} · {meta}</code>
                      <span className="mk-overline text-mk-fg-elevated">{use}</span>
                    </span>
                  </div>
                ))}
                {[
                  { cls: "mk-body-lg", label: "Body large — 18px Regular", meta: "18/28", use: "Lead paragraph" },
                  { cls: "mk-body", label: "Body — 16px Regular", meta: "16/24", use: "Default body text" },
                  { cls: "mk-body-sm", label: "Body small — 14px Regular", meta: "14/20", use: "Secondary body text" },
                  { cls: "mk-label", label: "Label — 13px SemiBold", meta: "13/20", use: "Form labels, table cells" },
                  { cls: "mk-label-muted", label: "Label muted — 13px Regular", meta: "13/20", use: "Secondary labels" },
                  { cls: "mk-caption", label: "CAPTION / EYEBROW — 12PX", meta: "12/16 +4%", use: "Metadata, timestamps" },
                  { cls: "mk-overline", label: "OVERLINE — 11PX", meta: "11/16 +6%", use: "Nav groups, table headers" },
                  { cls: "mk-mono", label: "Mono — 14px", meta: "14/20", use: "Codes, IDs, plates" },
                ].map(({ cls, label, meta, use }) => (
                  <div key={cls} className="flex items-baseline justify-between gap-6 pb-2">
                    <span className={cls}>{label}</span>
                    <span className="text-end shrink-0">
                      <code className="font-mono mk-caption text-mk-fg-elevated block" dir="ltr">.{cls} · {meta}</code>
                      <span className="mk-overline text-mk-fg-elevated">{use}</span>
                    </span>
                  </div>
                ))}
              </div>        </Section>

            {/* ── Spacing ──────────────────────────────────────── */}
            <Section id="spacing" title="Spacing" meta="Mirrors Figma kit spacing-* · --space-*" usage={`/* app/globals.css — @theme inline block */
--space-none: 0px;
--space-xxs: 2px;
--space-xs: 4px;
--space-sm: 6px;
--space-md: 8px;
--space-lg: 12px;
--space-xl: 16px;
--space-2xl: 20px;
--space-3xl: 24px;
--space-4xl: 32px;
--space-5xl: 40px;
--space-6xl: 48px;
--space-7xl: 64px;
--space-8xl: 80px;
--space-9xl: 96px;
--space-10xl: 128px;
--space-11xl: 160px;`}>
              <div className="flex gap-4 items-end bg-mk-ink-50 rounded-lg p-6">
                {[{ n: "1", v: "4", h: 4 }, { n: "2", v: "8", h: 8 }, { n: "3", v: "12", h: 12 }, { n: "4", v: "16", h: 16 }, { n: "5", v: "20", h: 20 }, { n: "6", v: "24", h: 24 }, { n: "8", v: "32", h: 32 }, { n: "10", v: "40", h: 40 }, { n: "12", v: "48", h: 48 }, { n: "16", v: "64", h: 64 }, { n: "20", v: "80", h: 80 }, { n: "24", v: "96", h: 96 }].map(({ n, v, h }) => (
                  <div key={n} className="flex flex-col items-center gap-2">
                    <div className="w-3.5 bg-mk-blue-500 rounded-xs" style={{ height: h }} />
                    <span className="font-mono mk-caption text-mk-fg-elevated">{n}</span>
                    <span className="font-mono mk-caption text-mk-fg-elevated opacity-70">{v}</span>
                  </div>
                ))}
              </div>
              <p className="mk-body-sm">Don&apos;t invent values between steps. Component padding lives in 12–24; section gaps in 32–80.</p>
            </Section>

            {/* ── Radius ───────────────────────────────────────── */}
            <Section id="radius" title="Radius" meta="--radius-*" usage={`/* app/globals.css — @theme inline block */
--radius-xs: 4px;
--radius-sm: 8px;
--radius-md: 12px;
--radius-lg: 16px;
--radius-xl: 20px;
--radius-2xl: 24px;
--radius-3xl: 28px;
--radius-pill: 999px;`}>
              <div className="flex gap-4 bg-mk-ink-50 rounded-lg p-6">
                {[{ r: "4px", l: "xs · 4" }, { r: "8px", l: "sm · 8" }, { r: "12px", l: "md · 12" }, { r: "16px", l: "lg · 16" }, { r: "20px", l: "xl · 20" }, { r: "24px", l: "2xl · 24" }, { r: "28px", l: "3xl · 28" }, { r: "999px", l: "pill" }].map(({ r, l }) => (
                  <RadiusTile key={r} radius={r} label={l} />
                ))}
              </div>
              <p className="mk-body-sm">The &quot;stadium&quot; pill echoes the rounded-end strokes of the M. Plain Tailwind scale names, no semantic aliases — buttons default to <code className="font-mono">rounded-pill</code>; cards default to <code className="font-mono">rounded-lg</code> (16) with 16px padding.</p>
              <p className="mk-body-sm">Every icon container is <code className="font-mono">rounded-md</code> (12) at every size — one shape for all icons. Logo tiles and image thumbnails are not icon containers.</p>
            </Section>

            {/* ── Elevation ────────────────────────────────────── */}
            <Section id="elevation" title="Elevation" meta="--shadow-* · dashboard cards: --shadow-card · none in dark" usage={`/* Dashboard KPI cards + panels (.mk-kpi / .mk-panel) — no border, a barely-there shadow:
   box-shadow: var(--shadow-card); hover → var(--shadow-card-lift)
   dark mode sets both tokens to none — no shadows at all, hover included */

/* app/globals.css — @theme inline block */
--shadow-card: 0 1px 3px rgba(15, 20, 48, 0.05);
--shadow-card-lift: 0 8px 20px -8px rgba(15, 20, 48, 0.12);
--shadow-xs: 0 1px 2px rgba(15, 20, 48, 0.06);
--shadow-sm: 0 2px 6px rgba(15, 20, 48, 0.08);
--shadow-md: 0 8px 24px rgba(15, 20, 48, 0.10);
--shadow-lg: 0 18px 48px rgba(15, 20, 48, 0.14);
--shadow-xl: 0 32px 80px rgba(15, 20, 48, 0.18);
--shadow-glow-blue: 0 12px 40px -8px rgba(65, 113, 226, 0.45);
--shadow-glow-mint: 0 12px 40px -8px rgba(105, 218, 209, 0.5);
--shadow-focus: 0 0 0 3px rgba(65, 113, 226, 0.20);
--shadow-urgent: 0 1px 2px rgba(15, 20, 48, 0.04), inset 3px 0 0 var(--color-mk-danger);
--shadow-thumb: 0 1px 2px rgba(15, 20, 48, 0.20);`}>
              <div className="flex gap-4 bg-mk-ink-50 rounded-lg p-6">
                <ShadowTile shadow="var(--shadow-card)" label="card" />
                <ShadowTile shadow="var(--shadow-xs)" label="xs" />
                <ShadowTile shadow="var(--shadow-sm)" label="sm" />
                <ShadowTile shadow="var(--shadow-md)" label="md" />
                <ShadowTile shadow="var(--shadow-lg)" label="lg" />
                <ShadowTile shadow="var(--shadow-xl)" label="xl" />
                <ShadowTile shadow="var(--shadow-glow-blue)" label="glow-blue" />
                <ShadowTile shadow="var(--shadow-glow-mint)" label="glow-mint" />
              </div>
            </Section>

            {/* ── Surface ──────────────────────────────────────── */}
            <Section id="surface" title="Surface" meta="Card variant · filled · outline · tonal · outline-tonal">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <Card variant="filled" color="blue" shadow={false}>
                  <CardHeader>
                    <CardIcon variant="filled" color="neutral" className="bg-white/20 text-white"><Car size={16} /></CardIcon>
                  </CardHeader>
                  <CardTitle className="mt-3 !text-white">Fleet sync</CardTitle>
                  <CardBody className="mt-1 !text-white/80">Every vehicle&apos;s live status, pushed to your dashboard the moment it changes.</CardBody>
                  <CardFooter className="mt-4">
                    {/* text-mk-blue-700 flips to a pale tint in dark mode (for
                        text on a dark surface) — but this button's !bg-white is
                        a fixed literal, not theme-reactive, so the text needs
                        to stay pinned to the light-mode hex too (LOCKED). */}
                    <Button size="sm" style={{ color: "#1F3F95" }} className="!bg-white border-0">Open</Button>
                    <span className="mk-overline text-white/70">filled</span>
                  </CardFooter>
                </Card>
                <Card variant="outline" color="mint" shadow={false}>
                  <CardHeader>
                    <CardIcon variant="outline" color="mint"><Banknote size={16} /></CardIcon>
                  </CardHeader>
                  <CardTitle className="mt-3">Payout ready</CardTitle>
                  <CardBody className="mt-1">This week&apos;s settlement is calculated and waiting on your approval.</CardBody>
                  <CardFooter className="mt-4">
                    <Button size="sm" variant="outline">Review</Button>
                    <span className="mk-overline text-mk-fg-elevated">outline</span>
                  </CardFooter>
                </Card>
                <Card variant="tonal" color="warning" shadow={false}>
                  <CardHeader>
                    <CardIcon variant="tonal" color="warning"><AlertTriangle size={16} /></CardIcon>
                  </CardHeader>
                  <CardTitle className="mt-3">Renewal due</CardTitle>
                  <CardBody className="mt-1">3 vehicle registrations expire within 30 days — renew to avoid a fleet hold.</CardBody>
                  <CardFooter className="mt-4">
                    <Button size="sm" variant="tonal">Renew</Button>
                    <span className="mk-overline text-mk-fg-elevated">tonal</span>
                  </CardFooter>
                </Card>
                <Card variant="outline-tonal" color="violet" shadow={false}>
                  <CardHeader>
                    <CardIcon variant="tonal" color="violet"><Clock size={16} /></CardIcon>
                  </CardHeader>
                  <CardTitle className="mt-3">Shift ending soon</CardTitle>
                  <CardBody className="mt-1">Ahmed&apos;s shift ends in 40 minutes — 2 open handovers still need a driver.</CardBody>
                  <CardFooter className="mt-4">
                    <Button size="sm" className="!bg-mk-violet-500 !text-white border-0">Assign</Button>
                    <span className="mk-overline text-mk-fg-elevated">outline-tonal</span>
                  </CardFooter>
                </Card>
              </div>

              {/* Every variant × every color — the complete matrix, so a
                  color/variant pairing is never just assumed to work from
                  the one example above. */}
              {([
                { variant: "outline", label: "Outline — every color" },
                { variant: "tonal", label: "Tonal — every color" },
                { variant: "outline-tonal", label: "Outline-tonal — every color" },
                { variant: "filled", label: "Filled — every color" },
              ] as const).map(({ variant, label }) => (
                <div key={variant} className="flex flex-col gap-2">
                  <p className="mk-caption">{label}</p>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                    {([
                      { color: "blue", Icon: Car, label: "Fleet" },
                      { color: "mint", Icon: Banknote, label: "Payouts" },
                      { color: "violet", Icon: Clock, label: "Shifts" },
                      { color: "success", Icon: CalendarDays, label: "Verified" },
                      { color: "warning", Icon: AlertTriangle, label: "Renewal" },
                      { color: "danger", Icon: MapPin, label: "Overdue" },
                    ] as const).map(({ color, Icon, label: cardLabel }) => (
                      <Card key={color} variant={variant} color={color} shadow={false} hover={false}>
                        <CardHeader>
                          <CardIcon variant={variant === "outline" ? "outline" : "tonal"} color={color} className={variant === "filled" ? "bg-white/20 !text-white" : ""}><Icon size={16} /></CardIcon>
                        </CardHeader>
                        <CardTitle className={`mt-3 ${variant === "filled" ? "!text-white" : ""}`}>{cardLabel}</CardTitle>
                        <CardMeta className={`mt-0.5 ${variant === "filled" ? "!text-white/70" : ""}`}>{color}</CardMeta>
                      </Card>
                    ))}
                  </div>
                </div>
              ))}

              <div className="flex flex-col gap-2">
                <p className="mk-caption">Gradient — the same --gradient-brand-diagonal / --gradient-hero tokens from the Colours section above, not a new combo</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Card variant="gradient" gradient="hero" shadow={false}>
                    <CardHeader>
                      <CardIcon variant="filled" color="neutral" className="bg-white/20 text-white"><BarChart3 size={16} /></CardIcon>
                    </CardHeader>
                    <CardTitle className="mt-3 !text-white">Monthly report ready</CardTitle>
                    <CardBody className="mt-1 !text-white/80">Revenue, utilisation and overdue returns for May — exportable as PDF.</CardBody>
                    <CardFooter className="mt-4">
                      {/* !bg-white is a fixed literal, so the text is pinned to
                          the light-mode violet-700 hex (LOCKED) — the token
                          itself flips to a pale tint in dark mode, meant for
                          text on a dark surface, not white. */}
                      <Button size="sm" style={{ color: "#4F1F8B" }} className="!bg-white border-0">Download</Button>
                      <span className="mk-overline text-white/70">gradient · hero</span>
                    </CardFooter>
                  </Card>
                  <Card variant="gradient" gradient="brand" shadow={false}>
                    <CardHeader>
                      <CardIcon variant="filled" color="neutral" className="bg-white/20 text-white"><Check size={16} /></CardIcon>
                    </CardHeader>
                    <CardTitle className="mt-3 !text-white">Migration complete</CardTitle>
                    <CardBody className="mt-1 !text-white/80">All 31 vehicles and 4 years of history moved over — free, 100% guaranteed.</CardBody>
                    <CardFooter className="mt-4">
                      <Button size="sm" style={{ color: "#1F3F95" }} className="!bg-white border-0">View log</Button>
                      <span className="mk-overline text-white/70">gradient · brand</span>
                    </CardFooter>
                  </Card>
                </div>
              </div>
            </Section>

            {/* ── Motion ───────────────────────────────────────── */}
            <Section id="motion" title="Motion" meta="120 · 220 · 360 ms" usage={`/* app/globals.css — @theme inline block */
--ease-standard: ease-in-out;
--ease-emphasis: cubic-bezier(0.16, 1, 0.3, 1);
--ease-in: cubic-bezier(0.4, 0, 1, 1);
--ease-out: cubic-bezier(0, 0, 0.2, 1);

--dur-instant: 80ms;
--dur-fast: 120ms;
--dur-base: 220ms;
--dur-slow: 360ms;
--dur-slower: 500ms;`}>
              <div className="flex gap-4 bg-mk-ink-50 rounded-lg p-6">
                {[
                  { name: "Standard", ease: "ease-in-out", dur: "220ms" },
                  { name: "Emphasis", ease: "cubic-bezier(0.16, 1, 0.3, 1)", dur: "220ms" },
                  { name: "Ease In", ease: "cubic-bezier(0.4, 0, 1, 1)", dur: "220ms" },
                  { name: "Ease Out", ease: "cubic-bezier(0, 0, 0.2, 1)", dur: "220ms" },
                ].map(({ name, ease, dur }) => (
                  <div key={name} className="flex-1 mk-surface rounded-md p-3 flex flex-col gap-2">
                    <span className="mk-body-sm text-mk-fg">{name}</span>
                    <div className="relative h-6 bg-mk-blue-500/10 rounded-full overflow-hidden">
                      <div className="absolute top-1 left-1 w-3.5 h-3.5 rounded-full bg-mk-blue-500"
                        style={{ animation: `run 2.4s ${ease} infinite` }} />
                    </div>
                    <code className="font-mono mk-caption text-mk-fg-elevated">{ease}</code>
                    <code className="font-mono mk-caption text-mk-fg-elevated">{dur}</code>
                  </div>
                ))}
              </div>
              <p className="mk-body-sm">Calm and confident — no spring, no bounce. UI affordances translate ≤ 4 px; press scales to 0.98.</p>
            </Section>

            {/* ── Iconography ──────────────────────────────────── */}
            <Section id="iconography" title="Iconography" meta="lucide-react · 14 / 16 / 18 / 20 px · default · outline · tonal · filled · gradient" usage={`// Default — bare icon, no container. Inline with text/labels, inside
// buttons, or as a leading glyph in inputs.
<Car size={18} className="text-mk-ink-700" />

// Outline — icon in a bordered box, transparent fill. Secondary actions,
// toolbar buttons, unselected option cards.
<div className="w-9 h-9 rounded-md flex items-center justify-center border border-mk-ink-200 bg-white">
  <Car size={16} className="text-mk-ink-700" />
</div>

// Tonal — icon in a soft tinted box, bg-{color}-50/100 + matching text
// color. Feature icons, KPI cards, selected option cards.
<div className="w-9 h-9 rounded-md flex items-center justify-center bg-mk-blue-50">
  <Car size={16} className="text-mk-blue-500" />
</div>

// Filled — icon on a solid colour fill, white icon. Reserved for strong
// emphasis: mandatory/always-on callouts, confirmed checked states —
// never for a resting/unselected default.
<div className="w-9 h-9 rounded-md flex items-center justify-center bg-mk-blue-500">
  <Car size={16} className="text-white" />
</div>

// Gradient — icon on the two-tone --gradient-brand-diagonal /
// --gradient-hero fill, white icon. Hero sections, brand moments — not
// for routine UI, where filled already covers the emphasis case.
<div className="w-9 h-9 rounded-md flex items-center justify-center" style={{ background: "var(--gradient-brand-diagonal)" }}>
  <Car size={16} className="text-white" />
</div>

// The one non-lucide icon: the official SAR currency glyph. fill-current,
// so it always inherits whatever text color it's placed in — same as any
// lucide icon here — but it's its own SVG, not part of the lucide set.
import { RiyalSymbol } from "@/components/ui";
<RiyalSymbol size={18} className="text-mk-blue-500" />`}>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-4">
                {([
                  {
                    name: "Default",
                    render: (I: typeof Car, colorClass: string) => (
                      <I size={18} className={colorClass} />
                    ),
                  },
                  {
                    name: "Outline",
                    render: (I: typeof Car, colorClass: string) => (
                      <div className="w-9 h-9 rounded-md flex items-center justify-center shrink-0 bg-white border border-mk-ink-200">
                        <I size={16} className={colorClass} />
                      </div>
                    ),
                  },
                  {
                    name: "Tonal",
                    render: (I: typeof Car, colorClass: string, bgClass?: string) => (
                      <div className={`w-9 h-9 rounded-md flex items-center justify-center shrink-0 ${bgClass}`}>
                        <I size={16} className={colorClass} />
                      </div>
                    ),
                  },
                  {
                    name: "Filled",
                    render: (I: typeof Car, colorClass: string, bgClass?: string) => (
                      <div className={`w-9 h-9 rounded-md flex items-center justify-center shrink-0 ${bgClass}`}>
                        <I size={16} className={colorClass} />
                      </div>
                    ),
                  },
                  {
                    name: "Gradient",
                    render: (I: typeof Car, colorClass: string, _bgClass?: string, gradient?: string) => (
                      <div className="w-9 h-9 rounded-md flex items-center justify-center shrink-0" style={{ background: gradient }}>
                        <I size={16} className={colorClass} />
                      </div>
                    ),
                  },
                ] as const).map((style) => (
                  <div key={style.name} className="mk-surface rounded-lg p-4 flex flex-col gap-4">
                    <div>
                      <div className="mk-label text-mk-fg">{style.name}</div>
                    </div>
                    <div className="flex items-center gap-3 flex-wrap">
                      {style.name === "Default"
                        ? [Car, Clock, Banknote, MapPin, Check].map((I, i) => (
                          <div key={i} className="w-9 h-9 rounded-md flex items-center justify-center shrink-0">
                            {style.render(I, "text-mk-ink-700")}
                          </div>
                        ))
                        : style.name === "Filled"
                          ? [
                            { I: Car, bg: "bg-mk-blue-500", fg: "text-white" },
                            { I: Clock, bg: "bg-mk-mint-600", fg: "text-white" },
                            { I: Banknote, bg: "bg-mk-violet-500", fg: "text-white" },
                            { I: MapPin, bg: "bg-mk-warning", fg: "text-white" },
                            { I: Check, bg: "bg-mk-danger", fg: "text-white" },
                          ].map(({ I, bg, fg }, i) => (
                            <div key={i}>{style.render(I, fg, bg)}</div>
                          ))
                          : style.name === "Gradient"
                            ? [
                              { I: Car, g: "var(--gradient-brand-diagonal)" },
                              { I: Clock, g: "var(--gradient-hero)" },
                              { I: Banknote, g: "var(--gradient-brand-diagonal)" },
                              { I: MapPin, g: "var(--gradient-hero)" },
                              { I: Check, g: "var(--gradient-brand-diagonal)" },
                            ].map(({ I, g }, i) => (
                              <div key={i}>{style.render(I, "text-white", undefined, g)}</div>
                            ))
                            : [
                              { I: Car, bg: "bg-mk-blue-50", fg: "text-mk-blue-500" },
                              { I: Clock, bg: "bg-mk-mint-100", fg: "text-mk-mint-600" },
                              { I: Banknote, bg: "bg-mk-violet-100", fg: "text-mk-violet-500" },
                              { I: MapPin, bg: "bg-mk-warning-100", fg: "text-mk-warning" },
                              { I: Check, bg: "bg-mk-danger-100", fg: "text-mk-danger" },
                            ].map(({ I, bg, fg }, i) => (
                              <div key={i}>{style.render(I, fg, style.name === "Outline" ? undefined : bg)}</div>
                            ))}
                    </div>
                  </div>
                ))}
              </div>

              <div>
                <div className="mk-label text-mk-fg mb-3">Riyal symbol — custom SVG, not lucide-react</div>
                <div className="flex items-end gap-6 bg-mk-ink-50 rounded-lg p-6">
                  <div className="flex flex-col items-center gap-2">
                    <RiyalSymbol size={14} className="text-mk-ink-700" />
                    <span className="mk-overline text-mk-fg-elevated">14</span>
                  </div>
                  <div className="flex flex-col items-center gap-2">
                    <RiyalSymbol size={18} className="text-mk-ink-700" />
                    <span className="mk-overline text-mk-fg-elevated">18</span>
                  </div>
                  <div className="flex flex-col items-center gap-2">
                    <RiyalSymbol size={24} className="text-mk-blue-500" />
                    <span className="mk-overline text-mk-fg-elevated">24</span>
                  </div>
                  <div className="flex flex-col items-center gap-2">
                    <div className="w-9 h-9 rounded-md flex items-center justify-center bg-mk-blue-50">
                      <RiyalSymbol size={16} className="text-mk-blue-500" />
                    </div>
                    <span className="mk-overline text-mk-fg-elevated">tonal</span>
                  </div>
                </div>
              </div>

              <div>
                <div className="mk-label text-mk-fg mb-3">Tonal vs. filled colour pairings</div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                  {[
                    { name: "Blue · default", tonalBg: "bg-mk-blue-50", tonalFg: "text-mk-blue-500", filledBg: "bg-mk-blue-500", token: "blue-50/500 · blue-500" },
                    { name: "Mint · success", tonalBg: "bg-mk-mint-100", tonalFg: "text-mk-mint-600", filledBg: "bg-mk-mint-600", token: "mint-100/600 · mint-600" },
                    { name: "Violet · info", tonalBg: "bg-mk-violet-100", tonalFg: "text-mk-violet-500", filledBg: "bg-mk-violet-500", token: "violet-100/500 · violet-500" },
                    { name: "Warning", tonalBg: "bg-mk-warning-100", tonalFg: "text-mk-warning", filledBg: "bg-mk-warning", token: "warning-100/base · warning" },
                    { name: "Danger", tonalBg: "bg-mk-danger-100", tonalFg: "text-mk-danger", filledBg: "bg-mk-danger", token: "danger-100/base · danger" },
                  ].map((c) => (
                    <div key={c.name} className="mk-surface rounded-lg p-4 flex flex-col items-center gap-2 text-center">
                      <div className="flex items-center gap-2">
                        <div className={`w-9 h-9 rounded-md flex items-center justify-center shrink-0 ${c.tonalBg}`}>
                          <Car size={16} className={c.tonalFg} />
                        </div>
                        <div className={`w-9 h-9 rounded-md flex items-center justify-center shrink-0 ${c.filledBg}`}>
                          <Car size={16} className="text-white" />
                        </div>
                      </div>
                      <span className="mk-caption text-mk-fg">{c.name}</span>
                      <code className="font-mono mk-overline text-mk-fg-elevated break-all">{c.token}</code>
                    </div>
                  ))}
                </div>
              </div>

            </Section>

            {/* ── Buttons ──────────────────────────────────────── */}
            <Section id="buttons" title="Buttons" meta="stadium · 600 weight · scale(0.98) press" usage={`import { Button } from "@/components/ui";

<Button variant="primary" size="md">Get started</Button>

// Outline button with interactive gradient sweep on hover:
// RTL (Right-to-Left sweep):
<Button variant="outline-gradient" dir="rtl">Go to Website</Button>

// LTR (Left-to-Right sweep):
<Button variant="outline-gradient" dir="ltr">Go to Website</Button>

// variant: primary · secondary · tonal · ghost · outline · danger · outline-gradient · gradient
// size:    xs · sm · md · lg`}>
              <div className="flex flex-wrap gap-3 items-center">
                <Button variant="primary">Get started</Button>
                <Button variant="secondary">Learn more</Button>
                <Button variant="tonal">Tonal</Button>
                <Button variant="ghost">Cancel</Button>
                <Button variant="outline">Outline</Button>
                <Button variant="danger">Delete trip</Button>
                <Button variant="outline-gradient" dir="rtl">
                  <span>Go to Website</span>
                  <ArrowLeft size={14} className="shrink-0 transition-transform duration-500 ease-out group-hover:-translate-x-1" />
                </Button>
                <Button variant="outline-gradient" dir="ltr">
                  <span>Go to Website</span>
                  <ArrowRight size={14} className="shrink-0 transition-transform duration-500 ease-out group-hover:translate-x-1" />
                </Button>
                <Button variant="gradient">Gradient</Button>
                <Button variant="primary" disabled>Disabled</Button>
              </div>
              <div className="flex gap-3 items-center">
                <Button size="sm">Small</Button>
                <Button size="md">Default</Button>
                <Button size="lg">Large</Button>
              </div>
              <div className="flex gap-4 items-center">
                <Button variant="primary" className="shadow-glow-blue">CTA with glow</Button>
              </div>
            </Section>

            {/* ── Badges & Chips ───────────────────────────────── */}
            <Section id="badges-chips" title="Badges & Chips" meta="pill · sm/md/lg · same rule as Button" usage={`import { Badge, Chip } from "@/components/ui";

<Badge variant="success">Active</Badge>
<Chip active={selected === "Sedan"} onClick={() => setSelected("Sedan")}>Sedan</Chip>

// Chip variant (active look only): outline · tonal (default) · filled

// Badge variant: info · success · warning · danger · violet · neutral · solid · inverse
//                outline-info · outline-success · outline-warning · outline-danger · outline-violet · outline-neutral
// size: sm · md · lg

// High-visibility badge (marketing surfaces only):
<Badge variant="info" size="md" className="mk-badge-blue">...</Badge>
<Badge variant="neutral" size="md" className="mk-badge-mint">...</Badge>

// Gradient section eyebrow (b2b/page.tsx only — SectionHeading's badge prop):
<SectionHeading badge eyebrow="The Problem" title="..." />`}>
              <div className="flex flex-col gap-2">
                <p className="mk-caption">Tonal (default)</p>
                <div className="flex flex-wrap gap-3 items-center">
                  <Badge variant="info">Info</Badge>
                  <Badge variant="success">Active</Badge>
                  <Badge variant="warning">Pending</Badge>
                  <Badge variant="danger">Failed</Badge>
                  <Badge variant="violet">Beta</Badge>
                  <Badge variant="neutral">Draft</Badge>
                </div>
              </div>
              <div className="flex flex-col gap-2">
                <p className="mk-caption">Outline — card surface, colored border + text</p>
                <div className="flex flex-wrap gap-3 items-center">
                  <Badge variant="outline-info">Info</Badge>
                  <Badge variant="outline-success">Active</Badge>
                  <Badge variant="outline-warning">Pending</Badge>
                  <Badge variant="outline-danger">Failed</Badge>
                  <Badge variant="outline-violet">Beta</Badge>
                  <Badge variant="outline-neutral">Draft</Badge>
                </div>
              </div>
              <div className="flex flex-col gap-2">
                <p className="mk-caption">Filled — solid colour fill (reserved for strong emphasis)</p>
                <div className="flex flex-wrap gap-3 items-center">
                  <Badge variant="solid">3 new</Badge>
                </div>
              </div>
              <div className="flex gap-2 flex-wrap">
                {["All", "Sedan", "Van", "Premium", "Shared"].map((chip) => (
                  <Chip key={chip} active={activeChip === chip} onClick={() => setActiveChip(chip)}>
                    {chip}
                  </Chip>
                ))}
              </div>
              <div className="flex flex-col gap-2">
                <p className="mk-caption">Chip variant — controls the active look only (resting stays the same neutral outline)</p>
                <div className="flex gap-2 flex-wrap items-center">
                  <Chip active variant="outline">Outline</Chip>
                  <Chip active variant="tonal">Tonal</Chip>
                  <Chip active variant="filled">Filled</Chip>
                  <Chip>Resting</Chip>
                </div>
              </div>
              <div className="flex flex-col gap-4 bg-mk-ink-50 rounded-lg p-6">
                <div className="flex flex-col gap-2">
                  <p className="mk-caption">Badge sizes</p>
                  <div className="flex flex-wrap items-center gap-3">
                    {(["sm", "md", "lg"] as const).map((size) => (
                      <div key={size} className="flex items-center gap-2">
                        <Badge variant="info" size={size}>Active</Badge>
                        <code className="font-mono mk-overline text-mk-fg-elevated">{size}</code>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="flex flex-col gap-2">
                  <p className="mk-caption">Chip sizes</p>
                  <div className="flex flex-wrap items-center gap-3">
                    {(["sm", "md", "lg"] as const).map((size) => (
                      <div key={size} className="flex items-center gap-2">
                        <Chip size={size}>Sedan</Chip>
                        <code className="font-mono mk-overline text-mk-fg-elevated">{size}</code>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              <div className="flex flex-col gap-2">
                <p className="mk-caption">High-visibility badges — .mk-badge-blue / .mk-badge-mint (b2b hero)</p>
                <div className="flex flex-wrap gap-3 items-center">
                  <Badge variant="info" size="md" className="mk-badge-blue">Car rental office management system</Badge>
                  <Badge variant="neutral" size="md" className="mk-badge-mint">Integrated with Tajeer</Badge>
                </div>
              </div>
              <div className="flex flex-col gap-2">
                <p className="mk-caption">Gradient section eyebrow — SectionHeading&apos;s badge prop (b2b page sections)</p>
                <span
                  className="mk-caption inline-flex rounded-pill px-4 py-1.5 font-bold text-mk-white w-fit"
                  style={{ background: "var(--gradient-brand-diagonal)" }}
                >
                  The Problem
                </span>
              </div>
            </Section>

            {/* ── Avatar ───────────────────────────────────────── */}
            <Section id="avatar" title="Avatar" meta="gradient initials · 3 sizes · stack group · status ring" usage={`import { Avatar } from "@/components/ui";

<Avatar name="Khaled Al-Ahmadi" size="md" />

// size: sm · md · lg — initials derived from name, gradient background`}>
              <div className="flex flex-wrap gap-10 items-start bg-mk-ink-50 rounded-lg p-6">
                {/* Sizes */}
                <div className="flex flex-col gap-3">
                  <p className="mk-caption">Sizes</p>
                  <div className="flex items-end gap-4">
                    {(["sm", "md", "lg"] as const).map((size) => (
                      <div key={size} className="flex flex-col items-center gap-2">
                        <Avatar name="Khaled Al-Ahmadi" size={size} />
                        <code className="font-mono mk-overline text-mk-fg-elevated">{size}</code>
                      </div>
                    ))}
                  </div>
                </div>
                {/* Stack group */}
                <div className="flex flex-col gap-3">
                  <p className="mk-caption">Stack group</p>
                  <div className="flex items-center">
                    {["Sara Al-Qahtani", "Fahad Al-Dosari", "Noura Al-Shammari", "Tariq Al-Mutairi"].map((name, i) => (
                      <div key={name} style={{ zIndex: 4 - i }}
                        className={`relative rounded-full ring-2 ring-mk-bg ${i === 0 ? "" : "-ms-2.5"}`}>
                        <Avatar name={name} size="md" />
                      </div>
                    ))}
                    <div className="w-9 h-9 rounded-full flex items-center justify-center mk-overline text-mk-ink-500 bg-mk-ink-100 ring-2 ring-mk-bg -ms-2.5">
                      +4
                    </div>
                  </div>
                </div>
                {/* Status rings */}
                <div className="flex flex-col gap-3">
                  <p className="mk-caption">Status ring</p>
                  <div className="flex items-end gap-4">
                    {[
                      { name: "Khaled Al-Ahmadi", ring: "var(--color-mk-mint-600)", label: "Online" },
                      { name: "Sara Al-Qahtani", ring: "var(--color-mk-warning)", label: "Away" },
                      { name: "Tariq Al-Mutairi", ring: "var(--color-mk-danger)", label: "Busy" },
                      { name: "Fahad Al-Dosari", ring: "var(--color-mk-ink-300)", label: "Offline" },
                    ].map(({ name, ring, label }) => (
                      <div key={name} className="flex flex-col items-center gap-2">
                        <div className="relative">
                          <Avatar name={name} size="md" />
                          <span className="absolute bottom-0 end-0 w-3 h-3 rounded-full border-2 border-mk-bg" style={{ background: ring }} />
                        </div>
                        <span className="font-mono mk-overline text-mk-fg-elevated">{label}</span>
                      </div>
                    ))}
                    <PieChart
                      size={190}
                      variant="rings"
                      gradientLargest
                      totalLabel="vehicles"
                      data={[
                        { label: "Available", value: 14, color: "var(--color-mk-mint-600)" },
                        { label: "Rented", value: 6, color: "var(--color-mk-blue-500)" },
                        { label: "Maintenance", value: 1, color: "var(--color-mk-violet-500)" },
                        { label: "Draft", value: 1, color: "var(--color-mk-navy)" },
                      ]}
                      ariaLabel="Fleet status"
                    />
                  </div>
                </div>
              </div>
            </Section>

            {/* ── View Toggle ──────────────────────────────────── */}
            <Section id="view-toggle" title="View Toggle" meta="Tabs variant=&quot;default&quot; · tone auto · light · dark" usage={`import { Tabs } from "@/components/ui";

// The real app never hand-writes .mk-view-toggle/.mk-view-btn directly —
// every grid/list/map switcher is Tabs variant="default", which is what
// those classes are for internally.

// tone="auto" (default) — follows the page theme
<Tabs
  variant="default"
  value={viewMode}
  onChange={setViewMode}
  items={[
    { value: "map", icon: <Map size={15} />, "aria-label": "Map view" },
    { value: "grid", icon: <LayoutGrid size={15} />, "aria-label": "Grid view" },
    { value: "list", icon: <ListIcon size={15} />, "aria-label": "List view" },
  ]}
/>

// tone="light" — forced, ignores ambient theme
<Tabs variant="default" tone="light" value={viewMode} onChange={setViewMode} items={...} />

// tone="dark" — forced, e.g. an overlay on a map
<Tabs variant="default" tone="dark" value={viewMode} onChange={setViewMode} items={...} />`}>
              <div className="flex flex-col gap-4 bg-mk-midnight rounded-lg p-6" data-theme="dark">
                <p className="mk-caption text-mk-ink-500">Default (boxed segmented) · tone=&quot;auto&quot; (follows the page theme)</p>
                <Tabs
                  variant="default"
                  value={viewMode}
                  onChange={setViewMode}
                  items={[
                    { value: "map", icon: <Map size={15} />, "aria-label": "Map view" },
                    { value: "grid", icon: <LayoutGrid size={15} />, "aria-label": "Grid view" },
                    { value: "list", icon: <ListIcon size={15} />, "aria-label": "List view" },
                  ]}
                />
              </div>

              <div className="flex gap-8 items-start flex-wrap bg-mk-ink-50 rounded-lg p-6">
                <div className="flex flex-col gap-3">
                  <p className="mk-caption">tone=&quot;light&quot; — forced, ignores ambient theme</p>
                  <Tabs
                    variant="default"
                    tone="light"
                    value={viewMode}
                    onChange={setViewMode}
                    items={[
                      { value: "map", icon: <Map size={15} />, "aria-label": "Map view" },
                      { value: "grid", icon: <LayoutGrid size={15} />, "aria-label": "Grid view" },
                      { value: "list", icon: <ListIcon size={15} />, "aria-label": "List view" },
                    ]}
                  />
                </div>
                <div className="flex flex-col gap-3">
                  <p className="mk-caption">tone=&quot;dark&quot; — forced, e.g. an overlay on a map</p>
                  <Tabs
                    variant="default"
                    tone="dark"
                    value={viewMode}
                    onChange={setViewMode}
                    items={[
                      { value: "map", icon: <Map size={15} />, "aria-label": "Map view" },
                      { value: "grid", icon: <LayoutGrid size={15} />, "aria-label": "Grid view" },
                      { value: "list", icon: <ListIcon size={15} />, "aria-label": "List view" },
                    ]}
                  />
                </div>
              </div>
            </Section>

            {/* ── List ─────────────────────────────────────────── */}
            <Section id="list" title="List" meta="mk-surface · border-mk-border divider · 2 variants">
              <div>
                <p className="mk-caption mb-3">Person list — avatar + metadata + trailing badge</p>
                <div className="mk-surface rounded-lg overflow-hidden">
                  {[
                    { name: "Khaled Al-Ahmadi", phone: "+966 50 447 1928", status: "verified" as const, bk: 4 },
                    { name: "Layla Al-Harbi", phone: "+966 55 881 2344", status: "pending" as const, bk: 2 },
                    { name: "Mohammed Al-Otaibi", phone: "+966 56 220 0112", status: "verified" as const, bk: 7 },
                    { name: "Fahad Al-Dosari", phone: "+966 50 339 0881", status: "new" as const, bk: 0 },
                  ].map((item, i, arr) => (
                    <div key={item.name}
                      className={`flex items-center gap-3 px-4 py-4 cursor-pointer transition-colors hover:bg-mk-ink-50 ${i < arr.length - 1 ? "border-b border-mk-border" : ""}`}
                    >
                      <Avatar name={item.name} size="md" />
                      <div className="flex-1 min-w-0">
                        <div className="mk-card-title text-mk-ink-900 truncate">{item.name}</div>
                        <div className="mk-caption text-mk-ink-400 mt-px">{item.phone}</div>
                      </div>
                      <Badge
                        variant={item.status === "verified" ? "success" : item.status === "pending" ? "warning" : "neutral"}
                      >
                        {item.status === "verified" ? "Verified" : item.status === "pending" ? "Pending" : "New"}
                      </Badge>
                      <span className="mk-label text-mk-ink-500 w-8 text-end">{item.bk > 0 ? item.bk : "—"}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <p className="mk-caption mb-3">Vehicle list — icon + label + status badge</p>
                <div className="mk-surface rounded-lg overflow-hidden">
                  {[
                    { name: "Toyota Camry 2024", plate: "ABC 1234", variant: "success" as const, label: "Available", tone: "bg-mk-success-100 text-mk-success-700" },
                    { name: "Nissan Patrol 2024", plate: "XYZ 5678", variant: "info" as const, label: "Rented", tone: "bg-mk-blue-50 text-mk-blue-700" },
                    { name: "Hyundai Elantra 2024", plate: "QRS 9012", variant: "warning" as const, label: "Maintenance", tone: "bg-mk-warning-100 text-mk-warning-700" },
                    { name: "Kia Sportage 2024", plate: "LMN 3456", variant: "danger" as const, label: "Overdue", tone: "bg-mk-danger-100 text-mk-danger-700" },
                  ].map((item, i, arr) => (
                    <div key={item.name}
                      className={`flex items-center gap-3 px-4 py-4 ${i < arr.length - 1 ? "border-b border-mk-border" : ""}`}
                    >
                      <div className={`w-9 h-9 rounded-md flex items-center justify-center shrink-0 ${item.tone}`}>
                        <Car size={16} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="mk-card-title text-mk-ink-900 truncate">{item.name}</div>
                        <div className="mk-overline font-mono text-mk-ink-400 mt-px">{item.plate}</div>
                      </div>
                      <Badge variant={item.variant}>{item.label}</Badge>
                    </div>
                  ))}
                </div>
              </div>
            </Section>

            {/* ── Data Table ───────────────────────────────────── */}
            <Section id="data-table" title="Data Table" meta="Table · Th · Td — sticky first column · responsive scroll · avatar rows · badge status">
              <div className="rounded-lg overflow-hidden mk-surface">
                <Table>
                  <thead>
                    <tr>
                      <Th>
                        <button className="flex items-center gap-1 text-start bg-transparent border-0 cursor-pointer p-0 uppercase mk-overline tracking-wider text-mk-blue-500">
                          Customer <ChevronDown size={11} />
                        </button>
                      </Th>
                      <Th>Phone</Th>
                      <Th>Vehicle</Th>
                      <Th>Period</Th>
                      <Th>Status</Th>
                      <Th className="text-end">Total</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {[
                      { name: "Khaled Al-Ahmadi", phone: "+966 50 447", car: "Camry 2024", period: "3 days", status: "active" as const, total: "SAR 1,080" },
                      { name: "Layla Al-Harbi", phone: "+966 55 881", car: "Sportage 2024", period: "5 days", status: "pending" as const, total: "SAR 2,100" },
                      { name: "Mohammed Al-Otaibi", phone: "+966 56 220", car: "Patrol 2024", period: "7 days", status: "completed" as const, total: "SAR 6,650" },
                      { name: "Sara Al-Qahtani", phone: "+966 59 775", car: "Elantra 2024", period: "2 days", status: "completed" as const, total: "SAR 420" },
                      { name: "Fahad Al-Dosari", phone: "+966 50 339", car: "MG ZS 2024", period: "4 days", status: "pending" as const, total: "SAR 720" },
                    ].map((row) => (
                      <Tr
                        key={row.name}
                        role="button"
                        tabIndex={0}
                        className="cursor-pointer transition-colors duration-[var(--duration-fast)] ease-[var(--ease-standard)] hover:bg-mk-ink-50"
                      >
                        <Td>
                          <div className="flex items-center gap-3 min-w-0">
                            <Avatar name={row.name} size="sm" />
                            <span className="mk-label text-mk-ink-900 truncate">{row.name}</span>
                          </div>
                        </Td>
                        <Td className="mk-label text-mk-ink-500">{row.phone}</Td>
                        <Td className="mk-label text-mk-ink-600">{row.car}</Td>
                        <Td className="mk-label text-mk-ink-500">{row.period}</Td>
                        <Td>
                          <Badge variant={row.status === "active" ? "info" : row.status === "completed" ? "success" : "warning"}>
                            {row.status === "active" ? "Active" : row.status === "completed" ? "Done" : "Pending"}
                          </Badge>
                        </Td>
                        <Td className="mk-label text-mk-blue-500 text-end">{row.total}</Td>
                      </Tr>
                    ))}
                  </tbody>
                </Table>
              </div>
            </Section>

            {/* ── Overflow Menu ────────────────────────────────── */}
            <Section id="overflow-menu" title="Overflow Menu" meta="3 trigger styles · auto-close on outside click">
              <OverflowMenuDemo />
            </Section>

            {/* ── Cards ────────────────────────────────────────── */}
            <Section id="cards" title="Cards" meta="18 px · sm shadow · −2 px lift on hover" usage={`import { Card, CardHeader, CardIcon, CardTitle, CardMeta, CardBody, CardFooter } from "@/components/ui";

<Card hover>
  <CardHeader>
    <CardIcon gradient="hero"><Map size={16} /></CardIcon>
    <div><CardTitle>Route 12</CardTitle><CardMeta>7 stops</CardMeta></div>
  </CardHeader>
  <CardBody>Composed for evening commuters.</CardBody>
  <CardFooter><Badge variant="success">Active</Badge></CardFooter>
</Card>

// CardIcon variant: gradient (default, uses "gradient" prop: hero · brand)
//                    outline · tonal · filled (use "color" prop: blue · mint · violet · warning · danger · neutral)
<CardIcon variant="tonal" color="blue"><Car size={16} /></CardIcon>`}>
              <div className="bg-mk-ink-50 rounded-lg p-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Card>
                    <CardHeader>
                      <CardIcon gradient="hero"><Map size={16} /></CardIcon>
                      <div><CardTitle>Route 12 · East loop</CardTitle><CardMeta>7 stops · 22 min</CardMeta></div>
                    </CardHeader>
                    <CardBody className="mt-3">Composed for evening commuters between the harbour district and the old quarter. Reliable on weekdays, busier after sunset.</CardBody>
                    <CardFooter className="mt-3">
                      <Badge variant="success">Active</Badge>
                      <span className="mk-body-sm text-mk-blue-500">View →</span>
                    </CardFooter>
                  </Card>
                  <Card>
                    <CardHeader>
                      <CardIcon gradient="brand"><LayoutDashboard size={16} /></CardIcon>
                      <div><CardTitle>Atlas · Operator hub</CardTitle><CardMeta>Updated 2 min ago</CardMeta></div>
                    </CardHeader>
                    <CardBody className="mt-3">Live status across all vehicles in the fleet. Filters by zone, status, and shift.</CardBody>
                    <CardFooter className="mt-3">
                      <Badge variant="success">12 online</Badge>
                      <span className="mk-body-sm text-mk-blue-500">Open →</span>
                    </CardFooter>
                  </Card>
                  <Card>
                    <CardHeader>
                      <CardIcon variant="tonal" color="blue"><Car size={16} /></CardIcon>
                      <div><CardTitle>Fleet overview</CardTitle><CardMeta>Updated just now</CardMeta></div>
                    </CardHeader>
                    <CardBody className="mt-3">24 vehicles available · 3 on maintenance · 1 overdue return</CardBody>
                    <CardFooter className="mt-3">
                      <Badge variant="warning">3 pending</Badge>
                      <span className="mk-body-sm text-mk-blue-500">Manage →</span>
                    </CardFooter>
                  </Card>
                  <Card>
                    <CardHeader>
                      <CardIcon variant="tonal" color="mint"><BarChart3 size={16} /></CardIcon>
                      <div><CardTitle>Revenue · May 2026</CardTitle><CardMeta>Compared to Apr 2026</CardMeta></div>
                    </CardHeader>
                    <CardBody className="mt-3">
                      <span className="mk-h2 text-mk-fg">SAR 84,200</span>
                      <span className="ml-3 text-mk-success mk-body-sm">+12.4%</span>
                    </CardBody>
                    <CardFooter className="mt-3">
                      <Badge variant="info">B2B + B2C</Badge>
                      <span className="mk-body-sm text-mk-blue-500">Details →</span>
                    </CardFooter>
                  </Card>
                </div>
              </div>
              <div className="flex flex-col gap-2">
                <p className="mk-caption">CardIcon variants — gradient (default) · outline · tonal · filled</p>
                <div className="flex flex-wrap gap-3 items-center bg-mk-ink-50 rounded-lg p-6">
                  <CardIcon gradient="hero"><Map size={16} /></CardIcon>
                  <CardIcon gradient="brand"><Car size={16} /></CardIcon>
                  <CardIcon variant="outline" color="blue"><Car size={16} /></CardIcon>
                  <CardIcon variant="tonal" color="violet"><BarChart3 size={16} /></CardIcon>
                  <CardIcon variant="filled" color="danger"><Car size={16} /></CardIcon>
                </div>
              </div>
            </Section>

            {/* ── Form Inputs ──────────────────────────────────── */}
            <Section id="form-inputs" title="Form Inputs" meta="12 px radius · focus ring blue/20" usage={`import { Input, Select, Toggle } from "@/components/ui";

<Input label="Email address" placeholder="you@example.com" helpText="…" />
<Select label="Vehicle type"><option>Sedan</option></Select>
<Toggle label="Notify when nearby" checked={notify} onChange={setNotify} />

// Input / Select support: helpText, error · size sm/md/lg on Select
// Search field (variant="search") options:
//   tray     — fills with the Tabs tray color, to sit beside Tabs (Select variant="search" tray matches)
//   compact  — 36px tall instead of 40px (matches Button sm)
//   bare     — no surface, no border, no focus ring: for a search inside an already-styled row (e.g. a table toolbar)
<Input variant="search" tray icon={<Search size={14} />} placeholder="Search…" />
// Select fitWidth — trigger sized to the longest option, so the width stays fixed as the selection changes
// (wrap in w-fit; no invisible check placeholder on unselected rows, so the panel is only as wide as its labels)
<div className="w-fit"><Select size="sm" fitWidth value={period} onChange={…}>…</Select></div>`}>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Input label="Email address" placeholder="you@example.com" helpText="We'll send a one-time code." type="email" />
                <Input label="Pickup point" defaultValue="Downtown · Bay 4" />
                <Input label="Promo code" defaultValue="EXPIRED2024" error="This code is no longer active." />
                <Select label="Vehicle type">
                  <option>Sedan</option><option>Van</option><option>SUV</option><option>Premium</option>
                </Select>
              </div>
              <div className="flex gap-6 items-center">
                <Toggle label="Notify when nearby" checked={notify} onChange={setNotify} />
                <Toggle label="Share live route" checked={share} onChange={setShare} />
              </div>
              <div className="flex flex-col gap-2 bg-mk-ink-50 rounded-lg p-6">
                <p className="mk-caption">Toggle sizes</p>
                <div className="flex flex-wrap items-center gap-6">
                  <Toggle size="sm" label="Small" checked={notify} onChange={setNotify} />
                  <Toggle size="md" label="Default" checked={share} onChange={setShare} />
                </div>
              </div>
              <div className="flex flex-col gap-1 bg-mk-ink-50 rounded-lg p-6">
                <p className="mk-caption">Dropdown (Select) sizes</p>
                <div className="flex flex-wrap items-end gap-4">
                  {(["sm", "md", "lg"] as const).map((size) => (
                    <div key={size} className="flex flex-col gap-2 w-44">
                      <Select size={size} aria-label={`Vehicle type — ${size}`}>
                        <option>Sedan</option><option>Van</option><option>SUV</option>
                      </Select>
                      <code className="font-mono mk-overline text-mk-fg-elevated">{size}</code>
                    </div>
                  ))}
                </div>
              </div>
              <div className="flex flex-col gap-3 bg-mk-ink-50 rounded-lg p-6">
                <p className="mk-caption">Search field — default · tray · compact · bare</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input variant="search" icon={<Search size={14} />} placeholder="default — card surface" />
                  <Input variant="search" tray icon={<Search size={14} />} placeholder="tray — beside Tabs" />
                  <Input variant="search" compact icon={<Search size={13} />} placeholder="compact — 36px, beside Button sm" />
                  <div className="rounded-lg bg-mk-ink-100 px-1"><Input variant="search" compact bare icon={<Search size={13} />} placeholder="bare — inside a styled row" /></div>
                </div>
              </div>
              <div className="flex flex-col gap-1 bg-mk-ink-50 rounded-lg p-6">
                <p className="mk-caption">Select fitWidth — fixed width on the longest option (change the selection: the right one never resizes)</p>
                <div className="flex flex-wrap items-end gap-6">
                  <div className="flex flex-col gap-2">
                    <div className="w-fit">
                      <Select size="sm" defaultValue="weekly" aria-label="Period — default">
                        <option value="weekly">7 days</option><option value="monthly">Monthly</option><option value="quarterly">Quarterly</option><option value="yearly">Yearly</option>
                      </Select>
                    </div>
                    <code className="font-mono mk-overline text-mk-fg-elevated">default · width follows the selection</code>
                  </div>
                  <div className="flex flex-col gap-2">
                    <div className="w-fit">
                      <Select size="sm" fitWidth defaultValue="weekly" aria-label="Period — fitWidth">
                        <option value="weekly">7 days</option><option value="monthly">Monthly</option><option value="quarterly">Quarterly</option><option value="yearly">Yearly</option>
                      </Select>
                    </div>
                    <code className="font-mono mk-overline text-mk-fg-elevated">fitWidth · fixed on &quot;Quarterly&quot;</code>
                  </div>
                </div>
              </div>
            </Section>

            {/* ── Checkbox & Radio ─────────────────────────────── */}
            <Section id="checkbox-radio" title="Checkbox & Radio" meta="18px control · focus-visible ring" usage={`import { Checkbox, Radio } from "@/components/ui";

<Checkbox label="I agree to the terms" checked={agree} onChange={setAgree} />
<Radio name="payment-method" label="Apple Pay" checked={payMethod === "apple"} onChange={() => setPayMethod("apple")} />

// Both accept an optional description for title + supporting text`}>
              <div className="flex flex-wrap gap-10 items-start bg-mk-ink-50 rounded-lg p-6">
                <div className="flex flex-col gap-3">
                  <p className="mk-caption">Checkbox</p>
                  <div className="flex flex-col gap-3">
                    <Checkbox label="I agree to the terms" checked={agree} onChange={setAgree} />
                    <Checkbox label="Remember this device" checked={remember} onChange={setRemember} />
                    <Checkbox label="Disabled — checked" checked disabled />
                    <Checkbox label="Disabled — unchecked" disabled />
                  </div>
                </div>
                <div className="flex flex-col gap-3">
                  <p className="mk-caption">Radio group</p>
                  <div className="flex flex-col gap-3">
                    {[
                      { value: "card", label: "Credit / Debit card" },
                      { value: "apple", label: "Apple Pay" },
                      { value: "cash", label: "Cash on pickup" },
                    ].map((opt) => (
                      <Radio
                        key={opt.value}
                        name="payment-method"
                        label={opt.label}
                        checked={payMethod === opt.value}
                        onChange={() => setPayMethod(opt.value)}
                      />
                    ))}
                  </div>
                </div>
              </div>
              <div className="flex flex-col gap-2 bg-mk-ink-50 rounded-lg p-6">
                <p className="mk-caption">With title + supporting text</p>
                <div className="flex flex-col gap-4 max-w-md">
                  <Checkbox
                    label="Unlimited mileage"
                    description="No daily km cap — drive as much as you need."
                    checked={agree}
                    onChange={setAgree}
                  />
                  <Radio
                    name="insurance-type"
                    label="Comprehensive insurance"
                    description="Full coverage, zero liability · +80 SAR"
                    checked={payMethod === "card"}
                    onChange={() => setPayMethod("card")}
                  />
                  <Radio
                    name="insurance-type"
                    label="Standard insurance"
                    description="Basic coverage · +35 SAR"
                    checked={payMethod !== "card"}
                    onChange={() => setPayMethod("standard")}
                  />
                </div>
              </div>
            </Section>

            {/* ── Checkbox Row ─────────────────────────────────── */}
            <Section id="checkbox-row" title="Checkbox Row" meta="p-3 · rounded-md · whole row ticks" usage={`import { CheckboxRow } from "@/components/ui";

<CheckboxRow
  label="Child seat"
  trailing="30 SAR / booking"
  checked={picked}
  onChange={setPicked}
/>

// variant: surface (default) · outline · muted
// description: supporting line · trailing: price / badge · disabled`}>
              <div className="grid grid-cols-1 gap-6 bg-mk-ink-50 rounded-lg p-6 md:grid-cols-3">
                <div className="flex flex-col gap-2">
                  <p className="mk-caption">surface</p>
                  <CheckboxRow label="Child seat" trailing="30 / booking" checked={agree} onChange={setAgree} />
                  <CheckboxRow label="GPS" trailing="20 / booking" checked={!agree} onChange={(v) => setAgree(!v)} />
                </div>
                <div className="flex flex-col gap-2">
                  <p className="mk-caption">outline</p>
                  <CheckboxRow variant="outline" label="Riyadh — Olaya" description="Tajeer ID 4412 · Olaya St" checked={agree} onChange={setAgree} />
                  <CheckboxRow variant="outline" label="Already added" checked disabled trailing={<Badge variant="neutral" size="sm">Added</Badge>} />
                </div>
                <div className="flex flex-col gap-2">
                  <p className="mk-caption">muted</p>
                  <CheckboxRow variant="muted" label="Extra driver" trailing="50 / booking" checked={agree} onChange={setAgree} />
                </div>
              </div>
            </Section>

            {/* ── Icon Button ──────────────────────────────────── */}
            <Section id="icon-button" title="Icon Button" meta="3 sizes · surface/ghost/active/outline variants" usage={`import { IconButton } from "@/components/ui";

<IconButton variant="surface" size="md" aria-label="Notifications"><Bell size={15} /></IconButton>

// variant: surface · ghost · active · outline   size: sm · md · lg`}>
              <div className="flex flex-wrap gap-8 items-start bg-mk-ink-50 rounded-lg p-6">
                <div className="flex flex-col gap-3">
                  <p className="mk-caption">Sizes</p>
                  <div className="flex items-end gap-3">
                    <IconButton size="sm" aria-label="Search"><Search size={13} /></IconButton>
                    <IconButton size="md" aria-label="Search"><Search size={15} /></IconButton>
                    <IconButton size="lg" aria-label="Search"><Search size={18} /></IconButton>
                  </div>
                </div>
                <div className="flex flex-col gap-3">
                  <p className="mk-caption">Variants</p>
                  <div className="flex items-center gap-3">
                    <IconButton variant="surface" aria-label="Notifications"><Bell size={15} /></IconButton>
                    <IconButton variant="ghost" aria-label="Close"><XIcon size={15} /></IconButton>
                    <IconButton variant="active" aria-label="Location"><MapPin size={15} /></IconButton>
                    <IconButton variant="outline" aria-label="Swap"><ArrowLeftRight size={15} /></IconButton>
                  </div>
                </div>
              </div>
            </Section>

            {/* ── Info Cell & Price Line ───────────────────────── */}
            <Section id="info-price" title="Info Cell & Price Line" meta="2-column info grid · borderless price breakdown · tokens only" usage={`import { InfoCell, PriceLine } from "@/components/ui";

// Info grid — label above value, two columns
<div className="grid grid-cols-2 gap-x-4 gap-y-4">
  <InfoCell label="Pickup" value="Today 14:00" />
  <InfoCell label="Return" value="Sun, 18:00" />
</div>

// Price breakdown — no borders; spacing from the parent's gap, one hairline between groups
<div className="flex flex-col gap-3">
  <PriceLine label="Daily rate" value="360 SAR" />
  <PriceLine tone="blue" label="Extension · 2 × 360" value="720 SAR" />
</div>`}>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="mk-surface rounded-lg p-4">
                  <p className="mk-caption mb-4">InfoCell — 2-column grid</p>
                  <div className="grid grid-cols-2 gap-x-4 gap-y-4">
                    <InfoCell label="Pickup" value="Today 14:00" />
                    <InfoCell label="Return" value="Sun, 18:00" />
                    <InfoCell label="Duration" value="4 days" />
                    <InfoCell label="Tier" value={<Badge variant="info">Gold</Badge>} />
                  </div>
                </div>
                <div className="mk-surface rounded-lg p-4">
                  <p className="mk-caption mb-4">PriceLine — grouped by one divider</p>
                  <div className="flex flex-col gap-3">
                    <PriceLine label="Daily rate" value="360 SAR" />
                    <PriceLine label="Duration" value="4 days" />
                    <PriceLine tone="blue" label="Extension · 2 × 360" value="720 SAR" />
                  </div>
                  <div className="flex flex-col gap-3 mt-4 pt-4 border-t border-mk-ink-100">
                    <PriceLine label="Net before VAT" value="2,160 SAR" />
                    <PriceLine label="VAT 15%" value="324 SAR" />
                  </div>
                </div>
              </div>
            </Section>

            {/* ── Contract Place ───────────────────────────────── */}
            <Section id="contract-place" title="Contract Place" meta="branch · delivered to customer · agent pickup" usage={`import { PlaceBadge, LocationValue, bookingPlaces } from "@/components/shared/ContractPlace";

// A booking carries pickupPlace ("branch" | "delivery") and returnPlace ("branch" | "agent")
const { pickup, return: ret } = bookingPlaces(booking, ar);

<PlaceBadge place={pickup} ar={ar} />            // type chip — dense rows (lists, headers)
<LocationValue place={ret} ar={ar} />            // place name + chip — detail grids / InfoCell`}>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="mk-surface rounded-lg p-4">
                  <p className="mk-caption mb-4">PlaceBadge — 3 kinds</p>
                  <div className="flex flex-wrap gap-2">
                    <PlaceBadge place={{ kind: "branch", name: "Riyadh — Olaya" }} ar={false} />
                    <PlaceBadge place={{ kind: "delivery", name: "Customer's location" }} ar={false} />
                    <PlaceBadge place={{ kind: "agent", name: "Customer's location" }} ar={false} />
                  </div>
                  <div className="flex flex-wrap gap-2 mt-3" dir="rtl">
                    <PlaceBadge place={{ kind: "branch", name: "الرياض — العليا" }} ar />
                    <PlaceBadge place={{ kind: "delivery", name: "موقع العميل" }} ar />
                    <PlaceBadge place={{ kind: "agent", name: "موقع العميل" }} ar />
                  </div>
                </div>
                <div className="mk-surface rounded-lg p-4">
                  <p className="mk-caption mb-4">LocationValue inside an InfoCell grid</p>
                  <div className="grid grid-cols-2 gap-x-4 gap-y-4">
                    <InfoCell label="Pickup" value={
                      <div className="flex flex-col items-start gap-2">
                        <span>Today 14:00</span>
                        <LocationValue place={{ kind: "delivery", name: "Customer's location" }} ar={false} />
                      </div>
                    } />
                    <InfoCell label="Return" value={
                      <div className="flex flex-col items-start gap-2">
                        <span>Sun, 18:00</span>
                        <LocationValue place={{ kind: "branch", name: "Riyadh — Olaya" }} ar={false} />
                      </div>
                    } />
                  </div>
                </div>
              </div>
            </Section>

            {/* ── Tabs ─────────────────────────────────────────── */}
            <Section id="tabs" title="Tabs" meta="default (boxed segmented) · outline · tonal · filled · tone" usage={`import { Tabs } from "@/components/ui";

<Tabs
  value={activeTab}
  onChange={setActiveTab}
  items={[{ value: "all", label: "All", count: 5 }, { value: "active", label: "Active" }]}
/>

// variant: default · outline · tonal · filled   tone: auto · light · dark`}>
              <div className="flex flex-col gap-4 bg-mk-ink-50 rounded-lg p-6">
                <p className="mk-caption">Default — boxed segmented, with count</p>
                <Tabs
                  value={activeTab}
                  onChange={setActiveTab}
                  items={[
                    { value: "all", label: "All", count: 5 },
                    { value: "active", label: "Active", count: 2 },
                    { value: "pending", label: "Pending", count: 3 },
                    { value: "late", label: "Late" },
                  ]}
                />
              </div>

              <div className="flex flex-col gap-4 bg-mk-ink-50 rounded-lg p-6">
                <p className="mk-caption">Outline — with count</p>
                <Tabs
                  variant="outline"
                  value={activeTab}
                  onChange={setActiveTab}
                  items={[
                    { value: "all", label: "All", count: 5 },
                    { value: "active", label: "Active", count: 2 },
                    { value: "pending", label: "Pending", count: 3 },
                    { value: "late", label: "Late" },
                  ]}
                />
              </div>

              <div className="flex flex-col gap-4 bg-mk-ink-50 rounded-lg p-6">
                <p className="mk-caption">Tonal — with count</p>
                <Tabs
                  variant="tonal"
                  value={activeTab}
                  onChange={setActiveTab}
                  items={[
                    { value: "all", label: "All", count: 5 },
                    { value: "active", label: "Active", count: 2 },
                    { value: "pending", label: "Pending", count: 3 },
                    { value: "late", label: "Late" },
                  ]}
                />
              </div>

              <div className="flex flex-col gap-4 bg-mk-ink-50 rounded-lg p-6">
                <p className="mk-caption">Filled — with count</p>
                <Tabs
                  variant="filled"
                  value={activeTab}
                  onChange={setActiveTab}
                  items={[
                    { value: "all", label: "All", count: 5 },
                    { value: "active", label: "Active", count: 2 },
                    { value: "pending", label: "Pending", count: 3 },
                    { value: "late", label: "Late" },
                  ]}
                />
              </div>

              <div className="flex gap-8 items-start flex-wrap bg-mk-midnight rounded-lg p-6">
                <div className="flex flex-col gap-3">
                  <p className="mk-caption text-mk-ink-500">Outline tone=&quot;dark&quot; — forced, ignores ambient theme</p>
                  <Tabs
                    variant="outline"
                    tone="dark"
                    value={activeTab}
                    onChange={setActiveTab}
                    items={[
                      { value: "all", label: "All", count: 5 },
                      { value: "pending", label: "Pending", count: 3 },
                      { value: "active", label: "Active", count: 2 },
                    ]}
                  />
                </div>
              </div>
            </Section>

            {/* ── Modal & Drawer ───────────────────────────────── */}
            <Section id="modal-drawer" title="Modal & Drawer" meta="full-screen overlay · slide-in panel" usage={`import { Modal, Drawer, DrawerHeader, DrawerFooter, useToast } from "@/components/ui";

<Modal open={open} onClose={() => setOpen(false)} title="Fleet map">…</Modal>

// Centered dialog: variant="centered" + size (sm … 6xl); headerActions sit before the close button;
// the title is a ReactNode — an icon chip + text is the standard header.
<Modal open={open} onClose={close} variant="centered" size="lg"
  title={<span className="flex items-center gap-3"><CardIcon variant="tonal" color="blue"><UserCheck size={16} /></CardIcon>Authorized driver</span>} flush>
  {/* Table-style picker: no body padding, the search + action row IS the table's header row */}
  <PersonPickerTable flush ar={ar} rows={rows} toolbar={<>
    <div className="flex-1 min-w-0"><Input variant="search" compact bare icon={<Search size={13} />} placeholder="Search…" /></div>
    <Button variant="outline" size="sm"><UserPlus size={14} />New authorized driver</Button>
  </>} />
</Modal>

<Drawer open={open} onClose={() => setOpen(false)}>
  <DrawerHeader title="Add new client" onClose={() => setOpen(false)} />
  <DrawerFooter><Button variant="primary">Save</Button></DrawerFooter>
</Drawer>

const { showToast } = useToast();
showToast("Saved successfully"); // default — neutral midnight pill

// variant: filled (default) · outline · tonal — paired with a kind
showToast("Booking confirmed", { variant: "filled", kind: "success" });
showToast("Could not reach the server", { variant: "outline", kind: "danger" });
showToast("Payment is pending review", { variant: "tonal", kind: "warning" });`}>
              <div className="flex gap-3 flex-wrap">
                <Button variant="outline" onClick={() => setModalOpen(true)}>Open modal</Button>
                <Button variant="outline" onClick={() => setPickerOpen(true)}>Open person picker</Button>
                <Button variant="outline" onClick={() => setDrawerOpen(true)}>Open drawer</Button>
                <Button variant="outline" onClick={() => showToast("This is a toast notification")}>Show toast</Button>
              </div>

              <div className="flex flex-col gap-2">
                <p className="mk-caption">Toast variant · kind — filled (default) · outline · tonal</p>
                <div className="flex gap-3 flex-wrap">
                  <Button variant="outline" onClick={() => showToast("Booking confirmed", { variant: "filled", kind: "success" })}>Filled · success</Button>
                  <Button variant="outline" onClick={() => showToast("Could not reach the server", { variant: "outline", kind: "danger" })}>Outline · danger</Button>
                  <Button variant="outline" onClick={() => showToast("Payment is pending review", { variant: "tonal", kind: "warning" })}>Tonal · warning</Button>
                </div>
              </div>
              <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Fleet map">
                <div className="h-full flex items-center justify-center text-mk-fg-elevated mk-body-sm">
                  Modal body content goes here.
                </div>
              </Modal>
              <Modal
                open={pickerOpen}
                onClose={() => setPickerOpen(false)}
                variant="centered"
                size="lg"
                title={<span className="flex items-center gap-3"><CardIcon variant="tonal" color="blue"><Users size={16} /></CardIcon>Authorized driver</span>} flush>
                <PersonPickerTable
                  flush
                  ar={false}
                  toolbar={
                    <>
                      <div className="flex-1 min-w-0">
                        <Input variant="search" compact bare icon={<Search size={13} />} placeholder="Search customer by phone, ID, or name…" value={pickerQuery} onChange={(e) => setPickerQuery(e.target.value)} />
                      </div>
                      <Button variant="outline" size="sm" className="shrink-0"><Plus size={14} />New authorized driver</Button>
                    </>
                  }
                  rows={[
                    { key: 1, name: "Layla Al-Harbi", idLine: "Saudi ID · 2033889917", phone: "+966 55 904 3381", onPick: () => setPickerOpen(false) },
                    { key: 2, name: "Mohammed Al-Otaibi", idLine: "Saudi ID · 1088334441", phone: "+966 50 419 2256", onPick: () => setPickerOpen(false) },
                    { key: 3, name: "Fahad Al-Dosari", idLine: "Iqama · 1099112233", phone: "+966 50 339 0839", onPick: () => setPickerOpen(false) },
                  ].filter((r) => !pickerQuery.trim() || (r.name + r.idLine + r.phone).toLowerCase().includes(pickerQuery.trim().toLowerCase()))}
                />
              </Modal>
              <Drawer open={drawerOpen} onClose={() => setDrawerOpen(false)}>
                <div className="flex flex-col justify-between h-full w-full">
                  <div>
                    <DrawerHeader title="Add new client" sub="Register a walk-in customer" onClose={() => setDrawerOpen(false)} />
                    <div className="flex flex-col gap-4">
                      <Input label="Full name" placeholder="e.g. Ahmed Al-Mutairi" />
                      <Input label="Phone number" placeholder="+966 50 123 4567" />
                    </div>
                  </div>
                  <DrawerFooter>
                    <Button variant="outline" onClick={() => setDrawerOpen(false)}>Cancel</Button>
                    <Button variant="primary" className="flex-1">Save</Button>
                  </DrawerFooter>
                </div>
              </Drawer>
            </Section>

            {/* ── Riyal Symbol, Date Picker & Hijri Date Picker ── */}
            <Section id="riyal-hijri" title="Date Pickers" meta="Gregorian + Hijri + date-time · date range" usage={`import { DatePicker, DateTimePicker, HijriDatePicker, DateRangePicker } from "@/components/ui";

<DatePicker value={gregDate} onChange={setGregDate} ar={false} />
<DateTimePicker value={dateTime} onChange={setDateTime} ar={false} />
<HijriDatePicker value={hijriDate} onChange={setHijriDate} ar={false} />

// Date range — the exact same trigger + dual-month calendar used on the
// Bookings screen's toolbar. First click sets the start, second click
// sets the end; the days between are highlighted across both months.
<DateRangePicker ar={false} from={rangeFrom} to={rangeTo} onChange={(f, t) => { setRangeFrom(f); setRangeTo(t); }} />`}>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 bg-mk-ink-50 rounded-lg p-6">
                <div className="flex flex-col gap-3">
                  <p className="mk-caption">Date picker (Gregorian)</p>
                  <DatePicker value={gregDate} onChange={setGregDate} ar={false} />
                </div>
                <div className="flex flex-col gap-3">
                  <p className="mk-caption">Date &amp; time picker</p>
                  <DateTimePicker value={dateTime} onChange={setDateTime} ar={false} />
                </div>
                <div className="flex flex-col gap-3">
                  <p className="mk-caption">Hijri date picker</p>
                  <HijriDatePicker value={hijriDate} onChange={setHijriDate} ar={false} />
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <p className="mk-caption">Date range — same trigger + dual-month calendar as the Bookings screen toolbar</p>
                {/* flex, not a plain block div: the picker's own root wrapper
                    has no width of its own, so it stretches to fill a block
                    parent — and useDropdownPlacement sizes the calendar
                    panel's min-width off that same wrapper, blowing the
                    whole panel up to the section's full width. A flex
                    container keeps it — like its real flex-toolbar home on
                    the Bookings screen — sized to its own content. */}
                <div className="flex bg-mk-ink-50 rounded-lg p-6">
                  <DateRangePicker ar={false} from={rangeFrom} to={rangeTo} onChange={(f, t) => { setRangeFrom(f); setRangeTo(t); }} />
                </div>
              </div>
            </Section>

            {/* ── KPI Cards ────────────────────────────────────────── */}
            <Section id="kpi-card" title="KPI Card" meta="No border · --shadow-card (none in dark) · 5 kinds · md / sm · trend · progress · delta" usage={`import { KpiCard } from "@/components/ui";

<KpiCard icon={Car} label="Active vehicles" value="24" kind="default" delta={{ dir: "up", value: "+2" }} sub="vs last week" trend={[18, 20, 19, 22, 24]} />

// KPI metrics keep their flat kind colors (color carries the meaning). The brand gradient is for charts:
// <AreaChart gradient /> · <Spark gradient /> · bars with .mk-gradient-bar.
// Final look: white elevated surface, no border, var(--shadow-card) (none in dark);
// hover lifts −2px with --shadow-card-lift. Dark mode: flat, no shadows.
// Same treatment on dashboard panels via className="mk-panel".
// kind: default · mint · violet · warn · alert
// trend={[…]} → mini line · progress={0–100} → fill bar
// size="sm" + no icon → compact count tile (customers / drivers / branches)`}>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <KpiCard icon={Car} label="Active vehicles" value="24" kind="default" delta={{ dir: "up", value: "+2" }} sub="vs last week" />
                <KpiCard icon={CalendarDays} label="Today's bookings" value="37" kind="mint" delta={{ dir: "up", value: "+5" }} sub="vs yesterday" />
                <KpiCard icon={Banknote} label="Revenue (MTD)" value="SAR 84K" kind="violet" delta={{ dir: "up", value: "+12.4%" }} sub="vs Apr 2026" trend={[52, 61, 58, 70, 76, 84]} />
                <KpiCard icon={Clock} label="Overdue returns" value="3" kind="alert" delta={{ dir: "down", value: "−1" }} sub="improving" />
              </div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <KpiCard icon={Car} label="Fleet utilisation" value="78%" kind="warn" sub="24 of 31 active" progress={78} />
                <KpiCard icon={AlertTriangle} label="Maintenance due" value="5" kind="alert" />
                <KpiCard icon={Banknote} label="Pending payouts" value="SAR 12K" kind="default" delta={{ dir: "down", value: "−3.1%" }} />
                <KpiCard icon={CalendarDays} label="New sign-ups" value="18" kind="mint" delta={{ dir: "up", value: "+6" }} sub="this week" />
              </div>
              <div className="rounded-lg p-4 mk-panel">
                <p className="mk-caption">Panel (.mk-panel) — same borderless surface + soft shadow, used for dashboard containers</p>
              </div>
            </Section>

            {/* ── Spark ────────────────────────────────────────────── */}
            <Section id="spark" title="Spark" meta="inline SVG sparkline · fill + stroke · any colour" usage={`import { Spark } from "@/components/ui";

<Spark data={[12, 18, 14, 22, 19, 28]} color="var(--color-mk-blue-500)" fill />`}>
              <div className="flex flex-wrap gap-4">
                {([
                  { label: "Revenue", data: [12, 18, 14, 22, 19, 28, 25, 32, 30, 38], color: "var(--color-mk-blue-500)" },
                  { label: "Bookings", data: [5, 8, 6, 10, 9, 13, 11, 15, 14, 18], color: "var(--color-mk-mint-600)" },
                  { label: "Overdue", data: [3, 4, 2, 5, 3, 6, 4, 3, 5, 2], color: "var(--color-mk-danger)" },
                  { label: "Utilisation", data: [60, 65, 70, 68, 72, 75, 74, 78, 80, 78], color: "var(--color-mk-violet-500)" },
                ] as { label: string; data: number[]; color: string }[]).map(({ label, data, color }) => (
                  <div key={label} className="flex-1 min-w-44 mk-surface rounded-lg p-4 flex flex-col gap-2">
                    <span className="mk-overline uppercase tracking-wider text-mk-ink-400">{label}</span>
                    <Spark data={data} color={color} />
                    <div className="flex justify-between mk-overline font-mono text-mk-ink-400">
                      <span>{Math.min(...data)}</span>
                      <span>{Math.max(...data)}</span>
                    </div>
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap gap-4">
                <div className="flex-1 min-w-44 mk-surface rounded-lg p-4 flex flex-col gap-2">
                  <span className="mk-overline uppercase tracking-wider text-mk-ink-400">No fill</span>
                  <Spark data={[5, 9, 6, 12, 8, 15, 11, 18, 14, 20]} fill={false} color="var(--color-mk-blue-500)" />
                </div>
                <div className="flex-1 min-w-44 mk-surface rounded-lg p-4 flex flex-col gap-2">
                  <span className="mk-overline uppercase tracking-wider text-mk-ink-400">Flat line</span>
                  <Spark data={[10, 10, 10, 10, 10, 10, 10, 10, 10, 10]} color="var(--color-mk-ink-300)" />
                </div>
              </div>
            </Section>

            {/* ── Charts ───────────────────────────────────────────── */}
            <Section id="charts" title="Charts" meta="AreaChart · BarStrip · RadarChart · PieChart · one shared tooltip · brand gradient for charts only" usage={`import { AreaChart, BarStrip, RadarChart, PieChart } from "@/components/ui";

<AreaChart data={[{ label: "Mon", value: 18000 }, …]} gradient height={160} formatValue={(v) => v + " SAR"} />

<BarStrip
  variant="spaced" data={values} maxValue={60} heightClass="h-40" barWidthClass="w-1.5 sm:w-3 lg:w-4"
  barClass="bg-mk-ink-200"                // resting bars stay neutral
  activeBarClass="mk-gradient-bar-flow"   // hover / peak: the brand gradient, flowing — fades in (opacity transition)
  labelFor={(i) => dates[i]}              // optional caption above the value in the tooltip
  formatValue={(v) => v + "K SAR"}
/>

// Spider (radar) chart — compare a few categories at once (3+ axes); the shape grows out from the center.
// Use it for "how is this set distributed" (e.g. fleet status), not for trends over time.
<RadarChart data={[{ label: "Available", value: 14 }, { label: "Rented", value: 6 }, …]} max={16} gradient size={190} />

// Pie / donut — how a whole splits across categories (use inner={0.72} + totalLabel for a donut).
// Hover a slice: it lifts, the others dim, a tooltip shows value + share. Sync a legend via activeIndex / onActiveChange.
// gradientLargest fills the biggest slice with the brand gradient; the rest use flat brand palette colors.
// variant="rings" — concentric activity rings, one per category (arc length = its share of the whole).
<PieChart data={[{ label: "Available", value: 14, color: "var(--color-mk-mint-600)" }, …]} size={190} activeIndex={i} onActiveChange={setI} />

// Tooltip (both charts): .mk-panel surface + .mk-shadow-menu, overline label over the value, fade-up in.
// BarStrip's sits 8px above the hovered bar's own top. gradient = --gradient-brand (mint → blue); KPI metrics stay flat.`}>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="mk-surface rounded-lg p-4">
                  <p className="mk-caption mb-4">AreaChart · gradient — hover for the tooltip</p>
                  <AreaChart
                    data={[
                      { label: "Mon", value: 18000 }, { label: "Tue", value: 22000 }, { label: "Wed", value: 19000 },
                      { label: "Thu", value: 28000 }, { label: "Fri", value: 25000 }, { label: "Sat", value: 31000 }, { label: "Sun", value: 33000 },
                    ]}
                    color="var(--color-mk-blue-500)"
                    gradient
                    height={140}
                    formatValue={(v) => `${v.toLocaleString("en-US")} SAR`}
                    ariaLabel="Revenue over the last 7 days"
                  />
                </div>
                <div className="mk-surface rounded-lg p-4">
                  <p className="mk-caption mb-4">BarStrip · neutral bars, gradient on hover — same tooltip</p>
                  <BarStrip
                    variant="spaced"
                    data={[18, 22, 19, 28, 25, 31, 33, 29, 32, 38, 30, 35, 42, 40, 28, 33, 36, 44]}
                    maxValue={60}
                    heightClass="h-36"
                    barClass="bg-mk-ink-200"
                    activeBarClass="mk-gradient-bar-flow"
                    barWidthClass="w-1.5 sm:w-3 lg:w-4"
                    labelFor={(i) => `Day ${i + 1}`}
                    formatValue={(v) => `${Math.round(v)}K SAR`}
                  />
                </div>
                <div className="mk-surface rounded-lg p-4 md:col-span-2">
                  <p className="mk-caption mb-2">RadarChart (spider) · gradient — categories compared on one shape</p>
                  <RadarChart
                    data={[
                      { label: "Available", value: 14, color: "var(--color-mk-mint-600)" },
                      { label: "Rented", value: 6, color: "var(--color-mk-blue-500)" },
                      { label: "Maintenance", value: 1, color: "var(--color-mk-violet-500)" },
                      { label: "Draft", value: 1, color: "var(--color-mk-ink-400)" },
                    ]}
                    max={16}
                    gradient
                    size={200}
                    ariaLabel="Fleet status"
                  />
                </div>
                <div className="mk-surface rounded-lg p-4 md:col-span-2">
                  <p className="mk-caption mb-2">PieChart · pie and donut — hover a slice</p>
                  <div className="flex flex-wrap items-center justify-center gap-10">
                    {[0, 0.72].map((inner) => (
                      <PieChart
                        key={inner}
                        size={170}
                        inner={inner}
                        totalLabel={inner ? "vehicles" : undefined}
                        gradientLargest
                        data={[
                          { label: "Available", value: 14, color: "var(--color-mk-mint-600)" },
                          { label: "Rented", value: 6, color: "var(--color-mk-blue-500)" },
                          { label: "Maintenance", value: 1, color: "var(--color-mk-violet-500)" },
                          { label: "Draft", value: 1, color: "var(--color-mk-ink-400)" },
                        ]}
                        ariaLabel="Fleet status"
                      />
                    ))}
                  </div>
                </div>
              </div>
            </Section>

            {/* ── Alert Banner ─────────────────────────────────────── */}
            <Section id="alert-banner" title="Alert Banner" meta="kind: danger · warning · success · info   variant: outline · tonal · filled" usage={`import { AlertBanner } from "@/components/ui";

<AlertBanner
  kind="danger"
  title="3 vehicles overdue — action required"
  sub="Toyota Camry ABC-1234 is 4 h 20 min past return time."
  action={<Button size="sm" variant="danger">View overdue</Button>}
/>

// kind: danger · warning · success · info
// variant: outline (default) · tonal · filled`}>
              <div className="flex flex-col gap-1">
                <p className="mk-caption">Outline (default) — plain card, only icon + border carry the tone</p>
                <div className="flex flex-col gap-0">
                  <AlertBanner
                    kind="danger"
                    title="3 vehicles overdue — action required"
                    sub="Toyota Camry ABC-1234 is 4 h 20 min past return time. Penalty accruing."
                    action={<Button size="sm" variant="danger">View overdue</Button>}
                  />
                  <AlertBanner
                    kind="warning"
                    title="Maintenance due for 2 vehicles this week"
                    sub="Nissan Patrol XYZ-5678 · Kia Sportage LMN-3456 — schedule before next rental."
                    action={<Button size="sm" variant="outline">Schedule</Button>}
                  />
                  <AlertBanner
                    kind="success"
                    title="KYC verified — Khaled Al-Ahmadi is cleared to rent"
                    action={<Button size="sm" variant="ghost">Dismiss</Button>}
                  />
                </div>
              </div>
              <div className="flex flex-col gap-1">
                <p className="mk-caption">Tonal — the whole card takes a soft tint of the kind color</p>
                <div className="flex flex-col gap-0">
                  <AlertBanner
                    variant="tonal"
                    kind="danger"
                    title="3 vehicles overdue — action required"
                    sub="Toyota Camry ABC-1234 is 4 h 20 min past return time. Penalty accruing."
                    action={<Button size="sm" variant="danger">View overdue</Button>}
                  />
                  <AlertBanner
                    variant="tonal"
                    kind="warning"
                    title="Maintenance due for 2 vehicles this week"
                    sub="Nissan Patrol XYZ-5678 · Kia Sportage LMN-3456 — schedule before next rental."
                    action={<Button size="sm" variant="outline">Schedule</Button>}
                  />
                  <AlertBanner
                    variant="tonal"
                    kind="success"
                    title="KYC verified — Khaled Al-Ahmadi is cleared to rent"
                    action={<Button size="sm" variant="ghost">Dismiss</Button>}
                  />
                </div>
              </div>
              <div className="flex flex-col gap-1">
                <p className="mk-caption">Filled — solid fill, reserved for banners that must read as unmissable</p>
                <div className="flex flex-col gap-0">
                  <AlertBanner
                    variant="filled"
                    kind="danger"
                    title="3 vehicles overdue — action required"
                    sub="Toyota Camry ABC-1234 is 4 h 20 min past return time. Penalty accruing."
                    action={<Button size="sm" variant="outline" className="!bg-transparent !border-white/40 !text-white hover:!bg-white/15">View overdue</Button>}
                  />
                  <AlertBanner
                    variant="filled"
                    kind="warning"
                    title="Maintenance due for 2 vehicles this week"
                    sub="Nissan Patrol XYZ-5678 · Kia Sportage LMN-3456 — schedule before next rental."
                    action={<Button size="sm" variant="outline" className="!bg-transparent !border-white/40 !text-white hover:!bg-white/15">Schedule</Button>}
                  />
                  <AlertBanner
                    variant="filled"
                    kind="success"
                    title="KYC verified — Khaled Al-Ahmadi is cleared to rent"
                    action={<Button size="sm" variant="outline" className="!bg-transparent !border-white/40 !text-white hover:!bg-white/15">Dismiss</Button>}
                  />
                </div>
              </div>
            </Section>

            {/* ── Toast ────────────────────────────────────────────── */}
            <Section id="toast" title="Toast" meta="kind: success · danger · warning · info   variant: outline · tonal · filled" usage={`import { useToast } from "@/components/ui";

const { showToast } = useToast();
showToast("Saved successfully"); // default — neutral midnight pill
showToast("Booking confirmed", { variant: "filled", kind: "success" });
showToast("Could not reach the server", { variant: "outline", kind: "danger" });
showToast("Payment is pending review", { variant: "tonal", kind: "warning" });

// kind: success · danger · warning · info
// variant: filled (default) · outline · tonal`}>
              <div className="flex flex-col gap-1">
                <p className="mk-caption">Outline — white pill, only border + text carry the tone</p>
                <div className="flex flex-wrap gap-3">
                  {([
                    { kind: "danger" as const, Icon: XCircle, surface: "bg-white border border-mk-danger/40 text-mk-danger-700", iconText: "text-mk-danger", message: "Could not reach the server" },
                    { kind: "warning" as const, Icon: AlertTriangle, surface: "bg-white border border-mk-warning/40 text-mk-warning-700", iconText: "text-mk-warning", message: "Payment is pending review" },
                    { kind: "success" as const, Icon: CheckCircle, surface: "bg-white border border-mk-success/40 text-mk-success-700", iconText: "text-mk-success", message: "Booking confirmed" },
                    { kind: "info" as const, Icon: Info, surface: "bg-white border border-mk-blue-500/40 text-mk-blue-700", iconText: "text-mk-blue-500", message: "Contract sent to Tajeer" },
                  ]).map(({ kind, Icon, surface, iconText, message }) => (
                    <div key={kind} className={`flex items-center gap-2 px-4 py-3 rounded-pill mk-body-sm shadow-lg ${surface}`}>
                      <Icon size={16} className={`shrink-0 ${iconText}`} />
                      {message}
                    </div>
                  ))}
                </div>
              </div>
              <div className="flex flex-col gap-1">
                <p className="mk-caption">Tonal — soft tint of the kind color</p>
                <div className="flex flex-wrap gap-3">
                  {([
                    { kind: "danger" as const, Icon: XCircle, bg: "bg-mk-danger-100 text-mk-danger-700", iconText: "text-mk-danger", message: "Could not reach the server" },
                    { kind: "warning" as const, Icon: AlertTriangle, bg: "bg-mk-warning-100 text-mk-warning-700", iconText: "text-mk-warning", message: "Payment is pending review" },
                    { kind: "success" as const, Icon: CheckCircle, bg: "bg-mk-success-100 text-mk-success-700", iconText: "text-mk-success", message: "Booking confirmed" },
                    { kind: "info" as const, Icon: Info, bg: "bg-mk-blue-50 text-mk-blue-700", iconText: "text-mk-blue-500", message: "Contract sent to Tajeer" },
                  ]).map(({ kind, Icon, bg, iconText, message }) => (
                    <div key={kind} className={`flex items-center gap-2 px-4 py-3 rounded-pill mk-body-sm shadow-lg ${bg}`}>
                      <Icon size={16} className={`shrink-0 ${iconText}`} />
                      {message}
                    </div>
                  ))}
                </div>
              </div>
              <div className="flex flex-col gap-1">
                <p className="mk-caption">Filled (default) — solid kind-color fill, white text/icon</p>
                <div className="flex flex-wrap gap-3">
                  {([
                    { kind: "danger" as const, Icon: XCircle, bg: "bg-mk-danger", message: "Could not reach the server" },
                    { kind: "warning" as const, Icon: AlertTriangle, bg: "bg-mk-warning", message: "Payment is pending review" },
                    { kind: "success" as const, Icon: CheckCircle, bg: "bg-mk-success", message: "Booking confirmed" },
                    { kind: "info" as const, Icon: Info, bg: "bg-mk-blue-500", message: "Contract sent to Tajeer" },
                  ]).map(({ kind, Icon, bg, message }) => (
                    <div key={kind} className={`flex items-center gap-2 px-4 py-3 rounded-pill mk-body-sm shadow-lg text-white ${bg}`}>
                      <Icon size={16} className="shrink-0 text-white" />
                      {message}
                    </div>
                  ))}
                </div>
              </div>
            </Section>

            {/* ── Success card ────────────────────────────────────── */}
            <Section id="success-card" title="Success Card" meta="SuccessCard · SuccessDialog · tone: mint · blue · violet — the one confirmation moment" usage={`import { SuccessCard, SuccessDialog } from "@/components/ui";

// The confirmation after something was done (contract issued, handover / return confirmed, vehicle added, payment received).
// Always the same mark: a soft badge with a THIN check (1.25 stroke) that draws itself, two rings widening out of it, eight thin
// ticks shooting outward in the tone colour, then — once the check has drawn (~650ms) — a confetti BURST exploding out of the icon,
// then the content rising in order. The confetti belongs to the card / dialog it appears on: it is clipped to it and never rains over
// the page. Always on, no prop; every SuccessCard / SuccessDialog in the system behaves this way.
// Click the badge to replay. prefers-reduced-motion drops the rings, ticks and confetti.
<SuccessCard
  tone="mint"
  title="Handover confirmed!"
  subtitle="MK-3041"
  description="The vehicle condition was recorded."
  details={[{ label: "Customer", value: "Khaled Al-Ahmadi" }]}
  actions={<Button>Back to handovers</Button>}
/>

// In a small centred dialog (close button in the corner, Esc / backdrop closes):
<SuccessDialog open={open} onClose={close} title="Vehicle added" />

// Do not draw your own tick or pass icon= for a success state — icon exists for non-success marks only.`}>
              <div className="flex flex-col items-start gap-4">
                <SuccessDemo />
              </div>
            </Section>

            {/* ── Scrollbar ───────────────────────────────────────── */}
            <Section id="scrollbar" title="Scrollbar" meta="ScrollArea · PageScrollbar · thin draggable thumb drawn over the edge · no width taken · native scrolling underneath" usage={`import { ScrollArea } from "@/components/ui";

// Any panel, list, menu, drawer or table region that scrolls inside the page uses ScrollArea. The content scrolls natively (wheel,
// touch, keyboard, find-in-page) with the browser's rail hidden, and a 4px thumb in ink-300 is drawn over the edge —
// absolutely positioned, so it takes NO width and padding stays exactly as authored. It only exists while the content overflows.
// Same thumb as the Drawer and the Table (useScrollThumb / useScrollThumbX), and as the PAGE scrollbar (below).
<ScrollArea className="max-h-64">…rows…</ScrollArea>                         // vertical
<ScrollArea className="flex-1 min-h-0" contentClassName="px-4 py-3 gap-2">…</ScrollArea>   // fills a flex column; padding goes on the content
<ScrollArea axis="x" contentClassName="flex gap-2">…chips…</ScrollArea>        // horizontal

// className → the wrapper's size (max-h-*, h-*, flex-1 min-h-0). contentClassName → the scrolling element (padding, gap, divide-*).
// Extra props (data-*, style) go to the wrapper.

// The thumb is DRAGGABLE everywhere (components/ui/scrollThumbDrag.ts): 4px wide, it only darkens on hover / while held (it never grows),
// with an invisible ~10px hit area around it. Dragging moves the content by the same fraction the thumb travels (RTL-safe).
// Any new overlay thumb takes THUMB_DRAG_Y / THUMB_DRAG_X for its class and startThumbDrag(e, scroller, axis) for onPointerDown.

// The PAGE scrollbar is the same thumb: <PageScrollbar /> is mounted ONCE in app/layout.tsx, so platform, admin, employee, B2B and B2C
// all get it. globals.css hides the browser's rail on <html> (so the page never loses width or shifts when it starts to scroll);
// the page still scrolls natively. Don't mount it again, and don't restyle the page's rail.

/* Rules of use
   - The PAGE's own scroll is native, drawn by <PageScrollbar> in the root layout — never re-implement it per page.
   - Don't write overflow-y-auto + mk-scrollbar for a new scrolling region: use ScrollArea. (Every region that showed a rail has been moved over.)
   - Don't add padding "for the rail": it overlays the edge and costs no width.
   - Hide the rail only where it would be noise (a chip strip, a carousel track): className="mk-scrollbar-none" on a plain element.
   - Colours are theme tokens, so light and dark need nothing extra. */`}>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="flex flex-col gap-2">
                  <p className="mk-caption">Vertical — thumb floats over the right/start edge</p>
                  <ScrollArea className="mk-surface max-h-40 rounded-lg" contentClassName="p-3">
                    {Array.from({ length: 12 }, (_, i) => (
                      <p key={i} className="mk-body-sm border-b border-mk-border py-2 text-mk-ink-700 last:border-b-0">Row {i + 1}</p>
                    ))}
                  </ScrollArea>
                </div>
                <div className="flex flex-col gap-2">
                  <p className="mk-caption">Horizontal — thumb floats over the bottom edge. Both thumbs are draggable; the page scrollbar (this page, right edge) is the same thumb.</p>
                  <ScrollArea axis="x" className="mk-surface rounded-lg" contentClassName="flex gap-2 p-3 pb-4">
                    {Array.from({ length: 14 }, (_, i) => (
                      <span key={i} className="mk-body-sm shrink-0 rounded-pill bg-mk-ink-100 px-3 py-1.5 text-mk-ink-700">Chip {i + 1}</span>
                    ))}
                  </ScrollArea>
                </div>
              </div>
            </Section>

            {/* ── Splash / Coming Soon page ───────────────────────── */}
            <Section id="splash-page" title="Splash Page" meta="app/splash/page.tsx · full-logo SVG mask hero + waitlist form · RTL only · B2C marketplace copy" usage={`// app/splash/page.tsx — pre-launch waitlist screen for the B2C marketplace
// (compare + book across rental offices), RTL-only, no bilingual T() helper.
import { Badge, Button } from "@/components/ui";

// Body color: the same violet/blue/mint family as the design system's
// --gradient-hero token, but blue is widened into a 35%–65% plateau
// instead of --gradient-hero's single-point midpoint, so it reads as a
// real presence rather than a thin transition band.
// The gradient FILL ITSELF is mouse-reactive (not an overlay glow on top
// of it): angle follows cursor x, and the plateau creeps earlier —
// growing blue/mint's share at violet's expense — the more the mouse
// actually moves. Driven by a ref + rAF loop mutating this element's own
// background directly (not React state), so it doesn't re-render on every
// mousemove. At rest (centered cursor, no movement yet) it reduces to
// exactly the static base style below.
//
<div ref={bgRef} style={{ background: "linear-gradient(120deg, var(--color-mk-violet-500) 0%, var(--color-mk-blue-500) 35%, var(--color-mk-blue-500) 65%, var(--color-mk-mint-500) 100%)" }}>
  {/* Tonal white + white border — Badge's own "inverse" variant is
      exactly this fill (bg-white/[0.22] text-white), just missing the
      border, added here since inverse has no outline option of its own. */}
  <Badge variant="inverse" size="md" className="border border-white/40 gap-2">
    <Rocket size={14} />
    قريبًا في السعودية
  </Badge>

  {/* Hero graphic — the FULL official brand-mark SVG (wave + dot, not just
      the wave) as the mask — crisp at any size, unlike a raster PNG mask
      which pixelates once the graphic gets this big. Hovering crossfades
      through 4 of the project's showcase photos with a plain opacity fade,
      resetting to photo 1 on every fresh hover.
      Glass "light moving on it": the same rAF loop paints (a) the border-
      ring layer with a linear gradient whose ANGLE points toward the
      cursor (mix-blend-mode: screen — only ever brightens, unlike
      soft-light which is contrast-dependent and could dim the photo
      instead of reading as light hitting it — the light's direction
      visibly rotates as the mouse moves) and (b) an inset box-shadow on the
      masked photo layer (via glassRef) — both driven by the cursor's
      position *relative to the mask*, recomputed from any mouse movement
      on the page, not only while hovering it. Lives here, not on the
      full-viewport body: the same sizes read as a real light sweep on a
      mask this size, where they were imperceptible spread across 1920px.
      Both fade out (a lerped active value 0..1 in the real page, a CSS
      transition here) after the mouse sits still for 500ms, and fade back
      in the moment it moves again — glassEl's own opacity is never
      touched for this (it wraps the actual photos), only its box-shadow's
      alpha is scaled. */}
  <div style={{ aspectRatio: "28 / 12" }} onMouseEnter={() => { setPhotoIndex(0); setHovering(true); }} onMouseLeave={() => setHovering(false)}>
    <div ref={borderRef} style={{
      WebkitMaskImage: "url(/assets/logo-symbol-mask.svg)", maskImage: "url(/assets/logo-symbol-mask.svg)",
      WebkitMaskSize: "100% 100%", maskSize: "100% 100%", maskRepeat: "no-repeat",
      position: "absolute", inset: "-1px", background: "transparent", mixBlendMode: "screen", filter: "blur(4px)",
    }} />
    <div ref={glassRef} style={{
      WebkitMaskImage: "url(/assets/logo-symbol-mask.svg)", maskImage: "url(/assets/logo-symbol-mask.svg)",
      WebkitMaskSize: "100% 100%", maskSize: "100% 100%", maskRepeat: "no-repeat",
    }}>
      {SHOWCASE_IMAGES.map((src, i) => (
        <Image key={src} src={src} alt="" fill className={\`object-cover transition-opacity duration-1000 \${i === photoIndex ? "opacity-100" : "opacity-0"}\`} />
      ))}
      <div style={{ background: "var(--gradient-hero)", mixBlendMode: "color", opacity: 0.75 }} />
    </div>
  </div>

  <h1 className="mk-h1 text-white">تجربة تأجير سيارات جديدة كليًا</h1>
  <p className="text-white/80">وداعًا للتنقل بين المواقع! قارن، اختَر، واحجز سيارتك من كل مكاتب التأجير المعتمدة في مدينتك...</p>

  <form onSubmit={handleSubmit}>
    <div className="relative flex-1">
      <Mail size={18} className="absolute top-1/2 -translate-y-1/2 start-4 text-white/60" />
      <input type="email" placeholder="بريدك الإلكتروني" className="w-full h-14 ps-12 pe-4" />
    </div>
    {/* Solid white, not solid blue or the mint→blue gradient fill — a
        brand-blue button risked blending into --gradient-hero's own blue
        midpoint, same reasoning as the b2b hero's "Book a Demo" CTA. */}
    <Button size="lg" className="!h-14 !bg-white !text-[#0F1430] !border-white hover:!bg-white/90 shadow-[var(--shadow-glow-blue)]">أبلغني عند الإطلاق</Button>
  </form>

  {/* The question is plain text, separate from the CTA — the button
      carries only its own label. Same outline treatment as the b2b hero's
      "Discover Maarkbh" button — hover:!bg-white hover:!text-[#0F1430] is
      a locked literal there (not a theme token), kept literal here too;
      group-hover slides the arrow the same way. */}
  <span className="text-white/80">عندك مكتب أو معرض تأجير؟</span>
  <Link href="/office" className="group rounded-pill border !border-white/30 !bg-transparent !text-white hover:!border-white hover:!bg-white hover:!text-[#0F1430] transition-colors">
    <span>سجّل اهتمامك كمزوّد</span>
    <ArrowLeft className="transition-transform duration-500 ease-out group-hover:-translate-x-1" />
  </Link>

  {/* Same oversized watermark wordmark as the b2b page's footer
      (app/b2b/page.tsx Footer) — mk-display-xl scaled up, reading as
      texture rather than content. white/10% here instead of that
      footer's ink-900/5%, for the same subtle presence against this
      page's vivid gradient instead of a flat surface. */}
  <div className="overflow-hidden py-8">
    <div className="mk-display-xl scale-150 text-center text-white/10">مركبة</div>
  </div>
</div>

// On success the form swaps for a confirmation pill:
// "تمام، هنبلغك أول ما نطلق. شكرًا لاهتمامك بمركبة 🚗"

// Stats are marketplace-facing (cities, booking speed, no hidden fees to
// the renter) — not the office/ops pitch (cloud, GPS) that belongs on the
// B2B page instead.`}>
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <p className="mk-caption">Live at <code className="font-mono">/splash</code> — preview below is the same markup, scaled down</p>
                <Link
                  href="/splash"
                  target="_blank"
                  className="flex items-center gap-2 mk-body-sm text-mk-blue-500 hover:text-mk-blue-700 no-underline shrink-0 transition-colors duration-base ease-standard"
                >
                  View live page <ExternalLink size={13} />
                </Link>
              </div>
              <div
                dir="rtl"
                ref={splashBgRef}
                className="relative overflow-hidden rounded-lg border border-mk-border min-h-[620px] flex items-center justify-center"
                style={{ background: "linear-gradient(120deg, rgb(127, 67, 221) 0%, rgb(65, 113, 226) 35%, rgb(65, 113, 226) 65%, rgb(105, 218, 209) 100%)" }}
                onMouseMove={(e) => {
                  const el = splashBgRef.current;
                  if (!el) return;
                  const rect = el.getBoundingClientRect();
                  const x = ((e.clientX - rect.left) / rect.width) * 100;
                  const last = splashLastPos.current;
                  if (last) {
                    const dist = Math.hypot(e.clientX - last.x, e.clientY - last.y);
                    splashBoostRef.current = Math.min(1, splashBoostRef.current + dist / 1200);
                  }
                  splashLastPos.current = { x: e.clientX, y: e.clientY };
                  const boost = splashBoostRef.current;
                  const angle = 90 + (x / 100) * 60;
                  const violetStop = `rgb(${(127 + (65 - 127) * boost * 0.35).toFixed(0)}, ${(67 + (113 - 67) * boost * 0.35).toFixed(0)}, ${(221 + (226 - 221) * boost * 0.35).toFixed(0)})`;
                  const blueStop2 = `rgb(${(65 + (105 - 65) * boost * 0.15).toFixed(0)}, ${(113 + (218 - 113) * boost * 0.15).toFixed(0)}, ${(226 + (209 - 226) * boost * 0.15).toFixed(0)})`;
                  const blueStart = (35 - boost * 10).toFixed(1);
                  const blueEnd = (65 - boost * 8).toFixed(1);
                  el.style.background = `linear-gradient(${angle.toFixed(1)}deg, ${violetStop} 0%, rgb(65, 113, 226) ${blueStart}%, ${blueStop2} ${blueEnd}%, rgb(105, 218, 209) 100%)`;

                  // Glass "light moving on it" — inset shadow on the
                  // mask's own photo layer, shifting based on the
                  // cursor's position *relative to the mask*, not the
                  // page body (a shadow this size is imperceptible spread
                  // across a full-viewport element).
                  const glassEl = splashGlassRef.current;
                  if (glassEl) {
                    const grect = glassEl.getBoundingClientRect();
                    const relX = ((e.clientX - grect.left) / grect.width) * 100;
                    const relY = ((e.clientY - grect.top) / grect.height) * 100;
                    const nx = Math.max(-1.6, Math.min(1.6, (relX - 50) / 50));
                    const ny = Math.max(-1.6, Math.min(1.6, (relY - 50) / 50));
                    const sx = nx * 16;
                    const sy = ny * 13;
                    glassEl.style.boxShadow = `inset ${sx.toFixed(1)}px ${sy.toFixed(1)}px 48px rgba(0,0,0,0.4), inset ${(-sx).toFixed(1)}px ${(-sy).toFixed(1)}px 36px rgba(255,255,255,0.35)`;

                    if (splashBorderRef.current) {
                      // Direction, not just position — angle points toward
                      // the cursor relative to the mask's own center, so
                      // the light visibly rotates as the mouse moves.
                      const bdx = relX - 50;
                      const bdy = relY - 50;
                      const bangle = (Math.atan2(bdx, -bdy) * 180) / Math.PI;
                      splashBorderRef.current.style.background = `linear-gradient(${bangle.toFixed(1)}deg, rgba(255,255,255,0.05) 0%, rgba(255,255,255,0.5) 55%, rgba(255,255,255,0.95) 100%)`;
                      splashBorderRef.current.style.opacity = "1";
                    }
                  }

                  // Fades the glass/border effects out when the mouse sits
                  // still for 500ms — CSS transition does the fade here
                  // (no continuous rAF loop in this scoped preview), reset
                  // on every mousemove.
                  if (splashIdleTimerRef.current) window.clearTimeout(splashIdleTimerRef.current);
                  splashIdleTimerRef.current = window.setTimeout(() => {
                    if (splashGlassRef.current) splashGlassRef.current.style.boxShadow = "none";
                    if (splashBorderRef.current) splashBorderRef.current.style.opacity = "0";
                  }, 500);
                }}
                onMouseLeave={() => {
                  splashBoostRef.current = 0;
                  splashLastPos.current = null;
                  if (splashBgRef.current) {
                    splashBgRef.current.style.background = "linear-gradient(120deg, rgb(127, 67, 221) 0%, rgb(65, 113, 226) 35%, rgb(65, 113, 226) 65%, rgb(105, 218, 209) 100%)";
                  }
                  if (splashIdleTimerRef.current) window.clearTimeout(splashIdleTimerRef.current);
                  if (splashGlassRef.current) splashGlassRef.current.style.boxShadow = "none";
                  if (splashBorderRef.current) splashBorderRef.current.style.opacity = "0";
                }}
              >
                <div className="relative z-10 w-full px-6 py-12 flex flex-col items-center text-center gap-4">
                  <Badge variant="inverse" size="md" className="border border-white/40 gap-2">
                    <Rocket size={13} />
                    قريبًا في السعودية
                  </Badge>

                  {/* Sized off its own, wider max-width than the text column
                      below it — same decoupling as the real page. Hover
                      crossfades through the showcase photos, matching the
                      live page's behavior. */}
                  <div
                    className="relative w-full max-w-[375px] mx-auto"
                    style={{ aspectRatio: "28 / 12" }}
                    onMouseEnter={() => { setSplashPhotoIndex(0); setSplashHovering(true); }}
                    onMouseLeave={() => setSplashHovering(false)}
                  >
                    <div
                      ref={splashBorderRef}
                      className="absolute -inset-px blur-[4px]"
                      style={{
                        WebkitMaskImage: "url(/assets/logo-symbol-mask.svg)", maskImage: "url(/assets/logo-symbol-mask.svg)",
                        WebkitMaskRepeat: "no-repeat", maskRepeat: "no-repeat",
                        WebkitMaskSize: "100% 100%", maskSize: "100% 100%",
                        WebkitMaskPosition: "center", maskPosition: "center",
                        background: "transparent",
                        mixBlendMode: "screen",
                        opacity: 0,
                        transition: "opacity 400ms ease",
                      }}
                    />
                    <div
                      ref={splashGlassRef}
                      className="absolute inset-0"
                      style={{
                        WebkitMaskImage: "url(/assets/logo-symbol-mask.svg)", maskImage: "url(/assets/logo-symbol-mask.svg)",
                        WebkitMaskRepeat: "no-repeat", maskRepeat: "no-repeat",
                        WebkitMaskSize: "100% 100%", maskSize: "100% 100%",
                        WebkitMaskPosition: "center", maskPosition: "center",
                        transition: "box-shadow 400ms ease",
                      }}
                    >
                      {SPLASH_SHOWCASE_IMAGES.map((src, i) => (
                        <Image
                          key={src}
                          src={src}
                          alt=""
                          fill
                          className={`object-cover object-[center_30%] transition-opacity duration-1000 ease-in-out ${
                            i === splashPhotoIndex ? "opacity-100" : "opacity-0"
                          }`}
                        />
                      ))}
                      <div className="absolute inset-0" style={{ background: "var(--gradient-hero)", mixBlendMode: "color", opacity: 0.75 }} />
                    </div>
                  </div>

                  <div className="w-full max-w-[500px] mx-auto flex flex-col items-center gap-4 mt-8">
                    <h1 className="mk-h3 text-white text-balance">تجربة تأجير سيارات جديدة كليًا</h1>
                    <p className="mk-caption text-white/80 max-w-[52ch] text-balance">
                      وداعًا للتنقل بين المواقع! قارن، اختَر، واحجز سيارتك من كل مكاتب التأجير المعتمدة في مدينتك — كله من مكان واحد وخلال دقائق. استعد، لأننا على وشك الانطلاق.
                    </p>

                    <div className="w-full">
                      {splashSubmitted ? (
                        <div className="flex items-center justify-center gap-2 px-4 py-3 rounded-pill bg-white/15 border border-white/30 text-white mk-caption">
                          <CheckCircle2 size={14} className="shrink-0" />
                          تمام، هنبلغك أول ما نطلق. شكرًا لاهتمامك بمركبة 🚗
                        </div>
                      ) : (
                        <form
                          onSubmit={(e) => { e.preventDefault(); if (splashEmail.includes("@")) setSplashSubmitted(true); }}
                          className="flex flex-col sm:flex-row gap-2 w-full"
                        >
                          <div className="relative flex-1 min-w-0">
                            <Mail size={15} className="absolute top-1/2 -translate-y-1/2 start-4 text-white/60 pointer-events-none" />
                            <input
                              type="email"
                              value={splashEmail}
                              onChange={(e) => setSplashEmail(e.target.value)}
                              placeholder="بريدك الإلكتروني"
                              dir="rtl"
                              className="w-full h-12 ps-10 pe-4 rounded-pill bg-white/15 border border-white/30 text-white placeholder:text-white/60 mk-caption outline-none focus:bg-white/20 focus:border-white transition-colors font-[family-name:var(--font-body)]"
                            />
                          </div>
                          <Button type="submit" size="md" className="shrink-0 whitespace-nowrap !h-12 !bg-white !text-[#0F1430] !border-white hover:!bg-white/90 shadow-[var(--shadow-glow-blue)]">
                            أبلغني عند الإطلاق
                          </Button>
                        </form>
                      )}
                    </div>

                    <div className="flex items-center justify-center gap-10 sm:gap-16 pt-6 border-t border-white/20 w-full">
                      {[
                        { value: "+2", label: "مدن نبدأ بها" },
                        { value: "3 دقائق", label: "من البحث للحجز" },
                        { value: "0%", label: "رسوم خفية عليك" },
                      ].map((s) => (
                        <div key={s.label} className="flex flex-col items-center gap-1">
                          <span className="mk-label text-white">{s.value}</span>
                          <span className="mk-caption text-center text-white/70">{s.label}</span>
                        </div>
                      ))}
                    </div>

                    <div className="flex items-center justify-center gap-3 flex-wrap">
                      <span className="mk-caption text-white/80">عندك مكتب أو معرض تأجير؟</span>
                      <Link
                        href="/office"
                        className="group inline-flex items-center justify-center gap-2 font-semibold rounded-pill border cursor-pointer whitespace-nowrap transition-[background,color,border-color] duration-base ease-standard px-4 h-9 mk-caption no-underline !border-white/30 !bg-transparent !text-white hover:!border-white hover:!bg-white hover:!text-[#0F1430]"
                      >
                        <span>سجّل اهتمامك كمزوّد</span>
                        <ArrowLeft size={12} className="shrink-0 transition-transform duration-500 ease-out group-hover:-translate-x-1" />
                      </Link>
                    </div>
                  </div>
                </div>

                {/* Same oversized watermark wordmark as the b2b footer —
                    white/10% here instead of that footer's ink-900/5%, for
                    the same subtle presence against this vivid gradient. */}
                <div className="absolute inset-x-0 bottom-2 overflow-hidden py-4 pointer-events-none">
                  <div className="mk-display-lg scale-125 text-center text-white/10">مركبة</div>
                </div>
              </div>
            </Section>

            {/* ── Error & Empty States ─────────────────────────────── */}
            <Section id="error-empty-states" title="Error & Empty States" meta="app/not-found.tsx · app/503/page.tsx · EmptyState component" usage={`// 404 — app/not-found.tsx. Next.js renders this automatically for any
// unmatched route, no wiring needed elsewhere.
// 503 — app/503/page.tsx. A real route, not a Next.js file convention:
// 503 is a server/infra status, unlike 404 which Next.js maps specially.
// Both are light-theme (not the splash page's dark hero treatment).

import { Button } from "@/components/ui";

<div className="min-h-screen flex flex-col items-center justify-center bg-mk-bg text-center gap-6">
  <Image src="/assets/logo-arabic.png" alt="مركبة" width={96} height={96} className="h-10 w-auto" />
  <div className="w-14 h-14 rounded-full bg-mk-blue-50 text-mk-blue-500 flex items-center justify-center">
    <Compass size={26} />
  </div>
  <span className="mk-display-lg text-mk-blue-500">404</span>
  <h1 className="mk-h2">الصفحة اللي بتدوّر عليها مش موجودة</h1>
  <p className="mk-body text-mk-ink-500">يمكن الرابط اتغيّر أو الصفحة اتشالت...</p>
  <Button size="lg">ارجع للرئيسية</Button>
</div>

// EmptyState — generalized from the inline pattern NotificationsDropdown
// already used for its own "no notifications" state (icon circle + bold
// title + muted description), now reusable anywhere a list/table/
// dashboard can come back empty.
import { EmptyState } from "@/components/ui";

<EmptyState
  icon={BarChart3}
  title="مفيش إحصائيات لعرضها لسه"
  description="هتظهر هنا أول ما يبدأ نشاط على حسابك."
/>`}>
              <div className="flex flex-col gap-2">
                <p className="mk-caption">404 · 503 — real routes, light theme</p>
                <div className="flex flex-wrap gap-3">
                  <Link
                    href="/this-page-does-not-exist"
                    target="_blank"
                    className="flex items-center gap-2 mk-body-sm text-mk-blue-500 hover:text-mk-blue-700 no-underline"
                  >
                    View 404 <ExternalLink size={13} />
                  </Link>
                  <Link
                    href="/503"
                    target="_blank"
                    className="flex items-center gap-2 mk-body-sm text-mk-blue-500 hover:text-mk-blue-700 no-underline"
                  >
                    View 503 <ExternalLink size={13} />
                  </Link>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="mk-surface rounded-lg border border-mk-border flex flex-col items-center justify-center gap-4 py-12 px-6 text-center">
                    <div className="w-14 h-14 rounded-full bg-mk-blue-50 text-mk-blue-500 flex items-center justify-center">
                      <Compass size={26} />
                    </div>
                    <div className="flex flex-col items-center gap-1">
                      <span className="mk-display text-mk-blue-500">404</span>
                      <div className="mk-label text-mk-ink-900">الصفحة اللي بتدوّر عليها مش موجودة</div>
                      <p className="mk-caption text-mk-ink-500 max-w-[32ch]">يمكن الرابط اتغيّر أو الصفحة اتشالت. ارجع للرئيسية وكمّل من هناك.</p>
                    </div>
                    <Button size="sm">ارجع للرئيسية</Button>
                  </div>
                  <div className="mk-surface rounded-lg border border-mk-border flex flex-col items-center justify-center gap-4 py-12 px-6 text-center">
                    <div className="w-14 h-14 rounded-full bg-mk-warning-100 text-mk-warning-700 flex items-center justify-center">
                      <ServerCrash size={26} />
                    </div>
                    <div className="flex flex-col items-center gap-1">
                      <span className="mk-display text-mk-warning-700">503</span>
                      <div className="mk-label text-mk-ink-900">الخدمة مش متاحة دلوقتي</div>
                      <p className="mk-caption text-mk-ink-500 max-w-[32ch]">إحنا بنعمل صيانة سريعة أو الخادم مشغول مؤقتًا. جرّب تاني بعد شوية.</p>
                    </div>
                    <Button size="sm">إعادة المحاولة</Button>
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <p className="mk-caption">EmptyState — icon + title + description, optional action</p>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="mk-surface rounded-lg border border-mk-border">
                    <EmptyState
                      icon={BarChart3}
                      title="مفيش إحصائيات لعرضها لسه"
                      description="هتظهر هنا أول ما يبدأ نشاط على حسابك."
                    />
                  </div>
                  <div className="mk-surface rounded-lg border border-mk-border">
                    <EmptyState
                      icon={CalendarDays}
                      title="لا توجد حجوزات"
                      description="أي حجز جديد هيظهر هنا أول ما يتم."
                      action={<Button size="sm" variant="outline">حجز جديد</Button>}
                    />
                  </div>
                  <div className="mk-surface rounded-lg border border-mk-border">
                    <EmptyState
                      icon={Inbox}
                      title="صندوق الإشعارات فاضي"
                      description="هنبلغك هنا أول ما يحصل أي تحديث يهمك."
                    />
                  </div>
                </div>
              </div>
            </Section>

            {/* ── Logo assets ──────────────────────────────────── */}
            <Section id="logo-assets" title="Logo Assets" meta="3 lockups — Arabic · Latin · Symbol">
              <div className="flex flex-wrap gap-4">
                <div className="flex-1 min-w-52 mk-surface rounded-lg border border-mk-border p-8 flex items-center justify-center">
                  <Image src="/assets/logo-arabic.png" alt="Maarkbh Arabic lockup" width={160} height={60} className="object-contain" />
                </div>
                <div className="flex-1 min-w-52 mk-surface rounded-lg border border-mk-border p-8 flex items-center justify-center">
                  <Image src="/assets/logo-latin.png" alt="Maarkbh Latin lockup" width={160} height={60} className="object-contain" />
                </div>
                <div className="flex-1 min-w-28 mk-surface rounded-lg border border-mk-border p-8 flex items-center justify-center">
                  <Image src="/assets/logo-symbol-v2.png" alt="Maarkbh symbol" width={64} height={28} className="object-contain" />
                </div>
                <div className="flex-1 min-w-28 rounded-lg p-8 flex items-center justify-center bg-mk-midnight">
                  <Image src="/assets/logo-symbol-white-v2.png" alt="Maarkbh symbol on dark" width={64} height={28} className="object-contain" />
                </div>
              </div>
            </Section>

            {/* ── Hero section background ─────────────────────────── */}
            <Section id="hero-background" title="Hero Section Background" meta="--gradient-hero · violet → blue → mint · 120deg" usage={`// Tailwind-arbitrary or inline style — this is a CSS gradient, not a Tailwind utility
<div style={{ background: "var(--gradient-hero)" }} className="flex flex-col items-center justify-center gap-4">
  <Image src="/assets/logo-symbol-white-v2.png" alt="" width={72} height={32} />
  <span className="mk-h2 text-white">Maarkbh</span>
</div>

// --gradient-hero: linear-gradient(120deg, --color-mk-violet-500 0%, --color-mk-blue-500 50%, --color-mk-mint-500 100%)`}>
              <div
                className="relative rounded-lg overflow-hidden flex flex-col items-center justify-center gap-4 py-16"
                style={{ background: "var(--gradient-hero)", aspectRatio: "16 / 9" }}
              >
                <Image src="/assets/logo-symbol-white-v2.png" alt="" width={72} height={32} className="object-contain" />
                <div className="flex flex-col items-center gap-1">
                  <span className="mk-h2 text-white">Maarkbh</span>
                </div>
              </div>
            </Section>

            {/* ── Admin panel KPI cards ─────────────────────────── */}
            <Section id="admin-kpi" title="Admin Panel — KPI Cards" meta="P3 priority component">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {[
                  { label: "Active vehicles", value: "24", change: "+2", variant: "success" as const, Icon: Car },
                  { label: "Today's bookings", value: "37", change: "+5", variant: "info" as const, Icon: CalendarDays },
                  { label: "Revenue (MTD)", value: "SAR 84K", change: "+12.4%", variant: "success" as const, Icon: Banknote },
                  { label: "Overdue returns", value: "3", change: "−1", variant: "warning" as const, Icon: Clock },
                ].map(({ label, value, change, variant, Icon }) => (
                  <Card key={label} hover className="flex flex-col gap-3">
                    <div className="flex items-center justify-between">
                      <div className="w-9 h-9 rounded-md bg-mk-blue-500/10 text-mk-blue-500 flex items-center justify-center shrink-0">
                        <Icon size={18} />
                      </div>
                      <Badge variant={variant}>{change}</Badge>
                    </div>
                    <div>
                      <p className="mk-h2 leading-none text-mk-fg">{value}</p>
                      <p className="mk-body-sm mt-1">{label}</p>
                    </div>
                  </Card>
                ))}
              </div>
            </Section>

            {/* ── Vehicle status badges ─────────────────────────── */}
            <Section id="vehicle-status" title="Fleet — Vehicle Status" meta="6-state model">
              <div className="flex flex-wrap gap-3">
                {[
                  { label: "Available", variant: "success" as const },
                  { label: "Rented", variant: "info" as const },
                  { label: "Maintenance", variant: "warning" as const },
                  { label: "Overdue", variant: "danger" as const },
                  { label: "Reserved", variant: "violet" as const },
                  { label: "Inactive", variant: "neutral" as const },
                ].map(({ label, variant }) => (
                  <Badge key={label} variant={variant} size="lg">{label}</Badge>
                ))}
              </div>
            </Section>

          </div>
          <aside className="hidden lg:block lg:order-1">
            <SideNav />
          </aside>
        </div>
      </main>

      {/* ── Footer ─────────────────────────────────────────── */}
      <footer className="border-t border-mk-border py-8 px-6 md:px-16">
        <div className="max-w-12xl mx-auto flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-3">
            <Image src="/assets/logo-symbol-v2.png" alt="Maarkbh" width={24} height={11} />
            <span className="mk-body-sm text-mk-fg">Maarkbh</span>
            <Badge variant="neutral">Design System v1.0</Badge>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/dashboard" className="mk-body-sm text-mk-fg-elevated hover:text-mk-fg transition-colors no-underline">Admin Portal</Link>
            <span className="text-mk-fg-elevated">·</span>
            <Link href="/employee/today" className="mk-body-sm text-mk-fg-elevated hover:text-mk-fg transition-colors no-underline">Employee Portal</Link>
            <span className="text-mk-fg-elevated">·</span>
            <p className="mk-caption">Prepared by Abdullah · Lead UX Designer · 2026</p>
          </div>
        </div>
      </footer>

      {/* Keyframe for motion demo */}
      <style>{`
        @keyframes run {
          0%, 8%    { left: 4px }
          50%       { left: calc(100% - 18px) }
          92%, 100% { left: 4px }
        }
      `}</style>
    </div>
  );
}

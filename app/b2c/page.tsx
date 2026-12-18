"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
} from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAdmin } from "@/contexts/AdminContext";
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Building2,
  CalendarCheck,
  CreditCard,
  MapPin,
  Search,
  Wallet,
  Clock,
  type LucideIcon,
} from "lucide-react";
import {
  Accordion,
  Card,
  CardBody,
  Chip,
  Reveal,
  useCountUp,
} from "@/components/ui";
import type { AccordionItem } from "@/components/ui";
import { Footer } from "@/components/b2c/Footer";
import { CarCarousel } from "@/components/b2c/CarCarousel";
import { CarCard } from "@/components/b2c/CarCard";
import { LandingHeader } from "@/components/b2c/LandingHeader";
import { plusDays, useDefaultTrip } from "@/components/b2c/useDefaultTrip";
import { SearchFields, searchQuery, type SearchValues } from "@/components/b2c/SearchBar";
import { ChauffeurSearchModal } from "@/components/b2c/ChauffeurSearchModal";
import {
  CARS,
  CITIES,
  useCatalogue,
  OFFICES,
  branchHref,
  inCity,
  type Trip,
  groupByModel,
  MONTHLY_DAYS,
  monthlyDiscountOf,
  monthlyOffer,
  countBranches,
} from "@/lib/b2c/data";
import { useAutoHideOnScroll, useSmoothScroll } from "@/lib/landing-scroll";
import { isApiAbortError } from "@/lib/b2c/api";
import { suggestPlaces } from "@/lib/b2c/locations";
import {
  placeCityName,
  searchOffices,
  type OfficeSearchItem,
} from "@/lib/b2c/offices";

const T = (en: string, ar: string, isAr: boolean) => (isAr ? ar : en);

const SEARCH_HREF = "/b2c/search";

/* ── Scaffolding ───────────────────────────────────────────────────── */

function Section({
  id,
  className = "",
  bgImage,
  children,
}: {
  id?: string;
  className?: string;
  /** Full-bleed decorative layer behind the content (same idea as the B2B page's Section). */ bgImage?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className={`relative z-10 scroll-mt-20 ${className}`}>
      {bgImage}
      <div className="relative z-10 mx-auto w-full max-w-6xl px-4 py-16 md:px-8 md:py-24">
        {children}
      </div>
    </section>
  );
}

function SectionHeading({
  eyebrow,
  title,
  lead,
  center = false,
}: {
  eyebrow: string;
  title: string;
  lead?: string;
  center?: boolean;
}) {
  return (
    <div className={center ? "mx-auto max-w-3xl text-center" : "max-w-3xl"}>
      <span
        className="mk-caption inline-flex rounded-pill px-4 py-1.5 font-bold text-mk-white"
        style={{ background: "var(--gradient-brand-diagonal)" }}
      >
        {eyebrow}
      </span>
      <h2 className="mk-h2-responsive mt-4 text-pretty text-mk-ink-900">
        {title}
      </h2>
      {lead && <p className="mk-body mt-4 text-mk-ink-600">{lead}</p>}
    </div>
  );
}

/* ── Hero + search ─────────────────────────────────────────────────── */

const TRUST_CHIPS: { icon: LucideIcon; en: string; ar: string }[] = [
  { icon: BadgeCheck, en: "Verified rental offices", ar: "مكاتب تأجير موثّقة" },
  {
    icon: CreditCard,
    en: "Mada · Visa · Apple Pay",
    ar: "مدى · فيزا · Apple Pay",
  },
  { icon: CalendarCheck, en: "Book 24/7", ar: "احجز على مدار الساعة" },
];

/** One counted-up figure in the hero's coverage strip. */
function HeroStat({
  value,
  label,
  index = 0,
}: {
  value: number;
  label: string;
  /** Place in the row (0-based): the figures arrive one after the other, and each count starts with its own figure. */
  index?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setSeen(true);
          io.disconnect();
        }
      },
      { threshold: 0.4 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  // Counts from 0 only once the figure is on screen (so it is not already finished when scrolled to), after the figure has landed.
  const display = useCountUp(seen ? value : 0, { delay: 1000 + 250 + index * 100 });
  return (
    <Reveal delayMs={1000 + index * 100}>
    <div ref={ref} className="flex flex-col items-center gap-1 px-4 py-1 text-center">
      <dd className="mk-h1 leading-none tabular-nums text-mk-ink-900">
        {display}
      </dd>
      <dt className="mk-body-sm text-mk-ink-500">{label}</dt>
    </div>
    </Reveal>
  );
}

/** Coverage strip right under the hero photo — a plain full-width band, dividers only between figures (logical, so RTL is right). */
function StatsStrip() {
  useCatalogue(); // the catalogue follows the fleet (incl. listings saved from the fleet screen)
  const { dir } = useAdmin();
  const ar = dir === "rtl";
  return (
    // Inside the hero, under the search form and the trust chips: no background of its own (the hero's picture shows behind the figures).
    <section id="stats" className="relative z-10">
      {/* Each figure reveals itself (HeroStat). */}
      <>
        <dl className="mx-auto grid w-full max-w-6xl grid-cols-2 gap-y-8 px-0 py-8 sm:grid-cols-4 sm:[&>div:not(:first-child)]:border-s sm:[&>div:not(:first-child)]:border-mk-border md:py-10">
          <HeroStat
            index={0}
            value={Object.keys(OFFICES).length}
            label={T("Verified offices", "مكتب موثّق", ar)}
          />
          <HeroStat
            index={1}
            value={CITIES.filter((c) => !c.airport && !c.station).length}
            label={T("Cities covered", "مدن مغطاة", ar)}
          />
          <HeroStat
            index={2}
            value={CITIES.filter((c) => c.airport).length}
            label={T("Airport pick-ups", "مطارات للاستلام", ar)}
          />
          <HeroStat
            index={3}
            value={CARS.length}
            label={T("Cars to choose from", "سيارة للاختيار", ar)}
          />
        </dl>
      </>
    </section>
  );
}

/** `picked` is owned by the page so the fleet showcase below follows the city chosen here. */
function Hero({
  picked,
  setSearch,
}: {
  picked: SearchValues;
  setSearch: Dispatch<SetStateAction<SearchValues>>;
}) {
  const { dir } = useAdmin();
  const ar = dir === "rtl";
  const router = useRouter();
  const search = useDefaultTrip(picked); // empty dates default to a 2-day rental from today
  const [chauffeurOpen, setChauffeurOpen] = useState(false);
  const goToResults = () => router.push(`${SEARCH_HREF}?${searchQuery(search).toString()}`);
  // Depth parallax from the cursor: the buildings (the section's background, and the photo's back layer) and the cars (the photo's front layer) are
  // separate pictures that drift by different amounts, so the cars read as standing in front of the skyline. The cursor's position in the window is
  // eased every frame into --par-x / --par-y (-1..1) and --par-k (0..1, fades the effect in on the first move) on the section; the layers read them in CSS.
  const heroRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = heroRef.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (!window.matchMedia("(hover: hover)").matches) return;
    let tx = 0, ty = 0, x = 0, y = 0, k = 0, tk = 0, raf = 0;
    const tick = () => {
      x += (tx - x) * 0.07;
      y += (ty - y) * 0.07;
      k += (tk - k) * 0.06;
      el.style.setProperty("--par-x", x.toFixed(3));
      el.style.setProperty("--par-y", y.toFixed(3));
      el.style.setProperty("--par-k", k.toFixed(3));
      raf = Math.abs(tx - x) > 0.002 || Math.abs(ty - y) > 0.002 || Math.abs(tk - k) > 0.002 ? requestAnimationFrame(tick) : 0;
    };
    const onMove = (e: MouseEvent) => {
      tx = (e.clientX / window.innerWidth - 0.5) * 2;
      ty = (e.clientY / window.innerHeight - 0.5) * 2;
      tk = 1;
      if (!raf) raf = requestAnimationFrame(tick);
    };
    window.addEventListener("mousemove", onMove, { passive: true });
    return () => {
      window.removeEventListener("mousemove", onMove);
      cancelAnimationFrame(raf);
    };
  }, []);

  // Scroll parallax: as the page scrolls past the hero, the layers fall behind at different rates (the buildings the most, the cars hardly at all),
  // so the cars seem to rise out of the picture. --par-sy is the scroll distance in px, capped at 320px; it works on touch too.
  useEffect(() => {
    const el = heroRef.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    const update = () => {
      raf = 0;
      el.style.setProperty("--par-sy", Math.max(0, Math.min(window.scrollY, el.offsetHeight, 320)).toFixed(1));
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <section id="hero" className="relative z-20 mb-8 flex min-h-[100svh] scroll-mt-20 flex-col overflow-x-clip md:mb-12" ref={heroRef}>
      {/* The hero's background is the B2B landing hero's (.mk-hero-bg: cool blue glass with a white bloom), with the Riyadh skyline faintly over it; it runs to the hero's foot without fading out. */}
      <div
        aria-hidden="true"
        className="mk-hero-bg pointer-events-none absolute inset-0 overflow-hidden"
      >
        {/* The skyline covers the whole hero (object-cover), anchored to the bottom edge, fading out upward and drifts a little with the cursor and the scroll. */}
        <div
          className="absolute inset-0 will-change-transform [mask-image:linear-gradient(to_bottom,transparent,black_45%)] [[data-theme=dark]_&]:!opacity-15"
          style={{ opacity: 0.07, transformOrigin: "50% 50%", transform: "translate3d(calc(var(--par-x, 0) * var(--par-k, 0) * -8px), calc(var(--par-y, 0) * var(--par-k, 0) * -3px + var(--par-sy, 0) * 0.2px), 0) scale(calc(1.04 + 0.03 * var(--par-k, 0)))" }}
        >
          {/* The picture arrives in twelve vertical slices, each one rising into place a moment after its neighbour, from the middle outward. */}
          <div className="absolute inset-0 grayscale">
            {Array.from({ length: 12 }, (_, i) => (
              <span
                key={i}
                className="mk-sky-slice absolute inset-0"
                style={{ "--i": Math.abs(i - 5.5), clipPath: `inset(0 ${((11 - i) / 12) * 100}% 0 ${(i / 12) * 100}%)` } as React.CSSProperties}
              />
            ))}
          </div>
        </div>
        {/* One tint only, in blue: it just colours the grey skyline. */}
        <div aria-hidden="true" className="absolute inset-0 [mask-image:linear-gradient(to_bottom,transparent,black_45%)] [[data-theme=dark]_&]:!opacity-25" style={{ background: "rgb(65, 113, 226)", mixBlendMode: "color", opacity: 0.25 }} />
      </div>
      <p className="sr-only">
        {T(
          "Luxury and desert-trip cars parked in front of Saudi mountains and the Riyadh skyline at sunset",
          "سيارات فاخرة وسيارات رحلات صحراوية أمام جبال السعودية وأفق مدينة الرياض وقت الغروب",
          ar,
        )}
      </p>
      <div
        className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 pb-12 pt-24 md:px-8 md:pb-14 md:pt-28"
      >
        {/* Load order after the header (which drops in first): title, subtitle, search, trust chips, photo, then the figures. */}
        {/* The hero fills the screen. The title, the form, the chips and the card are one group, centred between the header and the figures so the space above and below it is equal; inside it the rhythm is even: 12px under the title, 48px to the form, 28px between the form and the chips, 56px to the card. */}
        <div className="flex flex-1 flex-col justify-center">
        <div className="mx-auto flex w-full max-w-3xl flex-col items-center text-center">
            <h1 className="mk-enter mk-display-responsive text-pretty text-mk-ink-900 lg:leading-[1.2]" style={{ "--o": 1 } as React.CSSProperties}>
              {T("Rent your car in minutes", "استأجر سيارتك في دقائق", ar)}
            </h1>
            <p className="mk-enter mk-body-responsive mt-3 max-w-2xl text-pretty leading-relaxed text-mk-ink-600" style={{ "--o": 2.4 } as React.CSSProperties}>
              {T(
                "Search, compare and book from verified rental offices across the Kingdom.",
                "ابحث وقارن واحجز من مكاتب تأجير موثّقة في أنحاء المملكة.",
                ar,
              )}
            </p>
        </div>

        {/* Search card — cities/dates only drive the hand-off to the fleet list for now; real availability comes with the booking backend.
            Same frosted glass as the header menu pills, so the backdrop photo shows through blurred. Pick-up and return are two separate
            date-and-time fields. It rises in with the same step as the rest of the hero. */}
        <div
          className="mk-enter mk-glass-strong mk-search-bar relative z-30 mx-auto mt-12 w-full max-w-5xl rounded-[2rem] p-1 md:rounded-pill"
          style={{ "--o": 5.2 } as React.CSSProperties}
        >
          <SearchFields
            values={search}
            onChange={(patch) => setSearch((p) => ({ ...p, ...patch }))}
            onSearch={goToResults}
            ar={ar}
            splitPickers
          />
        </div>

        <div>
          <ul className="mt-7 flex flex-wrap items-center justify-center gap-x-6 gap-y-3">
            {TRUST_CHIPS.map(({ icon: Icon, en, ar: arLabel }, i) => (
              <li
                key={en}
                className="mk-enter mk-body-sm flex items-center gap-2 text-mk-ink-600"
                style={{ "--o": 6.6 + i * 0.7 } as React.CSSProperties}
              >
                <Icon size={16} className="text-mk-blue-500" />
                {T(en, arLabel, ar)}
              </li>
            ))}
          </ul>
        </div>

        {/* "With a driver" is its own service with its own page: a card under the form leads there. */}
        <button
          type="button"
          onClick={() => setChauffeurOpen(true)}
          className="mk-enter mk-glass-strong group relative z-30 mx-auto mt-14 flex w-fit max-w-full items-center gap-3 rounded-pill p-1.5 cursor-pointer border-0 text-start transition-colors duration-base ease-standard hover:!bg-mk-bg-elevated"
          style={{ "--o": 5.9 } as React.CSSProperties}
        >
          {/* A chauffeur in a uniform opening the door of a white sedan at an airport entrance (generated in Figma). The text beside it says what the card is. */}
          <span className="relative block h-14 w-28 shrink-0 overflow-hidden rounded-pill bg-mk-ink-100">
            <Image src="/assets/chauffeur-airport.webp" alt={T("A chauffeur in a uniform opening the door of a white sedan at an airport entrance", "سائق بالزي الرسمي يفتح باب سيارة بيضاء عند مدخل مطار", ar)} fill unoptimized sizes="112px" className="object-cover object-[35%_12%]" />
          </span>
          <span className="min-w-0 text-start">
            <span className="mk-body-sm block font-medium text-mk-ink-900">{T("Book a car with a driver", "احجز سيارة بسائق", ar)}</span>
            <span className="mk-caption block text-mk-ink-600">{T("By destination or by the hour", "بالوجهة أو بالساعة", ar)}</span>
          </span>
          {/* The arrow sits in a round button like the form's search button, as a button with no fill at rest, just a neutral ink arrow; a neutral grey fills in on hover, like the active chips and tabs. */}
          <span aria-hidden="true" className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-pill bg-transparent text-mk-ink-600 transition-colors duration-base ease-standard group-hover:bg-mk-ink-100 group-hover:text-mk-ink-900">
            {ar ? <ArrowLeft size={20} /> : <ArrowRight size={20} />}
          </span>
        </button>
        </div>

        {/* The figures sit at the bottom of the hero (the content above stays at the top). */}
        <StatsStrip />
        <ChauffeurSearchModal open={chauffeurOpen} onClose={() => setChauffeurOpen(false)} ar={ar} />
      </div>
    </section>
  );
}

/* ── Fleet / categories ────────────────────────────────────────────── */

function FleetSection({ city }: { city: string }) {
  useCatalogue(); // the catalogue follows the fleet (incl. listings saved from the fleet screen)
  const { dir } = useAdmin();
  const ar = dir === "rtl";
  // Monthly offers: the cars that carry a monthly discount, one card per model, priced for a 30-day rental (the daily rate cut by the discount, the full one
  // struck through).
  const groups = groupByModel(CARS.filter((c) => inCity(c, city)).map((c) => monthlyOffer(c)).filter((c): c is NonNullable<typeof c> => c !== null));
  // A card opens the car priced for the month: a 30-day trip from today (empty until mounted, like every default trip), with the monthly discount applied there.
  const month = useDefaultTrip({ city, pickup: "", dropoff: "" } as SearchValues);
  const monthlyTrip: Trip = { city, monthly: true, ...(month.pickup ? { pickup: month.pickup, dropoff: plusDays(month.pickup, MONTHLY_DAYS) } : {}) };
  // Local-only until customer accounts exist.
  const [savedCars, setSavedCars] = useState<Set<string>>(new Set());
  function toggleSaved(name: string) {
    setSavedCars((prev) => {
      const next = new Set(prev);
      if (!next.delete(name)) next.add(name);
      return next;
    });
  }
  if (groups.length === 0) return null;

  return (
    <Section
      id="fleet"
      // 120px above the heading and below the dots (on phones 80px); the Section's own inner padding is zeroed so nothing adds to it.
      className="overflow-x-clip bg-mk-bg py-20 md:py-[120px] [&>div]:!py-0"
    >
      <Reveal>
        <div>
          <SectionHeading
            center
            eyebrow={T("Monthly offers", "عروض شهرية", ar)}
            title={T("Rent by the month and pay less", "استأجر بالشهر ووفّر أكثر", ar)}
            lead={T(
              "These cars carry a discount when you rent them for a month (30 days).",
              "هذه السيارات عليها خصم عند استئجارها لمدة شهر (30 يوماً).",
              ar,
            )}
          />
        </div>
      </Reveal>

      <Reveal delayMs={80}>
      </Reveal>

      {/* Full-bleed touch carousel: swipe, or drag with the mouse. Cards snap to the middle; the neighbours peek in from both sides. */}
      <Reveal delayMs={80}>
        <CarCarousel
          items={groups}
          keyOf={(g) => g.key}
          labelOf={(g) => T(g.cars[0].nameEn, g.cars[0].nameAr, ar)}
          ariaLabel={T("Cars", "السيارات", ar)}
          hint={T("Swipe or drag to browse more cars", "اسحب لتصفّح المزيد من السيارات", ar)}
          renderItem={(group) => (
            <CarCard
              car={group.cars[0]}
              ar={ar}
              saved={savedCars.has(group.key)}
              onToggleSaved={() => toggleSaved(group.key)}
              // The card opens the very listing it shows (the model's cheapest in the city), not the nearest office's: the price on the card is that listing's monthly price.
              href={branchHref(group.key, group.cars[0].id, monthlyTrip)}
              branches={countBranches(group.cars)}
              days={MONTHLY_DAYS}
              offerLabel={T(`${monthlyDiscountOf(group.cars[0]) ?? 0}% off`, `خصم ${monthlyDiscountOf(group.cars[0]) ?? 0}٪`, ar)}
            />
          )}
        />
      </Reveal>
    </Section>
  );
}

/* ── Why Maarkbh (renter benefits) ─────────────────────────────────── */

const WHY: {
  icon: LucideIcon;
  titleEn: string;
  titleAr: string;
  bodyEn: string;
  bodyAr: string;
  color: "blue" | "mint" | "violet" | "warning" | "neutral";
  gradient?: "brand" | "hero";
  span: string;
  /** The large card's artwork: drawn over the card's brand gradient. */
  art?: "offices";
}[] = [
  {
    icon: Search,
    titleEn: "Find the nearest offices",
    titleAr: "ابحث عن أقرب المكاتب",
    bodyEn: "See the offices near you and send your request straight to them.",
    bodyAr: "اعرف المكاتب القريبة منك وأرسل طلبك لها مباشرة.",
    color: "blue",
    gradient: "brand",
    span: "sm:col-span-2 lg:col-span-1 lg:row-span-2",
    art: "offices",
  },
  {
    icon: Clock,
    titleEn: "Book any time",
    titleAr: "احجز في أي وقت",
    bodyEn:
      "Self-service booking 24/7, no phone calls or WhatsApp back-and-forth.",
    bodyAr: "حجز ذاتي على مدار الساعة، بدون اتصالات أو مراسلات واتساب.",
    color: "mint",
    span: "lg:col-span-1",
  },
  {
    icon: CreditCard,
    titleEn: "Pay your way",
    titleAr: "ادفع بالطريقة التي تناسبك",
    bodyEn: "Mada, Visa and Apple Pay, all processed securely.",
    bodyAr: "مدى وفيزا وApple Pay، بمعالجة آمنة.",
    color: "violet",
    span: "lg:col-span-1",
  },
  {
    icon: Wallet,
    titleEn: "Deposit, not a charge",
    titleAr: "تأمين مؤقت لا خصم",
    bodyEn:
      "The deposit is a hold on your card, released within 3 working days of returning the car.",
    bodyAr:
      "التأمين حجز مؤقت على بطاقتك يُرفع خلال 3 أيام عمل من إرجاع السيارة.",
    color: "warning",
    span: "lg:col-span-1",
  },
  {
    icon: MapPin,
    titleEn: "Tracked, reminded",
    titleAr: "تتبّع وتذكير",
    bodyEn:
      "Return reminders before time runs out, so late fees never surprise you.",
    bodyAr: "تذكيرات بالإرجاع قبل انتهاء الوقت، فلا تفاجئك غرامة تأخير.",
    color: "blue",
    span: "lg:col-span-1",
  },
];

/** Glassy 3D-style art for the small "why" cards, drawn as layered gradients with a specular highlight and a soft ground shadow, on a transparent
 *  background (the picture card has a 3D render; these are the same family). */
function Why3D({ kind }: { kind: "clock" | "card" | "wallet" | "pin" }) {
  const id = useId().replace(/:/g, "");
  const u = (n: string) => `url(#${id}${n})`;
  return (
    <svg viewBox="0 0 200 200" className="why-art h-full w-full overflow-visible" aria-hidden="true">
      <defs>
        <filter id={`${id}s`} x="-30%" y="-100%" width="160%" height="300%">
          <feGaussianBlur stdDeviation="6" />
        </filter>
        <linearGradient id={`${id}a`} x1="0" y1="0" x2="1" y2="1">
          {kind === "clock" && (<><stop offset="0" stopColor="#C9F6F0" /><stop offset="1" stopColor="#35AEA3" /></>)}
          {kind === "card" && (<><stop offset="0" stopColor="#B79BF5" /><stop offset="0.55" stopColor="#6E5BE0" /><stop offset="1" stopColor="#4171E2" /></>)}
          {kind === "wallet" && (<><stop offset="0" stopColor="#F9D08A" /><stop offset="1" stopColor="#D8842A" /></>)}
          {kind === "pin" && (<><stop offset="0" stopColor="#9DBBFF" /><stop offset="1" stopColor="#3558D0" /></>)}
        </linearGradient>
        <linearGradient id={`${id}b`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FFFFFF" stopOpacity="0.98" />
          <stop offset="1" stopColor="#DDE8FF" stopOpacity="0.85" />
        </linearGradient>
        <clipPath id={`${id}k`}><rect x="26" y="52" width="148" height="96" rx="17" /></clipPath>
        <linearGradient id={`${id}c`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FFF1CF" />
          <stop offset="1" stopColor="#EDAE45" />
        </linearGradient>
      </defs>
      <ellipse className="why-shadow" cx="100" cy="178" rx="56" ry="9" fill="#0F1430" opacity="0.25" filter={u("s")} />
      {kind === "pin" && (
        <>
          <ellipse className="why-ripple" cx="100" cy="176" rx="22" ry="7" />
          <ellipse className="why-ripple b" cx="100" cy="176" rx="22" ry="7" />
        </>
      )}
      <g className="why-float">
      {kind === "clock" && (
        <g className="why-clock">
          <circle className="why-pulse" cx="100" cy="96" r="72" />
          <circle cx="100" cy="96" r="72" fill={u("a")} />
          <circle cx="100" cy="96" r="57" fill="#F4FFFD" opacity="0.96" />
          <circle cx="100" cy="96" r="57" fill="none" stroke="#35AEA3" strokeOpacity="0.25" strokeWidth="2" />
          {[0, 90, 180, 270].map((a) => (
            <rect key={a} x="97.5" y="44" width="5" height="10" rx="2.5" fill="#35AEA3" opacity="0.7" transform={`rotate(${a} 100 96)`} />
          ))}
          <g className="why-hand why-min"><path className="why-hand" d="M100 96 V58" stroke="#23847B" strokeWidth="7" strokeLinecap="round" /></g>
          <path d="M100 96 L126 110" stroke="#23847B" strokeWidth="7" strokeLinecap="round" />
          <circle cx="100" cy="96" r="6" fill="#23847B" />
          <path d="M44 74 A58 58 0 0 1 90 40" fill="none" stroke="#fff" strokeOpacity="0.75" strokeWidth="6" strokeLinecap="round" />
        </g>
      )}
      {kind === "card" && (
        <g transform="rotate(-12 100 100)"><g className="why-card-body">
          <rect x="26" y="52" width="148" height="96" rx="17" fill={u("a")} />
          <rect x="26" y="72" width="148" height="18" fill="#0F1430" opacity="0.3" />
          <rect x="44" y="104" width="30" height="23" rx="5" fill={u("c")} />
          <rect x="44" y="134" width="64" height="6" rx="3" fill="#fff" opacity="0.6" />
          <polygon points="84,52 122,52 70,148 32,148" fill="#fff" opacity="0.14" />
          <g clipPath={u("k")}><rect className="why-shine" x="10" y="40" width="46" height="120" fill="#fff" opacity="0.5" /></g>
          <rect x="27" y="53" width="146" height="94" rx="16" fill="none" stroke="#fff" strokeOpacity="0.55" strokeWidth="1.5" />
          <g transform="translate(166 56)"><g className="why-ok">
            <circle r="17" fill="#2FC48D" stroke="#fff" strokeWidth="4" />
            <path d="M-7 1l5 5 9-11" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          </g></g>
        </g></g>
      )}
      {kind === "wallet" && (
        <>
          <g className="why-coin">
            <circle cx="104" cy="74" r="24" fill={u("c")} />
            <circle cx="104" cy="74" r="16" fill="none" stroke="#C4891F" strokeWidth="2.5" opacity="0.7" />
            <path d="M104 65v18M97 74h14" stroke="#C4891F" strokeWidth="3" strokeLinecap="round" />
          </g>
          <path className="why-spark" d="M160 40l4 10 10 4-10 4-4 10-4-10-10-4 10-4z" fill="#F6B73C" />
          <g className="why-wallet">
          <rect x="32" y="62" width="136" height="98" rx="20" fill={u("a")} />
          <path d="M32 88 Q32 62 58 62 H148 Q168 62 168 82 V98 H32 Z" fill={u("c")} opacity="0.95" />
          <rect x="120" y="106" width="56" height="36" rx="13" fill="#B26E1D" opacity="0.92" />
          <circle cx="142" cy="124" r="7.5" fill={u("c")} />
          <path d="M42 72 H108 L88 152 H42 Z" fill="#fff" opacity="0.14" />
          <rect x="33" y="63" width="134" height="96" rx="19" fill="none" stroke="#fff" strokeOpacity="0.5" strokeWidth="1.5" />
          </g>
        </>
      )}
      {kind === "pin" && (
        <g className="why-pin">
          <path d="M100 18 C65 18 42 45 42 77 C42 114 100 172 100 172 C100 172 158 114 158 77 C158 45 135 18 100 18 Z" fill={u("a")} />
          <circle cx="100" cy="77" r="26" fill={u("b")} />
          <circle cx="100" cy="77" r="26" fill="none" stroke="#3558D0" strokeOpacity="0.2" strokeWidth="2" />
          <path d="M62 58 C69 40 85 30 102 30" fill="none" stroke="#fff" strokeOpacity="0.7" strokeWidth="6" strokeLinecap="round" />
        </g>
      )}
      </g>
    </svg>
  );
}

/** The large card's art: a radar around you, four office pins, and a paper plane carrying your request to the nearest one (CSS motion path). */
function OfficesArt() {
  const id = useId().replace(/:/g, "");
  const u = (n: string) => `url(#${id}${n})`;
  const flight = "M200 168 C222 96, 268 78, 312 92";
  const pin = (x: number, y: number, k: string, near = false) => (
    <g key={k} transform={`translate(${x} ${y})`}>
      <ellipse cx="0" cy="2" rx="14" ry="4" fill="#0B2A85" opacity="0.35" filter={u("s")} />
      {near && <ellipse className="why-ripple" cx="0" cy="0" rx="18" ry="5.5" style={{ stroke: "#fff" }} />}
      <g className={near ? "why-pin-b" : "why-pin-a"}>
        <path d="M0 0C-9-12-19-22-19-34A19 19 0 1 1 19-34C19-22 9-12 0 0Z" fill={u("p")} stroke="#fff" strokeOpacity="0.8" strokeWidth="1.5" />
        <circle cx="0" cy="-34" r="11" fill="#fff" />
        <rect x="-5" y="-40" width="10" height="12" rx="1.8" fill="#2F5FE0" />
        <rect x="-2.5" y="-37" width="2" height="2" fill="#fff" /><rect x="0.5" y="-37" width="2" height="2" fill="#fff" />
        <rect x="-2.5" y="-33" width="2" height="2" fill="#fff" /><rect x="0.5" y="-33" width="2" height="2" fill="#fff" />
        {near && (
          <g transform="translate(15 -52)"><g className="why-ok">
            <circle r="9" fill="#2FC48D" stroke="#fff" strokeWidth="2.5" />
            <path d="M-3.5 .5l2.8 2.8 5-6" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          </g></g>
        )}
      </g>
    </g>
  );
  return (
    <svg viewBox="0 0 400 320" preserveAspectRatio="xMidYMid meet" className="why-art why-offices h-full w-full overflow-visible" aria-hidden="true">
      <defs>
        <filter id={`${id}s`} x="-30%" y="-100%" width="160%" height="300%"><feGaussianBlur stdDeviation="4" /></filter>
        <linearGradient id={`${id}p`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#F2FCFF" /><stop offset="1" stopColor="#8FC7F7" /></linearGradient>
      </defs>
      {/* faint street map */}
      <g fill="none" stroke="#fff" strokeOpacity="0.16" strokeWidth="2" strokeLinecap="round">
        <path d="M0 228C80 206 150 250 230 222S350 190 400 206" /><path d="M60 0C84 80 70 160 110 320" /><path d="M300 0C284 90 330 190 296 320" /><path d="M0 110C90 126 170 92 400 150" />
      </g>
      {/* radar around you */}
      <g>
        <circle className="why-ring" cx="200" cy="170" r="46" fill="none" stroke="#fff" strokeWidth="2" />
        <circle className="why-ring b" cx="200" cy="170" r="46" fill="none" stroke="#fff" strokeWidth="2" />
        <circle className="why-ring c" cx="200" cy="170" r="46" fill="none" stroke="#fff" strokeWidth="2" />
        <circle cx="200" cy="170" r="46" fill="#fff" fillOpacity="0.1" />
      </g>
      {pin(96, 150, "a")}
      {pin(130, 268, "c")}
      {pin(292, 272, "d")}
      <path className="why-route" d={flight} fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeDasharray="2 9" />
      {pin(312, 128, "b", true)}
      {/* you */}
      <circle cx="200" cy="170" r="11" fill="#fff" fillOpacity="0.9" />
      <circle cx="200" cy="170" r="6.5" fill="#2F5FE0" />
      {/* the request, as a paper plane */}
      <g className="why-plane" style={{ offsetPath: `path("${flight}")` }}>
        <path d="M16 0L-12-10L-6 0L-12 10Z" fill="#fff" />
        <path d="M16 0L-6 0L-12 10Z" fill="#CFE0FB" />
      </g>
    </svg>
  );
}

/** Which 3D art each small card shows. */
const WHY_ART = new Map<unknown, "clock" | "card" | "wallet" | "pin">([[Clock, "clock"], [CreditCard, "card"], [Wallet, "wallet"], [MapPin, "pin"]]);

function WhySection() {
  const { dir } = useAdmin();
  const ar = dir === "rtl";
  // Like the partner capsules: the cards grow in (from 92%, fading up) one after the other when the panel scrolls into view.
  const panelRef = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = panelRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setSeen(true);
          io.disconnect();
        }
      },
      { threshold: 0.15 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  // Side cards in reading order: payment + tracking on the start side, booking + deposit on the end side.
  const sideCards = ["Pay your way", "Tracked, reminded", "Book any time", "Deposit, not a charge"].map((t) => WHY.find((w) => w.titleEn === t)!);
  // Pointer position inside a card (-1..1) drives the art's parallax; a tap plays the hover motion on touch screens.
  const onMove = (e: React.PointerEvent<HTMLElement>) => {
    const el = e.currentTarget;
    const r = el.getBoundingClientRect();
    el.style.setProperty("--mx", String(((e.clientX - r.left) / r.width - 0.5) * 2));
    el.style.setProperty("--my", String(((e.clientY - r.top) / r.height - 0.5) * 2));
  };
  const onLeave = (e: React.PointerEvent<HTMLElement>) => {
    e.currentTarget.style.setProperty("--mx", "0");
    e.currentTarget.style.setProperty("--my", "0");
  };
  const onTap = (e: React.MouseEvent<HTMLElement>) => {
    if (window.matchMedia("(hover: hover)").matches) return;
    const el = e.currentTarget;
    el.dataset.on = "true";
    window.setTimeout(() => delete el.dataset.on, 2200);
  };
  // One card of the grid; the picture card (the large one) is laid out apart from the rest.
  const renderWhy = ({ icon: Icon, titleEn, titleAr, bodyEn, bodyAr, color, gradient, span, art }: (typeof WHY)[number], i: number) => {
    const feature = span.includes("row-span-2");
    return (
      <li
        key={titleEn}
        className={`${art ? "flex w-full" : `flex ${span}`} transition-[opacity,transform] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]`}
        style={{ opacity: seen ? 1 : 0, transform: seen ? "none" : "scale(0.92)", transitionDelay: seen ? `${i * 80}ms` : "0ms" }}
      >
        <Card
          hover={false}
          shadow={false}
          variant={gradient ? "gradient" : "outline-tonal"}
          color={color}
          gradient={gradient ?? "brand"}
          tabIndex={0}
          onPointerMove={onMove}
          onPointerLeave={onLeave}
          onClick={onTap}
          className={`why-card flex w-full flex-col !border-transparent transition-transform duration-300 ${art ? "justify-end !border-0" : "min-h-[10.5rem] justify-start md:min-h-[15rem]"} relative overflow-hidden
           !rounded-[28px] !p-5 md:!rounded-[36px] md:!p-8`}
        >
          {art && (
            <div aria-hidden="true" className="why-pic pointer-events-none absolute inset-x-0 top-0 h-[74%]">
              <OfficesArt />
            </div>
          )}
          {art && <span aria-hidden="true" className="why-glint" />}
          {!art && !gradient && WHY_ART.has(Icon) && (
            // 3D art on a transparent background, inside the card (so its ground shadow shows), at the end-bottom corner.
            <div aria-hidden="true" className="pointer-events-none absolute bottom-3 end-3 h-24 w-24 transition-transform duration-300 ease-out md:bottom-5 md:end-5 md:h-32 md:w-32" style={{ transform: "translate(calc(var(--mx, 0) * -7px), calc(var(--my, 0) * -5px))" }}>
              <Why3D kind={WHY_ART.get(Icon)!} />
            </div>
          )}
          <div className={`relative ${!art && !gradient && WHY_ART.has(Icon) ? "max-md:pe-24" : ""}`}>
            <h3
              className={`${feature ? "mk-h2" : "mk-card-title"} ${gradient ? "text-mk-white" : "text-mk-fg"}`}
            >
              {T(titleEn, titleAr, ar)}
            </h3>
            <CardBody
              className={`mt-2 ${feature ? "mk-body-lg" : ""} ${gradient ? "!text-mk-white/85" : ""}`}
            >
              {T(bodyEn, bodyAr, ar)}
            </CardBody>
          </div>
        </Card>
      </li>
    );
  };

  return (
    <section id="why" className="relative z-10 scroll-mt-20 bg-mk-bg px-4">
      {/* The frosted surface is fluid: it runs the width of the page less a 16px margin either side, with 20px round corners, over soft brand colour so
          the frost reads. The heading and the grid sit in a boxed container on it (the hero capsule's width), with the same space above and below. */}
      <div className="relative overflow-hidden rounded-[20px]">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <span className="absolute -top-24 start-[6%] h-80 w-80 rounded-full opacity-60 blur-3xl" style={{ background: "var(--mint-500)" }} />
        <span className="absolute -top-16 end-[8%] h-80 w-80 rounded-full opacity-45 blur-3xl" style={{ background: "var(--violet-500)" }} />
      </div>
      <div className="relative w-full bg-mk-blue-100">
        <Reveal>
          <div ref={panelRef} className="mx-auto w-full max-w-[80rem] px-4 py-16 md:px-6 md:py-24">
            <div className="pb-8 md:pb-12">
              <SectionHeading
                center
                eyebrow={T("Why Maarkbh", "لماذا مركبة", ar)}
                title={T(
                  "Renting should feel this easy",
                  "التأجير يجب أن يكون بهذه السهولة",
                  ar,
                )}
                lead={T(
                  "One place instead of calling office after office — with clear prices and nothing hidden.",
                  "مكان واحد بدل الاتصال بمكتب بعد مكتب — بأسعار واضحة ودون مفاجآت.",
                  ar,
                )}
              />
            </div>
            {/* Three columns on desktop: two cards | the picture card, centred and wider | two cards. The picture card leads on smaller screens. */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-[1fr_1.3fr_1fr]">
              <ul className="m-0 flex min-h-[26rem] list-none p-0 md:col-span-2 lg:order-2 lg:col-span-1 lg:h-[560px]">{WHY.filter((w) => w.art).map((w) => renderWhy(w, 0))}</ul>
              <ul className="m-0 grid list-none grid-cols-1 gap-4 p-0 lg:order-1 lg:h-[560px] lg:grid-rows-2">{sideCards.slice(0, 2).map((w, i) => renderWhy(w, i + 1))}</ul>
              <ul className="m-0 grid list-none grid-cols-1 gap-4 p-0 lg:order-3 lg:h-[560px] lg:grid-rows-2">{sideCards.slice(2).map((w, i) => renderWhy(w, i + 3))}</ul>
            </div>
          </div>
        </Reveal>
      </div>
      </div>
    </section>
  );
}

/* ── For rental offices (cross-link to the B2B page) ───────────────── */

/* ── Partners ──────────────────────────────────────────────────────── */

/** Reveals what it wraps through a big circle that opens from its centre as the page scrolls it into view: the circle is a mask, so the section
 *  appears inside it and the circle's edge sweeps out past the corners. Shows plainly with reduced motion. */
function CircleReveal({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    const update = () => {
      raf = 0;
      const { top, width, height } = el.getBoundingClientRect();
      const vh = window.innerHeight;
      // 0 while the section's top is still at the bottom of the screen, 1 once it has risen by 60% of its own height.
      const p = Math.min(1, Math.max(0, (vh * 0.9 - top) / (height * 0.6)));
      const eased = 1 - (1 - p) ** 3;
      el.style.clipPath = p >= 1 ? "none" : `circle(${(eased * Math.hypot(width, height)) / 2}px at 50% 50%)`;
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);
  return <div ref={ref}>{children}</div>;
}

function PartnersSection() {
  const { dir } = useAdmin();
  const ar = dir === "rtl";
  /* The partner offices come from POST /api/offices/search. The endpoint
   *  requires a place, so the country (Saudi Arabia, resolved through the
   *  documented locations suggest) scopes the search to the whole network —
   *  the section predates any trip/location context. */
  const [items, setItems] = useState<OfficeSearchItem[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const ctrl = new AbortController();
    void (async () => {
      try {
        const country = (
          await suggestPlaces({
            q: "Saudi Arabia",
            placeTypes: ["Country"],
            limit: 3,
            signal: ctrl.signal,
          })
        ).find((i) => i.placeType === "Country");
        if (!country) {
          setFailed(true);
          return;
        }
        const res = await searchOffices(
          {
            placeId: country.placeId,
            placeType: "Country",
            lat: null,
            lng: null,
            pageNumber: 1,
            pageSize: 50,
          },
          { signal: ctrl.signal },
        );
        if (!ctrl.signal.aborted) setItems(res.data?.items ?? []);
      } catch (err) {
        if (!ctrl.signal.aborted && !isApiAbortError(err)) setFailed(true);
      }
    })();
    return () => ctrl.abort();
  }, []);

  // Filter the partners by city; the circle's figures follow the filter.
  // `0` buckets the (rare) office whose cityPlaceId is missing.
  const all = items ?? [];
  const [city, setCity] = useState<number | "all">("all");
  const cities = Array.from(new Set(all.map((o) => o.cityPlaceId ?? 0)))
    .sort((a, b) => a - b)
    .map((id) => ({
      id,
      name: placeCityName(id || null),
      count: all.filter((o) => (o.cityPlaceId ?? 0) === id).length,
    }));
  const visible = city === "all" ? all : all.filter((o) => (o.cityPlaceId ?? 0) === city);
  return (
    <CircleReveal>
    <Section id="partners" className="bg-mk-blue-50/60">
      <Reveal>
        <SectionHeading
          center
          eyebrow={T("Our partners", "شركاؤنا", ar)}
          title={T(
            "Verified rental offices you can trust",
            "مكاتب تأجير موثّقة تثق بها",
            ar,
          )}
          lead={T(
            "Every car on Maarkbh is listed by a licensed rental office that issues its contracts through Tajeer.",
            "كل سيارة على مركبة يعرضها مكتب تأجير مرخّص يصدر عقوده عبر منصة تأجير.",
            ar,
          )}
        />
      </Reveal>
      <Reveal delayMs={80}>
        {items != null && items.length > 0 && (
          <div role="group" aria-label={T("Filter by city", "تصفية حسب المدينة", ar)} className="mt-8 flex flex-wrap justify-center gap-2 md:mt-10">
            <Chip size="md" active={city === "all"} aria-pressed={city === "all"} onClick={() => setCity("all")}>
              {T(`All (${all.length})`, `الكل (${all.length})`, ar)}
            </Chip>
            {cities.map((c) => (
              <Chip key={c.id} size="md" active={city === c.id} aria-pressed={city === c.id} onClick={() => setCity(c.id)}>
                {c.name ? T(c.name.en, c.name.ar, ar) : T("Other", "أخرى", ar)} ({c.count})
              </Chip>
            ))}
          </div>
        )}
        {/* The capsules of the offices in view. */}
        <div key={city} className="mt-10 flex flex-col items-center md:mt-14">
          {items == null && !failed && (
            <p className="mk-caption text-mk-ink-500">
              {T("Loading offices…", "جارٍ تحميل المكاتب…", ar)}
            </p>
          )}
          {failed && (
            <p className="mk-caption text-mk-ink-500">
              {T("The offices couldn't be loaded right now.", "تعذّر تحميل المكاتب حالياً.", ar)}
            </p>
          )}
          {items != null && items.length === 0 && !failed && (
            <p className="mk-caption text-mk-ink-500">
              {T("No offices to show yet.", "لا توجد مكاتب للعرض بعد.", ar)}
            </p>
          )}
          {items != null && items.length > 0 && <PartnerGrid offices={visible} ar={ar} />}
        </div>
      </Reveal>
    </Section>
    </CircleReveal>
  );
}

/** The capsules. Like the circle, they grow in (from 80%, fading up) one after the other when they scroll into view, and again whenever the
 *  city tab changes (the parent re-keys this grid then). */
function PartnerGrid({ offices, ar }: { offices: OfficeSearchItem[]; ar: boolean }) {
  const ref = useRef<HTMLUListElement>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setSeen(true);
          io.disconnect();
        }
      },
      { threshold: 0.2 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <ul ref={ref} className="flex w-full min-w-0 max-w-[49.5rem] flex-wrap justify-center gap-3">
      {offices.map((o, i) => (
        <li
          key={`${o.tenantId}-${o.branchId}`}
          className="flex w-[calc(33.333%-0.5rem)] transition-[opacity,transform] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
          style={{ opacity: seen ? 1 : 0, transform: seen ? "none" : "scale(0.8)", transitionDelay: seen ? `${i * 70}ms` : "0ms" }}
        >
          <PartnerCapsule office={o} ar={ar} />
        </li>
      ))}
    </ul>
  );
}

/** A partner capsule (real offices/search row): the branch icon in a circle,
 *  then the office name and its city. The contract carries no logo or rating —
 *  nothing is invented. */
function PartnerCapsule({ office, ar }: { office: OfficeSearchItem; ar: boolean }) {
  const city = placeCityName(office.cityPlaceId);
  return (
    <Link href={`/b2c/offices/${office.tenantId}-${office.branchId}`} className="mk-surface group relative flex w-full flex-col items-center gap-2 overflow-hidden rounded-2xl border border-transparent p-3 text-center md:flex-row md:gap-3 md:rounded-pill md:p-2 md:pe-6 md:text-start transition-[translate,border-color,box-shadow] duration-300 ease-out hover:-translate-y-1 hover:border-mk-blue-500/50 hover:ring-4 hover:ring-mk-blue-500/10 no-underline">
      {/* A blue wash that fades in under the content on hover. */}
      <span aria-hidden="true" className="pointer-events-none absolute inset-0 bg-mk-blue-500/10 opacity-0 transition-opacity duration-300 ease-out group-hover:opacity-100" />
      <span className="relative grid size-11 shrink-0 place-items-center !rounded-full bg-mk-blue-500/10 text-mk-blue-600 transition-transform duration-300 ease-out group-hover:scale-110">
        <Building2 size={20} aria-hidden="true" />
      </span>
      <span className="relative flex min-w-0 flex-col items-center md:items-start">
        <span className="mk-body-sm line-clamp-2 font-medium text-mk-ink-900 md:line-clamp-none md:truncate">
          {T(office.nameEn, office.nameAr, ar)}
        </span>
        {city && (
          <span className="mk-caption flex items-center gap-1.5 text-mk-ink-500">
            <MapPin size={11} aria-hidden="true" />
            <span className="truncate">{T(city.en, city.ar, ar)}</span>
          </span>
        )}
      </span>
    </Link>
  );
}


/* ── FAQ ───────────────────────────────────────────────────────────── */

const FAQ_ITEMS: { qEn: string; qAr: string; aEn: string; aAr: string }[] = [
  {
    qEn: "What do I need to rent a car?",
    qAr: "ماذا أحتاج لاستئجار سيارة؟",
    aEn: "Your national ID or iqama (or passport for visitors), a valid driving licence, and a payment card. You verify once with a mobile OTP and your licence.",
    aAr: "هويتك الوطنية أو إقامتك (أو الجواز للزائر)، ورخصة قيادة سارية، وبطاقة دفع. توثّق مرة واحدة برمز OTP على جوالك وبيانات رخصتك.",
  },
  {
    qEn: "How can I pay?",
    qAr: "كيف أدفع؟",
    aEn: "With Mada, Visa or Apple Pay. Payments are processed securely and you get a confirmation straight away.",
    aAr: "بمدى أو فيزا أو Apple Pay. تُعالَج المدفوعات بأمان وتصلك رسالة تأكيد فوراً.",
  },
  {
    qEn: "What happens to the security deposit?",
    qAr: "ماذا يحدث للتأمين؟",
    aEn: "It is an authorization hold on your card, not a charge. It is released within 3 working days after you return the car.",
    aAr: "هو حجز مؤقت على بطاقتك وليس خصماً. يُرفع خلال 3 أيام عمل بعد إرجاع السيارة.",
  },
  {
    qEn: "What if I return the car late?",
    qAr: "ماذا لو تأخرت في إرجاع السيارة؟",
    aEn: "You get a one-hour grace period. After that, late hours are charged at the daily rate ÷ 8 per hour, and 4 late hours count as a full day. We send reminders before your return time.",
    aAr: "لديك مهلة ساعة. بعدها تُحتسب ساعات التأخير بسعر اليوم ÷ 8 للساعة، وكل 4 ساعات تأخير تعادل يوماً كاملاً. نرسل لك تذكيرات قبل موعد الإرجاع.",
  },
  {
    qEn: "Is my rental contract official?",
    qAr: "هل عقد الإيجار رسمي؟",
    aEn: "Yes. Contracts are issued through the Tajeer platform of the General Authority of Transport, and you sign it with a one-time code.",
    aAr: "نعم. العقود تصدر عبر منصة تأجير التابعة للهيئة العامة للنقل، وتوقّعها برمز تحقق لمرة واحدة.",
  },
];

function FaqSection() {
  const { dir } = useAdmin();
  const ar = dir === "rtl";
  const items: AccordionItem[] = FAQ_ITEMS.map((f) => ({
    question: T(f.qEn, f.qAr, ar),
    answer: T(f.aEn, f.aAr, ar),
  }));
  return (
    <Section id="faq" className="bg-mk-bg-elevated">
      <Reveal>
        <SectionHeading
          center
          eyebrow={T("FAQ", "الأسئلة الشائعة", ar)}
          title={T(
            "Good to know before you book",
            "أشياء مفيدة قبل أن تحجز",
            ar,
          )}
        />
      </Reveal>
      <Reveal delayMs={100}>
        {/* 10 of the 12 grid columns on desktop, centred — full width reads too wide for a Q&A list. */}
        <div className="mx-auto w-full lg:w-10/12">
          <Accordion
            items={items}
            variant="divided"
            className="mt-10 md:mt-14"
          />
        </div>
      </Reveal>
    </Section>
  );
}

/* ── Footer ────────────────────────────────────────────────────────── */

export default function B2CLandingPage() {
  useSmoothScroll();
  const [picked, setSearch] = useState<SearchValues>({
    city: "riyadh",
    pickup: "",
    dropoff: "",
    pickupTime: "",
    dropoffTime: "",
  });
  const headerHoverRef = useRef(false);
  const headerHidden = useAutoHideOnScroll(headerHoverRef);
  return (
    // mk-b2b-page: the marketing pages' flat-card (no drop shadow) rule — kept under its original name.
    <div className="mk-b2b-page min-h-screen bg-mk-bg">
      <LandingHeader hidden={headerHidden} hoverRef={headerHoverRef} />
      <main>
        <Hero picked={picked} setSearch={setSearch} />
        <WhySection />
        <FleetSection city={picked.city} />
        <FaqSection />
        <PartnersSection />
      </main>
      <Footer />
    </div>
  );
}

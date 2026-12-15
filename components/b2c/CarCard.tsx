"use client";

import { useRef, useState } from "react";
import { DropdownPortal } from "@/components/ui/DropdownPortal";
import { useDropdownPlacement } from "@/components/ui/useDropdownPlacement";
import Image from "next/image";
import { ArrowLeft, ArrowRight, Building2, Heart } from "lucide-react";
import { Badge, Button, Card, IconButton, Money } from "@/components/ui";
import Link from "next/link";
import { FEATURE_LABEL, generalFeatures, OFFICES, officeFeatures,TRANSMISSION_LABEL, carColor, carPlate, type CARS, type FeatureKey } from "@/lib/b2c/data";
import { OfficeRating } from "@/components/b2c/OfficeMark";
import { listingFleetFile, OVERALL_LABEL } from "@/lib/b2c/fleet";

const T = (en: string, ar: string, isAr: boolean) => (isAr ? ar : en);

export type B2CCar = (typeof CARS)[number];

/** The "+N" of a features row: the features that did not fit, in a small panel that opens on hover, focus or tap. It is a dropdown panel in
 *  every way: the same surface and motion, in a portal, and below or above the pill according to the room there is. */
function MoreFeatures({ keys, ar }: { keys: FeatureKey[]; ar: boolean }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLLIElement>(null);
  const panelRef = useRef<HTMLUListElement>(null);
  const { style } = useDropdownPlacement(open, rootRef, panelRef);
  return (
    <li ref={rootRef} className="relative z-10 shrink-0" onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
      <button
        type="button"
        aria-expanded={open}
        aria-label={T(`${keys.length} more features`, `${keys.length} مميزات أخرى`, ar)}
        onClick={() => setOpen((o) => !o)}
        onBlur={() => setOpen(false)}
        className="mk-caption inline-flex cursor-pointer items-center rounded-pill border-0 bg-mk-ink-100 px-2.5 py-1 text-mk-ink-700 transition-colors duration-base ease-standard hover:bg-mk-ink-200"
      >
        <bdi>+{keys.length}</bdi>
      </button>
      <DropdownPortal>
        <ul
          ref={panelRef}
          role="tooltip"
          style={style}
          className={`mk-surface mk-shadow-menu mk-menu-motion z-[250] m-0 flex min-w-max list-none flex-col gap-2 rounded-md p-3 mk-caption font-medium text-mk-ink-900 ${open ? "open" : ""}`}
        >
          {keys.map((f) => (
            <li key={f}>{T(FEATURE_LABEL[f].en, FEATURE_LABEL[f].ar, ar)}</li>
          ))}
        </ul>
      </DropdownPortal>
    </li>
  );
}



/** The B2C car card: one card per car MODEL, however many branches list it.
 *  Title + save up top, the nearest office (name, rating, distance), the
 *  car's facts (category, seats, gearbox, model year, and on a card titled by its office the colour), the
 *  cut-out car on the card surface, and the number of branches and the price
 *  on the closing row. The title link is stretched over the whole card
 *  (after:inset-0), so the card is one click target and the heart sits above
 *  it. `car` is the group's listing at the nearest office. */
export function CarCard({
  car,
  ar,
  saved,
  onToggleSaved,
  href,
  branches,
  days,
  returnFee = 0,
  driverFee = 0,
  periodLabel,
  km = null,
  layout = "grid",
  showOffice = true,
  showFeatures = false,
  modelCars,
  titleBy = "car",
  variantFacts = false,
  showPlate = false,
  hideSeats = false,
  hideGearbox = false,
  priceFrom = false,
  badge = "both",
  bookLabel,
  offerLabel,
  tripTotal,
}: {
  car: B2CCar;
  ar: boolean;
  saved: boolean;
  onToggleSaved: () => void;
  /** Car-details page this card opens. */
  href: string;
  /** How many branches (offices) have this car available (omitted on the page that already lists them). */
  branches?: number;
  /** Trip length from the search dates — adds a "total for N days" line. */
  days?: number;
  /** Fee for returning in another city (SAR per booking), added to the total when the search asked for it. */
  returnFee?: number;
  /** The driver's fee (SAR per day) when the search asked for a car with a driver: added to the daily rate, so the total includes it. */
  driverFee?: number;
  /** What the total covers when it isn't told in days (a trip with a driver: its destinations or hours). */
  periodLabel?: string;
  /** Distance from the searched city to this office, in km (omitted when unknown). */
  km?: number | null;
  /** "list" lays the card out as one horizontal row (image · details · price). */
  layout?: "grid" | "list";
  /** Show the office (name, rating, distance). Off on the search results, which list models; on for the page of a model's offices. */
  showOffice?: boolean;
  /** The price is the lowest among the model's offices: a "starts from" line above it. */
  priceFrom?: boolean;
  /** What the card is titled with: the car (results), or the office when the page above already names the car (a model's offices). */
  titleBy?: "car" | "office";
  /** Name the model year and colour in the facts line (an office's own cars of one model, where those tell them apart). */
  variantFacts?: boolean;
  /** One particular car (an office's list): its plate joins the facts. */
  showPlate?: boolean;
  /** The seats or the gearbox are said by the page around the card (every car on it shares them). */
  hideSeats?: boolean;
  hideGearbox?: boolean;
  /** Show the features: an office's own on its card, or the model's general ones when `modelCars` is passed (the results). */
  showFeatures?: boolean;
  /** A model card in the results: the model's cars at every office. Its general features are those every office has. */
  modelCars?: B2CCar[];
  /** Which badge the card carries: "tag" (what the model is known for) on top only, "condition" on top only, or "both" (condition on top, tag below). */
  badge?: "tag" | "condition" | "both";
  /** Adds a quiet "book" button on the closing row; the card-wide link already opens the same page. */
  bookLabel?: string;
  /** A monthly offer: its discount, as the badge beside the heart (in place of the condition / tag badge). */
  offerLabel?: string;
  /** The backend's total for the trip (search `tripTotalFrom`) — replaces the per-day × days multiplication when it exists. */
  tripTotal?: number;
}) {
  const list = layout === "list";
  const rate = car.perDay + driverFee;
  const total = tripTotal ?? rate * (days ?? 1) + returnFee;
  // Under a total only what it covers is said, never the sum behind it.
  const period =
    periodLabel ??
    (days === 1 ? T("For 1 day", "لمدة يوم", ar) : days === 2 ? T("For 2 days", "لمدة يومين", ar) : T(`For ${days} days`, `لمدة ${days} أيام`, ar));

  // The car's tag (what it is known for): a small badge beside the heart.
  const tagBadge = (
    <Badge variant={car.tag.variant} size="sm" className="gap-1 whitespace-nowrap">
      <car.tag.icon size={11} aria-hidden="true" />
      {T(car.tag.en, car.tag.ar, ar)}
    </Badge>
  );

  // The condition, as a badge beside the save heart.
  const conditionBadge = (
    <Badge variant={OVERALL_LABEL[listingFleetFile(car).overall].variant} size="sm" className="whitespace-nowrap">
      {T(OVERALL_LABEL[listingFleetFile(car).overall].en, OVERALL_LABEL[listingFleetFile(car).overall].ar, ar)}
    </Badge>
  );

  // The car's facts: one line. For one particular car the plate closes it, and the line never wraps.
  const facts = (
    <p className={`mk-caption mt-0.5 text-mk-ink-500 ${showPlate ? "truncate" : "flex flex-wrap items-center gap-x-2"}`}>
      <span>
        {[
          ...(hideSeats ? [] : [`${car.seats} ${T("seats", "مقاعد", ar)}`]),
          ...(hideGearbox ? [] : [T(TRANSMISSION_LABEL[car.transmission].en, TRANSMISSION_LABEL[car.transmission].ar, ar)]),
          // The model year, as a bare number: on a card titled by its office, and on one that stands for a particular car or variant.
          ...(titleBy === "office" || showPlate || variantFacts ? [`${car.year}`] : []),
          // On the office list every card is the same model, so the colour is what tells the cars apart.
          ...(titleBy === "office" || variantFacts ? [T(carColor(car).en, carColor(car).ar, ar)] : []),
        ].join(" · ")}
      </span>
      {showPlate && (
        <>
          {" · "}
          <bdi aria-label={T("Plate", "اللوحة", ar)}>
            {T(carPlate(car).en, carPlate(car).ar, ar)}
          </bdi>
        </>
      )}
    </p>
  );

  const title = (
    <div className="min-w-0">
      <h3 className={`mk-card-title text-mk-ink-900 ${showPlate && !list ? "truncate" : ""}`}>
        <Link
          href={href}
          className="cursor-pointer text-start text-inherit no-underline after:absolute after:inset-0 after:rounded-[inherit] focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-mk-blue-500"
        >
          {titleBy === "office" ? T(OFFICES[car.office].en, OFFICES[car.office].ar, ar) : T(car.nameEn, car.nameAr, ar)}
        </Link>
      </h3>
      {/* The office: its name (unless it already titles the card), rating and how far it is — one line under the title. */}
      {showOffice && titleBy !== "office" && (
        <p className="mk-caption mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-mk-ink-700">
          <span className="font-medium">{T(OFFICES[car.office].en, OFFICES[car.office].ar, ar)}</span>
          <OfficeRating office={car.office} />
          {km !== null && <span className="text-mk-ink-500">{T(`${km.toFixed(1)} km away`, `يبعد ${km.toFixed(1)} كم`, ar)}</span>}
        </p>
      )}
      {/* On a card titled by its office the rating and the distance have a line of their own under the title, and the facts another: the same 2px
          step from the title to each. */}
      {titleBy === "office" && showOffice && (
        <p className="mk-caption mt-0.5 flex flex-wrap items-center gap-x-2 text-mk-ink-500">
          <OfficeRating office={car.office} />
          {km !== null && <span>· {T(`${km.toFixed(1)} km away`, `يبعد ${km.toFixed(1)} كم`, ar)}</span>}
        </p>
      )}
      {/* A grid card of one particular car shows its facts across the whole card, below this row (see `facts`). */}
      {(!showPlate || list) && facts}
    </div>
  );

  // Heart burst: the pop/ring/particles mount only while saved, so each save replays them; un-saving just clears the fill.
  const heart = (
    <IconButton
      variant="ghost"
      className={`relative z-10 shrink-0 !h-[18px] !w-[18px] !p-0 after:absolute after:-inset-[3px] after:content-[''] hover:!bg-transparent hover:!scale-110 active:!scale-95 ${saved ? "!text-mk-danger" : ""}`}
      aria-pressed={saved}
      aria-label={saved ? T("Remove from saved", "إزالة من المحفوظات", ar) : T("Save car", "حفظ السيارة", ar)}
      onClick={() => onToggleSaved()}
    >
      {saved && (
        <>
          <i className="mk-heart-ring" aria-hidden="true" />
          {[0, 60, 120, 180, 240, 300].map((a) => (
            <i key={a} className="mk-heart-spark" style={{ "--a": `${a}deg` } as React.CSSProperties} aria-hidden="true" />
          ))}
        </>
      )}
      <Heart size={17} fill={saved ? "currentColor" : "none"} className={saved ? "mk-heart-pop" : ""} />
    </IconButton>
  );

  // Background-free cut-outs with the ground shadow baked into the file
  // (public/assets/cars/*_cutout.webp), sitting directly on the card surface.
  // The office fleet screens show these same files (CAR_CUTOUTS in lib/data.ts).
  // pointer-events-none: the transform lifts the picture above the title link's card-wide overlay, so without it a click on the car would miss the link.
  // The cut-outs carry more empty room (the ground shadow) under the car than above it, so in the grid card the picture sits 8px lower to even out
  // what the eye sees above and below the car.
  // unoptimized: served at full source resolution instead of Next's re-compressed resize, so they stay sharp.
  const image = (
    <div className={list ? "flex h-24 items-center justify-center sm:w-40 sm:shrink-0" : "my-2 flex h-32 shrink-0 items-center justify-center"}>
      {/* The files' ground shadow still has a faint trace (alpha 3-5%) on their last rows, which shows as a hard straight edge under the car: the mask
          fades the bottom of the picture out, so the shadow ends softly instead of being cut. */}
      <Image
        src={car.img}
        alt=""
        width={1000}
        height={500}
        unoptimized
        className={`pointer-events-none w-full object-contain ${list ? "h-full" : "h-32"}`}
        style={{ WebkitMaskImage: "linear-gradient(to bottom, #000 85%, transparent)", maskImage: "linear-gradient(to bottom, #000 85%, transparent)" }}
      />
    </div>
  );

  const branchLine = branches === undefined ? null : (
    <p className={`mk-caption flex items-center gap-1 font-medium text-mk-ink-700 ${list ? "mt-3" : ""}`}>
      <Building2 size={13} aria-hidden="true" />
      {branches === 1 ? T("Available at 1 branch", "متوفرة في فرع واحد", ar) : T(`Available at ${branches} branches`, `متوفرة في ${branches} فروع`, ar)}
    </p>
  );

  const fromLine = priceFrom ? <p className="mk-caption text-mk-ink-500">{T("Starts from", "يبدأ من", ar)}</p> : null;

  // With a trip (search dates) the price is the total for those days — the per-day rate is not repeated.
  // Without one (landing page) it falls back to the daily rate.
  const priceBlock = days ? (
    <div className="text-end">
      {fromLine}
      <p className="flex items-center justify-end gap-2">
        {car.wasPerDay && <span className="mk-body-sm text-mk-ink-400 line-through">{((car.wasPerDay + driverFee) * days).toLocaleString("en-US")}</span>}
        <Money size={15} className="mk-h3 text-mk-ink-900">{total.toLocaleString("en-US")}</Money>
      </p>
      <p className="mk-caption text-mk-ink-500">{period}</p>
    </div>
  ) : (
    <div className="text-end">
      {fromLine}
      <p className="flex items-center justify-end gap-2">
        {car.wasPerDay && <span className="mk-body-sm text-mk-ink-400 line-through">{car.wasPerDay + driverFee}</span>}
        <Money size={15} className="mk-h3 text-mk-ink-900">{rate}</Money>
      </p>
      <p className="mk-caption text-mk-ink-500">{T("Per day · incl. 15% VAT", "لليوم · شامل ضريبة القيمة المضافة 15٪", ar)}</p>
    </div>
  );

  const offerBadge = offerLabel ? (
    <Badge variant="success" size="sm" className="whitespace-nowrap">
      {offerLabel}
    </Badge>
  ) : null;
  const topBadge = offerBadge ?? (badge === "tag" ? tagBadge : conditionBadge);
  const lowerTag = offerBadge ? null : badge === "both" ? tagBadge : null;
  // The features above the booking button. The results card (one per model) shows the general ones, which every office listing the model has;
  // the card of a single office shows what that office offers on its car (car delivery, instant approval, unlimited km...).
  const featureKeys = !showFeatures ? [] : modelCars && modelCars.length > 0 ? generalFeatures(modelCars) : officeFeatures(car);
  // The results card (a model) keeps to a quiet line: at most two features, as plain text between dots. The card of a single office lists all of
  // its features, each a neutral badge with its icon, inline (wrapping to a new line when they do not fit).
  const modelCard = Boolean(modelCars && modelCars.length > 0);
  const FEATURES_SHOWN = 2;
  // The first three features, as badges; no "+N" for the rest.
  const OFFICE_FEATURES_SHOWN = 3;
  const features =
    featureKeys.length === 0 ? null : modelCard ? (
      <ul className="mk-caption m-0 flex list-none flex-wrap items-center gap-x-2 gap-y-1 p-0 font-medium text-mk-ink-700">
        {featureKeys.slice(0, FEATURES_SHOWN).map((f) => (
          <li key={f} className="inline-flex shrink-0 items-center whitespace-nowrap [&:not(:first-child)]:before:me-2 [&:not(:first-child)]:before:text-mk-ink-300 [&:not(:first-child)]:before:content-['·']">
            {T(FEATURE_LABEL[f].en, FEATURE_LABEL[f].ar, ar)}
          </li>
        ))}
        {featureKeys.length > FEATURES_SHOWN && <MoreFeatures keys={featureKeys.slice(FEATURES_SHOWN)} ar={ar} />}
      </ul>
    ) : (
      <ul className="m-0 flex list-none flex-nowrap items-center gap-1 p-0">
        {featureKeys.slice(0, OFFICE_FEATURES_SHOWN).map((f) => (
          <li key={f} className="mk-caption inline-flex shrink-0 items-center whitespace-nowrap rounded-pill bg-mk-ink-100 px-2.5 py-1 text-mk-ink-700 max-sm:px-2">
            {T(FEATURE_LABEL[f].en, FEATURE_LABEL[f].ar, ar)}
          </li>
        ))}
      </ul>
    );

  const Arrow = ar ? ArrowLeft : ArrowRight;
  const bookButton = bookLabel ? (
    <Link href={href} className="group relative z-10 no-underline">
      <Button variant="outline" size="sm" tabIndex={-1} className="gap-2 max-sm:!h-8 max-sm:!gap-1 max-sm:!px-3">
        {bookLabel}
        <Arrow size={14} className={`shrink-0 transition-transform duration-slow ease-standard ${ar ? "md:group-hover:-translate-x-1 md:group-hover/card:-translate-x-1" : "md:group-hover:translate-x-1 md:group-hover/card:translate-x-1"}`} aria-hidden="true" />
      </Button>
    </Link>
  ) : null;

  if (list) {
    return (
      <Card hover={false} className="group/card mk-b2c-card relative flex h-full w-full flex-col gap-4 mk-card-glass !rounded-lg !border-transparent !p-4 md:hover:!-translate-y-1 sm:flex-row sm:items-center sm:gap-6">
        {image}
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3">
            {title}
            <span className="flex items-center gap-2 sm:hidden">{topBadge}{heart}</span>
          </div>
          <div className="mt-1 flex flex-col items-start gap-2">{lowerTag}{branchLine}{features}{bookButton}</div>
        </div>
        <div className="flex items-center justify-between gap-4 sm:flex-col sm:items-end sm:justify-center">
          <span className="flex items-center gap-2 max-sm:hidden">{topBadge}{heart}</span>
          {priceBlock}
        </div>
      </Card>
    );
  }

  // The grid card's price block, at the end side of the closing row: the price over what it covers.
  const gridPrice = (
    <div className={`text-end ${bookLabel ? "min-w-0 max-sm:shrink" : "shrink-0 whitespace-nowrap"}`}>
      {fromLine}
      <p className="flex items-center justify-end gap-2">
        {car.wasPerDay && <span className="mk-body-sm text-mk-ink-400 line-through">{days ? ((car.wasPerDay + driverFee) * days).toLocaleString("en-US") : car.wasPerDay + driverFee}</span>}
        <Money size={15} className="mk-h3 text-mk-ink-900">{days ? total.toLocaleString("en-US") : rate}</Money>
      </p>
      <p className="mk-caption text-mk-ink-500">{days ? period : T("Per day", "لليوم", ar)}</p>
    </div>
  );

  return (
    <Card hover={false} className="group/card mk-b2c-card relative flex h-full w-full flex-col justify-between gap-2 mk-card-glass !rounded-lg !border-transparent !p-4 md:hover:!-translate-y-1.5">
      <div>
        <div className="flex items-start justify-between gap-3">
          {title}
          <div className="flex shrink-0 items-center gap-2">
            {topBadge}
            {heart}
          </div>
        </div>
        {showPlate && facts}
      </div>
      {image}
      {/* An office's card lists all its features on one row across the card, as there is no room for them in a column. */}
      {!modelCard && features}
      {/* Two columns: the features (a model's) and the branches on one side, the price on the other. */}
      <div className={`flex items-end justify-between gap-3 ${variantFacts ? "-mt-1" : ""} ${!modelCard ? "pt-1" : ""}`}>
        <div className={`flex flex-col items-start gap-2 ${bookLabel ? "shrink-0" : "min-w-0"}`}>
          {lowerTag}
          {modelCard && features}
          {branchLine}
          {bookButton}
        </div>
        {gridPrice}
      </div>
    </Card>
  );
}

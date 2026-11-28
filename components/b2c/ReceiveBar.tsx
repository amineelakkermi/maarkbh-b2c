"use client";

import { useState } from "react";
import { Building2, Info, MapPin, MapPinned, Pencil, Trash2 } from "lucide-react";
import { Button, Chip, IconButton } from "@/components/ui";
import { filterChipOutline } from "./CarFilters";
import { CARS, DELIVERY_BASE_FEE, DELIVERY_MAX_KM, DELIVERY_PER_KM, deliveryQuote } from "@/lib/b2c/data";
import { DeliveryMapPopover, type LatLng } from "./DeliveryMapPopover";

const T = (en: string, ar: string, isAr: boolean) => (isAr ? ar : en);

/** The delivery & pickup service filter: collect at the office, or have the car delivered to a spot chosen on the map (it opens
 *  as a dialog, where the location details are written). Picking "collect from me" opens the map again for the collection spot,
 *  even when it is the same place. Distance and fee are not worked out here — they are worked out from the branch once a car is
 *  chosen. Lives in the filters (it gets its group title there); no surface of its own. */
export function ReceiveBar({
  delivering,
  onDeliveringChange,
  address,
  onAddressChange,
  pin,
  onPinChange,
  returnLocked = false,
  returnAtPin,
  onReturnChange,
  collectPin,
  onCollectPinChange,
  collectAddress,
  onCollectAddressChange,
  center,
  radiusKm,
  cityLabel,
  ar,
}: {
  delivering: boolean;
  onDeliveringChange: (v: boolean) => void;
  /** The delivery spot's details, written in the map dialog next to the pin. */
  address: string;
  onAddressChange: (v: string) => void;
  pin: LatLng | null;
  onPinChange: (pin: LatLng | null) => void;
  /** The car is returned in another city: collecting it from the customer's spot (in the pick-up city) is not offered. */
  returnLocked?: boolean;
  /** Return leg: collected from the customer again, or brought back to the office by the customer. */
  returnAtPin: boolean;
  onReturnChange: (v: boolean) => void;
  /** Where the car is collected from — its own map choice. */
  collectPin: LatLng | null;
  onCollectPinChange: (pin: LatLng | null) => void;
  collectAddress: string;
  onCollectAddressChange: (v: string) => void;
  /** Searched city — where the map opens. Without a radius (an airport) delivery is off. */
  center: LatLng;
  radiusKm?: number;
  cityLabel: string;
  ar: boolean;
}) {
  const [mapOpen, setMapOpen] = useState<null | "deliver" | "collect">(null);

  /** The delivery total from the nearest branch to a spot (flat fee + per-km), or null when no branch reaches it. The exact branch is only known once a car is chosen. */
  const nearestQuote = (at: LatLng) =>
    CARS.reduce<ReturnType<typeof deliveryQuote>>((best, car) => {
      const q = deliveryQuote(car, at.lat, at.lng);
      return q && (!best || q.km < best.km) ? q : best;
    }, null);

  /** One card for a map spot, same look empty or filled: dashed with a "choose" button until a spot is picked, then solid with its details and Change / Remove. */
  const spotCard = (opts: { label: string; hint: string; details: string; pinned: boolean; at: LatLng | null; feeLabel: string; onChoose: () => void; onClear: () => void }) =>
    opts.pinned ? (
      <div className="flex flex-col gap-3 rounded-lg border border-dashed border-mk-ink-300 p-3">
        <div className="flex items-center gap-2">
          <div className="flex min-w-0 flex-1 items-start gap-2">
            <MapPin size={15} className="mt-0.5 shrink-0 text-mk-blue-500" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <p className="mk-caption text-mk-ink-500">{opts.label}</p>
              <p className="mk-body-sm break-words text-mk-ink-900">{opts.details || T(`Pinned location in ${cityLabel}`, `موقع محدد على الخريطة في ${cityLabel}`, ar)}</p>
            </div>
          </div>
          <div className="flex shrink-0 gap-1">
            <IconButton size="sm" variant="ghost" aria-label={T("Change", "تغيير", ar)} title={T("Change", "تغيير", ar)} onClick={opts.onChoose}>
              <Pencil size={15} />
            </IconButton>
            <IconButton size="sm" variant="ghost" aria-label={T("Remove", "إزالة", ar)} title={T("Remove", "إزالة", ar)} onClick={opts.onClear}>
              <Trash2 size={15} />
            </IconButton>
          </div>
        </div>
        {/* The fee total for this spot from the nearest branch; the (i) explains how it is worked out. The final amount follows the chosen car's branch. */}
        {(() => {
          const q = opts.at ? nearestQuote(opts.at) : null;
          const how = q
            ? T(
                `SAR ${DELIVERY_BASE_FEE} flat + SAR ${DELIVERY_PER_KM} × ${q.km} km from the nearest branch. The final amount follows the branch of the car you choose (up to ${DELIVERY_MAX_KM} km).`,
                `${DELIVERY_BASE_FEE} ريال ثابتة + ${DELIVERY_PER_KM} ريال × ${q.km} كم من أقرب فرع. يتحدد المبلغ النهائي حسب فرع السيارة التي تختارها (حتى ${DELIVERY_MAX_KM} كم).`,
                ar
              )
            : T(`Delivery is up to ${DELIVERY_MAX_KM} km from a branch; this spot is farther.`, `التوصيل حتى ${DELIVERY_MAX_KM} كم من الفرع، وهذا الموقع أبعد.`, ar);
          return (
            <div className="flex items-center justify-between gap-2 border-t border-dashed border-mk-ink-300 pt-2">
              <span className="mk-caption flex items-center gap-1 text-mk-ink-500">
                {opts.feeLabel}
                <span tabIndex={0} role="img" title={how} aria-label={how} className="inline-flex cursor-help text-mk-ink-400 hover:text-mk-ink-700">
                  <Info size={14} aria-hidden="true" />
                </span>
              </span>
              <span className="mk-label text-mk-ink-900">{q ? T(`SAR ${q.fee}`, `${q.fee} ريال`, ar) : T("Out of range", "خارج النطاق", ar)}</span>
            </div>
          );
        })()}
      </div>
    ) : (
      <div className="flex flex-col gap-3 rounded-lg border border-dashed border-mk-ink-300 p-3">
        <div className="flex items-start gap-2">
          <MapPin size={15} className="mt-0.5 shrink-0 text-mk-blue-500" aria-hidden="true" />
          <p className="mk-caption text-mk-ink-500">{opts.hint}</p>
        </div>
        <Button size="sm" className="w-full" onClick={opts.onChoose}>
          <MapPinned size={14} aria-hidden="true" /> {T("Choose on the map", "اختيار من الخريطة", ar)}
        </Button>
      </div>
    );

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        <Chip size="sm" active={!delivering} aria-pressed={!delivering} className={`flex items-center gap-2 ${filterChipOutline(!delivering)}`} onClick={() => onDeliveringChange(false)}>
          <Building2 size={13} aria-hidden="true" />
          {T("At the office", "من المكتب", ar)}
        </Chip>
        <Chip
          size="sm"
          active={delivering}
          aria-pressed={delivering}
          disabled={!radiusKm}
          title={!radiusKm ? T("Delivery isn't available for airport pick-up", "التوصيل غير متاح للاستلام من المطار", ar) : undefined}
          className={`flex items-center gap-2 ${filterChipOutline(delivering)}`}
          onClick={() => onDeliveringChange(true)}
        >
          <MapPinned size={13} aria-hidden="true" />
          {T("Delivered to me", "توصيل لموقعي", ar)}
        </Chip>
      </div>
      {!radiusKm && <p className="mk-caption text-mk-ink-500">{T("Delivery isn't available for airport pick-up.", "التوصيل غير متاح للاستلام من المطار.", ar)}</p>}

      {delivering && (
        <>
          {/* The delivery address comes from the map (its details are written in the map dialog), not from a field here. */}
          {radiusKm
            ? spotCard({
                label: T("Delivery address", "عنوان التسليم", ar),
                hint: T("Pick the delivery spot on the map. The distance and fee are worked out once you choose a car.", "حدّد موقع التسليم من الخريطة. تُحسب المسافة والرسوم بعد اختيار المركبة.", ar),
                details: address,
                pinned: !!pin,
                at: pin,
                feeLabel: T("Delivery fee", "رسوم التوصيل", ar),
                onChoose: () => setMapOpen("deliver"),
                onClear: () => {
                  onPinChange(null);
                  onAddressChange("");
                },
              })
            : null}
        </>
      )}

      {/* Return is always there: the car can be collected from the customer with or without being delivered. */}
      <div className="flex flex-col gap-2">
        <span className="mk-label text-mk-ink-900">{T("Return", "الإرجاع", ar)}</span>
        <div className="flex flex-wrap gap-2">
          <Chip
            size="sm"
            active={returnAtPin}
            aria-pressed={returnAtPin}
            disabled={!radiusKm || returnLocked}
            title={returnLocked ? T("Not available when you return the car in another city", "غير متاح عند إرجاع السيارة في مدينة أخرى", ar) : !radiusKm ? T("Pick-up from you isn't available for airport pick-up", "الاستلام من موقعك غير متاح للاستلام من المطار", ar) : undefined}
            className={`flex items-center gap-2 ${filterChipOutline(returnAtPin)}`}
            onClick={() => {
              onReturnChange(true);
              // The collection spot is its own choice: the map opens even if it ends up being the delivery spot.
              if (radiusKm) setMapOpen("collect");
            }}
          >
            <MapPinned size={13} aria-hidden="true" />
            {T("From my spot", "من موقعي", ar)}
          </Chip>
          <Chip size="sm" active={!returnAtPin} aria-pressed={!returnAtPin} className={`flex items-center gap-2 ${filterChipOutline(!returnAtPin)}`} onClick={() => onReturnChange(false)}>
            <Building2 size={13} aria-hidden="true" />
            {T("Return it myself", "إرجاع بنفسي", ar)}
          </Chip>
        </div>

        {returnAtPin &&
          radiusKm &&
          spotCard({
            label: T("Pick-up address", "عنوان الاستلام", ar),
            hint: T("Pick the spot where the car is collected from you.", "حدّد المكان الذي تُستلم منه السيارة.", ar),
            details: collectAddress,
            pinned: !!collectPin,
            at: collectPin,
            feeLabel: T("Pick-up fee", "رسوم الاستلام", ar),
            onChoose: () => setMapOpen("collect"),
            onClear: () => {
              onCollectPinChange(null);
              onCollectAddressChange("");
            },
          })}
      </div>

      {radiusKm && (
        <>
          <DeliveryMapPopover
            open={mapOpen === "deliver"}
            onClose={() => setMapOpen(null)}
            center={center}
            radiusKm={radiusKm}
            cityLabel={cityLabel}
            value={pin}
            address={address}
            onApply={(p, a) => {
              onPinChange(p);
              onAddressChange(a);
            }}
            ar={ar}
          />
          <DeliveryMapPopover
            open={mapOpen === "collect"}
            onClose={() => setMapOpen(null)}
            center={center}
            radiusKm={radiusKm}
            cityLabel={cityLabel}
            title={T("Pick-up location", "موقع الاستلام", ar)}
            value={collectPin ?? pin}
            address={collectAddress || (collectPin ? "" : address)}
            onApply={(p, a) => {
              onCollectPinChange(p);
              onCollectAddressChange(a);
            }}
            ar={ar}
          />
        </>
      )}
    </div>
  );
}

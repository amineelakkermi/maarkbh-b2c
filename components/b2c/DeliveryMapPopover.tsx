"use client";

/* eslint-disable @typescript-eslint/no-explicit-any -- Google Maps has no bundled types here (same as employee/MapModal). */

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { LocateFixed, MapPin, Minus, Plus } from "lucide-react";
import { Button, IconButton, Input, Modal, ModalFooter } from "@/components/ui";
import { useAdmin } from "@/contexts/AdminContext";
import { loadGoogleMapsScript, getGoogleMapsStyle } from "@/lib/maps";
import { DELIVERY_BASE_FEE, DELIVERY_MAX_KM, DELIVERY_PER_KM, CITY_PLACES } from "@/lib/b2c/data";

const T = (en: string, ar: string, isAr: boolean) => (isAr ? ar : en);

export type LatLng = { lat: number; lng: number };

/** The map box is 5:3; the fallback surface shows 2.4 city-radii top to bottom (same km per pixel both ways). */
const ASPECT = 5 / 3;
const VIEW_RADII = 2.4;

/** Delivery-location dialog: the customer taps the map to pin where the car should be delivered
 *  (Google Maps; a simple click-surface stands in when the SDK can't load, e.g. no API key in dev). */
export function DeliveryMapPopover({
  open,
  onClose,
  center,
  radiusKm,
  cityLabel,
  title,
  value,
  address,
  onApply,
  ar,
}: {
  open: boolean;
  onClose: () => void;
  /** City centre the map opens on. */
  center: LatLng;
  /** Rough city size (km from the centre) — only sets how much of the map the fallback surface shows; pins are not restricted to it. */
  radiusKm: number;
  cityLabel: string;
  /** Dialog title; defaults to the delivery location. */
  title?: string;
  /** The applied pin, if any. */
  value: LatLng | null;
  /** Delivery address details typed (or looked up) for the applied pin. */
  address: string;
  onApply: (pin: LatLng, address: string) => void;
  ar: boolean;
}) {
  const { isDark } = useAdmin();
  const [pin, setPin] = useState<LatLng | null>(null);
  const [useFallback, setUseFallback] = useState(false);
  const [addr, setAddr] = useState("");
  // True while the text in the box is the looked-up address (so a new pin may replace it) rather than something the customer typed.
  const autoAddr = useRef(true);
  const mapEl = useRef<HTMLDivElement>(null);
  const map = useRef<any>(null);
  const marker = useRef<any>(null);

  // Re-seed from the applied value every time the dialog opens.
  useEffect(() => {
    if (!open) return;
    /* eslint-disable react-hooks/set-state-in-effect -- re-seeding the draft from the applied value each time the dialog opens. */
    setPin(value);
    setAddr(address);
    /* eslint-enable react-hooks/set-state-in-effect */
    autoAddr.current = address === "";
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  function setMarker(p: LatLng) {
    const g = (window as any).google;
    if (!map.current || !g) return;
    if (marker.current) marker.current.setPosition(p);
    else marker.current = new g.maps.Marker({ position: p, map: map.current });
  }

  /** The one way a pin gets set. */
  function choose(p: LatLng) {
    setPin(p);
    setMarker(p);
    lookUp(p);
  }

  /** A readable stand-in address for the pin: the nearest known district / landmark and the city. */
  function sampleAddress(p: LatLng) {
    let best: { name: string; d: number } | null = null;
    for (const pl of Object.values(CITY_PLACES).flat()) {
      const d = Math.hypot((pl.lat - p.lat) * 111, (pl.lng - p.lng) * 111 * Math.cos((p.lat * Math.PI) / 180));
      if (!best || d < best.d) best = { name: ar ? pl.ar : pl.en, d };
    }
    return best && best.d <= 25 ? `${best.name}، ${cityLabel}` : cityLabel;
  }

  /** Fills the details for a new pin — never over what the customer typed: first a stand-in (nearest district), then the real street address from Google's Geocoder when it answers. */
  function lookUp(p: LatLng) {
    if (!autoAddr.current) return;
    setAddr(sampleAddress(p));
    const g = (window as any).google;
    // The Geocoder needs a real API key; without one it only logs an error, so the stand-in stays.
    if (!process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || !g?.maps?.Geocoder) return;
    new g.maps.Geocoder().geocode({ location: p, language: ar ? "ar" : "en" }, (res: { formatted_address: string }[] | null, status: string) => {
      if (status === "OK" && res?.[0] && autoAddr.current) setAddr(res[0].formatted_address);
    });
  }

  // Google map: click to drop / move the pin.
  useEffect(() => {
    if (!open || useFallback) return;
    let cancelled = false;
    (window as unknown as { gm_authFailure?: () => void }).gm_authFailure = () => setUseFallback(true);
    loadGoogleMapsScript()
      .then(() => {
        const g = (window as any).google;
        if (cancelled || !mapEl.current || !g?.maps?.Map) return setUseFallback(true);
        const start = value ?? center;
        map.current = new g.maps.Map(mapEl.current, {
          center: start,
          zoom: 11,
          disableDefaultUI: true,
          zoomControl: false,
          clickableIcons: false,
          styles: getGoogleMapsStyle(isDark),
        });
        marker.current = null;
        if (value) setMarker(value);
        map.current.addListener("click", (e: { latLng?: { lat(): number; lng(): number } }) => {
          if (e.latLng) choose({ lat: e.latLng.lat(), lng: e.latLng.lng() });
        });
      })
      .catch(() => !cancelled && setUseFallback(true));
    return () => {
      cancelled = true;
      map.current = null;
      marker.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, useFallback]);

  function locateMe() {
    navigator.geolocation?.getCurrentPosition((pos) => {
      const p = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      choose(p);
      map.current?.setCenter(p);
    });
  }

  // Fallback surface: click position → coordinates around the city centre (and back, for the pin).
  const latSpan = (radiusKm * VIEW_RADII) / 111;
  const lngSpan = (latSpan * ASPECT) / Math.cos((center.lat * Math.PI) / 180);
  function pickOnSurface(e: React.MouseEvent<HTMLDivElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    choose({ lat: center.lat - (y - 0.5) * latSpan, lng: center.lng + (x - 0.5) * lngSpan });
  }
  const pinPct = pin ? { x: ((pin.lng - center.lng) / lngSpan + 0.5) * 100, y: (0.5 - (pin.lat - center.lat) / latSpan) * 100 } : null;

  if (!open) return null;

  // Portaled to <body>: the filters sit in a sticky sidebar, which is its own stacking context — a dialog inside it would
  // paint underneath the result cards.
  // Same shape as the fleet's MapModal: the map runs edge to edge (no padding, no border) and everything else sits in a
  // footer strip under it (bg-mk-bg-muted, border-t, px-6 py-4).
  return createPortal(
    <Modal open={open} onClose={onClose} variant="centered" size="4xl" title={title ?? T("Delivery location", "موقع التسليم", ar)} flush overlayHeader>
      <div dir={ar ? "rtl" : "ltr"} className="flex flex-col">
        <div className="relative h-[min(46vh,400px)] w-full shrink-0 overflow-hidden bg-mk-bg-muted">
          {useFallback ? (
            <div
              onClick={pickOnSurface}
              className="absolute inset-0 cursor-crosshair bg-[linear-gradient(var(--mk-border)_1px,transparent_1px),linear-gradient(90deg,var(--mk-border)_1px,transparent_1px)] bg-[length:40px_40px]"
              role="application"
              aria-label={T("Map — click to drop a pin", "الخريطة — اضغط لتحديد الموقع", ar)}
            >
              <span className="mk-caption pointer-events-none absolute start-4 top-4 rounded-pill bg-mk-bg px-3 py-1 text-mk-ink-500">
                {T(`${cityLabel} · click to drop a pin`, `${cityLabel} · اضغط لتحديد موقعك`, ar)}
              </span>
            </div>
          ) : (
            <div ref={mapEl} className="absolute inset-0" />
          )}
          {useFallback && pinPct && (
            <MapPin
              size={32}
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-full fill-mk-blue-500 text-white"
              style={{ left: `${pinPct.x}%`, top: `${pinPct.y}%` }}
            />
          )}
          {/* The map's own controls are ours too (same round white buttons as the rest of the app), stacked in one corner above the attribution. */}
          <div className="absolute bottom-10 end-4 z-10 flex flex-col gap-2">
            <IconButton aria-label={T("My location", "موقعي الحالي", ar)} title={T("My location", "موقعي الحالي", ar)} onClick={locateMe}>
              <LocateFixed size={18} />
            </IconButton>
            {!useFallback && (
              <>
                <IconButton aria-label={T("Zoom in", "تكبير", ar)} onClick={() => map.current?.setZoom((map.current.getZoom() ?? 11) + 1)}>
                  <Plus size={18} />
                </IconButton>
                <IconButton aria-label={T("Zoom out", "تصغير", ar)} onClick={() => map.current?.setZoom((map.current.getZoom() ?? 11) - 1)}>
                  <Minus size={18} />
                </IconButton>
              </>
            )}
          </div>
        </div>

        <div className="flex shrink-0 flex-col gap-5 border-t border-mk-border bg-mk-bg-muted px-6 py-5">
          <p className="mk-label flex items-center gap-2 text-mk-ink-900">
            <MapPin size={16} className="text-mk-blue-500" aria-hidden="true" />
            {pin ? T("Location set.", "تم تحديد الموقع.", ar) : T("Tap the map to choose the location.", "اضغط على الخريطة لتحديد الموقع.", ar)}
          </p>
          <Input
            label={T("Location details (optional)", "تفاصيل الموقع (اختياري)", ar)}
            placeholder={T("District, street, building, landmark", "الحي، الشارع، رقم المبنى، أقرب معلم", ar)}
            className="!border-mk-ink-300 !bg-mk-bg-elevated"
            value={addr}
            maxLength={160}
            onChange={(e) => {
              autoAddr.current = false;
              setAddr(e.target.value);
            }}
          />
          {/* The fee rule in two short lines (the exact amount comes once a car is chosen). */}
          <div className="flex flex-col gap-1">
            <p className="mk-body-sm text-mk-ink-900">
              {T(
                `Delivery fee: SAR ${DELIVERY_BASE_FEE} + SAR ${DELIVERY_PER_KM} per km from the branch (up to ${DELIVERY_MAX_KM} km)`,
                `رسوم التوصيل: ${DELIVERY_BASE_FEE} ريال + ${DELIVERY_PER_KM} ريال لكل كم من الفرع (حتى ${DELIVERY_MAX_KM} كم)`,
                ar
              )}
            </p>
            <p className="mk-caption text-mk-ink-500">
              {T(`e.g. 10 km = SAR ${DELIVERY_BASE_FEE + 10 * DELIVERY_PER_KM}. The exact amount shows once you choose a car.`, `مثال: 10 كم = ${DELIVERY_BASE_FEE + 10 * DELIVERY_PER_KM} ريال. يظهر المبلغ الدقيق بعد اختيار المركبة.`, ar)}
            </p>
          </div>
          <ModalFooter className="grid grid-cols-2 gap-3">
            <Button variant="outline" onClick={onClose}>
              {T("Cancel", "إلغاء", ar)}
            </Button>
            <Button
              disabled={!pin}
              onClick={() => {
                if (pin) onApply(pin, addr.trim());
                onClose();
              }}
            >
              {T("Confirm location", "تأكيد الموقع", ar)}
            </Button>
          </ModalFooter>
        </div>
      </div>
    </Modal>,
    document.body
  );
}

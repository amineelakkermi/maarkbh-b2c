"use client";

/* eslint-disable @typescript-eslint/no-explicit-any -- Google Maps has no bundled types here (same as DeliveryMapPopover / employee/MapModal). */

import { useEffect, useRef, useState, type ReactNode } from "react";
import { LocateFixed, MapPin, Minus, Plus } from "lucide-react";
import { Button, IconButton, Input } from "@/components/ui";
import { useAdmin } from "@/contexts/AdminContext";
import { loadGoogleMapsScript, getGoogleMapsStyle } from "@/lib/maps";
import { CITY_PLACES } from "@/lib/b2c/data";
import type { LatLng } from "@/components/b2c/DeliveryMapPopover";

const T = (en: string, ar: string, isAr: boolean) => (isAr ? ar : en);

/** The fallback surface shows 2.4 city-radii top to bottom (same km per pixel both ways), as in the delivery map. */
const ASPECT = 5 / 3;
const VIEW_RADII = 2.4;

/** A map to pin a place on, drawn inside whatever is showing (a sheet or a drop-down panel) instead of in a dialog of its own: the map, a line for the
 *  address that fills itself from the pin (and can be edited), and Confirm (the way back to the list is the List / Map switch above it). Google Maps when it can load; a click-surface stands in when it can't
 *  (no API key in development). Notes (such as the delivery fee rule) come in through `footer`. */
export function MapPinPicker({
  center,
  radiusKm,
  cityLabel,
  value,
  address,
  onConfirm,
  footer,
  ar,
}: {
  /** City centre the map opens on. */
  center: LatLng;
  radiusKm: number;
  cityLabel: string;
  /** The pin applied before, if any. */
  value: LatLng | null;
  /** The address already in the field. */
  address: string;
  onConfirm: (pin: LatLng, address: string) => void;
  /** Notes shown above the confirm button (the delivery fee rule, for a self-drive pick-up). */
  footer?: ReactNode;
  ar: boolean;
}) {
  const { isDark } = useAdmin();
  const [pin, setPin] = useState<LatLng | null>(value);
  const [addr, setAddr] = useState(address);
  const [useFallback, setUseFallback] = useState(false);
  // True while the text is one the pin fills in (so a new pin replaces it): the address that was in the field before (a city or an earlier pin) is not the
  // customer's own words about this pin. It turns false only once they edit the address here.
  const autoAddr = useRef(true);
  const mapEl = useRef<HTMLDivElement>(null);
  const map = useRef<any>(null);
  const marker = useRef<any>(null);

  function setMarker(p: LatLng) {
    const g = (window as any).google;
    if (!map.current || !g) return;
    if (marker.current) marker.current.setPosition(p);
    else marker.current = new g.maps.Marker({ position: p, map: map.current });
  }

  /** A readable stand-in address for the pin: the nearest known district / landmark and the city. */
  function sampleAddress(p: LatLng) {
    let best: { name: string; d: number } | null = null;
    for (const pl of Object.values(CITY_PLACES).flat()) {
      const d = Math.hypot((pl.lat - p.lat) * 111, (pl.lng - p.lng) * 111 * Math.cos((p.lat * Math.PI) / 180));
      if (!best || d < best.d) best = { name: ar ? pl.ar : pl.en, d };
    }
    return best && best.d <= 25 ? `${best.name}${ar ? "، " : ", "}${cityLabel}` : cityLabel;
  }

  /** Fills the address for a new pin, never over what the customer typed: a stand-in first, then Google's street address when the Geocoder answers. */
  function lookUp(p: LatLng) {
    if (!autoAddr.current) return;
    setAddr(sampleAddress(p));
    const g = (window as any).google;
    if (!process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || !g?.maps?.Geocoder) return;
    new g.maps.Geocoder().geocode({ location: p, language: ar ? "ar" : "en" }, (res: { formatted_address: string }[] | null, status: string) => {
      if (status === "OK" && res?.[0] && autoAddr.current) setAddr(res[0].formatted_address);
    });
  }

  function choose(p: LatLng) {
    setPin(p);
    setMarker(p);
    lookUp(p);
  }

  useEffect(() => {
    if (useFallback) return;
    let cancelled = false;
    (window as unknown as { gm_authFailure?: () => void }).gm_authFailure = () => setUseFallback(true);
    loadGoogleMapsScript()
      .then(() => {
        const g = (window as any).google;
        if (cancelled || !mapEl.current || !g?.maps?.Map) return setUseFallback(true);
        map.current = new g.maps.Map(mapEl.current, {
          center: value ?? center,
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
  }, [useFallback]);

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

  return (
    <div dir={ar ? "rtl" : "ltr"} className="flex h-full min-h-0 flex-col gap-3">
      {/* Everything but the confirm button scrolls when the screen is short, so the button stays in reach at the bottom, as on a phone. */}
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto">
      <div className="relative h-[min(46vh,360px)] min-h-[220px] w-full shrink-0 overflow-hidden rounded-xl bg-mk-bg-muted">
        {useFallback ? (
          <div
            onClick={pickOnSurface}
            className="absolute inset-0 cursor-crosshair bg-[linear-gradient(var(--mk-border)_1px,transparent_1px),linear-gradient(90deg,var(--mk-border)_1px,transparent_1px)] bg-[length:40px_40px]"
            role="application"
            aria-label={T("Map — click to drop a pin", "الخريطة — اضغط لتحديد الموقع", ar)}
          >
            <span className="mk-caption pointer-events-none absolute start-3 top-3 rounded-pill bg-mk-bg px-3 py-1 text-mk-ink-500">
              {cityLabel}
            </span>
          </div>
        ) : (
          <div ref={mapEl} className="absolute inset-0" />
        )}
        {useFallback && pinPct && (
          <MapPin size={32} className="pointer-events-none absolute -translate-x-1/2 -translate-y-full fill-mk-blue-500 text-white" style={{ left: `${pinPct.x}%`, top: `${pinPct.y}%` }} />
        )}
        <div className="absolute bottom-3 end-3 z-10 flex flex-col gap-2">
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
      <Input
        label={T("Address (optional)", "العنوان (اختياري)", ar)}
        placeholder={pin ? T("District, street, building, landmark", "الحي، الشارع، رقم المبنى، أقرب معلم", ar) : T("Tap the map to choose the location", "اضغط على الخريطة لتحديد الموقع", ar)}
        value={addr}
        maxLength={160}
        onChange={(e) => {
          autoAddr.current = false;
          setAddr(e.target.value);
        }}
      />
      {footer}
      </div>
      <Button className="shrink-0" disabled={!pin} onClick={() => pin && onConfirm(pin, addr.trim())}>
        {T("Confirm location", "تأكيد الموقع", ar)}
      </Button>
    </div>
  );
}

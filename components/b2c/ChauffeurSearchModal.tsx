"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Briefcase, CalendarClock, Car, CarFront, Clock, Crown, MapPin, Plus, Route, Timer, Trash2, UserRoundCheck, Users, type LucideIcon } from "lucide-react";
import { AlertBanner, Badge, Button, Card, DateTimePicker, Modal, Money, ScrollArea, Tabs } from "@/components/ui";
import { ChauffeurLocationField } from "@/components/b2c/ChauffeurLocationField";
import { PhoneCounter, nowISO, stepHours } from "@/components/b2c/ChauffeurSearchBar";
import { searchQuery } from "@/components/b2c/SearchBar";
import { plusDays } from "@/components/b2c/useDefaultTrip";
import { CITIES, lowestDriverFee, useCatalogue } from "@/lib/b2c/data";
import { CHAUFFEUR_DEFAULT_TIME, CHAUFFEUR_HOURS, EMPTY_CHAUFFEUR, missingChauffeurFields, type ChauffeurKind, type ChauffeurValues } from "@/lib/b2c/chauffeur";
import { CHAUFFEUR_EVENT, CHAUFFEUR_STORAGE_KEY, chauffeurCount, readChauffeurSearch, serviceDates, type ExtraDestination, type KindInputs, type ParkedInputs, type VehicleClass } from "@/lib/b2c/chauffeur-trip";

const T = (en: string, ar: string, isAr: boolean) => (isAr ? ar : en);

/** The services of the form (an airport is a place in the location fields, not a service of its own). */
const KINDS: { id: ChauffeurKind; icon: LucideIcon; en: string; ar: string }[] = [
  { id: "city", icon: Route, en: "By destination", ar: "بالوجهة" },
  { id: "hourly", icon: Timer, en: "By the hour", ar: "بالساعة" },
];

const VEHICLE_CLASSES: { id: VehicleClass; icon: LucideIcon; en: string; ar: string }[] = [
  { id: "sedan", icon: CarFront, en: "Sedan", ar: "سيدان" },
  { id: "suv", icon: Car, en: "SUV", ar: "دفع رباعي" },
  { id: "luxury", icon: Crown, en: "Luxury", ar: "فاخرة" },
];

const CLASS_LIMITS: Record<VehicleClass, { passengers: number; bags: number }> = {
  sedan: { passengers: 4, bags: 3 },
  suv: { passengers: 7, bags: 5 },
  luxury: { passengers: 4, bags: 3 },
};

function defaultToday() {
  const [date, timeNow] = nowISO().split("T");
  const time = CHAUFFEUR_DEFAULT_TIME > timeNow ? CHAUFFEUR_DEFAULT_TIME : timeNow;
  return { date, time };
}

/** A field's frame: one hairline border (it firms up on hover, turns blue on focus and red on error) around the form's segment fields (the trip's fields), so they
 *  share one shape. `pill` for the one-line fields; the two-line counters take a softer corner. */
function Frame({ invalid, pill = true, children }: { invalid?: boolean; pill?: boolean; children: React.ReactNode }) {
  return (
    <div
      className={`border bg-mk-bg-elevated transition-colors duration-base ease-standard focus-within:border-mk-blue-500 ${pill ? "rounded-pill" : "rounded-[1.75rem]"} ${invalid ? "border-mk-danger" : "border-mk-ink-200 hover:border-mk-ink-300"}`}
    >
      {children}
    </div>
  );
}

/** The "car with a driver" search, in a dialog: the service type (by destination or by the hour), when, from and to (with more destinations,
 *  each with its own date), the vehicle class, passengers and bags. It saves the search on this device and opens the results; the trip
 *  travels with the booking request later. `initial` opens it to edit the search behind the current page. */
export function ChauffeurSearchModal({
  open,
  onClose,
  ar,
  initial,
}: {
  open: boolean;
  onClose: () => void;
  ar: boolean;
  initial?: { place?: string; date?: string; time?: string };
}) {
  useCatalogue(); // the driver fees follow the fleet
  const router = useRouter();
  const [values, setValues] = useState<ChauffeurValues>({ ...EMPTY_CHAUFFEUR, kind: "city" });
  const [extraDestinations, setExtraDestinations] = useState<ExtraDestination[]>([]);
  const [vehicleClass, setVehicleClass] = useState<VehicleClass>("sedan");
  const [parked, setParked] = useState<ParkedInputs>({});
  const [tried, setTried] = useState(false);

  // Filled once as the dialog opens (not on every render of the page behind it, which would wipe what is being typed): the saved search when
  // editing the one behind the page, else the page's city and date, or today.
  const [wasOpen, setWasOpen] = useState(false);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      const today = defaultToday();
      let saved = null;
      try {
        saved = initial ? readChauffeurSearch(window.localStorage.getItem(CHAUFFEUR_STORAGE_KEY)) : null;
      } catch {
        // No storage: start from the page's own trip.
      }
      if (saved && serviceDates(saved)[0] === initial?.date) {
        setValues(saved.values);
        setExtraDestinations(saved.extraDestinations);
        setVehicleClass(saved.vehicleClass);
        setParked(saved.parked ?? {});
      } else {
        setValues((v) => ({
          ...v,
          place: initial?.place || v.place,
          date: initial?.date || v.date || today.date,
          time: initial?.time || (v.date ? v.time : today.time),
        }));
      }
    }
  }
  // Phones: the dialog is a full-screen sheet, the way the location fields open there; a wider screen keeps the centred dialog.
  const [phone, setPhone] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const sync = () => setPhone(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);
  // The full-screen sheet scrolls by itself: the page behind it stays put (the same lock the location sheet uses).
  useEffect(() => {
    if (!open || !phone) return;
    const keep = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = keep;
    };
  }, [open, phone]);

  const change = (patch: Partial<ChauffeurValues>) => {
    setValues((v) => ({ ...v, ...patch }));
    if (patch.to !== undefined || patch.toPin !== undefined) {
      setExtraDestinations((prev) => {
        if (prev.length === 0 || prev[0].fromEdited) return prev;
        const next = [...prev];
        next[0] = {
          ...next[0],
          ...(patch.to !== undefined ? { from: patch.to } : {}),
          ...(patch.toPin !== undefined ? { fromPin: patch.toPin } : {}),
        };
        return next;
      });
    }
  };
  /** What the current service type holds, as it is set aside. */
  const currentInputs = (): KindInputs => {
    const { place, from, fromPin, to, toPin, date, time, hours } = values;
    return { fields: { place, from, fromPin, to, toPin, date, time, hours }, extraDestinations };
  };
  // Switching the service type sets this type's inputs aside and brings the other's back; a type opened for the first time
  // starts from what is already filled in (where and when), with no further destinations.
  const switchKind = (kind: ChauffeurKind) => {
    if (kind === values.kind) return;
    const back = parked[kind];
    setParked({ ...parked, [values.kind]: currentInputs() });
    setValues((v) => ({ ...v, ...back?.fields, kind }));
    setExtraDestinations(back?.extraDestinations ?? []);
    setTried(false);
  };
  const hasIncompleteStops =
    missingChauffeurFields(values).length > 0 ||
    extraDestinations.some((d) => !(d.date ?? "").trim() || !(d.from ?? "").trim() || !(d.to ?? "").trim());

  const addDestination = () => {
    if (hasIncompleteStops) {
      setTried(true);
      return;
    }
    setTried(false);
    setExtraDestinations((prev) => {
      const last = prev[prev.length - 1];
      const today = defaultToday();
      return [
        ...prev,
        {
          id: `stop-${Date.now()}-${prev.length + 2}`,
          from: last ? last.to : values.to,
          fromPin: last ? last.toPin : values.toPin,
          fromEdited: false,
          to: "",
          toPin: "",
          date: today.date,
          time: today.time,
        },
      ];
    });
  };
  const updateExtra = (id: string, patch: Partial<ExtraDestination>) =>
    setExtraDestinations((prev) => {
      const idx = prev.findIndex((d) => d.id === id);
      if (idx === -1) return prev;
      const next = [...prev];
      next[idx] = { ...next[idx], ...patch };
      if ((patch.to !== undefined || patch.toPin !== undefined) && next[idx + 1] && !next[idx + 1].fromEdited) {
        next[idx + 1] = {
          ...next[idx + 1],
          ...(patch.to !== undefined ? { from: patch.to } : {}),
          ...(patch.toPin !== undefined ? { fromPin: patch.toPin } : {}),
        };
      }
      return next;
    });
  const removeExtra = (id: string) =>
    setExtraDestinations((prev) => {
      const idx = prev.findIndex((d) => d.id === id);
      const next = prev.filter((d) => d.id !== id);
      if (idx !== -1 && next[idx] && !next[idx].fromEdited) {
        const before = idx > 0 ? next[idx - 1] : null;
        next[idx] = {
          ...next[idx],
          from: before ? before.to : values.to,
          fromPin: before ? before.toPin : values.toPin,
        };
      }
      return next;
    });

  const missing = tried ? missingChauffeurFields(values) : [];
  const bad = (k: keyof ChauffeurValues) => missing.includes(k);

  function close() {
    onClose();
    // Start clean the next time it opens (after the exit motion).
    setTimeout(() => {
      setValues({ ...EMPTY_CHAUFFEUR, kind: "city" });
      setExtraDestinations([]);
      setVehicleClass("sedan");
      setParked({});
      setTried(false);
    }, 300);
  }

  function submit() {
    setTried(true);
    const extraInvalid = values.kind === "city" && extraDestinations.some((d) => !(d.date ?? "").trim() || !(d.from ?? "").trim() || !(d.to ?? "").trim());
    if (missingChauffeurFields(values).length > 0 || extraInvalid) return;
    const extra = values.kind === "city" ? extraDestinations : [];
    // The trip runs from the first destination's day to the last one's (a single day ends the next morning, as a rental does).
    const moments = [values, ...extra].map((d) => ({ date: d.date, time: d.time || CHAUFFEUR_DEFAULT_TIME })).sort((a, b) => `${a.date}T${a.time}`.localeCompare(`${b.date}T${b.time}`));
    const first = moments[0];
    const last = moments[moments.length - 1];
    const query = searchQuery({
      city: values.place || "riyadh",
      pickup: first.date,
      dropoff: last.date > first.date ? last.date : plusDays(first.date, 1),
      pickupTime: first.time,
      dropoffTime: last.date > first.date ? last.time : first.time,
      driver: "1",
      vclass: vehicleClass,
      pax: values.passengers,
    });
    try {
      localStorage.setItem(
        CHAUFFEUR_STORAGE_KEY,
        JSON.stringify({
          values,
          extraDestinations: values.kind === "city" ? extraDestinations : [],
          vehicleClass,
          parked: { ...parked, [values.kind]: currentInputs() },
        }),
      );
      window.dispatchEvent(new Event(CHAUFFEUR_EVENT));
    } catch {
      // Ignore storage quota errors.
    }
    close();
    router.push(`/b2c/search?${query.toString()}`);
  }

  const hours = Number(values.hours) || CHAUFFEUR_HOURS[0];
  const allStops = [
    { date: values.date, time: values.time || CHAUFFEUR_DEFAULT_TIME },
    ...extraDestinations.map((d) => ({ date: d.date, time: d.time || CHAUFFEUR_DEFAULT_TIME })),
  ];
  const dayCount = new Set(allStops.map((s) => s.date).filter(Boolean)).size;

  const serviceDays = values.kind === "hourly" ? 1 : dayCount || 1;
  // Each service type's tab carries its number: the destinations, and the hours (also while the other type is chosen).
  const tabCount: Partial<Record<ChauffeurKind, number>> = {
    city: values.kind === "city" ? allStops.length : 1 + (parked.city?.extraDestinations.length ?? 0),
    hourly: Number(values.kind === "hourly" ? values.hours : (parked.hourly?.fields.hours ?? values.hours)) || CHAUFFEUR_HOURS[0],
  };
  const driverFrom = lowestDriverFee();
  const isEdit = Boolean(initial);
  const submitButton = (
    <Button type="submit" size="lg" className="w-full">
      {isEdit ? T("Apply", "تطبيق", ar) : T("Search", "بحث", ar)}
    </Button>
  );
  const fields = (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-3">
        {values.kind === "city" && extraDestinations.length > 0 && (
          <div className="flex items-center justify-between px-1">
            <Badge variant="info" size="sm">
              {T("Destination 1", "الوجهة 1", ar)}
            </Badge>
          </div>
        )}
        {/* When: one moment (the start), not a period. */}
        <Frame invalid={bad("date")}>
          <DateTimePicker
            segment
            icon={<CalendarClock size={18} />}
            ar={ar}
            id="chauffeur-request-datetime"
            label={T("Pick-up date & time", "تاريخ ووقت الانطلاق", ar)}
            placeholder={bad("date") ? T("Choose the date and time", "اختر التاريخ والوقت", ar) : T("Add date", "أضف التاريخ", ar)}
            value={values.date ? `${values.date}T${values.time || CHAUFFEUR_DEFAULT_TIME}` : ""}
            min={nowISO()}
            onChange={(v) => {
              const [date, time] = v.split("T");
              change({ date, time });
            }}
          />
        </Frame>

        {/* By the hour: how long. */}
        {values.kind === "hourly" && (
          <Frame>
            <PhoneCounter
              label={T("Duration (hours)", "المدة (ساعات)", ar)}
              icon={<Clock size={18} />}
              value={hours}
              min={CHAUFFEUR_HOURS[0]}
              max={CHAUFFEUR_HOURS[CHAUFFEUR_HOURS.length - 1]}
              onChange={(n) => change({ hours: String(stepHours(hours, n > hours ? 1 : -1)) })}
              ar={ar}
            />
          </Frame>
        )}

        {/* The route: where the trip starts (the field also chooses the city) and, for a ride inside the city, the destination. */}
        <Frame invalid={bad("from") || bad("place")}>
          <ChauffeurLocationField
            id="chauffeur-request-from"
            label={T("Pick-up location", "نقطة الانطلاق", ar)}
            icon={<MapPin size={18} />}
            text={values.from}
            pin={values.fromPin}
            place={values.place}
            withCities
            invalid={bad("from") || bad("place")}
            placeholder={
              bad("place") && values.from
                ? T("Choose a city, use your location or pin the map", "اختر مدينة أو استخدم موقعك أو حدّد على الخريطة", ar)
                : bad("from")
                  ? T("Add an address or a landmark", "أضف عنواناً أو معلماً", ar)
                  : T("Address, hotel or landmark", "عنوان أو فندق أو معلم", ar)
            }
            onChange={(patch) => {
              // The place follows the address: a typed city name sets it when none is chosen yet; a place the customer chose is not replaced by typing.
              let place = patch.place;
              if (patch.text && patch.place === undefined) {
                const q = patch.text.trim().toLowerCase();
                const city = q ? CITIES.find((c) => !c.airport && !c.station && (q.includes(c.en.toLowerCase()) || patch.text!.includes(c.ar))) : undefined;
                if (city) place = city.value;
              }
              change({
                ...(patch.text !== undefined ? { from: patch.text } : {}),
                ...(patch.pin !== undefined ? { fromPin: patch.pin } : {}),
                ...(place !== undefined ? { place } : {}),
              });
            }}
            ar={ar}
          />
        </Frame>
        {values.kind === "city" && (
          <>
            <Frame invalid={bad("to")}>
              <ChauffeurLocationField
                id="chauffeur-request-to"
                label={extraDestinations.length > 0 ? T("Destination 1", "الوجهة 1", ar) : T("Destination", "الوجهة", ar)}
                icon={<Route size={18} />}
                text={values.to}
                pin={values.toPin}
                place={values.place}
                withCities={false}
                currentLocation={false}
                invalid={bad("to")}
                placeholder={bad("to") ? T("Add a destination", "أضف الوجهة", ar) : T("Address, hotel or landmark", "عنوان أو فندق أو معلم", ar)}
                onChange={(patch) =>
                  change({
                    ...(patch.text !== undefined ? { to: patch.text } : {}),
                    ...(patch.pin !== undefined ? { toPin: patch.pin } : {}),
                  })
                }
                ar={ar}
              />
            </Frame>

            {extraDestinations.map((stop, idx) => {
              const dateBad = tried && !(stop.date ?? "").trim();
              const fromBad = tried && !(stop.from ?? "").trim();
              const toBad = tried && !(stop.to ?? "").trim();
              return (
                <div key={stop.id} className="mt-1 flex flex-col gap-3 border-t border-mk-border pt-4">
                  <div className="flex items-center justify-between px-1">
                    <Badge variant="info" size="sm">
                      {T(`Destination ${idx + 2}`, `الوجهة ${idx + 2}`, ar)}
                    </Badge>
                    <Button type="button" variant="ghost-danger" size="xs" onClick={() => removeExtra(stop.id)} aria-label={T("Remove destination", "حذف الوجهة", ar)}>
                      <Trash2 size={14} aria-hidden="true" />
                      {T("Remove", "حذف", ar)}
                    </Button>
                  </div>
                  <Frame invalid={dateBad}>
                    <DateTimePicker
                      segment
                      icon={<CalendarClock size={18} />}
                      ar={ar}
                      id={`chauffeur-request-datetime-${stop.id}`}
                      label={T("Date & time", "التاريخ والوقت", ar)}
                      placeholder={dateBad ? T("Choose the date and time", "اختر التاريخ والوقت", ar) : T("Add date", "أضف التاريخ", ar)}
                      value={stop.date ? `${stop.date}T${stop.time || CHAUFFEUR_DEFAULT_TIME}` : ""}
                      min={nowISO()}
                      onChange={(v) => {
                        const [date, time] = v.split("T");
                        updateExtra(stop.id, { date, time });
                      }}
                    />
                  </Frame>
                  <Frame invalid={fromBad}>
                    <ChauffeurLocationField
                      id={`chauffeur-request-from-${stop.id}`}
                      label={T("Pick-up location", "نقطة الانطلاق", ar)}
                      icon={<MapPin size={18} />}
                      text={stop.from ?? ""}
                      pin={stop.fromPin ?? ""}
                      place={values.place}
                      withCities={false}
                      invalid={fromBad}
                      placeholder={fromBad ? T("Add an address or a landmark", "أضف عنواناً أو معلماً", ar) : T("Address, hotel or landmark", "عنوان أو فندق أو معلم", ar)}
                      onChange={(patch) =>
                        updateExtra(stop.id, {
                          fromEdited: true,
                          ...(patch.text !== undefined ? { from: patch.text } : {}),
                          ...(patch.pin !== undefined ? { fromPin: patch.pin } : {}),
                        })
                      }
                      ar={ar}
                    />
                  </Frame>
                  <Frame invalid={toBad}>
                    <ChauffeurLocationField
                      id={`chauffeur-request-to-${stop.id}`}
                      label={T("Destination", "الوجهة", ar)}
                      icon={<Route size={18} />}
                      text={stop.to}
                      pin={stop.toPin}
                      place={values.place}
                      withCities={false}
                      currentLocation={false}
                      invalid={toBad}
                      placeholder={toBad ? T("Add a destination", "أضف الوجهة", ar) : T("Address, hotel or landmark", "عنوان أو فندق أو معلم", ar)}
                      onChange={(patch) =>
                        updateExtra(stop.id, {
                          ...(patch.text !== undefined ? { to: patch.text } : {}),
                          ...(patch.pin !== undefined ? { toPin: patch.pin } : {}),
                        })
                      }
                      ar={ar}
                    />
                  </Frame>
                </div>
              );
            })}



            <Button type="button" variant="outline" className="w-full justify-center" onClick={addDestination}>
              <Plus size={16} aria-hidden="true" />
              {T("Add another destination", "أضف وجهة أخرى", ar)}
            </Button>
          </>
        )}

        {/* Vehicle class: Sedan, SUV, Luxury (determines passenger & bag limits). */}
        <div className="mt-1 flex flex-col gap-2.5 border-t border-mk-border pt-4">
          <span className="px-1 mk-caption font-semibold text-mk-ink-900">
            {T("Vehicle class", "فئة السيارة", ar)}
          </span>
          <div role="radiogroup" aria-label={T("Vehicle class", "فئة السيارة", ar)} className="grid grid-cols-3 gap-2.5">
            {VEHICLE_CLASSES.map((cls) => {
              const selected = vehicleClass === cls.id;
              const lim = CLASS_LIMITS[cls.id];
              const choose = () => {
                setVehicleClass(cls.id);
                change({
                  passengers: String(Math.min(Number(values.passengers) || 1, lim.passengers)),
                  bags: String(Math.min(Number(values.bags) || 0, lim.bags)),
                });
              };
              return (
                <Card
                  key={cls.id}
                  role="radio"
                  tabIndex={0}
                  aria-checked={selected}
                  onClick={choose}
                  onKeyDown={(e) => {
                    if (e.key !== "Enter" && e.key !== " ") return;
                    e.preventDefault();
                    choose();
                  }}
                  hover={false}
                  shadow={false}
                  {...(selected ? { variant: "outline-tonal" as const, color: "blue" as const } : {})}
                  className="flex cursor-pointer flex-col items-center !px-1.5 !py-2 text-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-mk-blue-500"
                >
                  <span className="mk-body-sm flex items-center gap-1.5 whitespace-nowrap text-mk-ink-900">
                    <cls.icon size={16} aria-hidden="true" className={`shrink-0 ${selected ? "text-mk-blue-500" : "text-mk-ink-500"}`} />
                    {T(cls.en, cls.ar, ar)}
                  </span>
                  <span className="mk-caption text-mk-ink-500">{T(`Up to ${lim.passengers}`, `حتى ${lim.passengers} ركاب`, ar)}</span>
                </Card>
              );
            })}
          </div>
        </div>

        {/* Who and what: passengers and bags (capped by the chosen vehicle class). */}
        <div className="grid grid-cols-2 gap-3">
          <Frame pill={false}>
            <PhoneCounter compact label={T("Passengers", "الركاب", ar)} icon={<Users size={18} />} value={Number(values.passengers) || 1} min={1} max={CLASS_LIMITS[vehicleClass].passengers} onChange={(n) => change({ passengers: String(n) })} ar={ar} />
          </Frame>
          <Frame pill={false}>
            <PhoneCounter compact label={T("Bags", "الحقائب", ar)} icon={<Briefcase size={18} />} value={Number(values.bags) || 0} min={0} max={CLASS_LIMITS[vehicleClass].bags} onChange={(n) => change({ bags: String(n) })} ar={ar} />
          </Frame>
        </div>
      </div>

      {/* The fare, in the app's own alert: what the driver costs before a car is chosen. It is the same daily fee the booking charges. */}
      <AlertBanner
        kind="info"
        icon={UserRoundCheck}
        variant="tonal"
        smallTitle
        dismissible={false}
        allowPermanentDismiss={false}
        title={T("Driver fare", "أجرة السائق", ar)}
        // The price sits at the far end of the banner (the left in Arabic): a small caption over the amount; the rate behind it goes under the title.
        action={
          <span className="flex flex-col items-end text-end leading-tight">
            <span className="mk-caption text-mk-ink-500">{T("Starts from", "تبدأ من", ar)}</span>
            <Money size={16} className="mk-body font-semibold text-mk-ink-900">
              {driverFrom * serviceDays}
            </Money>
          </span>
        }
        body={chauffeurCount(values.kind, allStops.length, hours, ar)}
        sub={T("Added to the car's rent. VAT included.", "تضاف إلى إيجار السيارة. شاملة الضريبة.", ar)}
      />
    </div>
  );
  const onSubmit = (ev: React.FormEvent) => {
    ev.preventDefault();
    submit();
  };
  // The service tabs stay fixed at the top and the submit button stays fixed at the bottom; only the form body scrolls between them.
  const form = (
    <form className={`flex min-h-0 flex-col ${phone ? "h-full" : "flex-1"}`} onSubmit={onSubmit} noValidate>
      <div className={`mk-surface shrink-0 ${phone ? "px-4 pb-3 pt-1" : "px-4 pb-3 pt-4 sm:px-6 sm:pt-5"}`}>
        <Tabs
          variant="default"
          rounded="full"
          fullWidth
          value={values.kind}
          onChange={(v) => switchKind(v as ChauffeurKind)}
          items={KINDS.map((k) => ({ value: k.id, label: T(k.en, k.ar, ar), icon: <k.icon size={16} aria-hidden="true" />, count: tabCount[k.id] }))}
        />
      </div>
      <ScrollArea
        className="min-h-0 flex-1"
        contentClassName={phone ? "px-4 pb-4 pt-3 overscroll-contain" : "px-4 pb-4 pt-3 sm:px-6 sm:pb-6 sm:pt-3"}
      >
        {fields}
      </ScrollArea>
      <div
        className={`mk-surface shrink-0 border-t border-mk-border ${phone ? "px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3" : "px-4 py-3 sm:px-6"}`}
      >
        {submitButton}
      </div>
    </form>
  );

  return (
    <Modal
      open={open}
      onClose={close}
      variant={phone ? "fullscreen" : "centered"}
      size="xl"
      flush
      scrollable={false}
      title={isEdit ? T("Edit search", "تعديل البحث", ar) : T("Search for a car with a driver", "ابحث عن سيارة بسائق", ar)}
    >
      {form}
    </Modal>
  );
}

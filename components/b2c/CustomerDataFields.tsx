"use client";

import { useRef } from "react";
import { BadgeCheck, ImagePlus, Trash2 } from "lucide-react";
import { Badge, Button, DatePicker, HijriDatePicker, Input, Select } from "@/components/ui";
import { gregorianToHijri, hijriToGregorian } from "@/lib/hijri";
import {
  CUSTOMER_TYPES,
  TYPE_LABEL,
  LICENSE_PHOTO_KEY,
  COMMON_FIELDS,
  TYPE_FIELDS,
  imageToDataUrl,
  type CustomerForm,
  type CustomerType,
} from "@/lib/b2c/customer";

const T = (en: string, ar: string, isAr: boolean) => (isAr ? ar : en);

/** The customer's type and the data it needs (see lib/b2c/customer): used by the booking request step and by registration.
 *  `showPhone` adds the mobile number field first (the booking request asks for it; registration already has it from sign-in). */
export function CustomerDataFields({
  type,
  onTypeChange,
  form,
  onChange,
  errors,
  showPhone,
  verifiedMobile,
  ar,
}: {
  type: CustomerType;
  onTypeChange: (t: CustomerType) => void;
  form: CustomerForm;
  onChange: (key: string, value: string) => void;
  errors: Record<string, string>;
  showPhone: boolean;
  /** The signed-in customer's verified number, shown read-only with its badge; "Change" starts the code flow (no free typing). */
  verifiedMobile?: { mobile: string; onChange: () => void };
  ar: boolean;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const photo = form[LICENSE_PHOTO_KEY];
  const photoError = errors[LICENSE_PHOTO_KEY];
  const common = COMMON_FIELDS;
  // The identity number belongs with the personal data; the rest of the type's fields (expiries, passport, licence) stay under
  // Identity & License.
  const ID_KEY: Record<CustomerType, string> = {
    saudi: "idNo",
    resident: "iqamaNo",
    gcc: "gccIdNo",
    visitor: "passportNo",
  };
  const idField = TYPE_FIELDS[type].find((d) => d.key === ID_KEY[type]);
  const typeFields = TYPE_FIELDS[type].filter((d) => d !== idField);
  // Date of birth: the Hijri and the Gregorian fields are both shown; filling one fills the other (converted).
  // `dob` (Gregorian) stays the value everything validates; `dobHijri` is kept beside it.
  const dobField = (d: (typeof COMMON_FIELDS)[number]) => {
    const greg = form.dob ?? "";
    // A profile saved before the Hijri date was kept has only the Gregorian one: the Hijri is derived from it.
    const hijri = form.dobHijri || (greg ? gregorianToHijri(greg) : "");
    const setGreg = (v: string) => {
      onChange("dob", v);
      onChange("dobHijri", v ? gregorianToHijri(v) : "");
    };
    const setHijri = (v: string) => {
      onChange("dobHijri", v);
      onChange("dob", v.length === 8 ? hijriToGregorian(v) : "");
    };
    const invalidHijri = hijri.length === 8 && !greg;
    return (
      <div key={d.key} className="flex flex-col gap-1">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <HijriDatePicker
            label={T("Date of birth (Hijri)", "تاريخ الميلاد (هجري)", ar)}
            value={hijri}
            onChange={setHijri}
            ar={ar}
            variant="muted"
          />
          <DatePicker
            label={T("Date of birth (Gregorian)", "تاريخ الميلاد (ميلادي)", ar)}
            variant="muted"
            ar={ar}
            value={greg}
            onChange={setGreg}
          />
        </div>
        {invalidHijri && (
          <p className="mk-caption text-mk-danger">{T("This Hijri date does not exist.", "هذا التاريخ الهجري غير موجود.", ar)}</p>
        )}
        {errors[d.key] && <p className="mk-caption text-mk-danger">{errors[d.key]}</p>}
      </div>
    );
  };
  const field = (d: (typeof COMMON_FIELDS)[number]) =>
    d.key === "dob" ? (
      dobField(d)
    ) : d.kind === "select" ? (
      <div key={d.key} className="flex flex-col gap-1">
        <Select
          label={T(d.en, d.ar, ar)}
          variant="muted"
          value={form[d.key] ?? ""}
          onChange={(e) => onChange(d.key, e.target.value)}
        >
          <option value="">{T("Select", "اختر", ar)}</option>
          {(d.options ?? []).map((o) => (
            <option key={o.value} value={o.value}>
              {T(o.en, o.ar, ar)}
            </option>
          ))}
        </Select>
        {errors[d.key] && <p className="mk-caption text-mk-danger">{errors[d.key]}</p>}
      </div>
    ) : d.kind === "date" ? (
      // The app's own date picker (as on the system's customer screen), not the browser's.
      <div key={d.key} className="flex flex-col gap-1">
        <DatePicker
          label={T(d.en, d.ar, ar)}
          variant="muted"
          ar={ar}
          value={form[d.key] ?? ""}
          onChange={(v) => onChange(d.key, v)}
        />
        {errors[d.key] && (
          <p className="mk-caption text-mk-danger">{errors[d.key]}</p>
        )}
      </div>
    ) : (
      <Input
        key={d.key}
        variant="muted"
        label={T(d.en, d.ar, ar)}
        dir={d.placeholder ? "ltr" : undefined}
        // A left-to-right value (the ID number) still lines up with the right edge of an Arabic form.
        className={ar && d.placeholder ? "!text-right" : ""}
        placeholder={d.placeholder}
        value={form[d.key] ?? ""}
        onChange={(e) => onChange(d.key, e.target.value)}
        error={errors[d.key] || undefined}
      />
    );
  const section = (title: string) => (
    <div className="mk-overline uppercase tracking-wider text-mk-ink-400">
      {title}
    </div>
  );
  const divided = "flex flex-col gap-3 border-t border-mk-ink-100 pt-3";

  return (
    <div className="flex flex-col gap-4">
      {/* Section 1: personal information (as on the system's customer screen) */}
      <div className="flex flex-col gap-3">
        {section(T("Personal Information", "البيانات الشخصية", ar))}
        <div className="grid grid-cols-2 gap-3">
          {/* The ID type and its number share the first row; the names and the two birth dates follow, each filling its own row. */}
          <div className="col-span-2 sm:col-span-1">
            <Select
              label={T("ID Type", "نوع الهوية", ar)}
              variant="muted"
              value={type}
              onChange={(e) => onTypeChange(e.target.value as CustomerType)}
            >
              {CUSTOMER_TYPES.map((k) => (
                <option key={k} value={k}>
                  {T(TYPE_LABEL[k].en, TYPE_LABEL[k].ar, ar)}
                </option>
              ))}
            </Select>
          </div>
          {idField && <div className="col-span-2 sm:col-span-1">{field(idField)}</div>}
          {/* First and last name sit side by side, even on a phone. */}
          {common.filter((d) => d.key !== "dob").map((d) => (
            <div key={d.key} className="col-span-1 min-w-0">{field(d)}</div>
          ))}
          {common.filter((d) => d.key === "dob").map((d) => (
            <div key={d.key} className="col-span-2">{field(d)}</div>
          ))}
        </div>
      </div>

      {/* Section 2: contact info */}
      <div className={divided}>
        {section(T("Contact Info", "بيانات الاتصال", ar))}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {verifiedMobile && (
            <Input
              variant="muted"
              label={T("Mobile phone", "رقم الجوال", ar)}
              readOnly
              // Follows the page direction (badge and button at the left in Arabic); the isolate marks keep the number reading left to right.
              value={`\u2066+966 ${verifiedMobile.mobile}\u2069`}
              className="!pe-36 !ps-3 cursor-default"
              suffix={
                <span className="-me-2 flex items-center gap-1">
                  <Badge variant="success" size="sm">
                    <BadgeCheck size={13} aria-hidden="true" />
                    {T("Verified", "تم التحقق", ar)}
                  </Badge>
                  <Button type="button" variant="ghost" size="xs" className="!text-mk-ink-700 hover:!bg-mk-ink-100" onClick={verifiedMobile.onChange}>
                    {T("Change", "تغيير", ar)}
                  </Button>
                </span>
              }
            />
          )}
          {showPhone && (
            <Input
              variant="muted"
              label={T("Mobile phone", "رقم الجوال", ar)}
              dir="ltr"
              inputMode="tel"
              autoComplete="tel-national"
              placeholder="05X XXX XXXX"
              value={form.phone ?? ""}
              onChange={(e) => onChange("phone", e.target.value)}
              error={errors.phone || undefined}
            />
          )}
          <Input
            variant="muted"
            label={
              type === "saudi"
                ? T("Email (optional)", "البريد الإلكتروني (اختياري)", ar)
                : T("Email", "البريد الإلكتروني", ar)
            }
            type="email"
            dir="ltr"
            value={form.email ?? ""}
            onChange={(e) => onChange("email", e.target.value)}
            error={errors.email || undefined}
          />
        </div>
      </div>

      {/* Section 3: identity & licence */}
      <div className={divided}>
        {section(T("Identity & License", "الهوية والقيادة", ar))}
        <div className="grid grid-cols-2 gap-3">
          {typeFields.map((d) => (
            <div key={d.key} className={`min-w-0 ${d.kind === "date" ? "col-span-1" : "col-span-2 sm:col-span-1"}`}>{field(d)}</div>
          ))}
        </div>
        {/* Driving licence photo — with the licence expiry date above, what the branch checks at handover. */}
        <div className="flex flex-col gap-2">
          <span className="mk-label-muted mk-field-label">
            {T("Driving licence photo", "صورة رخصة القيادة", ar)}
          </span>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (!f) return;
              try {
                onChange(LICENSE_PHOTO_KEY, await imageToDataUrl(f));
              } catch {
                /* not an image: ignored */
              }
            }}
          />
          {photo ? (
            <div className="flex items-center gap-3 rounded-md bg-mk-ink-50 p-3">
              {/* eslint-disable-next-line @next/next/no-img-element -- a data URL held in the browser */}
              <img
                src={photo}
                alt={T("Driving licence", "رخصة القيادة", ar)}
                className="h-16 w-24 rounded-sm object-cover"
              />
              <div className="flex flex-1 flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  onClick={() => fileRef.current?.click()}
                >
                  {T("Replace", "استبدال", ar)}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  onClick={() => onChange(LICENSE_PHOTO_KEY, "")}
                >
                  <Trash2 size={13} aria-hidden="true" />
                  {T("Remove", "حذف", ar)}
                </Button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className={`mk-body-sm flex h-20 w-full cursor-pointer items-center justify-center gap-2 rounded-md border border-dashed bg-transparent text-mk-ink-600 hover:bg-mk-ink-50 ${photoError ? "border-mk-danger" : "border-mk-ink-300"}`}
            >
              <ImagePlus size={18} aria-hidden="true" />
              {T("Upload a photo of the licence", "ارفع صورة الرخصة", ar)}
            </button>
          )}
          {photoError && (
            <p className="mk-caption text-mk-danger">{photoError}</p>
          )}
        </div>
      </div>
    </div>
  );
}

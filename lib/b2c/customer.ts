// Customer data the platform asks for (the customer onboarding document): the common fields, then the identity and licence fields of
// the customer's type, with that document's validation rules. Used by the booking request's "complete your details" step and by
// registration, so both ask for the same thing.

export type CustomerType = "saudi" | "resident" | "gcc" | "visitor";

export const CUSTOMER_TYPES: CustomerType[] = [
  "saudi",
  "resident",
  "visitor",
  "gcc",
];

export const TYPE_LABEL: Record<CustomerType, { en: string; ar: string }> = {
  saudi: { en: "National ID", ar: "هوية وطنية" },
  resident: { en: "Iqama", ar: "إقامة" },
  gcc: { en: "GCC ID", ar: "هوية خليجية" },
  visitor: { en: "Visitor", ar: "زائر" },
};

export type CustomerForm = Record<string, string>;
export type FieldDef = {
  key: string;
  en: string;
  ar: string;
  kind: "text" | "date" | "select";
  placeholder?: string;
  /** For kind "select": the allowed values. */
  options?: { value: string; en: string; ar: string }[];
};

/** The GCC nationalities a GCC customer picks from (journey: UAE, Kuwait, Bahrain, Qatar, Oman — Saudis register as Saudi). */
export const GCC_NATIONALITIES: { value: string; en: string; ar: string }[] = [
  { value: "uae", en: "Emirati", ar: "إماراتي" },
  { value: "kuwait", en: "Kuwaiti", ar: "كويتي" },
  { value: "bahrain", en: "Bahraini", ar: "بحريني" },
  { value: "qatar", en: "Qatari", ar: "قطري" },
  { value: "oman", en: "Omani", ar: "عماني" },
];

/** A stored nationality as text: a GCC value maps to its name, anything else (free text) is shown as it was typed. */
export const nationalityLabel = (value: string, ar: boolean) => {
  const g = GCC_NATIONALITIES.find((n) => n.value === value);
  return g ? (ar ? g.ar : g.en) : value;
};

/** Mandatory for everyone (the mobile number is asked separately: it is the sign-in key). */
export const COMMON_FIELDS: FieldDef[] = [
  { key: "first", en: "First name", ar: "الاسم الأول", kind: "text" },
  { key: "last", en: "Last name", ar: "الاسم الأخير", kind: "text" },
  { key: "dob", en: "Date of birth", ar: "تاريخ الميلاد", kind: "date" },
];

export const TYPE_FIELDS: Record<CustomerType, FieldDef[]> = {
  saudi: [
    {
      key: "idNo",
      en: "National ID number",
      ar: "رقم الهوية",
      kind: "text",
      placeholder: "1XXXXXXXXX",
    },
    {
      key: "licExp",
      en: "Driving licence expiry",
      ar: "تاريخ انتهاء رخصة القيادة",
      kind: "date",
    },
  ],
  resident: [
    {
      key: "iqamaNo",
      en: "Iqama number",
      ar: "رقم الإقامة",
      kind: "text",
      placeholder: "2XXXXXXXXX",
    },
    {
      key: "iqamaExp",
      en: "Iqama expiry",
      ar: "تاريخ انتهاء الإقامة",
      kind: "date",
    },
    { key: "nationality", en: "Nationality", ar: "الجنسية", kind: "text" },
    {
      key: "licExp",
      en: "Driving licence expiry",
      ar: "تاريخ انتهاء رخصة القيادة",
      kind: "date",
    },
  ],
  gcc: [
    {
      key: "nationality",
      en: "Nationality",
      ar: "الجنسية",
      kind: "select",
      options: GCC_NATIONALITIES,
    },
    {
      key: "passportNo",
      en: "Passport number",
      ar: "رقم الجواز",
      kind: "text",
    },
    {
      key: "gccIdNo",
      en: "GCC national ID number",
      ar: "رقم الهوية الوطنية الخليجية",
      kind: "text",
    },
    {
      key: "gccIdExp",
      en: "National ID expiry",
      ar: "تاريخ انتهاء الهوية الوطنية",
      kind: "date",
    },
    {
      key: "licExp",
      en: "Driving licence expiry",
      ar: "تاريخ انتهاء رخصة القيادة",
      kind: "date",
    },
  ],
  visitor: [
    { key: "nationality", en: "Nationality", ar: "الجنسية", kind: "text" },
    {
      key: "passportNo",
      en: "Passport number",
      ar: "رقم الجواز",
      kind: "text",
    },
    { key: "borderNo", en: "Border number", ar: "رقم الحدود", kind: "text" },
    {
      key: "passportExp",
      en: "Passport expiry",
      ar: "تاريخ انتهاء جواز السفر",
      kind: "date",
    },
    {
      key: "licExp",
      en: "Driving licence expiry",
      ar: "تاريخ انتهاء رخصة القيادة",
      kind: "date",
    },
  ],
};

/** The driving licence photo (a data URL) is kept in the form under this key, next to the licence expiry date. */
export const LICENSE_PHOTO_KEY = "licPhoto";

export const customerFields = (type: CustomerType) => [
  ...COMMON_FIELDS,
  ...TYPE_FIELDS[type],
];

const T = (en: string, ar: string, isAr: boolean) => (isAr ? ar : en);
const todayIso = () => new Date().toISOString().slice(0, 10);

/** Saudi mobile: 9 digits starting with 5 (a leading 966 or 0 is dropped). Null when invalid. */
export function normalizeMobile(raw: string) {
  const digits = raw.replace(/\D/g, "").replace(/^(966|0)/, "");
  return /^5\d{8}$/.test(digits) ? digits : null;
}

/** One message per invalid field. `withPhone` also checks the form's `phone`. */
export function validateCustomer(
  type: CustomerType,
  f: CustomerForm,
  ar: boolean,
  withPhone: boolean,
): Record<string, string> {
  const e: Record<string, string> = {};
  const req = T("Required.", "حقل إلزامي.", ar);
  if (withPhone) {
    if (!(f.phone ?? "").trim()) e.phone = req;
    else if (!normalizeMobile(f.phone))
      e.phone = T(
        "Enter a valid Saudi mobile (05XXXXXXXX).",
        "أدخل رقم جوال سعودي صحيح (05XXXXXXXX).",
        ar,
      );
  }
  for (const d of customerFields(type))
    if (!(f[d.key] ?? "").trim()) e[d.key] = req;
  // Email is optional only for a Saudi national ID; every other ID type / nationality must give one.
  const email = (f.email ?? "").trim();
  if (!email && type !== "saudi") e.email = req;
  else if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    e.email = T("Enter a valid email address.", "أدخل بريداً إلكترونياً صحيحاً.", ar);
  if (!e.dob && f.dobHijri && f.dobHijri.length === 8 && !f.dob)
    e.dob = T("This Hijri date does not exist.", "هذا التاريخ الهجري غير موجود.", ar);
  if (f.dob && !e.dob) {
    const adult = new Date(`${f.dob}T00:00:00`);
    adult.setFullYear(adult.getFullYear() + 18);
    if (adult > new Date())
      e.dob = T(
        "The customer must be at least 18 years old.",
        "يجب ألا يقل عمر العميل عن 18 عاماً.",
        ar,
      );
  }
  for (const k of ["licExp", "iqamaExp", "gccIdExp", "passportExp"]) {
    if (f[k] && !e[k] && f[k] <= todayIso())
      e[k] = T(
        "Must be a valid (not expired) date.",
        "يجب أن يكون ساري المفعول.",
        ar,
      );
  }
  if (type === "gcc" && f.nationality && !GCC_NATIONALITIES.some((n) => n.value === f.nationality))
    e.nationality = T("Choose one of the GCC nationalities.", "اختر إحدى الجنسيات الخليجية.", ar);
  if (type === "saudi" && f.idNo && !/^1\d{9}$/.test(f.idNo))
    e.idNo = T("10 digits starting with 1.", "10 أرقام وتبدأ بـ 1.", ar);
  if (type === "resident" && f.iqamaNo && !/^2\d{9}$/.test(f.iqamaNo))
    e.iqamaNo = T("10 digits starting with 2.", "10 أرقام وتبدأ بـ 2.", ar);
  return e;
}

/** Reads an image file as a JPEG data URL no larger than `max` px on its longest side (keeps what is stored in the browser small). */
export function imageToDataUrl(file: File, max = 1000): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error);
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("bad image"));
      img.onload = () => {
        const k = Math.min(1, max / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * k);
        canvas.height = Math.round(img.height * k);
        canvas
          .getContext("2d")
          ?.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.8));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

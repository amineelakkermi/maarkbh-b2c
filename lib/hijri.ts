// Gregorian ⇄ Hijri (Umm al-Qura) for dates of birth. No library: the platform's Intl calendar does the conversion.
// A Hijri date is the 8-digit string "YYYYMMDD" the HijriDatePicker produces; a Gregorian date is "YYYY-MM-DD".

const fmt = (() => {
  try {
    return new Intl.DateTimeFormat("en-u-ca-islamic-umalqura-nu-latn", { year: "numeric", month: "numeric", day: "numeric", timeZone: "UTC" });
  } catch {
    return null;
  }
})();

const pad = (n: number, w = 2) => String(n).padStart(w, "0");

/** "1990-05-14" → "14101020", or "" when it can't be converted. */
export function gregorianToHijri(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m || !fmt) return "";
  const date = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  if (Number.isNaN(date.getTime())) return "";
  const parts = fmt.formatToParts(date);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const y = get("year"), mo = get("month"), d = get("day");
  return y && mo && d ? `${pad(y, 4)}${pad(mo)}${pad(d)}` : "";
}

/** "14101020" → "1990-05-14", or "" when the Hijri date does not exist (e.g. day 30 of a 29-day month). */
export function hijriToGregorian(h: string): string {
  if (!/^\d{8}$/.test(h) || !fmt) return "";
  const hy = Number(h.slice(0, 4));
  // The Hijri year is about 354.37 days: start a little before the expected Gregorian year and walk forward until it matches.
  const approx = Math.floor(hy * 0.970229 + 621.5774);
  const start = Date.UTC(approx - 1, 0, 1);
  for (let i = 0; i < 366 * 3; i++) {
    const d = new Date(start + i * 86_400_000);
    const iso = `${pad(d.getUTCFullYear(), 4)}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
    if (gregorianToHijri(iso) === h) return iso;
  }
  return "";
}

/** 14101020 → "1410/10/20". */
export const formatHijri = (h: string) => (/^\d{8}$/.test(h) ? `${h.slice(0, 4)}/${h.slice(4, 6)}/${h.slice(6)}` : "");

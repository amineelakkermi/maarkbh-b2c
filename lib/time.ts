/** Rewrites every 24-hour clock time in a string as 12-hour with AM/PM: "Today 16:30" → "Today 4:30 PM", "Sun, 08:00" → "Sun, 8:00 AM". */
export function clock12(text: string | undefined | null): string {
  if (!text) return text ?? "";
  return text.replace(/\b([01]?\d|2[0-3]):([0-5]\d)\b(?!\s?[AP]M)/g, (_, h: string, m: string) => {
    const n = Number(h);
    return `${n % 12 || 12}:${m} ${n < 12 ? "AM" : "PM"}`;
  });
}

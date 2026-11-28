// Generates docs/user-guide/index.html from manifest.json + the copy below.
// Run: node docs/user-guide/build.mjs   (image markup is never edited by hand)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const dir = path.dirname(fileURLToPath(import.meta.url));
const manifest = JSON.parse(fs.readFileSync(path.join(dir, "manifest.json"), "utf8"));

let LANG = "ar";
const isEn = () => LANG === "en";
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// ── Screenshot pairs ────────────────────────────────────────────────────────
function shotsFor(step) {
  const byShot = new Map();
  // Old manifest entries carry no lang/theme: treat missing as Arabic + light
  for (const e of manifest.filter((m) => m.step === step && (m.lang ?? "ar") === LANG)) {
    const g = byShot.get(e.shot) ?? {};
    (g[e.viewport] ??= {})[e.theme ?? "light"] = e;
    byShot.set(e.shot, g);
  }
  // manifest is sorted by file name (slug); the guide needs capture order (a, b, c, d = the steps in sequence)
  return [...byShot.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([, g]) => g);
}

// One <img> per theme; CSS shows the one matching the page theme (only the visible one is fetched, they are lazy)
function img(t, cls) {
  const one = (e, th) => {
    const src = `screenshots/${e.file}`;
    return `<img class="${cls} th-${th}" src="${src}" width="${e.width}" height="${e.height}" alt="${esc(isEn() ? e.alt_en : e.alt_ar)}" loading="lazy" decoding="async">`;
  };
  const light = t.light ?? t.dark, dark = t.dark ?? t.light;
  const e = light;
  return `<button class="zoom" type="button" aria-label="${isEn() ? "Enlarge image: " + esc(e.alt_en) : "تكبير الصورة: " + esc(e.alt_ar)}">${one(light, "light")}${one(dark, "dark")}</button>`;
}

// Desktop / mobile: every screenshot pair has its own switch (in its caption row) and shows one frame at a time, so each screen can be viewed either way on its own.
const VIEW_ICONS = {
  desktop: '<rect width="20" height="14" x="2" y="3" rx="2"/><path d="M8 21h8"/><path d="M12 17v4"/>',
  mobile: '<rect width="14" height="20" x="5" y="2" rx="2" ry="2"/><path d="M12 18h.01"/>',
};
const viewToggle = () => `<div class="seg seg-sm" role="radiogroup" aria-label="${isEn() ? "Screen view" : "عرض الشاشة"}">${[["desktop", "ديسكتوب", "Desktop"], ["mobile", "موبايل", "Mobile"]].map(([v, ar, en]) => `<button type="button" role="radio" aria-checked="${v === "desktop"}" data-view="${v}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${VIEW_ICONS[v]}</svg><span>${isEn() ? en : ar}</span></button>`).join("")}</div>`;

function pair(g) {
  const d = g.desktop, m = g.mobile;
  const first = (d ?? m).light ?? (d ?? m).dark;
  const cap = isEn() ? first.caption_en : first.caption_ar;
  return `<figure class="pair" data-view="desktop">
  <figcaption><span class="badge badge-neutral">${esc(cap)}</span>${viewToggle()}</figcaption>
  <div class="pair-row">
    <div class="frame-desktop"><div class="scroll-x">${img(d, "shot")}</div></div>
    <div class="frame-phone">${img(m, "shot")}</div>
  </div>
</figure>`;
}

function soon(label) {
  return `<figure class="pair"><div class="pair-row"><div class="frame-desktop soon"><div class="soon-body"><strong>قريباً</strong><span>${esc(label)}</span></div></div><div class="frame-phone soon"><div class="soon-body"><strong>قريباً</strong></div></div></div></figure>`;
}

const shots = (step, fallback) => {
  const g = shotsFor(step);
  return g.length ? g.map(pair).join("\n") : soon(fallback);
};

// ── Content ─────────────────────────────────────────────────────────────────
const ICONS = {
  cloud: '<path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/>',
  fileCheck: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="m9 15 2 2 4-4"/>',
  tags: '<path d="m15 5 6.3 6.3a2.4 2.4 0 0 1 0 3.4L17 19"/><path d="M9.586 5.586A2 2 0 0 0 8.172 5H3a1 1 0 0 0-1 1v5.172a2 2 0 0 0 .586 1.414L8.29 18.29a2.426 2.426 0 0 0 3.42 0l3.58-3.58a2.426 2.426 0 0 0 0-3.42z"/><circle cx="6.5" cy="9.5" r=".5" fill="currentColor"/>',
  pin: '<path d="M18 8c0 3.613-3.869 7.429-5.393 8.795a1 1 0 0 1-1.214 0C9.87 15.429 6 11.613 6 8a6 6 0 0 1 12 0"/><circle cx="12" cy="8" r="2"/><path d="M8.714 14h-3.71a1 1 0 0 0-.948.683l-2.004 6A1 1 0 0 0 3 22h18a1 1 0 0 0 .948-1.316l-2-6a1 1 0 0 0-.949-.684h-3.712"/>',
  power: '<path d="M12 2v10"/><path d="M18.4 6.6a9 9 0 1 1-12.77.04"/>',
  clip: '<rect width="8" height="4" x="8" y="2" rx="1" ry="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="m9 14 2 2 4-4"/>',
  phone: '<rect width="14" height="20" x="5" y="2" rx="2" ry="2"/><path d="M12 18h.01"/>',
  lang: '<path d="m5 8 6 6"/><path d="m4 14 6-6 2-3"/><path d="M2 5h12"/><path d="M7 2h1"/><path d="m22 22-5-10-5 10"/><path d="M14 18h6"/>',
  car: '<path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2"/><circle cx="7" cy="17" r="2"/><path d="M9 17h6"/><circle cx="17" cy="17" r="2"/>',
  activity: '<path d="M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.25.25 0 0 1-.48 0L9.24 2.18a.25.25 0 0 0-.48 0l-2.35 8.36A2 2 0 0 1 4.49 12H2"/>',
  fileText: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/>',
  listChecks: '<path d="m3 17 2 2 4-4"/><path d="m3 7 2 2 4-4"/><path d="M13 6h8"/><path d="M13 12h8"/><path d="M13 18h8"/>',
  lock: '<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  pen: '<path d="M12 20h9"/><path d="M16.376 3.622a1 1 0 0 1 3.002 3.002L7.368 18.635a2 2 0 0 1-.855.506l-2.872.838a.5.5 0 0 1-.62-.62l.838-2.872a2 2 0 0 1 .506-.854z"/>',
  receipt: '<path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z"/><path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8"/><path d="M12 17.5v-11"/>',
  building: '<path d="M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z"/><path d="M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2"/><path d="M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2"/><path d="M10 6h4"/><path d="M10 10h4"/><path d="M10 14h4"/><path d="M10 18h4"/>',
  mapPin: '<path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/>',
  percent: '<line x1="19" x2="5" y1="5" y2="19"/><circle cx="6.5" cy="6.5" r="2.5"/><circle cx="17.5" cy="17.5" r="2.5"/>',
  plus: '<circle cx="12" cy="12" r="10"/><path d="M8 12h8"/><path d="M12 8v8"/>',
  devices: '<path d="M18 8V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h8"/><path d="M10 19v-3.96 3.15"/><path d="M7 19h5"/><rect width="6" height="10" x="16" y="12" rx="2"/>',
  grid: '<rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/>',
  sunMoon: '<path d="M12 8a2.83 2.83 0 0 0 4 4 4 4 0 1 1-4-4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.9 4.9 1.4 1.4"/><path d="m17.7 17.7 1.4 1.4"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.3 17.7-1.4 1.4"/><path d="m19.1 4.9-1.4 1.4"/>',
  hand: '<path d="M22 14a8 8 0 0 1-8 8"/><path d="M18 11v-1a2 2 0 0 0-2-2a2 2 0 0 0-2 2"/><path d="M14 10V9a2 2 0 0 0-2-2a2 2 0 0 0-2 2v1"/><path d="M10 9.5V4a2 2 0 0 0-2-2a2 2 0 0 0-2 2v10"/><path d="M18 11a2 2 0 1 1 4 0v3a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15"/>',
  refresh: '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
  userCheck: '<path d="m16 11 2 2 4-4"/><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  card: '<rect width="20" height="14" x="2" y="5" rx="2"/><line x1="2" x2="22" y1="10" y2="10"/>',
  key: '<path d="M2.586 17.414A2 2 0 0 0 2 18.828V21a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h1a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h.172a2 2 0 0 0 1.414-.586l.814-.814a6.5 6.5 0 1 0-4-4z"/><circle cx="16.5" cy="7.5" r=".5" fill="currentColor"/>',
  calCheck: '<path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/><path d="m9 16 2 2 4-4"/>',
  login: '<path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><path d="m10 17 5-5-5-5"/><path d="M15 12H3"/>',
  settings: '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
  userPlus: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><line x1="19" x2="19" y1="8" y2="14"/><line x1="22" x2="16" y1="11" y2="11"/>',
  undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5a5.5 5.5 0 0 1-5.5 5.5H11"/>',
  gauge: '<path d="m12 14 4-4"/><path d="M3.34 19a10 10 0 1 1 17.32 0"/>',
  repeat: '<path d="m2 9 3-3 3 3"/><path d="M13 18H7a2 2 0 0 1-2-2V6"/><path d="m22 15-3 3-3-3"/><path d="M11 6h6a2 2 0 0 1 2 2v10"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  badge: '<path d="M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76Z"/><path d="m9 12 2 2 4-4"/>',
  bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
  message: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
  history: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l4 2"/>',
  sliders: '<line x1="21" x2="14" y1="4" y2="4"/><line x1="10" x2="3" y1="4" y2="4"/><line x1="21" x2="12" y1="12" y2="12"/><line x1="8" x2="3" y1="12" y2="12"/><line x1="21" x2="16" y1="20" y2="20"/><line x1="12" x2="3" y1="20" y2="20"/><line x1="14" x2="14" y1="2" y2="6"/><line x1="8" x2="8" y1="10" y2="14"/><line x1="16" x2="16" y1="18" y2="22"/>',
  alert: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
  info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
  shield: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="M12 8v4"/><path d="M12 16h.01"/>',
};

// Same 9 tiles, colors and order as the "Why choose Maarkbh" bento on /b2b.
const why = [
  ["cloud", "blue", "", "سحابية بالكامل", "تفتح من أي جهاز وبياناتك محفوظة ومحمية، بدل برنامج مثبّت على جهاز واحد."],
  ["fileCheck", "brand", "tile-feature", "متوافقة مع تأجير", "العقد يُرسل لمنصة الهيئة العامة للنقل من نفس النظام، بدون إدخال مزدوج."],
  ["tags", "violet", "", "أسعار وسياسات بيدك", "تضبط أسعارك وخصوماتك وخدماتك الإضافية وسياسات الإيجار من إعدادات المكتب، وتُطبَّق على العقود الجديدة."],
  ["pin", "mint", "", "تتبع GPS مدمج", "موقع كل سيارة مؤجرة في نفس لوحة التحكم."],
  ["power", "warning", "", "التحكم عن بعد", "أغلق محرك السيارة عن بُعد وأرسل تنبيهاً فورياً للمستأجر، من لوحة التحكم نفسها."],
  ["clip", "blue", "", "تنسيق الفحص الفني الدوري (PTI)", "ميزة محلية توفّر وقتك وتمنع انتهاء الفحص بدون ملاحظة."],
  ["phone", "hero", "tile-wide", "تطبيق للعملاء", "حجوزات جديدة توصلك من عملاء لم تكن لتصل إليهم. التطبيق قيد التطوير حالياً."],
  ["lang", "neutral", "", "عربية من الأساس", "واجهة RTL كاملة وثنائية اللغة، مع وضع فاتح وداكن."],
];
const bento = (items) => `<ul class="bento">${items.map(([ic, kind, extra, t, d]) => `<li class="tile tile-${kind} ${extra}"><span class="ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[ic]}</svg></span><div><div class="card-title mk-h4">${esc(t)}</div><div class="card-body mk-body-sm">${esc(d)}</div></div></li>`).join("")}</ul>`;

// [title, audience, benefit, icon, surface, extra classes] — 4-column bento: one 2x2 feature tile, one wide tile, the rest single
const features = [
  ["إدارة الأسطول", ["Business"], "كل بيانات المركبات وحالتها في مكان واحد", "car", "blue", ""],
  ["عقود متكاملة مع تأجير", ["Business"], "الالتزام النظامي من دون إدخال مكرر", "fileCheck", "brand", "tile-feature"],
  ["التسليم والاستلام", ["Business"], "قوائم فحص وإغلاق العقد وغرامات التأخير في مكان واحد", "key", "violet", ""],
  ["إعدادات المكتب والفروع", ["Business"], "بيانات المكتب والضريبة وفروعه", "building", "mint", ""],
  ["الأسعار والسياسات", ["Business"], "أسعارك وخصوماتك وخدماتك الإضافية وسياسات الإيجار", "tags", "warning", ""],
  ["تتبع GPS", ["Business"], "مراقبة لحظية للسيارات المؤجرة", "pin", "danger", ""],
  ["التحكم عن بعد", ["Business"], "إغلاق المحرك وتنبيه المستأجر من اللوحة", "power", "success", ""],
  ["أدوار وصلاحيات الموظفين", ["Business"], "كل موظف يرى ويفعل ما يخصّه فقط", "users", "neutral", ""],
  ["دفع إلكتروني ورسائل SMS", ["Business", "Marketplace"], "تحصيل أسهل وتواصل أسرع", "card", "hero", "tile-wide"],
  ["تنسيق الفحص الفني (PTI)", ["Business"], "تفادي انتهاء الفحص والمخالفات", "clip", "blue", ""],
  ["بحث وحجز من التطبيق", ["Marketplace"], "حجز سريع من أي مكتب مشترك", "search", "violet", ""],
  ["الاستعلام عن العملاء", ["Business"], "معرفة حالة العميل وتوثيقه قبل إنشاء العقد", "userCheck", "mint", ""],
];
const featureBento = (items) => `<ul class="bento">${items.map(([t, aud, d, icon, kind, extra]) => `<li class="tile tile-${kind} ${extra}"><div class="tile-top">${ic(icon)}<span class="aud">${chips(aud)}</span></div><div><div class="card-title mk-h4">${esc(t)}</div><div class="card-body mk-body-sm">${esc(d)}</div></div></li>`).join("")}</ul>`;

const responsive = [
  ["يعمل على كل الأجهزة", "حاسب مكتبي ولابتوب وتابلت وجوال، من غير تثبيت برنامج."],
  ["ترتيب تلقائي للمحتوى", "الجداول والبطاقات والقوائم تنتقل من عرض متعدد الأعمدة إلى عمود واحد على الجوال."],
  ["اتجاه RTL كامل", "العربية هي الأساس، مع دعم الإنجليزية وتبديل الاتجاه تلقائياً."],
  ["وضع فاتح وداكن", "يريح العين في المكتب نهاراً وليلاً."],
  ["أزرار وحقول مناسبة للمس", "حجز ودفع بلمسات قليلة وواضحة على الجوال."],
  ["نفس البيانات في كل مكان", "ما تضيفه من المكتب يظهر فوراً على جوالك، لأن النظام سحابي."],
];

const roles = [
  ["مالك ومدير النظام", "وصول كامل: الأسطول والموظفون والمالية والإعدادات وكل شاشات المكتب."],
  ["مدير فرع", "عمليات الفرع اليومية."],
  ["موظف استقبال", "الحجوزات والعقود وتوثيق هوية العملاء والاستلام والتسليم."],
  ["محاسب", "الشاشات المالية، للاطلاع فقط."],
];

const b2bSteps = [
  { id: "b2b-01", t: "تسجيل الدخول", d: "أدخل اسم المستخدم وكلمة المرور الخاصة بحسابك ثم اضغط «تسجيل الدخول». مدير المكتب هو من ينشئ حسابك ويعيد تعيين كلمة المرور.", soon: "شاشة تسجيل الدخول" },
  { id: "b2b-11", t: "ضبط إعدادات المكتب", d: "من «الإعدادات» راجع بيانات المكتب والضريبة والسجل التجاري، ثم افتح «الفروع» وتأكد من فروعك المسجّلة.", soon: "إعدادات المكتب" },
  { id: "b2b-12", t: "ضبط الأسعار والسياسات", d: "من «السياسات والأسعار» راجع سياسات الإيجار والخصومات، وحدّد أسعار الخدمات الإضافية وفعّل ما تريد تقديمه للعملاء.", soon: "الأسعار والسياسات" },
  { id: "b2b-02", t: "مراجعة بيانات المركبة", d: "من «إدارة الأسطول» افتح المركبة لتراجع بياناتها: نوع اللوحة ورقم اللوحة بالأحرف العربية، ووثائق التسجيل مثل الاستمارة وبطاقة التشغيل، ثم احفظ التغييرات.", soon: "بيانات المركبة" },
  { id: "b2b-03", t: "إضافة موظفين", d: "من «الإعدادات» ثم «الفريق» اضغط «إضافة موظف»، وأدخل الاسم واسم المستخدم والجوال والهوية، وحدّد دوره وفرعه.", soon: "إضافة موظف" },
  { id: "b2b-04", t: "إنشاء عقد", d: "العقد من أربع خطوات: العميل والتواريخ والمركبة، ثم الخدمات الإضافية والتسليم، ثم الدفع، ثم التحقق والتوقيع وإصدار العقد عبر منصة تأجير.", soon: "إنشاء عقد" },
  { id: "b2b-05", t: "تسليم السيارة", d: "من «تسليم المركبة» أكمل قائمة التسليم: العقد موقّع، وتصوير هوية العميل، والتأمين القابل للاسترداد، ومعاينة السيارة، ومستوى الوقود، وتسليم المفاتيح. ثم اضغط «تأكيد التسليم».", soon: "تسليم السيارة" },
  { id: "b2b-06", t: "متابعة السيارة", d: "افتح «خريطة الأسطول» لمعرفة موقع السيارة طوال مدة الإيجار، أو اضغط «عرض خريطة الكراج» من صفحة «الأسطول». اضغط على أيقونة السيارة لتظهر بياناتها وأزرار التحكم فيها.", soon: "خريطة الأسطول" },
  { id: "b2b-07", t: "استلام السيارة وإقفال العقد", d: "من «استلام الإرجاع» سجّل قراءة العداد ومستوى الوقود ونتيجة المعاينة، وتحقق من غرامة التأخير إن وُجدت.", soon: "استلام السيارة" },
  { id: "b2b-08", t: "متابعة الفحص الفني", d: "تابع مواعيد الفحص ونسّقها مع مركز الفحص قبل انتهاء الموعد.", soon: "الفحص الفني الدوري" },
];

// Verbatim from ONBOARDING_STEPS in app/page.tsx (the carousel on the login screen).
const quickStart = [
  ["عقد تأجير في رحلة واحدة", "إصدار عقد موثّق عبر منصة تأجير في رحلة واحدة مميزة بخطوات بسيطة."],
  ["تتبع الأسطول والتحكم عن بُعد", "مراقبة مباشرة للسيارات، التحكم بإغلاق المحرك عن بُعد، وتنبيهات فورية للمستأجر."],
  ["قراءة العداد تلقائياً", "قراءة عداد الكيلومترات تلقائياً بين كل عملية تسليم واستلام."],
  ["رحلات التسليم والاسترجاع", "إدارة رحلات التسليم والاسترجاع، تمديد الفترة، والخصومات من مكان واحد."],
  ["الأدوار والصلاحيات", "تحديد صلاحيات دقيقة لكل موظف حسب دوره في المكتب أو الفرع."],
];

const b2cFeatures = [
  ["التسجيل وتوثيق الهوية", "الدخول برقم الجوال ورمز OTP من غير كلمة مرور. رفع مستندات الهوية مرة واحدة، وتُخزَّن بشكل آمن داخل المملكة."],
  ["البحث وتصفّح السيارات", "عرض السيارات المتاحة من مكاتب مختلفة في مكان واحد، مع السعر والمواصفات والمكتب المزوّد. اختيار تاريخ الاستلام والتسليم ومراجعة سياسة الإيجار قبل التأكيد."],
  ["الحجز والدفع", "حجز السيارة ودفع المبلغ إلكترونياً عبر Moyasar. رسائل SMS لتأكيد الحجز وتذكير بموعد التسليم."],
  ["العقد والاستلام", "يُسجَّل العقد في منصة تأجير تلقائياً من طرف المكتب، فلا يحتاج العميل إلى خطوة إضافية."],
  ["متابعة الحجوزات", "شاشة تعرض حجوزات العميل الحالية والسابقة وحالة كل حجز."],
];

const b2cSteps = [
  ["التسجيل", "أدخل رقم جوالك ورمز التحقق الذي يصلك برسالة SMS."],
  ["توثيق الهوية", "ارفع مستنداتك مرة واحدة فقط."],
  ["البحث عن سيارة", "حدّد تاريخ الاستلام والتسليم ثم تصفّح السيارات المتاحة."],
  ["مراجعة التفاصيل", "اطّلع على السعر والمواصفات والمكتب وسياسة الإيجار."],
  ["الحجز والدفع", "أكّد الحجز وادفع إلكترونياً، وستصلك رسالة تأكيد."],
  ["الاستلام", "توجّه إلى المكتب في الموعد، ويسجّل الموظف العقد في تأجير ويسلّمك السيارة."],
  ["المتابعة والتسليم", "تابع حجزك من شاشة الحجوزات، وسلّم السيارة في الموعد المحدد."],
];


// ── Fragments ───────────────────────────────────────────────────────────────

const svg = (k) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[k]}</svg>`;
const ic = (k) => (k ? `<span class="ic">${svg(k)}</span>` : "");
const ICON_BY_TITLE = {
  // roles
  "مالك ومدير النظام": "shield", "مدير فرع": "building", "موظف استقبال": "userCheck", "محاسب": "receipt",
  // fleet
  "بيانات المركبة": "car", "الحالة من أول نظرة": "activity", "ملف تفصيلي لكل مركبة": "fileText",
  // contracts
  "إصدار العقد عبر تأجير": "fileCheck", "خطوات واضحة": "listChecks", "حفظ المستندات": "lock",
  // rental
  "قائمة تسليم": "clip", "مخطط الأضرار": "pen", "الاستلام والغرامات": "receipt",
  // settings
  "ملف المكتب": "building", "الفروع": "mapPin",
  // pricing
  "سياسات الإيجار": "fileText", "الخصومات": "percent", "الخدمات الإضافية": "plus",
  // alerts
  "تنبيهات الأسطول": "car", "تنبيهات العقود والتسليم": "calCheck", "تنبيهات النزاعات": "alert", "تنبيهات النظام": "settings",
  "قنوات الإرسال": "message", "تحكّم في كل تنبيه": "sliders", "سجل الإشعارات": "history", "جرس الإشعارات": "bell",
  // gps
  "الخريطة": "pin", "تصفية الحالات": "activity", "التحكم عن بعد": "power",
  // responsive
  "يعمل على كل الأجهزة": "devices", "ترتيب تلقائي للمحتوى": "grid", "اتجاه RTL كامل": "lang", "وضع فاتح وداكن": "sunMoon", "أزرار وحقول مناسبة للمس": "hand", "نفس البيانات في كل مكان": "refresh",
  // b2c features
  "التسجيل وتوثيق الهوية": "userCheck", "البحث وتصفّح السيارات": "search", "الحجز والدفع": "card", "العقد والاستلام": "key", "متابعة الحجوزات": "calCheck",
  // b2b steps
  "تسجيل الدخول": "login", "ضبط إعدادات المكتب": "settings", "ضبط الأسعار والسياسات": "tags", "مراجعة بيانات المركبة": "car", "إضافة موظفين": "userPlus", "إنشاء عقد": "fileCheck", "تسليم السيارة": "key", "متابعة السيارة": "pin", "استلام السيارة وإقفال العقد": "undo", "متابعة الفحص الفني": "clip",
  // quick start (login carousel)
  "عقد تأجير في رحلة واحدة": "fileCheck", "تتبع الأسطول والتحكم عن بُعد": "pin", "قراءة العداد تلقائياً": "gauge", "رحلات التسليم والاسترجاع": "repeat", "الأدوار والصلاحيات": "users",
  // b2c steps
  "التسجيل": "userPlus", "توثيق الهوية": "badge", "البحث عن سيارة": "search", "مراجعة التفاصيل": "info", "الاستلام": "key", "المتابعة والتسليم": "calCheck",
};
const KINDS = ["blue", "violet", "mint", "warning", "danger", "success", "neutral"]; // greens (mint, success) kept apart
const K = (i) => KINDS[i % KINDS.length];
const list = (items) => `<ul class="cards n${items.length}">${items.map(([t, d], i) => `<li class="tile ${ICON_BY_TITLE[t] ? "" : "noic "}k-${K(i)}">${ic(ICON_BY_TITLE[t])}<div><div class="card-title mk-h4">${esc(t)}</div><div class="card-body mk-body-sm">${esc(d)}</div></div></li>`).join("")}</ul>`;
const chips = (a) => a.map((c) => `<span class="badge badge-${c.toLowerCase()}">${c}</span>`).join(" ");
const table = (heads, rows) => `<div class="surface"><table><thead><tr>${heads.map((h) => `<th class="mk-table-th">${h}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td class="mk-table-td">${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;

const featureBlock = (id, title, body, shotIds, soonLabel) => `
<h3 class="mk-h3 sub" id="${id}">${title}</h3>
${body}
${shotIds ? shotIds.map((s) => shots(s, soonLabel)).join("\n") : ""}`;

// "Five steps to start": bento of panels, first one is the 2x2 brand-gradient feature panel.
const QS_KINDS = ["brand", "violet", "mint", "warning", "danger"];
const quickBento = (items) => `<ul class="bento">${items.map(([t, d], i) => `<li class="tile tile-${QS_KINDS[i]}${i === 0 ? " tile-feature" : ""}"><div class="tile-top">${ic(ICON_BY_TITLE[t])}<span class="num">${i + 1}</span></div><div><div class="card-title mk-h4">${esc(t)}</div><div class="card-body mk-body-sm">${esc(d)}</div></div></li>`).join("")}</ul>`;

const stepsHtml = () => b2bSteps.map((s, i) => `<li id="${s.id}-step" class="k-neutral"><div class="step-body"><div class="tile-head">${ic(ICON_BY_TITLE[s.t])}<h4 class="mk-h4">${esc(s.t)}</h4></div><p class="mk-body-sm">${esc(s.d)}</p>${(s.shots ?? [s.id]).map((id) => shots(id, s.soon)).join("\n")}</div></li>`).join("\n");
const b2cStepsHtml = () => b2cSteps.map(([t, d], i) => `<li class="k-neutral"><div class="step-body"><div class="tile-head">${ic(ICON_BY_TITLE[t])}<h4 class="mk-h4">${esc(t)}</h4></div><p class="mk-body-sm">${esc(d)}</p>${soon("تطبيق العميل قيد التطوير")}</div></li>`).join("\n");

// [id, label, isSub]
const toc = [
  ["hero", "البداية"], ["why", "لماذا مركبة؟"], ["features", "أهم المزايا"], ["responsive", "تجربة استخدام عصرية"],
  ["b2b", "الجزء الأول: Business"],
  ["b2b-fleet", "إدارة الأسطول", 1], ["b2b-contracts", "العقود والتكامل مع تأجير", 1], ["b2b-rental", "التسليم والاستلام وإقفال العقد", 1],
  ["b2b-settings", "إعدادات المكتب والفروع", 1], ["b2b-pricing", "الأسعار والسياسات", 1], ["b2b-gps", "تتبع GPS", 1], ["b2b-alerts", "التنبيهات والإشعارات", 1],
  ["b2b-team", "إدارة الفريق والصلاحيات", 1], ["b2b-finance", "المالية والدفع", 1], ["b2b-pti", "الفحص الفني الدوري (PTI)", 1],
  ["b2b-inquiry", "الاستعلام عن العملاء", 1], ["b2b-quickstart", "خمس خطوات للبدء", 1], ["b2b-steps", "خطوات لوحة المكتب", 1],
  ["b2c", "الجزء الثاني: Marketplace"],
];

// One full layout (TOC + content) per language. English is the Arabic markup with every text node
// swapped through the EN dictionary (en.mjs), ids/anchors suffixed "-en" so both can live in one page.
import { EN } from "./en.mjs";
import { v2Main } from "./v2.mjs";
const untranslated = new Set();
function toEnglish(h) {
  h = h.replace(/>([^<>]*[\u0600-\u06FF][^<>]*)</g, (m, t) => {
    const key = t.trim();
    if (EN[key] === undefined) { untranslated.add(key); return m; }
    return ">" + t.replace(key, EN[key]) + "<";
  });
  return h.replace(/\bid="([^"]+)"/g, 'id="$1-en"').replace(/href="#([^"]+)"/g, 'href="#$1-en"');
}
const layoutFor = (lang) => {
  LANG = lang;
  const h = `<div class="layout" data-l="${lang}"${lang === "en" ? " hidden" : ""}>
<nav class="toc" aria-label="${isEn() ? 'Table of contents' : 'فهرس المحتوى'}">
${toc.map(([id, t, sub]) => `<a href="#${id}"${sub ? ' class="sub"' : ""}>${t}</a>`).join("\n")}
</nav>
<main>

<section id="hero" class="hero">
  <div class="hero-text">
  <h1 class="wordmark mk-display-xl">مركبة</h1>
  <p class="lead mk-body-lg">منصة سحابية تجمع إدارة الأسطول والعقود والمتابعة في مكان واحد لمكاتب التأجير، وتجعل الحجز أسهل للعملاء.</p>
  </div>
  <div class="hero-mark" id="hero-mark" aria-hidden="true">
    <div class="mark-shape">
      <div class="ph on" style="background-image:url('../../public/assets/saudi-night-mountains-suv.png')"></div>
      <div class="ph" style="background-image:url('../../public/assets/saudi-desert-car.png')"></div>
      <div class="ph" style="background-image:url('../../public/assets/patrol-night-mountains.png')"></div>
      <div class="ph" style="background-image:url('../../public/assets/cars/hero-executive-car.jpg')"></div>
      <span class="tint"></span>
    </div>
  </div>
</section>

<section id="why">
  <h2 class="mk-h2">لماذا تختار مركبة؟</h2>
  <p class="prose mk-body">لأنها تحل مشاكل البرامج التقليدية المبنية على أجهزة المكتب، وتضيف أشياء لا توجد فيها.</p>
  ${bento(why)}
</section>

<section id="features">
  <h2 class="mk-h2">أهم مزايا التطبيق</h2>
  ${featureBento(features)}
</section>

<section id="responsive">
  <h2 class="mk-h2">تجربة استخدام مريحة وعصرية</h2>
  <p class="prose mk-body">واجهة مركبة تتكيّف مع حجم الشاشة: موظف المكتب يعمل من جهاز المكتب، والعميل يحجز من جواله، والتجربة واحدة.</p>
  ${list(responsive)}
  ${(() => { const g = shotsFor("b2b-14"); return g.length ? pair(g[0]).replace(/<figcaption>.*<\/figcaption>/, '<figcaption><span class="badge badge-neutral">الشاشة الرئيسية للمالك على الحاسب وعلى الجوال</span></figcaption>') : ""; })()}
</section>

<section id="b2b">
  <h2 class="mk-h2">الجزء الأول: مزايا مركبة لمكاتب التأجير (Business)</h2>
  <p class="lead mk-body-lg">لوحة المكتب تجمع إدارة الأسطول والعقود والمالية في مكان واحد على السحابة، من غير برنامج ثقيل تحمّله على جهاز معيّن.</p>

  ${featureBlock("b2b-fleet", "إدارة الأسطول",
    list([
      ["بيانات المركبة", "نوع اللوحة ورقم اللوحة بالأحرف العربية، ووثائق التسجيل مثل الاستمارة وبطاقة التشغيل، مع نسبة اكتمال ملف المركبة."],
      ["الحالة من أول نظرة", "متاحة، مؤجرة، متأخرة، في الصيانة، محجوزة، وغير نشطة."],
      ["ملف تفصيلي لكل مركبة", "الصور والعداد والمستندات وسجل التأجير."],
    ]),
    ["b2b-02"], "إدارة الأسطول")}

  ${featureBlock("b2b-contracts", "العقود والتكامل مع تأجير",
    list([
      ["إصدار العقد عبر تأجير", "إنشاء عقد الإيجار وإرساله لمنصة تأجير التابعة للهيئة العامة للنقل (TGA) مباشرة من النظام، من غير إدخال البيانات مرتين."],
      ["خطوات واضحة", "العميل والتواريخ والمركبة، ثم الخدمات الإضافية والتسليم، ثم الدفع، ثم التحقق وإصدار العقد."],
      ["حفظ المستندات", "توثيق هوية العميل (KYC) وحفظ المستندات بشكل آمن داخل المملكة."],
    ]),
    ["b2b-04"], "إنشاء عقد")}

  ${featureBlock("b2b-rental", "التسليم والاستلام وإقفال العقد",
    list([
      ["قائمة تسليم", "العقد موقّع، هوية العميل، التأمين القابل للاسترداد، معاينة السيارة، مستوى الوقود، وتسليم المفاتيح."],
      ["مخطط الأضرار", "في شاشة التسليم يعرض مخطط السيارة الأضرار المسجّلة سابقاً على المركبة، ومرّر المؤشر (أو المس العلامة) على أي علامة ليظهر نوع الضرر ووصف الخدش. عند الاستلام اضغط على مكان الخدش في رسم السيارة، واختر نوع الضرر (خدش بسيط، خدش عميق، خدش عميق جداً، انحناء في الهيكل)، وأضف ملاحظة أو صورة إن أردت. تظهر العلامات على الرسم، وتحذّرك الشاشة أن الأضرار غير مسجّلة في محضر التسليم."],
      ["الاستلام والغرامات", "قراءة العداد ومستوى الوقود ونتيجة المعاينة، مع احتساب غرامة التأخير عند وجودها."],
    ]),
    ["b2b-05", "b2b-07"], "التسليم والاستلام")}

  ${featureBlock("b2b-settings", "إعدادات المكتب والفروع",
    list([
      ["ملف المكتب", "رقم المشترك والاسم العام ووصف مختصر وبيانات الضريبة والسجل التجاري."],
      ["الفروع", "الفروع المسجّلة للمكتب وبياناتها، وتُستخدم في العقود والتسليم."],
    ]),
    ["b2b-11"], "إعدادات المكتب")}

  ${featureBlock("b2b-pricing", "الأسعار والسياسات",
    list([
      ["سياسات الإيجار", "سياسات مسجّلة في تأجير، ويمكنك إنشاء سياسة خاصة بشروطك لتظهر عند إنشاء عقد جديد."],
      ["الخصومات", "خصومات جاهزة تطبّقها على العقود."],
      ["الخدمات الإضافية", "سائق إضافي، كيلومتر مفتوح، مقعد أطفال، إنترنت، GPS وغيرها، لكل منها سعر ووحدة وحالة تفعيل."],
    ]),
    ["b2b-12"], "الأسعار والسياسات")}

  ${featureBlock("b2b-gps", "تتبع GPS",
    list([
      ["الخريطة", "موقع كل سيارة مؤجرة على الخريطة وبشكل لحظي، من نفس لوحة التحكم بدل منصة تتبع منفصلة. لون الأيقونة يوضّح الحالة: نشطة، متأخرة، تحذير، أو بدون GPS."],
      ["تصفية الحالات", "من شريط التصفية فوق الخريطة اختر الحالة فتبقى المركبات المطابقة فقط. في «خريطة الأسطول»: الكل، نشطة، متأخرة. وفي «خريطة الكراج»: الكل، متاحة، مؤجرة، متأخرة، صيانة، مع عدد كل حالة."],
      ["بيانات المركبة", "اضغط على أيقونة أي سيارة لتظهر بياناتها: العميل وموعد الإرجاع والسرعة والموقع وحالة المحرك في «خريطة الأسطول»، والعداد والسعر اليومي والاستخدام وحالة العقد في «خريطة الكراج». على الجوال تظهر لوحة السيارة تحت الخريطة عند اختيارها."],
      ["التحكم عن بعد", "من نفس الشاشة: قفل النطاق الجغرافي، وإشعار العميل برسالة SMS (يكون معطّلاً للمركبات غير المؤجرة)، والتتبع المستمر، ووضع الصيانة، وإيقاف المحرك عن بُعد أو تشغيله. تظهر رسالة تأكيد لكل إجراء."],
    ]),
    ["b2b-06"], "خريطة الأسطول")}

  ${featureBlock("b2b-alerts", "التنبيهات والإشعارات",
    `<p class="prose mk-body">نظام التنبيهات يخبرك بما يحتاج انتباهك في الأسطول والعقود والنظام قبل أن يتحوّل إلى مشكلة، ويرسل التذكيرات للعملاء تلقائياً. تجده في «الإشعارات والتنبيهات» من قائمة النظام.</p>`
    + list([
      ["تنبيهات الأسطول", "تجديد الاستمارة قريب، انتهاء الفحص الدوري، واقتراب موعد تغيير الزيت أو تأخره."],
      ["تنبيهات العقود والتسليم", "اقتراب انتهاء العقد، إصدار عقد جديد، إلغاء عقد، تذكير موعد التسليم والإرجاع، تأخر الإرجاع، وإتمام الإرجاع."],
      ["تنبيهات النزاعات", "فتح نزاع جديد وحلّ النزاع."],
      ["تنبيهات النظام", "مراجعة هوية معلّقة (KYC) وإضافة موظف جديد. هذه تنبيهات داخلية للفريق."],
    ])
    + list([
      ["قنوات الإرسال", "لكل تنبيه قناة أو أكثر: داخل النظام، رسالة نصية (SMS)، واتساب، وبريد إلكتروني. تنبيهات النظام تصل داخل التطبيق وبالبريد فقط."],
      ["تحكّم في كل تنبيه", "شغّل التنبيه أو أوقفه، وبدّل قنواته بضغطة، وعدّله بالضغط على القلم لتغيير الاسم والوصف وموعد الإطلاق (بالكيلومترات أو بالأيام) ونص الرسالة، مع متغيرات مثل {car} و{plate} و{date} تُستبدل تلقائياً. ويمكنك إضافة تنبيه جديد بزر «إضافة تنبيه»."],
      ["سجل الإشعارات", "كل إشعار أُرسل مسجّل: نوع التنبيه والتاريخ والقناة والمستلم ونص الرسالة، وهل وصل أم فشل. يمكنك البحث والتصفية بالحالة."],
      ["جرس الإشعارات", "الجرس في الشريط العلوي يعرض آخر التنبيهات مع عدد غير المقروء، ويمكنك تحديد الكل كمقروء أو فتح صفحة التنبيهات."],
    ]),
    ["b2b-13"], "التنبيهات والإشعارات")}

  ${featureBlock("b2b-team", "إدارة الفريق والصلاحيات",
    list(roles),
    ["b2b-03"], "الفريق")}

  ${featureBlock("b2b-finance", "المالية والدفع",
    `<p class="prose mk-body">تتبع الإيرادات والمبالغ لكل عقد، والدفع الإلكتروني عبر Moyasar، ورسائل SMS للعملاء عبر Unifonic.</p>`,
    ["b2b-10"], "المالية والدفع")}

  ${featureBlock("b2b-pti", "الفحص الفني الدوري (PTI)",
    `<p class="prose mk-body">تنسيق فحص المركبات مع مراكز الفحص من داخل اللوحة، مع تنبيهات قبل انتهاء الموعد. ميزة محلية غير موجودة في برامج التأجير التقليدية.</p>`,
    ["b2b-08"], "الفحص الفني الدوري")}

  ${featureBlock("b2b-inquiry", "الاستعلام عن العملاء",
    `<p class="prose mk-body">من «الاستعلام عن العملاء» ابحث بالاسم أو رقم الجوال أو الهوية أو الرخصة، لتظهر نتائج العملاء وحالة توثيق كل عميل. اضغط على النتيجة لتظهر بيانات العميل، ومنها تستطيع إضافته إلى قائمة عملائك أو إنشاء عقد له.</p>`,
    ["b2b-09"], "الاستعلام عن العملاء")}

  <h3 class="mk-h3 sub" id="b2b-quickstart">خمس خطوات للبدء</h3>
  <p class="prose mk-body">هذه هي الخطوات الخمس التي تظهر في شاشة تسجيل الدخول لتلخّص رحلة المكتب في مركبة.</p>
  ${quickBento(quickStart)}

  <h3 class="mk-h3 sub" id="b2b-steps">طريقة استخدام لوحة المكتب خطوة خطوة</h3>
  <ol class="steps">
${stepsHtml()}
  </ol>
</section>

<section id="b2c" class="b2c">
  <h2 class="mk-h2">الجزء الثاني: مزايا مركبة للعملاء الأفراد (Marketplace)</h2>
  <p class="lead mk-body-lg">تطبيق العميل يجعل حجز سيارة من أي مكتب مشترك أسهل من الاتصال أو الزيارة المباشرة.</p>
  <p class="notice mk-body-sm">تطبيق العميل قيد التطوير، ولذلك لا توجد لقطات شاشة لهذا الجزء بعد. ستظهر هنا عند إطلاقه.</p>
  ${list(b2cFeatures)}
  <h3 class="mk-h3 sub">طريقة استخدام تطبيق العميل خطوة خطوة</h3>
  <ol class="steps">
${b2cStepsHtml()}
  </ol>
</section>


</main>
</div>`;
  const out = lang === "en" ? toEnglish(h) : h;
  LANG = "ar";
  return out;
};


// ── Design tokens, extracted from app/globals.css so the guide never drifts from the app ─────────────────────
const globalsCss = fs.readFileSync(path.resolve(dir, "../../app/globals.css"), "utf8");
function cssBlocks(css) {
  const out = []; let depth = 0, selStart = 0, sel = "", bodyStart = 0;
  for (const m of css.matchAll(/[{}]/g)) {
    if (m[0] === "{") { if (depth === 0) { sel = css.slice(selStart, m.index).trim(); bodyStart = m.index + 1; } depth++; }
    else { depth--; if (depth === 0) { out.push({ sel, body: css.slice(bodyStart, m.index) }); selStart = m.index + 1; } }
  }
  return out;
}
const declsOf = (body, allow) => [...body.matchAll(/^\s*(--[a-z0-9-]+)\s*:\s*([^;]+);/gim)].filter(([, k]) => allow.test(k)).map(([, k, v]) => `${k}:${v.trim().replace(/\s+/g, " ")}`).join(";");
const SCALE = /^--(font|fs|lh|fw|tracking|space|radius|shadow|dur|ease)-/; // lives in @theme inline
const PALETTE = /^--(bg|fg|border|blue|mint|violet|ink|midnight|navy|white|gradient|success|warning|danger|shadow)/;
const blocks = cssBlocks(globalsCss);
const themeBlock = blocks.find((b) => b.sel.endsWith("@theme inline"));
const lightTokens = [declsOf(themeBlock.body, SCALE), ...blocks.filter((b) => b.sel.endsWith(":root")).map((b) => declsOf(b.body, PALETTE))].join(";");
const darkTokens = blocks.filter((b) => b.sel.startsWith(":root") && b.sel.includes('[data-theme="dark"]')).map((b) => declsOf(b.body, PALETTE)).join(";");
const styleCss = `:root{${lightTokens}}
@media (prefers-color-scheme:dark){:root:not([data-theme="light"]){${darkTokens};color-scheme:dark}}
:root[data-theme="dark"]{${darkTokens};color-scheme:dark}
` + fs.readFileSync(path.join(dir, "guide.css"), "utf8");

// ── Versions ────────────────────────────────────────────────────────────────
// The guide has versions, picked from a drop-down in the top bar. Version 1 is the guide as it stands (the one built from manifest.json + the copy below); version 2
// is a new, empty one, opened from the same drop-down. Each version is its own page: v1 at the folder root, the others in a folder named after the version.
const VERSIONS = [
  { id: "v1", dir: "", ar: "الإصدار 1", en: "Version 1", tagAr: "الحالي", tagEn: "Current" },
  { id: "v2", dir: "v2/", ar: "الإصدار 2", en: "Version 2", tagAr: "للعملاء", tagEn: "For customers" },
];
// `prefix` is how far the page sits below the guide's root folder ("" for v1, "../" for v2), so every link points the right way from either page.
const versionMenu = (current, prefix) => {
  const cur = VERSIONS.find((v) => v.id === current);
  return `<div class="ver" id="ver">
    <button class="btn btn-outline btn-sm ver-btn" type="button" id="ver-btn" aria-haspopup="listbox" aria-expanded="false" aria-controls="ver-menu"><span data-tr="${cur.ar}|${cur.en}">${cur.ar}</span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button>
    <ul class="ver-menu" id="ver-menu" role="listbox" aria-label="الإصدارات" hidden>
${VERSIONS.map((v) => `      <li role="option" aria-selected="${v.id === current}"><a href="${prefix}${v.dir}index.html"${v.id === current ? ' class="on" aria-current="page"' : ""}><span data-tr="${v.ar}|${v.en}">${v.ar}</span><small data-tr="${v.tagAr}|${v.tagEn}">${v.tagAr}</small></a></li>`).join("\n")}
    </ul>
  </div>`;
};
// What version 2 shows for now: nothing but a note, in both languages (the page chrome, the drop-down and the language / theme switches are all there).
const emptyLayout = (lang) => `<div class="layout" data-l="${lang}"${lang === "en" ? " hidden" : ""}>
<main class="version-empty">
  <h1 class="mk-h2">${lang === "en" ? "Version 2" : "الإصدار 2"}</h1>
  <p class="mk-body-lg">${lang === "en" ? "This version is empty for now. Its content is being prepared." : "هذا الإصدار فارغ حاليًا، ويجري إعداد محتواه."}</p>
</main>
</div>`;

// ── Page ────────────────────────────────────────────────────────────────────
const renderPage = ({ id, prefix, main, pdf, lang = true, scripts = "", bodyClass = "" }) => `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>دليل المستخدم — مركبة</title>
<meta name="description" content="دليل استخدام مركبة لمكاتب تأجير السيارات وللعملاء، مع لقطات من الشاشات الفعلية.">
<style>
${styleCss}</style>
</head>
<body${bodyClass ? ` class="${bodyClass}"` : ""}>
<header class="topbar"><div class="topbar-in">
  <div class="topbar-start">
    <a class="brand" id="brand" href="/b2b" title="العودة إلى صفحة Business"><img class="brand-mark" src="../../public/assets/logo-symbol-v2.png" alt="مركبة" width="28" height="12"><strong class="brand-name mk-body-sm" data-tr="دليل المستخدم|User guide">دليل المستخدم</strong></a>
  </div>
  <div class="tools">
    ${versionMenu(id, prefix)}
    <div class="tools-glass">
    ${lang ? `<button class="icon-btn" type="button" id="lang" aria-label="تبديل اللغة" title="English"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 8 6 6"/><path d="m4 14 6-6 2-3"/><path d="M2 5h12"/><path d="M7 2h1"/><path d="m22 22-5-10-5 10"/><path d="M14 18h6"/></svg></button>` : ""}
    <button class="icon-btn" type="button" id="theme" aria-label="تبديل الوضع" title="الوضع الداكن"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg></button>
    </div>
    ${pdf ? `<a class="btn btn-outline btn-sm" href="maarkbh-user-guide-ar.pdf" download id="pdf" data-pdf-ar="maarkbh-user-guide-ar.pdf" data-pdf-en="maarkbh-user-guide-en.pdf"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/></svg><span data-tr="تحميل PDF|Download PDF">تحميل PDF</span></a>` : ""}
  </div>
</div></header>
${main}
<footer class="site-footer"><div class="footer-in">
  <div class="footer-top">
    <div>
      <div class="footer-brand"><span class="logo-tile2"><img class="th-light" src="../../public/assets/logo-symbol-v2.png" alt="" width="28" height="12"><img class="th-dark" src="../../public/assets/logo-symbol-white-v2.png" alt="" width="28" height="12"></span><span><strong class="mk-h4" data-tr="مركبة|Maarkbh">مركبة</strong><small class="mk-overline" data-tr="Maarkbh|مركبة">Maarkbh</small></span></div>
      <div class="socials">
        <a href="#" aria-label="X (Twitter)" title="X (Twitter)"><svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg></a>
        <a href="#" aria-label="Instagram" title="Instagram"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="2" width="20" height="20" rx="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><line x1="17.5" y1="6.5" x2="17.51" y2="6.5"/></svg></a>
        <a href="#" aria-label="LinkedIn" title="LinkedIn"><svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.446-2.136 2.94v5.666H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 1 1 0-4.124 2.062 2.062 0 0 1 0 4.124zM7.114 20.452H3.558V9h3.556v11.452z"/></svg></a>
      </div>
    </div>
    <nav class="footer-links" aria-label="روابط">
      <a href="#" data-tr="عن مركبة|About Maarkbh">عن مركبة</a>
      <a href="/b2b#how" data-tr="كيف تعمل|How It Works">كيف تعمل</a>
      <a href="/b2b#capabilities" data-tr="القدرات|Capabilities">القدرات</a>
      <a href="#hero" data-tr="دليل المستخدم|User Guide">دليل المستخدم</a>
      <a href="#" data-tr="للعملاء|For Customers">للعملاء</a>
      <a href="#" data-tr="اتصل بنا|Contact Us">اتصل بنا</a>
      <a href="#" data-tr="الشروط|Terms">الشروط</a>
      <a href="#" data-tr="الخصوصية|Privacy">الخصوصية</a>
    </nav>
  </div>
  <p class="mk-caption footer-copy" data-tr="© مركبة · جميع الحقوق محفوظة.|© Maarkbh · All rights reserved.">© مركبة · جميع الحقوق محفوظة.</p>
</div>
<div class="footer-mark" aria-hidden="true"><div class="mk-display-xl" data-tr="مركبة|Maarkbh">مركبة</div></div>
</footer>

<dialog id="lightbox" aria-label="عرض الصورة"><button class="btn btn-outline btn-sm dlg-close" type="button" id="dlg-close" data-tr="إغلاق|Close">إغلاق</button><div id="dlg-img"></div></dialog>
<script>
(function(){
  var d=document.getElementById("lightbox"),i=document.getElementById("dlg-img");
  document.addEventListener("click",function(e){
    var b=e.target.closest&&e.target.closest(".zoom");
    if(b){var im=[].slice.call(b.querySelectorAll("img")).filter(function(x){return x.offsetParent})[0]||b.querySelector("img"),n=im.cloneNode();n.className="";n.removeAttribute("loading");i.replaceChildren(n);d.showModal();return}
    if(e.target===d||e.target.id==="dlg-close")d.close();
  });
  [].slice.call(document.querySelectorAll(".hero-mark")).forEach(function(hm){
    var ims=[].slice.call(hm.querySelectorAll(".ph")),ci=0,tm;
    function show(n){ims.forEach(function(im,k){im.classList.toggle("on",k===n)})}
    hm.addEventListener("mouseenter",function(){ci=0;show(0);tm=setInterval(function(){ci=(ci+1)%ims.length;show(ci)},2200)});
    hm.addEventListener("mouseleave",function(){clearInterval(tm)});
  });
  // Versions drop-down: the button opens the list, a click outside or Escape closes it, and picking an entry is a plain link to that version's page.
  var vb=document.getElementById("ver-btn"),vm=document.getElementById("ver-menu");
  function vclose(){vm.hidden=true;vb.setAttribute("aria-expanded","false")}
  vb.addEventListener("click",function(){var open=vm.hidden;vm.hidden=!open;vb.setAttribute("aria-expanded",open?"true":"false")});
  document.addEventListener("click",function(e){if(!(e.target.closest&&e.target.closest("#ver")))vclose()});
  document.addEventListener("keydown",function(e){if(e.key==="Escape")vclose()});
  var root=document.documentElement,btn=document.getElementById("theme");
  // the same switch state as the app (its sessionStorage key), so the guide opens in the theme the reader was just using
  try{var md=sessionStorage.getItem("mk_dark_mode");if(md==="true"||md==="false")root.setAttribute("data-theme",md==="true"?"dark":"light")}catch(e){}
  // numbers come from the design tokens (see guide.css), not literals here
  function tok(n){return parseFloat(getComputedStyle(root).getPropertyValue(n))}
  var DUR_SLOW=tok("--dur-slow"),DUR_LANG=tok("--dur-lang"),HOLD=tok("--dur-hold"),ANCHOR=parseFloat(getComputedStyle(root).scrollPaddingTop)+tok("--space-2xl");
  function isDark(){return root.getAttribute("data-theme")==="dark"||(!root.getAttribute("data-theme")&&matchMedia("(prefers-color-scheme: dark)").matches)}
  function themeLabel(){var en=root.lang==="en";btn.title=isDark()?(en?"Light mode":"الوضع الفاتح"):(en?"Dark mode":"الوضع الداكن")}
  btn.addEventListener("click",function(){
    // swap theme in place: no reload, scroll position untouched; pre-fetch the other theme's screenshots so they don't pop in late
    var a=anchor(),en=root.lang==="en";
    [].slice.call(document.querySelectorAll("img[loading=lazy]")).forEach(function(i){i.loading="eager"});
    root.setAttribute("data-theme",isDark()?"light":"dark");themeLabel();try{sessionStorage.setItem("mk_dark_mode",isDark()?"true":"false")}catch(e){}
    hold(a,en);
  });
  themeLabel();
  // Desktop / mobile: each screenshot pair has its own switch and shows one frame at a time; on a phone-sized page every pair starts on the mobile frame.
  function setPairView(f,v){f.dataset.view=v;[].slice.call(f.querySelectorAll(".seg button")).forEach(function(b){b.setAttribute("aria-checked",b.dataset.view===v?"true":"false")})}
  if(matchMedia("(max-width: 720px)").matches)[].slice.call(document.querySelectorAll(".pair[data-view]")).forEach(function(f){setPairView(f,"mobile")});
  document.addEventListener("click",function(e){
    var b=e.target.closest&&e.target.closest(".pair .seg button");if(!b)return;
    var a=anchor();setPairView(b.closest(".pair"),b.dataset.view);hold(a,root.lang==="en");
  });
  // Language: same feel as the app's login screen — the page fades out (--dur-lang), the direction and content
  // flip while it is hidden, then it fades back in (browsers can't animate an RTL/LTR mirror, so a crossfade).
  var lb=document.getElementById("lang"),tr=[].slice.call(document.querySelectorAll("[data-tr]")),layouts=[].slice.call(document.querySelectorAll(".layout"));
  // Language switch keeps the reader where they were: remember the section at the top (and the offset into it),
  // then jump to the same section in the other layout (ids get an "-en" suffix there).
  function anchor(){
    var ls=[].slice.call(document.querySelectorAll(".layout:not([hidden]) [id]")),best=null;
    ls.forEach(function(e){var t=e.getBoundingClientRect().top;if(t<=ANCHOR&&(!best||t>best.t))best={id:e.id,t:t}});
    return best;
  }
  function restore(a,en){
    if(!a)return;var id=a.id.replace(/-en$/,"")+(en?"-en":""),el=document.getElementById(id);
    if(el)scrollTo(0,scrollY+el.getBoundingClientRect().top-a.t);
  }
  // Images swapping in can shift the layout for a moment; keep the anchor pinned for ~1.5s unless the reader scrolls
  var holdId=0;
  function hold(a,en){
    var stop=false,t0=performance.now(),id=++holdId;
    function off(){stop=true}
    addEventListener("wheel",off,{once:true,passive:true});addEventListener("touchstart",off,{once:true,passive:true});addEventListener("keydown",off,{once:true});
    (function f(n){if(stop||id!==holdId||n-t0>HOLD)return;restore(a,en);requestAnimationFrame(f)})(t0);
  }
  function applyLang(en){
    var a=anchor();
    root.lang=en?"en":"ar";root.dir=en?"ltr":"rtl";
    tr.forEach(function(e){var p=e.getAttribute("data-tr").split("|");e.textContent=en?p[1]:p[0]});
    layouts.forEach(function(l){l.hidden=l.getAttribute("data-l")!==(en?"en":"ar")});
    document.title=en?"User guide — Maarkbh":"دليل المستخدم — مركبة";
    if(lb)lb.title=en?"العربية":"English";themeLabel();var br=document.getElementById("brand");if(br)br.title=en?"Back to Business":"العودة إلى صفحة Business";
    var pd=document.getElementById("pdf");if(pd)pd.setAttribute("href",pd.getAttribute(en?"data-pdf-en":"data-pdf-ar"));
    try{sessionStorage.setItem("mk_guide_lang",en?"en":"ar")}catch(e){}
    hold(a,en);
    if(window.bindSpy)window.bindSpy();
  }
  if(lb)lb.addEventListener("click",function(){
    var en=root.lang!=="en";
    if(matchMedia("(prefers-reduced-motion: reduce)").matches){applyLang(en);return}
    root.style.transition="opacity "+DUR_LANG+"ms var(--ease-standard)";root.style.opacity="0";
    setTimeout(function(){applyLang(en);requestAnimationFrame(function(){root.style.opacity="1";setTimeout(function(){root.style.transition=""},DUR_LANG)})},DUR_LANG);
  });
  try{if(lb&&sessionStorage.getItem("mk_guide_lang")==="en")applyLang(true)}catch(e){}
  // Anchor clicks: same eased scroll as the site (brand cubic-bezier(0.2,0.8,0.2,1), --dur-slow)
  function bez(x1,y1,x2,y2){function cx(t){return 3*x1*t*(1-t)*(1-t)+3*x2*t*t*(1-t)+t*t*t}function cy(t){return 3*y1*t*(1-t)*(1-t)+3*y2*t*t*(1-t)+t*t*t}
    return function(x){if(x<=0)return 0;if(x>=1)return 1;var lo=0,hi=1,t=x;for(var k=0;k<20;k++){t=(lo+hi)/2;var v=cx(t);if(v<x)lo=t;else hi=t}return cy(t)}}
  var ease=bez(.2,.8,.2,1);
  function goTo(id){
    var el=document.getElementById(id);if(!el)return;
    var off=parseFloat(getComputedStyle(root).scrollPaddingTop)||0;
    var y=Math.max(0,scrollY+el.getBoundingClientRect().top-off);
    if(matchMedia("(prefers-reduced-motion: reduce)").matches){scrollTo(0,y);return}
    var s0=scrollY,d=y-s0,t0=performance.now(),D=DUR_SLOW;if(!d)return;
    (function step(n){var p=Math.min((n-t0)/D,1);scrollTo(0,s0+d*ease(p));if(p<1)requestAnimationFrame(step)})(t0);
  }
  document.addEventListener("click",function(e){
    var a=e.target.closest&&e.target.closest("a[href^='#']");
    if(!a||a.getAttribute("href").length<2)return;
    var id=a.getAttribute("href").slice(1);
    if(root.lang==="en"&&!/-en$/.test(id)&&document.getElementById(id+"-en"))id=id+"-en";
    if(!document.getElementById(id))return;
    e.preventDefault();goTo(id);history.replaceState(null,"","#"+id);
  });
  var links=[],targets=[],tick=false;
  function bindSpy(){links=[].slice.call(document.querySelectorAll(".layout:not([hidden]) .toc a[href^='#']"));
    targets=links.map(function(a){return document.getElementById(a.getAttribute("href").slice(1))});spy()}
  window.bindSpy=bindSpy;
  var OFFSET=ANCHOR; /* a section is current once its top passes the sticky header */
  function spy(){tick=false;var cur=0;targets.forEach(function(t,k){if(t&&t.getBoundingClientRect().top<=OFFSET)cur=k});
    links.forEach(function(a,k){a.classList.toggle("on",k===cur)});
  }
  addEventListener("scroll",function(){if(!tick){tick=true;requestAnimationFrame(spy)}},{passive:true});
  bindSpy();
})();
</script>
${scripts}
</body>
</html>
`;

const html = renderPage({ id: "v1", prefix: "", main: `${layoutFor("ar")}\n${layoutFor("en")}`, pdf: true });
const html2 = renderPage({ id: "v2", prefix: "../", main: v2Main(), pdf: false, scripts: `<script src="../guide-v2.js"></script>`, bodyClass: "v2page" });

fs.writeFileSync(path.join(dir, "index.html"), html);
fs.mkdirSync(path.join(dir, "v2"), { recursive: true });
// One folder deeper than the guide's own: the assets are one more "../" away.
fs.writeFileSync(path.join(dir, "v2", "index.html"), html2.replaceAll("../../public/", "../../../public/"));

// Published copy served by Next at /user-guide/index.html (linked from /b2b).
// Same page, with the font path pointing at the site root instead of ../../public.
const pub = path.resolve(dir, "../../public/user-guide");
fs.rmSync(pub, { recursive: true, force: true });
fs.mkdirSync(pub, { recursive: true });
fs.writeFileSync(path.join(pub, "index.html"), html.replaceAll("../../public/", "/"));
fs.mkdirSync(path.join(pub, "v2"), { recursive: true });
fs.writeFileSync(path.join(pub, "v2", "index.html"), html2.replaceAll("../../public/", "/"));
fs.cpSync(path.join(dir, "screenshots"), path.join(pub, "screenshots"), { recursive: true });
fs.cpSync(path.join(dir, "guide-v2.js"), path.join(pub, "guide-v2.js"));
// The PDFs are made by make-pdf.mjs into this folder; the published copy carries them too (clearing the folder above would otherwise drop them).
for (const f of fs.readdirSync(dir)) if (f.endsWith(".pdf")) fs.cpSync(path.join(dir, f), path.join(pub, f));
console.log("index.html", (html.length / 1024).toFixed(0) + "KB");
if (untranslated.size) {
  console.warn(`${untranslated.size} Arabic text nodes without an English translation:`);
  if (process.env.SHOW_MISSING) fs.writeFileSync("/tmp/missing.json", JSON.stringify([...untranslated], null, 1));
}

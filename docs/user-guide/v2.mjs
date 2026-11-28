import { WHY_SPRITE } from "./why-art.mjs";
// Version 2 of the user guide: Arabic + English, desktop and mobile screenshots (a switch on every figure), every step annotated on the screenshot.
// A figure is one screenshot with numbered regions (pixels of the screenshot, turned into % so they scale) and a numbered legend. guide-v2.js turns each
// figure into the Apple-style pattern: a sharp screenshot card, then a row of highlight cards, each a close-up of one numbered region.
// Everything here describes screens that exist on the live environment; nothing is promised that the product does not do yet.
// Boxes are written once, in the Arabic (RTL) screenshot's pixels; the English (LTR) screenshots are exact mirrors, so they are flipped, unless a figure
// gives its own rectangles for English (the long add-vehicle form wraps differently).

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const MANIFEST = JSON.parse(fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "manifest-v2.json"), "utf8"));

let LANG = "ar";
const en = () => LANG === "en";
const t = (a, e) => (en() ? e : a);
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const pct = (n, of) => `${((n / of) * 100).toFixed(3)}%`;
const SHOT = "../screenshots/v2/b2b/";
const CROP = "../screenshots/v2/guide/";


/** Which of the "Why Maarkbh" art a highlight shows: money, place, time, or (by default) a card for people, documents and forms. */
const artFor = (label) => {
  const l = label.toLowerCase();
  if (/(pric|payment|pay|invoice|insurance|fee|add-on|deposit|breakdown|cost|total)/.test(l)) return "wallet";
  if (/(branch|location|map|photo|diagram|vehicle card|class|view|fleet|vehicle details|equipment|maintenance|car )/.test(l)) return "pin";
  if (/(status|step|filter|search|continue|confirm|return|pickup|handover|condition|policy|inspection|odometer|default|warning|alert|difference|completion|preview|issue|capture|active)/.test(l)) return "clock";
  return "card";
};

/** A box: [x, y, w, h, arLabel, arText, enLabel, enText], in 1920-px units of the screenshot. Each one becomes a numbered outline on the screenshot and a highlight card (the card shows that region at native resolution). */
const view = (files, w, h, boxes, enRects) => {
  const rect = (b, i) => {
    if (!en()) return [b[0], b[1], b[2], b[3]];
    if (enRects) return enRects[i];
    return [w - b[0] - b[2], b[1], b[2], b[3]];
  };
  const alt = t("لقطة من الشاشة", "Screenshot");
  const marks = boxes.map((b, i) => { const [x, y, bw, bh] = rect(b, i); return `<span class="box" data-i="${i}" data-b="${x},${y},${bw},${bh}" style="left:${pct(x, w)};top:${pct(y, h)};width:${pct(bw, w)};height:${pct(bh, h)}"><b>${i + 1}</b></span>`; }).join("");
  const cards = boxes.map((b, i) => {
    const r0 = rect(b, i), pad = 0; // the region exactly, so no stretch of the screen's grey page shows around the component
    const x = Math.max(0, r0[0] - pad), y = Math.max(0, r0[1] - pad), bw = Math.min(w, r0[0] + r0[2] + pad) - x, bh = Math.min(h, r0[1] + r0[3] + pad) - y;
    const ratio = Math.min(Math.max(bw / bh, 0.75), 6);
    const px = w === bw ? 0 : (x / (w - bw)) * 100, py = h === bh ? 0 : (y / (h - bh)) * 100;
    const text = en() ? b[7] : b[5];
    return `<article class="hcard" data-i="${i}" tabindex="0"><header><b>${i + 1}</b><strong>${esc(en() ? b[6] : b[4])}</strong>${text ? `<span>${esc(text)}</span>` : ""}</header><div class="crop ico"><svg viewBox="0 0 200 200" role="img" aria-label="${esc(en() ? b[6] : b[4])}"><use href="#wa-${artFor(b[6])}"/></svg></div></article>`;
  }).join("");
  const chev = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
  // A screen is a fixed canvas, 1920 x 1080 at most, like the real window: when the page is longer, its main column scrolls inside the canvas while the sidebar stays put.
  const CH = Math.min(h, 1080), scroll = h > CH + 4, pageShot = w === 1920;
  const main = pageShot && scroll ? (en() ? [300, 1920] : [0, 1620]) : [0, w], side = pageShot && scroll ? (en() ? [0, 300] : [1620, 1920]) : null;
  const imgs = () => `<img class="th-light" src="${files.l}" width="${w}" height="${h}" alt="${alt}" loading="lazy" decoding="async"><img class="th-dark" src="${files.d}" width="${w}" height="${h}" alt="${alt}" loading="lazy" decoding="async">`;
  const layer = (cls, [x0, x1], inner) => `<div class="${cls}" style="left:${pct(x0, w)};width:${pct(x1 - x0, w)}"><div class="mock-sheet" style="width:${((w / (x1 - x0)) * 100).toFixed(3)}%;left:${((-x0 / (x1 - x0)) * 100).toFixed(3)}%">${inner}</div></div>`;
  return `<div class="ann-view" data-view="desktop" data-w="${w}" data-h="${h}" data-ch="${CH}">
    <div class="track"><div class="shot-card"><div class="mock zoom" role="button" tabindex="0" aria-label="${t("تكبير الصورة", "Enlarge image")}" style="aspect-ratio:${w} / ${CH}">${layer("mock-main", main, imgs() + marks)}${side ? layer("mock-side", side, imgs()) : ""}</div></div></div>
    <div class="hl-wrap"><div class="hl">${cards}</div><div class="hl-nav"><button type="button" data-dir="-1" aria-label="${t("السابق", "Previous")}">${chev("m9 18 6-6-6-6")}</button><button type="button" data-dir="1" aria-label="${t("التالي", "Next")}">${chev("m15 18-6-6 6-6")}</button></div></div>
  </div>`;
};

/** d.shot: the capture's file stem ("b2b-04-contract-...-a"), or d.crop ("d1"…) for a section cut from the long add-vehicle page. Both themes are shown: the dark capture replaces the light one in the dark theme. */
function figure({ caption, d }) {
  const sfx = en() ? "-en" : "";
  const files = d.crop
    ? { l: `${CROP}add-vehicle-${d.crop}${sfx}.webp`, d: `${CROP}add-vehicle-${d.crop}${sfx}-dark.webp` }
    : { l: `${SHOT}${d.shot}-desktop${sfx}.webp`, d: `${SHOT}${d.shot}-desktop${sfx}-dark.webp` };
  // a screenshot's size comes from the capture manifest: the whole page is shown, whatever its height (measured in 1920-px units)
  let w, h;
  if (d.crop) { w = d.w; h = Array.isArray(d.h) ? d.h[en() ? 1 : 0] : d.h; } else {
    const e = MANIFEST.find((m) => m.file === `b2b/${d.shot}-desktop${sfx}.webp`);
    if (!e) throw new Error(`no capture for ${d.shot}${sfx}`);
    w = 1920; h = Math.round((e.height * 1920) / e.width);
  }
  return `<figure class="ann">
  <figcaption><span class="badge badge-neutral">${esc(t(caption[0], caption[1]))}</span></figcaption>
  ${view(files, w, h, d.boxes, d.enRects)}
</figure>`;
}

// An alert in the manner of the design system's AlertBanner (outline): a card surface with a thin tinted border, an icon chip and the tone's text colour. "Note" / "Reminder" are warnings, the rest are info.
const ALERT_ICON = {
  info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
  warning: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
};
const alert = (tip) => {
  const kind = /^(انتبه|تذكير|Note|Reminder)/.test(tip[0]) ? "warning" : "info";
  return `<div class="tip tip-${kind}" role="note"><span class="tip-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ALERT_ICON[kind]}</svg></span><p><strong>${esc(t(tip[0], tip[2]))}</strong> ${esc(t(tip[1], tip[3]))}</p></div>`;
};

const step = (n, title, text, fig, tip) => `<li class="vstep">
  <div class="vstep-head"><span class="vnum">${n}</span><h3 class="mk-h4">${esc(t(title[0], title[1]))}</h3></div>
  <p class="mk-body-sm">${esc(t(text[0], text[1]))}</p>
  ${fig}
  ${tip ? alert(tip) : ""}
</li>`;

const section = (id, no, acc, title, lead, who, steps) => `<section id="${id}${en() ? "-en" : ""}" class="v2sec ${acc}">
  <div class="sec-head"><span class="sec-no">${no}</span><div><h2 class="mk-h2">${esc(t(title[0], title[1]))}</h2><p class="mk-body-lg lead">${esc(t(lead[0], lead[1]))}</p></div></div>
  <p class="who"><span class="badge badge-neutral">${esc(t(who[0], who[1]))}</span></p>
  <ol class="vsteps">${steps.join("\n")}</ol>
</section>`;

const N = (a, e) => [a, e]; // [ar, en] pair
const N4 = (aT, aD, eT, eD) => [aT, aD, eT, eD];

// ── 1. Contract ─────────────────────────────────────────────────────────────
const contract = () => section("contract", "4", "acc-blue",
  N("إنشاء عقد", "Create a contract"), N("أربع شاشات متتالية من اختيار العميل حتى إصدار العقد الموحد.", "Four screens in a row, from choosing the customer to issuing the unified contract."),
  N("موظف الاستقبال · «عقد جديد» في القائمة الجانبية", "Front desk · “New contract” in the side menu"), [
    step(1, N("المستأجر والتواريخ والفروع", "Renter, dates and branches"), N("اختر العميل ثم حدّد مدة الإيجار وفرع الاستلام والتسليم، وأضف بيانات التفويض إن وُجدت.", "Pick the customer, set the rental period and the pickup and return branches, and add the authorization details if there are any."),
      figure({ caption: N("الخطوة 1: المستأجر والشروط", "Step 1: Renter & terms"),
        d: { shot: "b2b-04-contract-customer-vehicle-a", boxes: [
          [980, 196, 630, 48, ...N4("شريط الخطوات", "أربع خطوات: المستأجر والشروط، المركبة والخدمات، التحقق والدفع، المراجعة والإصدار. تفتح أي خطوة سبق الوصول إليها.", "Step bar", "Four steps: renter & terms, vehicle & add-ons, verification & payment, review & issue. Any step you have already reached can be reopened.")],
          [707, 318, 893, 46, ...N4("البحث عن العميل", "ابحث بالاسم أو الهاتف أو الهوية. إن لم يكن العميل مسجّلاً اضغط «إضافة عميل».", "Find the customer", "Search by name, phone or ID. If the customer is not registered yet, press “Add new”.")],
          [707, 405, 893, 75, ...N4("التسليم والإرجاع", "تاريخ ووقت التسليم وتاريخ ووقت الإرجاع، وتحته مدة العقد بالأيام.", "Pickup and return", "Pickup date & time and return date & time, with the rental length in days underneath.")],
          [707, 535, 893, 130, ...N4("فرع الاستلام وفرع التسليم", "الفرع الذي يستلم منه العميل المركبة والفرع الذي يسلّمها إليه.", "Pickup branch and return branch", "Where the customer collects the vehicle and where they bring it back.")],
          [20, 288, 655, 195, ...N4("بيانات التفويض", "تاريخ بداية التفويض ونهايته ونوعه (داخلي أو غيره).", "Authorization", "Start date, end date and type (internal or other).")],
          [20, 505, 655, 235, ...N4("المفوض بالقيادة والسائق الإضافي", "حدّد هل المستفيد هو نفسه المفوض، وهل يوجد سائق إضافي على العقد.", "Authorized and extra driver", "Say whether the beneficiary is the authorized driver, and whether there is an extra driver.")],
          [20, 780, 655, 215, ...N4("سياسة التأجير", "اختر سياسة التأجير وسياسة الإلغاء المطبقتين على العقد، وتظهر الافتراضية مختارة.", "Rental policy", "Choose the rental and cancellation policies for this contract; the defaults come preselected.")],
          [26, 1062, 102, 46, ...N4("متابعة", "ينقلك إلى اختيار المركبة. يتعطل الزر إذا كان العميل عالي المخاطر أو غير موثّق.", "Continue", "Moves to the vehicle. The button is disabled if the customer is high risk or not verified.")],
        ] },
 }),
      N4("انتبه:", "تظهر حالة العميل (موثّق، عليه مديونية، تعميم، عالي المخاطر) بجانب اسمه. العميل عالي المخاطر أو غير الموثّق لا يمكن المتابعة معه.", "Note:", "The customer's status (verified, has debt, circular, high risk) shows next to the name. You cannot continue with a high-risk or unverified customer.")),
    step(2, N("اختيار المركبة والخدمات الإضافية", "Vehicle and add-ons"), N("تعرض القائمة المركبات المتاحة للتواريخ التي حددتها فقط. اختر مركبة ثم علّم الخدمات التي يطلبها العميل.", "The list only shows vehicles that are free for the dates you chose. Pick one, then tick the services the customer wants."),
      figure({ caption: N("الخطوة 2: المركبة والخدمات", "Step 2: Vehicle & add-ons"),
        d: { shot: "b2b-04-contract-addons-handover-b", boxes: [
          [706, 278, 395, 52, ...N4("بحث وتصفية", "ابحث بالماركة أو الطراز أو اللوحة، وصفِّ بحسب الحالة.", "Search and filter", "Search by make, model or plate, and filter by status.")],
          [1243, 340, 360, 44, ...N4("فئة المركبة", "الكل، سيدان، دفع رباعي، فاخرة، اقتصادية.", "Vehicle class", "All, sedan, SUV, luxury, economy.")],
          [1158, 395, 445, 410, ...N4("بطاقة المركبة", "الصورة والسنة والطراز واللوحة ونسبة الوقود والعداد وسعر اليوم. اضغط البطاقة لاختيارها.", "Vehicle card", "Photo, year, model, plate, fuel level, odometer and daily rate. Click the card to choose it.")],
          [1316, 580, 130, 40, ...N4("حالة السيارة", "يعرض حالتها الحالية قبل التسليم.", "Condition", "Shows its current condition before handover.")],
          [17, 266, 660, 752, ...N4("الخدمات الإضافية", "اختيارية: مقعد أطفال، إنترنت، توصيل، GPS، وسائل لذوي الاحتياجات، كيلومتر مفتوح، غسيل السيارة. السعر بجانب كل خدمة.", "Add-ons", "Optional: child seat, internet, delivery, GPS, special needs amenities, unlimited km, car wash. The price is next to each one.")],
          [26, 2614, 165, 46, ...N4("متابعة إلى الدفع", "ينقلك إلى الأسعار والدفع.", "Continue to payment", "Takes you to pricing and payment.")],
        ] },
 }),
      N4("تلميح:", "الخدمات الإضافية تُحتسب في إجمالي العقد تلقائياً ويظهر أثرها في الخطوة التالية.", "Tip:", "Add-ons are added to the contract total automatically, and you will see their effect on the next step.")),
    step(3, N("الأسعار والدفع", "Pricing and payment"), N("راجع تفاصيل التسعير ثم اختر نوع الدفع وطريقته وأنفذ العملية.", "Review the pricing, choose the payment type and method, then take the payment."),
      figure({ caption: N("الخطوة 3: التحقق والدفع", "Step 3: Verification & payment"),
        d: { shot: "b2b-04-contract-payment-c", boxes: [
          [700, 270, 913, 545, ...N4("تفاصيل أسعار العقد", "سعر اليوم، سعر الكم الزائد، تكلفة الوقود الممتلئ، قيمة التفويض الدولي، نسبة الخصم، حدود الكيلومترات والتأخير.", "Pricing details", "Day rate, extra km cost, full fuel cost, international authorization value, discount, km and late limits.")],
          [24, 326, 650, 64, ...N4("نوع الدفع", "الدفع الكامل، أو دفع مقدم بمبلغ تحدده.", "Payment type", "Full payment, or an advance for an amount you set.")],
          [24, 406, 650, 64, ...N4("طريقة الدفع", "نقطة بيع أو نقدي.", "Payment method", "Point of sale or cash.")],
          [17, 505, 660, 310, ...N4("ملخص الأسعار", "قيمة الإيجار، الرسوم الأخرى، الإجمالي قبل الضريبة، ضريبة القيمة المضافة 15٪، ثم الإجمالي شاملاً الضريبة.", "Price breakdown", "Car rental, other fees, total before VAT, 15% VAT, then the total including VAT.")],
          [26, 1008, 190, 46, ...N4("تنفيذ الدفع", "يحمل المبلغ المطلوب على الزر، وبعده تنتقل إلى المراجعة.", "Capture payment", "The amount due is on the button. After it you move on to the review.")],
        ] },
 }),
      N4("انتبه:", "بعض الخيارات مثل نسبة الخصم محدّدة من إعدادات الأسعار، وتظهر بعلامة القفل ولا تُعدّل من هنا.", "Note:", "Some options, such as the discount, are set in Pricing settings; they carry a lock icon and cannot be changed here.")),
    step(4, N("المراجعة وإصدار العقد", "Review and issue"), N("راجع بيانات المستأجر والتفويض والمبالغ، ثم أصدر العقد الموحد.", "Check the renter, authorization and amounts, then issue the unified contract."),
      figure({ caption: N("الخطوة 4: المراجعة والإصدار", "Step 4: Review & issue"),
        d: { shot: "b2b-04-contract-review-issue-d", boxes: [
          [705, 280, 140, 44, ...N4("معاينة العقد", "يفتح نسخة العقد للاطلاع قبل الإصدار.", "Contract preview", "Opens the contract to read it before issuing.")],
          [705, 330, 897, 50, ...N4("تنبيه", "بعد الإصدار لا يمكن تعديل بيانات العقد، وسيصل المستأجر رابط التوقيع.", "Warning", "Once issued the contract data cannot be changed, and the renter receives a signature link.")],
          [705, 395, 897, 260, ...N4("بيانات المستأجر", "الاسم والجوال ونوع الهوية ورقمها والعنوان والمدينة وتاريخ الميلاد الهجري.", "Renter data", "Name, mobile, ID type and number, address, city and Hijri date of birth.")],
          [17, 265, 660, 320, ...N4("الحساب المالي", "تفصيل الإيجار والرسوم والضريبة والإجمالي.", "Pricing breakdown", "Rental, fees, VAT and total.")],
          [705, 665, 897, 195, ...N4("التفويض والسائقون", "نوع التفويض وتواريخه، والمفوض بالقيادة، والسائق الإضافي.", "Authorization and drivers", "Authorization type and dates, the authorized driver and the extra driver.")],
          [705, 1320, 897, 380, ...N4("حالة المركبة عند الاستلام", "الوقود والعداد والتكييف والراديو والعجلات والمقاعد وغيرها، كما سُجّلت قبل التسليم.", "Vehicle condition at pickup", "Fuel, odometer, A/C, radio, tires, seats and the rest, as recorded before handover.")],
          [705, 1705, 897, 200, ...N4("سياسة التأجير والإلغاء", "شروط تجديد العقد والإبلاغ عن الحوادث والأعطال، ونسب الاسترداد عند الإلغاء.", "Rental and cancellation policy", "Renewal, incident and breakdown terms, and the refund share on cancellation.")],
          [26, 1983, 175, 46, ...N4("إصدار العقد الموحد", "يرسل العقد للتوقيع ويحوله إلى حالة بانتظار التوقيع.", "Issue Unified Contract", "Sends the contract for signature and moves it to awaiting signature.")],
        ] },
 }),
      N4("تذكير:", "تأكد من رقم الهوية وتاريخ الميلاد قبل الإصدار، فلا تعديل بعده.", "Reminder:", "Check the ID number and date of birth before issuing; there is no editing afterwards.")),
  ]);

// ── 2. Team ─────────────────────────────────────────────────────────────────
const team = () => section("team", "1", "acc-violet",
  N("إضافة موظف وتحديد صلاحياته", "Add an employee and set permissions"), N("أنشئ دوراً بصلاحيات محددة ثم أضف الموظف واربطه به وبفرعه.", "Create a role with the permissions you want, then add the employee and attach the role and branch."),
  N("مالك المكتب أو من يملك صلاحية الإعدادات", "Office owner or anyone with the Settings permission"), [
    step(1, N("أنشئ دوراً جديداً", "Create a role"), N("من الإعدادات ← الأدوار والصلاحيات اضغط إضافة دور. يمكنك تخطي هذه الخطوة واستخدام دور موجود مثل موظف استقبال.", "Go to Settings → Roles & Permissions and press Add role. You can skip this and use an existing role such as Front Desk."),
      figure({ caption: N("إنشاء دور", "Add role"),
        d: { shot: "b2b-03-role-permissions-c", boxes: [
          [1000, 258, 607, 70, ...N4("اسم الدور", "اسم واضح يعرفه فريقك، مثل «منسق الصيانة».", "Role name", "A name your team will recognise, such as “Maintenance Coordinator”.")],
          [1000, 342, 607, 70, ...N4("وصف الدور", "سطر يشرح مهمة الدور.", "Role description", "One line saying what the role is for.")],
          [1000, 420, 607, 68, ...N4("الحالة", "فعّل الدور أو عطّله دون حذفه.", "Status", "Turn the role on or off without deleting it.")],
          [20, 250, 950, 560, ...N4("صلاحيات الموديولات", "لكل موديول قائمة: بدون صلاحية، أو تحكم كامل، أو محدود لتختار العناصر بداخله.", "Access permissions", "Each module has a menu: no access, full control, or limited so you choose the items inside it.")],
          [38, 166, 96, 42, ...N4("إضافة", "يتفعّل الزر بعد كتابة الاسم واختيار صلاحية واحدة على الأقل.", "Add role", "Enabled once the name is filled in and at least one permission is chosen.")],
        ] },
 }),
      N4("تلميح:", "الموديولات: الحجوزات والعقود، التحقق من الهوية، تسليم واستلام المركبات، بحث وملفات العملاء، إدارة الأسطول، المالية والإيرادات (قراءة فقط)، مراجعة الاسترداد، التقارير والتحليلات.", "Tip:", "Modules: bookings & contracts, KYC verification, pickup / return handling, customer search & profiles, fleet management, finance & revenue (read-only), refund review, reports & analytics.")),
    step(2, N("افتح الفريق واضغط إضافة موظف", "Open Staff and press Add employee"), N("الفريق في الإعدادات يعرض كل الموظفين مع أدوارهم وفروعهم وحالتهم.", "Staff, in Settings, lists every employee with their role, branch and status."),
      figure({ caption: N("قائمة الفريق", "Staff list"),
        d: { shot: "b2b-03-team-a", boxes: [
          [1288, 104, 66, 32, ...N4("تبويب الفريق", "ويجاوره تبويب الأدوار والصلاحيات.", "Staff tab", "Next to it is the Roles & Permissions tab.")],
          [14, 155, 142, 42, ...N4("إضافة موظف", "يفتح نافذة بيانات الموظف الجديد.", "Add employee", "Opens the new employee form.")],
          [966, 154, 648, 44, ...N4("البحث والتصفية", "ابحث بالاسم أو المستخدم أو البريد أو الجوال، وصفِّ: جميع الحالات، نشط، غير نشط.", "Search and filter", "Search by name, username, email or phone, and filter: all statuses, active, inactive.")],
          [1030, 255, 170, 455, ...N4("الدور", "مالك، مدير، موظف استقبال، موظف تشغيل.", "Role", "Owner, manager, front desk, operator.")],
          [430, 255, 70, 445, ...N4("التفعيل", "أوقف حساب الموظف أو أعده دون حذفه.", "Active", "Switch an employee off or on without deleting them.")],
        ] },
 })),
    step(3, N("عبّئ بيانات الموظف", "Fill in the employee"), N("املأ الحقول المطلوبة (المعلّمة بنجمة) ثم اختر الدور والفرع.", "Fill the required fields (marked with a star), then choose the role and branch."),
      figure({ caption: N("إضافة موظف", "Add new employee"),
        d: { shot: "b2b-03-add-employee-b", boxes: [
          [38, 108, 440, 305, ...N4("البيانات الأساسية", "الاسم الكامل واسم المستخدم والبريد الإلكتروني ورقم الجوال.", "Basic details", "Full name, username, email and phone number.")],
          [38, 425, 440, 310, ...N4("بيانات الهوية", "نوع الهوية ورقمها وتاريخ الميلاد الهجري وتاريخ انتهاء الهوية.", "ID details", "ID type, ID number, Hijri date of birth and ID expiry date.")],
          [38, 748, 440, 64, ...N4("الدور", "يحدد ما يراه الموظف وما يستطيع فعله.", "Role", "Decides what the employee sees and can do.")],
          [38, 828, 440, 64, ...N4("الفرع", "الفرع الذي يعمل به الموظف.", "Branch", "The branch the employee works at.")],
        ] },
 }),
      N4("انتبه:", "اسم المستخدم والبريد يجب ألا يتكررا مع موظف آخر.", "Note:", "The username and email must not already belong to another employee.")),
  ]);

// ── 3. Handover and return ──────────────────────────────────────────────────
const handover = () => section("handover", "5", "acc-navy",
  N("التسليم والإرجاع", "Handover and return"), N("فحص المركبة عند التسليم وعند الإرجاع، وتوثيق حالتها بالصور ورسم السيارة.", "Inspect the vehicle at handover and at return, and record its condition with photos and the car diagram."),
  N("موظف التشغيل أو الاستقبال", "Operator or front desk"), [
    step(1, N("تسليم المركبة للعميل", "Hand the vehicle over"), N("افتح عملية التسليم من «اليوم» أو «العقود». أكمل بنود الفحص ووثّق الحالة.", "Open the handover from Today or Contracts. Complete the inspection items and record the condition."),
      figure({ caption: N("تسليم المركبة", "Pickup handover"),
        d: { shot: "b2b-05-handover-a", boxes: [
          [825, 165, 785, 210, ...N4("العميل والمركبة", "اسم المستأجر وهويته، والمركبة ولوحتها، وحالة العملية (قيد التنفيذ).", "Renter and vehicle", "The renter and their ID status, the vehicle and its plate, and the state of the handover (in progress).")],
          [20, 160, 785, 465, ...N4("رسم السيارة", "علامات الأضرار المسجلة سابقاً: خدش بسيط، خدش عميق، عميق جداً، انحناء في الهيكل.", "Car diagram", "Damage already on record: small scratch, deep scratch, very deep scratch, bend in body.")],
          [830, 395, 780, 320, ...N4("الفحص الأساسي", "عداد الكيلومترات، مستوى الوقود، الإطارات، الزجاج، الهيكل والأضرار، المفاتيح، المثلث، الإسعافات، طفاية الحريق.", "Mandatory inspection", "Odometer, fuel level, tires, windshield, body & damage, keys, warning triangle, first aid kit, fire extinguisher.")],
          [830, 760, 780, 330, ...N4("تجهيزات المركبة", "العجلة الاحتياطية، المفتاح الاحتياطي، أدوات السيارة وغيرها.", "Vehicle equipment", "Spare tire, spare key, vehicle tools and the rest.")],
          [20, 640, 790, 480, ...N4("صور التسليم", "صور من ملف المركبة يمكنك إضافة غيرها أو تعديلها هناك.", "Handover photos", "Photos come from the vehicle file; add or change them there.")],
          [28, 100, 115, 40, ...N4("تأكيد التسليم", "يتفعّل بعد استكمال الفحص.", "Confirm handover", "Becomes available once the inspection is complete.")],
        ] },
 }),
      N4("تلميح:", "مرّر المؤشر على أي علامة في رسم السيارة لتقرأ وصف الخدش المسجل.", "Tip:", "Hover a marker on the car diagram to read the scratch description.")),
    step(2, N("استلام المركبة عند الإرجاع", "Take the vehicle back"), N("افتح العقد المنتهي من «الإرجاع المتأخر» أو من قائمة الإرجاع، وطابق الحالة الحالية بحالة التسليم.", "Open the finished contract from Late returns or the return list, and compare the vehicle with how it was handed over."),
      figure({ caption: N("استلام الإرجاع", "Return processing"),
        d: { shot: "b2b-07-return-a", boxes: [
          [17, 152, 1600, 78, ...N4("تنبيه الاختلاف", "إذا اختلفت الحالة عن التسليم ينبّهك النظام وتُنشأ مطالبة مالية يحيلها للمالك قبل إغلاق العقد. «عرض التلفيات» يفتح التفاصيل.", "Difference alert", "If the condition differs from handover you are alerted and a financial claim is created, sent to the owner before the contract closes. “View damages & differences” opens the details.")],
          [17, 247, 787, 508, ...N4("حالة المركبة", "الرسم أو الصور، لتقارن بين ما سُجل عند التسليم وما تراه الآن.", "Vehicle condition", "The diagram or the photos, to compare what was recorded at handover with what you see now.")],
          [835, 498, 775, 160, ...N4("قراءة العداد والوقود", "أدخل قراءة العداد ومستوى الوقود عند الإرجاع، وتظهر قراءة التسليم للمقارنة.", "Odometer and fuel", "Enter the odometer and fuel level at return; the pickup reading is shown for comparison.")],
          [835, 672, 775, 50, ...N4("القيم الافتراضية", "هي حالة التسليم، وأي اختيار يختلف عنها يُعتبر نزاعاً.", "Default values", "They match the pickup condition; choosing a lower value counts as a dispute.")],
          [17, 772, 787, 680, ...N4("صور الاستلام", "التقط ست صور على الأقل لنفس خانات ملف المركبة.", "Return photos", "Take at least six photos in the same slots as the vehicle file.")],
          [17, 1458, 787, 318, ...N4("الفاتورة النهائية", "الإيجار الأساسي والتأمين وغرامة التأخير إن وُجدت، والضريبة 15٪، ثم الإجمالي والمتبقي.", "Final invoice", "Base rental, insurance, any late fee, 15% VAT, then the total and what is left to pay.")],
          [835, 1510, 775, 100, ...N4("حالة المركبة بعد الاستلام", "اختر حالة المركبة بعد الاستلام، والنظام يقترح الحالة تلقائياً.", "Vehicle status after return", "Choose the vehicle's status after return; the system suggests one for you.")],
          [28, 100, 140, 40, ...N4("تأكيد الإرجاع", "يتفعّل بعد استكمال المطلوب.", "Return confirmed", "Becomes available once everything required is done.")],
        ] },
 }),
      N4("انتبه:", "لا يُغلق العقد قبل تأكيد الإرجاع وحسم أي مطالبة مفتوحة.", "Note:", "The contract does not close until the return is confirmed and any open claim is settled.")),
  ]);

// ── 4. Add a vehicle ────────────────────────────────────────────────────────
const vehicle = () => section("vehicle", "2", "acc-mint",
  N("إضافة مركبة", "Add a vehicle"), N("ثلاثة أقسام يكتمل بها ملف المركبة: البيانات، التأمين والتسعير، الحالة والصيانة.", "Three sections complete a vehicle's file: details, insurance & pricing, status & maintenance."),
  N("مالك المكتب أو من يملك صلاحية إدارة الأسطول", "Office owner or anyone with the Fleet management permission"), [
    step(1, N("افتح الأسطول واضغط إضافة مركبة", "Open Fleet and press Add vehicle"), N("تعرض الصفحة كل مركباتك مع حالتها، وبإمكانك التبديل بين الخريطة والبطاقات والقائمة.", "The page lists all your vehicles with their status, and you can switch between map, cards and list."),
      figure({ caption: N("إدارة الأسطول", "Fleet management"),
        d: { shot: "b2b-02-fleet-list-a", boxes: [
          [14, 98, 134, 44, ...N4("إضافة مركبة", "يفتح نموذج مركبة جديدة.", "Add vehicle", "Opens the new vehicle form.")],
          [586, 98, 404, 44, ...N4("البحث", "بالماركة أو الطراز أو رقم اللوحة.", "Search", "By make, model or plate number.")],
          [996, 96, 620, 46, ...N4("تصفية بالحالة", "الكل، متاحة، موجرة، متأخرة، تحتاج متابعة، مسودة.", "Status filter", "All, available, rented, overdue, needs attention, draft.")],
          [15, 160, 116, 44, ...N4("طريقة العرض", "خريطة، بطاقات، أو قائمة.", "View", "Map, cards or list.")],
          [1095, 215, 522, 388, ...N4("بطاقة المركبة", "الحالة والسنة واللوحة والعداد والسعر، وشارات الخدمات، وتنبيه الزيت إن لزم.", "Vehicle card", "Status, year, plate, odometer and price, with service badges and an oil-change alert when due.")],
        ] },
 })),
    step(2, N("بيانات المركبة والمميزات", "Vehicle details and features"), N("ابدأ بالحقول المطلوبة. شريط الاكتمال يخبرك كم حقلاً ناقصاً.", "Start with the required fields. The completion bar tells you how many are still missing."),
      figure({ caption: N("نموذج إضافة مركبة: 1", "Add vehicle form: 1"),
        d: { shot: "", crop: "d1", w: 1625, h: [1590, 1600], boxes: [
          [17, 152, 1600, 82, ...N4("اكتمال الملف", "نسبة الاكتمال وعدد الحقول المطلوبة الناقصة.", "Profile completion", "The percentage complete and how many required fields are missing.")],
          [830, 390, 780, 185, ...N4("اللوحة", "نوع التسجيل وأرقام اللوحة وحروفها الثلاثة.", "License plate", "Registration type, plate digits and the three letters.")],
          [830, 596, 780, 466, ...N4("وثائق التسجيل", "رقم الاستمارة وتاريخ انتهائها، الفحص الدوري، بطاقة التشغيل وانتهاؤها، رقم الجمارك.", "Registration documents", "Istamara number and expiry, inspection expiry, operation card and its expiry, customs number.")],
          [17, 309, 787, 285, ...N4("الإدراج والحجز والمميزات", "منشورة على المنصة، تأمين إضافي، كيلومتر غير محدود، توصيل السيارة.", "Listing, booking and features", "Published on the marketplace, insurance add-on, unlimited km, car delivery.")],
          [17, 620, 787, 642, ...N4("صور المركبة", "تسع صور: أمامي وخلفي وجهتا السائق والراكب وداخلية ومن أعلى والإطار الاحتياطي والإسعافات والعداد.", "Vehicle photos", "Nine photos: front, rear, driver and passenger sides, interior, top view, spare tire & tools, first aid & triangle, odometer & fuel.")],
          [830, 1075, 780, 180, ...N4("بيانات المركبة", "الاسم بالعربية والإنجليزية للعميل، الطراز، السنة.", "Vehicle details", "Arabic and English names shown to customers, model and year.")],
          [830, 1262, 780, 322, ...N4("بقية بيانات المركبة", "اللون، الفئة، رقم الشاسيه (VIN)، عدد المقاعد، نوع الوقود، ناقل الحركة، الحمولة.", "Rest of the vehicle details", "Color, category, chassis / VIN, seats, fuel type, transmission, max load.")],
        ] },
 }),
      N4("تلميح:", "لا تظهر المركبة للعملاء على المنصة إلا بعد تفعيل «منشورة على المنصة».", "Tip:", "The vehicle is only visible to customers on the marketplace once “Published on the marketplace” is on.")),
    step(3, N("التأمين والتسعير", "Insurance and pricing"), N("أدخل بيانات وثيقة التأمين وأسعار التأجير وحدودها.", "Enter the insurance policy and the rental prices and limits."),
      figure({ caption: N("نموذج إضافة مركبة: 2", "Add vehicle form: 2"),
        d: { shot: "", crop: "d2", w: 810, h: [815, 825], boxes: [
          [15, 80, 780, 346, ...N4("التأمين", "شركة التأمين، رقم الوثيقة، نوع التأمين، تاريخ الانتهاء، مبلغ التأمين.", "Insurance", "Insurance company, policy number, type, expiry date and insurance amount.")],
          [15, 460, 780, 345, ...N4("التسعير والحدود", "السعر اليومي، سعر ساعة التأخير، الكيلومترات المسموحة يومياً وسعر الزائد، الوقود الكامل، مبلغ التحمل، والفرع.", "Pricing and limits", "Daily rate, late fee per hour, free km per day and extra km price, full fuel, deductible and branch.")],
        ] },
 })),
    step(4, N("الحالة والصيانة وفحص الحالة", "Status, maintenance and condition"), N("حدّد حالة المركبة في الأسطول وبيانات آخر صيانة، ثم سجّل حالة أجزائها.", "Set the vehicle's fleet status and its last maintenance, then record the state of its parts."),
      figure({ caption: N("نموذج إضافة مركبة: 3", "Add vehicle form: 3"),
        d: { shot: "", crop: "d3", w: 810, h: [1318, 1318], boxes: [
          [15, 90, 780, 135, ...N4("تجهيزات المركبة", "علّم المتوفر: المفتاح الاحتياطي، الإطار، أدوات السيارة، الشاشة، GPS وغيرها. تظهر كبنود فحص عند التسليم والاستلام.", "Vehicle equipment", "Tick what the vehicle has: spare key, spare tire, tools, screen, GPS and more. They appear as inspection items at pickup and return.")],
          [15, 250, 780, 75, ...N4("حالة الأسطول", "متاحة، تحتاج فحص، صيانة، خارج الخدمة.", "Fleet status", "Available, needs inspection, maintenance, out of service.")],
          [15, 340, 780, 350, ...N4("الصيانة", "تاريخ آخر صيانة، قراءة العداد، مسافة تغيير الزيت، نوع الزيت، مستوى الوقود. موعد الزيت القادم يُحسب تلقائياً.", "Maintenance", "Last maintenance date, odometer, oil change distance, oil type and fuel level. The next oil change is calculated for you.")],
          [15, 710, 780, 590, ...N4("فحص حالة المركبة", "التكييف، الشاشة، الراديو، العداد، المفتاح، المقاعد، العجلات، العجلة الاحتياطية، المثلث، الطفاية، الإسعافات.", "Vehicle condition", "A/C, screen, radio, speedometer, keys, seats, tires, spare tire, warning triangle, extinguisher, first aid.")],
        ] },
 }),
      N4("بعد الحفظ:", "اضغط «إضافة المركبة» في أعلى الصفحة. ستجدها في الأسطول بالحالة التي اخترتها.", "After saving:", "Press “Add vehicle” at the top of the page. You will find the vehicle in Fleet with the status you chose.")),
  ]);

// ── 5. Customer inquiry ─────────────────────────────────────────────────────
const inquiry = () => section("inquiry", "3", "acc-amber",
  N("الاستعلام عن عميل", "Look up a customer"), N("اعرف حالة العميل ومديونياته ونزاعاته من شبكة المكاتب المشتركة قبل إصدار العقد.", "See a customer's status, debts and disputes from the shared office network before you issue a contract."),
  N("موظف الاستقبال · «التحقق من العملاء» في القائمة", "Front desk · “Customer Verification” in the side menu"), [
    step(1, N("أدخل رقم الهوية واقرأ النتيجة", "Enter the ID number and read the result"), N("اكتب رقم الهوية الوطنية أو الإقامة (من 8 إلى 15 رقماً) ثم اضغط بحث.", "Type the national ID or iqama number (8 to 15 digits), then press Search."),
      figure({ caption: N("التحقق من العميل", "Customer verification"),
        d: { shot: "b2b-09-customer-inquiry", boxes: [
          [525, 222, 585, 46, ...N4("خانة الهوية", "رقم الهوية الوطنية أو الإقامة. زر × يمسح البحث.", "ID field", "National ID or iqama number. The × clears the search.")],
          [1300, 285, 295, 62, ...N4("الحالة", "يظهر اسم العميل وهل هو مسجل لدى مركبة.", "Status", "Shows the customer's name and whether they are registered with Maarkbh.")],
          [30, 372, 1570, 120, ...N4("التفاصيل", "العنوان، تاريخ الميلاد، العقود السابقة والحالية، المديونيات، والقائمة السوداء.", "Details", "Address, date of birth, previous and current contracts, debts and the blacklist.")],
          [30, 294, 144, 42, ...N4("إضافة للعملاء", "للعميل غير المسجل لدى مركبة.", "Add to customers", "For a customer who is not registered with Maarkbh yet.")],
        ] },
 }),
      N4("انتبه:", "ظهور مديونية أو علامة خطر لا يمنع العقد دائماً. العميل عالي المخاطر أو غير الموثّق فقط يمنع المتابعة في شاشة العقد.", "Note:", "A debt or a risk flag does not always stop a contract. Only a high-risk or unverified customer blocks you on the contract screen.")),
  ]);

const faq = () => `<section id="faq${en() ? "-en" : ""}" class="v2sec">
  <div class="sec-head"><div><h2 class="mk-h2">${t("أسئلة شائعة", "Common questions")}</h2></div></div>
  <ul class="faq">
    <li><strong>${t("لا أجد خياراً في القائمة الجانبية.", "I cannot find an option in the side menu.")}</strong><span>${t("القائمة تعتمد على دورك. اطلب من مالك المكتب تعديل صلاحياتك من الإعدادات.", "The menu depends on your role. Ask the office owner to change your permissions in Settings.")}</span></li>
    <li><strong>${t("لم يتفعّل زر المتابعة.", "The Continue button is not enabled.")}</strong><span>${t("تحقق من الحقول المعلّمة بنجمة، وأن العميل ليس عالي المخاطر أو غير موثّق.", "Check the fields marked with a star, and that the customer is not high risk or unverified.")}</span></li>
    <li><strong>${t("متى يمكنني تعديل العقد؟", "When can I edit a contract?")}</strong><span>${t("قبل الإصدار فقط. بعد الإصدار تُقفل البيانات.", "Only before it is issued. After that the data is locked.")}</span></li>
    <li><strong>${t("كيف أوقف موظفاً دون حذفه؟", "How do I stop an employee without deleting them?")}</strong><span>${t("من الفريق، استخدم مفتاح التفعيل في صف الموظف.", "In Staff, use the Active switch on the employee's row.")}</span></li>
  </ul>
</section>`;

const toc = () => [
  ["team", t("الموظفون", "Team")], ["vehicle", t("المركبة", "Vehicle")], ["inquiry", t("الاستعلام", "Lookup")],
  ["contract", t("العقد", "Contract")], ["handover", t("التسليم والإرجاع", "Handover & return")], ["faq", t("أسئلة شائعة", "FAQ")],
];

// The journey: one path from setting the office up to taking the vehicle back. Every stop is a link to its section; hovering a stop opens its card.
const JI = {
  team: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  vehicle: '<path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2"/><circle cx="7" cy="17" r="2"/><path d="M9 17h6"/><circle cx="17" cy="17" r="2"/>',
  inquiry: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/><path d="m8.5 11 2 2 3.5-4"/>',
  contract: '<path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><path d="M14 2v6h6"/><path d="M8 13h8"/><path d="M8 17h5"/>',
  handover: '<path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>',
};
const journey = () => {
  const stops = [
    ["team", "acc-violet", t("الموظفون والصلاحيات", "Team & permissions"), t("دور ثم موظف", "A role, then an employee")],
    ["vehicle", "acc-mint", t("إضافة مركبة", "Add a vehicle"), t("ملف المركبة كاملاً", "The vehicle's full file")],
    ["inquiry", "acc-amber", t("الاستعلام عن عميل", "Customer lookup"), t("قبل أي عقد", "Before any contract")],
    ["contract", "acc-blue", t("إنشاء عقد", "Create a contract"), t("أربع خطوات حتى الإصدار", "Four steps to issue")],
    ["handover", "acc-navy", t("التسليم والإرجاع", "Handover & return"), t("فحص عند التسليم وعند الإرجاع", "Inspect on the way out and back")],
  ];
  return `<nav class="journey" aria-label="${t("رحلة العمل", "The work journey")}">
  <div class="phases"><span class="ph1"><b>${t("تجهيز المكتب · مرة واحدة", "Set up the office · once")}</b></span><span class="ph2"><b>${t("التشغيل اليومي · لكل عميل", "Daily operation · for every customer")}</b></span></div>
  <ol class="stops">${stops.map(([id, acc, a, d], i) => `<li class="stop ${acc}" style="--i:${i}"><a href="#${id}${en() ? "-en" : ""}"><span class="dot"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${JI[id]}</svg></span><span class="no">${i + 1}</span><strong>${esc(a)}</strong><small>${esc(d)}</small></a></li>`).join("")}</ol>
</nav>`;
};

const layout = (lang) => {
  LANG = lang;
  const sfx = en() ? "-en" : "";
  return `<div class="layout v2" data-l="${lang}"${en() ? " hidden" : ""}>
<nav class="toc" aria-label="${t("فهرس المحتوى", "Table of contents")}">
${toc().map(([id, label]) => `<a href="#${id}${sfx}">${esc(label)}</a>`).join("\n")}
</nav>
<main>
<section id="v2-top${sfx}" class="v2hero">
  <h1 class="mk-h1">${t("أهم العمليات في مركبة،<br>خطوة بخطوة", "The key tasks in Maarkbh,<br>step by step")}</h1>
  ${journey()}
</section>
${team()}
${vehicle()}
${inquiry()}
${contract()}
${handover()}
${faq()}
</main>
</div>`;
};

export const v2Main = () => `${WHY_SPRITE}\n${layout("ar")}\n${layout("en")}`;

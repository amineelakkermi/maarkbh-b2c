import type { Page } from "@playwright/test";

// Single source of truth for the guide's screenshots.
// GPS (b2b-06) and PTI (b2b-08) are intentionally absent: see CAPTURE-REPORT.md "Missing".
// Every shot uses the app's built-in mock data (lib/data.ts) — no real records.

export type ViewportName = "desktop" | "mobile";
export type Lang = "ar" | "en";
export type Role = "none" | "owner" | "employee";

/** WebP output. Full resolution (1600 / 780 wide) and quality 85 are deliberate: do not lower them. effort 6 only spends more CPU for a smaller file at the same quality. */
export const WEBP = { quality: 85, effort: 6 } as const;

export const VIEWPORTS = {
  desktop: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, isMobile: false, hasTouch: false, maxWidth: 1600 },
  mobile: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, maxWidth: 780 },
} as const;

// Sessions are sessionStorage-based (contexts/AdminContext.tsx), which
// Playwright's storageState does not persist — so they are seeded with an
// init script using the same keys the app's own login() writes.
export const SESSIONS: Record<Exclude<Role, "none">, { username: string; role: "owner" | "frontdesk" }> = {
  owner: { username: "abdullah.otaibi", role: "owner" },
  employee: { username: "khalid.mansour", role: "frontdesk" },
};

// Frozen clock so any date in the UI is stable.
export const FIXED_TIME = "2026-03-15T10:00:00+03:00";

export interface Shot {
  id: string; // e.g. b2b-01-a
  step: string; // e.g. b2b-01
  slug: string;
  role: Role;
  route: string;
  viewports: ViewportName[];
  altAr: string;
  captionAr: string;
  altEn: string;
  captionEn: string;
  /** CSS selector to wait for before capturing. */
  waitFor?: string;
  /** Overrides the desktop viewport for this shot (e.g. a taller, wider window). */
  desktopViewport?: { width: number; height: number };
  /** Optional selectors to mask (blur) as personal data. */
  mask?: string[];
  /** Viewports captured as a full scrolled page instead of just the first screen. */
  fullPage?: ViewportName[];
  /** Interactions to reach the state being captured (runs after load, before capture). */
  actions?: (page: Page, vp: ViewportName, lang: Lang) => Promise<void>;
}

/** Picks the label matching the language the app is captured in. */
const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);

/** The damage sketch on the return screen: click a spot on the car, pick a type, confirm. */
async function sketchBox(page: Page) {
  const c = page.locator('div[style*="crosshair"]').first();
  await c.scrollIntoViewIfNeeded();
  const box = await c.boundingBox();
  if (!box) throw new Error("damage sketch not found");
  return { c, box };
}
async function addDamage(page: Page, fx: number, fy: number, typeLabel: string) {
  const { c, box } = await sketchBox(page);
  await c.click({ position: { x: box.width * fx, y: box.height * fy } });
  await page.locator("[data-popup]").getByText(typeLabel, { exact: true }).click();
}
const confirmDamage = (page: Page, lang: Lang) => page.locator("[data-popup]").getByRole("button", { name: L(lang, "تأكيد وإضافة", "Confirm & Add") }).click();

/** Waits for Google Maps tiles/markers, then dismisses Maps' own "can't load correctly" dialog
 *  (shown because the project has no Maps API key; the "for development purposes" watermark stays). */
async function mapReady(page: Page, lang: Lang) {
  await page.waitForSelector(".car-marker-container", { timeout: 20000 });
  await page.waitForTimeout(3500);
  const ok = page.getByRole("button", { name: L(lang, "حسنًا", "OK") });
  if (await ok.count()) await ok.first().click();
  await page.waitForTimeout(500);
}

/** Advances the contract wizard n times via its sticky bottom-bar primary button. */
async function goNext(page: Page, n: number) {
  for (let i = 0; i < n; i++) {
    await page.locator("div.sticky.bottom-4 button").last().click();
    await page.waitForTimeout(500);
  }
}

const AR = { desktop: ["desktop", "mobile"] as ViewportName[] };
const both = AR.desktop;

export const SHOTS: Shot[] = [
  {
    id: "b2b-01-a", step: "b2b-01", slug: "login", role: "none", route: "/", viewports: both, waitFor: "form input",
    altAr: "شاشة تسجيل الدخول إلى لوحة مركبة: حقل اسم المستخدم وحقل كلمة المرور وزر تسجيل الدخول",
    captionAr: "شاشة تسجيل الدخول",
    altEn: "Login screen: username field, password field and the sign-in button", captionEn: "Login screen",
  },
  {
    id: "b2b-02-a", step: "b2b-02", slug: "fleet-list", role: "owner", route: "/fleet", viewports: both, waitFor: "main",
    altAr: "شاشة إدارة الأسطول تعرض قائمة المركبات وحالة كل مركبة", captionAr: "قائمة المركبات",
    altEn: "Fleet management screen listing the vehicles and each vehicle's status", captionEn: "Vehicle list",
  },
  {
    id: "b2b-02-b", step: "b2b-02", slug: "vehicle-details", role: "owner", route: "/fleet", viewports: both, waitFor: "main",
    actions: async (page) => { await page.getByText("Toyota Camry", { exact: true }).first().click(); },
    altAr: "صفحة بيانات المركبة: رقم الهيكل ونوع الوقود ونوع اللوحة ورقم اللوحة", captionAr: "بيانات المركبة",
    altEn: "Vehicle details page: plate type, plate number and registration details", captionEn: "Vehicle details",
  },
  {
    id: "b2b-03-a", step: "b2b-03", slug: "team", role: "owner", route: "/settings?tab=staff", viewports: both, waitFor: "main",
    altAr: "صفحة الفريق تعرض الموظفين وأدوارهم", captionAr: "قائمة الفريق",
    altEn: "Team page listing staff and their roles", captionEn: "Team list",
  },
  {
    id: "b2b-03-c", step: "b2b-03", slug: "role-permissions", role: "owner", route: "/roles/new", viewports: both, waitFor: "main", fullPage: ["desktop"],
    altAr: "إنشاء دور جديد وتحديد صلاحياته", captionAr: "صلاحيات الدور",
    altEn: "Creating a new role and choosing its permissions", captionEn: "Role permissions",
  },
  {
    id: "b2b-02-c", step: "b2b-02", slug: "add-vehicle", role: "owner", route: "/fleet", viewports: both, waitFor: "main", fullPage: ["desktop", "mobile"],
    actions: async (page, _vp, lang) => { await page.getByRole("button", { name: L(lang, "إضافة مركبة", "Add vehicle") }).first().click(); },
    altAr: "نموذج إضافة مركبة جديدة: بيانات المركبة والمستندات", captionAr: "إضافة مركبة",
    altEn: "Add vehicle form: vehicle details and documents", captionEn: "Add a vehicle",
  },
  {
    id: "b2b-03-b", step: "b2b-03", slug: "add-employee", role: "owner", route: "/settings?tab=staff", viewports: both, waitFor: "main",
    actions: async (page, _vp, lang) => { await page.getByRole("button", { name: L(lang, "إضافة موظف", "Add employee") }).first().click(); },
    altAr: "نافذة إضافة موظف جديد وتحديد صلاحياته", captionAr: "إضافة موظف",
    altEn: "Add new employee drawer with role and branch", captionEn: "Add employee",
  },
  {
    id: "b2b-04-a", step: "b2b-04", slug: "contract-customer-vehicle", role: "employee", route: "/employee/new-contract", viewports: both, waitFor: "main",
    altAr: "الخطوة الأولى من إنشاء العقد: العميل والتواريخ والمركبة", captionAr: "الخطوة 1: العميل والتواريخ والمركبة",
    altEn: "Contract step 1: customer, dates and vehicle", captionEn: "Step 1: customer, dates and vehicle",
  },
  {
    id: "b2b-04-b", step: "b2b-04", slug: "contract-addons-handover", role: "employee", route: "/employee/new-contract", viewports: both, waitFor: "main",
    actions: async (page) => { await goNext(page, 1); },
    altAr: "الخطوة الثانية من إنشاء العقد: الخدمات الإضافية والتسليم وحالة السيارة", captionAr: "الخطوة 2: الخدمات الإضافية والتسليم",
    altEn: "Contract step 2: add-ons, handover and vehicle condition", captionEn: "Step 2: add-ons and handover",
  },
  {
    id: "b2b-04-c", step: "b2b-04", slug: "contract-payment", role: "employee", route: "/employee/new-contract", viewports: both, waitFor: "main",
    actions: async (page) => { await goNext(page, 2); },
    altAr: "الخطوة الثالثة من إنشاء العقد: البيانات المالية والدفع", captionAr: "الخطوة 3: البيانات المالية والدفع",
    altEn: "Contract step 3: pricing and payment", captionEn: "Step 3: pricing and payment",
  },
  {
    id: "b2b-04-d", step: "b2b-04", slug: "contract-review-issue", role: "employee", route: "/employee/new-contract", viewports: both, waitFor: "main",
    actions: async (page) => { await goNext(page, 3); },
    altAr: "الخطوة الرابعة من إنشاء العقد: مراجعة العقد وإصداره عبر تأجير", captionAr: "الخطوة 4: المراجعة والإصدار",
    altEn: "Contract step 4: review and issue the contract through Tajeer", captionEn: "Step 4: review and issue",
  },
  {
    id: "b2b-05-a", step: "b2b-05", slug: "handover", role: "employee", route: "/employee/pickup?id=MK-2419", viewports: both, waitFor: "main",
    altAr: "شاشة تسليم السيارة وفحص حالتها", captionAr: "تسليم السيارة",
    altEn: "Vehicle handover screen with the handover checklist", captionEn: "Vehicle handover",
  },
  {
    id: "b2b-05-b", step: "b2b-05", slug: "handover-sketch", role: "employee", route: "/employee/pickup?id=MK-2419", viewports: both, waitFor: "main",
    actions: async (page) => {
      const marker = page.locator('[role="tooltip"]').first().locator("..");
      await marker.scrollIntoViewIfNeeded();
      await marker.hover();
      await page.waitForTimeout(500);
    },
    altAr: "مخطط السيارة في شاشة التسليم: علامات الأضرار المسجّلة سابقاً على المركبة، وعند تمرير المؤشر على أي علامة يظهر وصف الخدش", captionAr: "مخطط السيارة ووصف الخدش",
    altEn: "The car sketch on the handover screen: damage already recorded on the vehicle, with the scratch description shown when you hover a marker", captionEn: "Car sketch and scratch description",
  },
  {
    id: "b2b-06-c", step: "b2b-06", slug: "garage-map", role: "owner", route: "/fleet", viewports: both, waitFor: "main",
    actions: async (page, _vp, lang) => {
      await page.getByRole("button", { name: L(lang, "عرض خريطة الكراج", "View garage map") }).click();
      await mapReady(page, lang);
    },
    altAr: "خريطة أسطول الكراج: علامات المركبات على الخريطة وشريط تصفية الحالات (الكل، متاحة، مؤجرة، متأخرة، صيانة) مع عدد كل حالة", captionAr: "خريطة الكراج وتصفية الحالات",
    altEn: "Garage fleet map: vehicle markers and the status filter (All, Available, Rented, Overdue, Maintenance) with a count per status", captionEn: "Garage map and status filter",
  },
  {
    id: "b2b-06-d", step: "b2b-06", slug: "vehicle-controls", role: "owner", route: "/fleet", viewports: both, waitFor: "main",
    actions: async (page, _vp, lang) => {
      await page.getByRole("button", { name: L(lang, "عرض خريطة الكراج", "View garage map") }).click();
      await mapReady(page, lang);
      await page.getByRole("tab", { name: L(lang, "مؤجرة", "Rented") }).last().click(); // the modal's tabs come after the list page's
      await page.waitForTimeout(500);
      await page.locator(".car-marker-container").first().click();
      await page.waitForTimeout(500);
    },
    altAr: "بطاقة المركبة المؤجرة المختارة على الخريطة: العداد والسعر والاستخدام وبيانات المستأجر وموعد الإرجاع وأزرار التحكم في السيارة", captionAr: "بيانات المركبة المؤجرة والتحكم فيها",
    altEn: "Selected rented vehicle on the map: odometer, daily rate, utilization, tenant, return time and the car controls", captionEn: "A rented vehicle and its controls",
  },
  {
    id: "b2b-06-e", step: "b2b-06", slug: "available-vehicle", role: "owner", route: "/fleet", viewports: both, waitFor: "main",
    actions: async (page, _vp, lang) => {
      await page.getByRole("button", { name: L(lang, "عرض خريطة الكراج", "View garage map") }).click();
      await mapReady(page, lang);
      await page.getByRole("tab", { name: L(lang, "متاحة", "Available") }).last().click();
      await page.waitForTimeout(500);
      await page.locator(".car-marker-container").first().click();
      await page.waitForTimeout(500);
    },
    altAr: "بطاقة مركبة متاحة على الخريطة: زر إشعار العميل معطّل لأنها غير مؤجرة", captionAr: "المركبة المتاحة: إشعار العميل معطّل",
    altEn: "Selected available vehicle on the map: the notify-customer button is disabled because it is not rented", captionEn: "Available vehicle: notify customer disabled",
  },
  {
    id: "b2b-07-a", step: "b2b-07", slug: "return", role: "employee", route: "/employee/return?id=MK-2420", viewports: both, waitFor: "main",
    altAr: "شاشة استلام السيارة وإقفال العقد", captionAr: "استلام السيارة",
    altEn: "Vehicle return and contract closing screen", captionEn: "Vehicle return",
  },
  {
    id: "b2b-07-b", step: "b2b-07", slug: "damage-entry", role: "employee", route: "/employee/return?id=MK-2420", viewports: both, waitFor: "main",
    actions: async (page, _vp, lang) => { await addDamage(page, 0.3, 0.4, L(lang, "خدش عميق", "Deep scratch")); },
    altAr: "إدخال خدش على رسم السيارة: قائمة اختيار نوع الضرر عند الضغط على مكان الخدش", captionAr: "إدخال خدش: اضغط على مكانه في رسم السيارة واختر نوع الضرر",
    altEn: "Adding a scratch on the car sketch: the damage-type menu opens where you click", captionEn: "Add a scratch: click its spot on the sketch and pick the type",
  },
  {
    id: "b2b-07-c", step: "b2b-07", slug: "damage-list", role: "employee", route: "/employee/return?id=MK-2420", viewports: both, waitFor: "main",
    actions: async (page, _vp, lang) => {
      await addDamage(page, 0.25, 0.4, L(lang, "خدش بسيط", "Small scratch")); await confirmDamage(page, lang);
      await addDamage(page, 0.6, 0.5, L(lang, "خدش عميق", "Deep scratch")); await confirmDamage(page, lang);
      await addDamage(page, 0.8, 0.65, L(lang, "خدش عميق جداً", "Very deep scratch")); await confirmDamage(page, lang);
      await page.mouse.move(0, 0);
    },
    altAr: "رسم السيارة بعد تسجيل ثلاث علامات ضرر بأنواع مختلفة", captionAr: "الخدوش المسجّلة على رسم السيارة",
    altEn: "Car sketch after three damage markers of different types were added", captionEn: "Scratches recorded on the sketch",
  },
  {
    id: "b2b-09-a", step: "b2b-09", slug: "customer-inquiry", role: "employee", route: "/employee/customer/inquiry", viewports: both, waitFor: "main input",
    actions: async (page, vp, lang) => {
      await page.locator("main input").first().fill("1111111111"); // demo identity: an outsider with debts and a dispute
      await page.getByRole("button", { name: L(lang, "بحث", "Search"), exact: true }).click();
      await page.waitForTimeout(700);
      // mobile: scroll so the last result rows and the selected customer's card share the screen
      if (vp === "mobile") { await page.evaluate(() => window.scrollTo(0, 520)); await page.waitForTimeout(300); }
    },
    altAr: "الاستعلام عن العملاء على الجوال: قائمة نتائج البحث وتحتها بيانات العميل المختار والمديونيات والهوية", captionAr: "الاستعلام عن العملاء",
    altEn: "Customer inquiry on mobile: search results and, below them, the selected customer's details, debts and identity", captionEn: "Customer inquiry",
  },
  {
    id: "b2b-11-a", step: "b2b-11", slug: "settings-general", role: "owner", route: "/settings", viewports: both, waitFor: "main",
    altAr: "إعدادات المكتب العامة: بيانات المكتب", captionAr: "إعدادات المكتب",
    altEn: "General office settings: office profile", captionEn: "Office settings",
  },
  {
    id: "b2b-11-b", step: "b2b-11", slug: "settings-branches", role: "owner", route: "/settings?tab=branches", viewports: both, waitFor: "main",
    altAr: "إعدادات المكتب: قائمة الفروع", captionAr: "فروع المكتب",
    altEn: "Office settings: the branches list", captionEn: "Office branches",
  },
  {
    id: "b2b-12-a", step: "b2b-12", slug: "pricing-policies", role: "owner", route: "/pricing", viewports: both, waitFor: "main",
    altAr: "شاشة الأسعار والسياسات: سياسات الإيجار", captionAr: "سياسات الإيجار",
    altEn: "Pricing and policies screen: rental policies", captionEn: "Rental policies",
  },
  {
    id: "b2b-12-b", step: "b2b-12", slug: "pricing-addons", role: "owner", route: "/pricing", viewports: both, waitFor: "main",
    actions: async (page, _vp, lang) => { await page.getByText(L(lang, "الخدمات الإضافية", "Add-on services")).first().click(); },
    altAr: "شاشة الأسعار والسياسات: الخدمات الإضافية وأسعارها", captionAr: "الخدمات الإضافية وأسعارها",
    altEn: "Pricing and policies screen: add-on services and their prices", captionEn: "Add-on services and prices",
  },
  {
    id: "b2b-13-a", step: "b2b-13", slug: "alerts-settings", role: "owner", route: "/notifications", viewports: both, waitFor: "main",
    altAr: "إعدادات التنبيهات: قواعد التنبيه مقسّمة حسب الفئة (الأسطول، العقود، التسليم والاستلام، النزاعات، النظام) مع قنوات الإرسال لكل تنبيه", captionAr: "إعدادات التنبيهات",
    altEn: "Alert settings: alert rules grouped by category (fleet, contracts, pickup and return, disputes, system) with the delivery channels for each", captionEn: "Alert settings",
  },
  {
    id: "b2b-13-b", step: "b2b-13", slug: "alert-editor", role: "owner", route: "/notifications", viewports: both, waitFor: "main",
    actions: async (page, _vp, lang) => { await page.getByRole("button", { name: L(lang, "إضافة تنبيه", "Add alert") }).first().click(); },
    altAr: "نافذة إضافة تنبيه: الفئة واسم التنبيه والوصف وقنوات الإرسال وموعد الإطلاق ونص الرسالة", captionAr: "إضافة تنبيه",
    altEn: "Add alert drawer: category, name, description, channels, when it fires and the message text", captionEn: "Add an alert",
  },
  {
    id: "b2b-13-c", step: "b2b-13", slug: "alerts-log", role: "owner", route: "/notifications", viewports: both, waitFor: "main",
    actions: async (page, _vp, lang) => { await page.getByRole("tab", { name: L(lang, "السجل", "Log") }).click(); await page.waitForTimeout(400); },
    altAr: "سجل الإشعارات: نوع التنبيه والتاريخ والقناة والمستلم والرسالة وحالة الإرسال", captionAr: "سجل الإشعارات",
    altEn: "Notification log: alert type, date, channel, recipient, message and delivery status", captionEn: "Notification log",
  },
  {
    id: "b2b-14-a", step: "b2b-14", slug: "owner-home", role: "owner", route: "/dashboard", viewports: both, waitFor: "main", desktopViewport: { width: 1600, height: 1190 },
    altAr: "الشاشة الرئيسية للمالك: مؤشرات الأداء والإيرادات وحالة الأسطول", captionAr: "الشاشة الرئيسية للمالك",
    altEn: "The owner's home screen: key performance indicators, revenue and fleet status", captionEn: "The owner's home screen",
  },
  {
    id: "b2b-13-d", step: "b2b-13", slug: "alerts-bell", role: "owner", route: "/dashboard", viewports: both, waitFor: "main",
    actions: async (page, _vp, lang) => { await page.getByRole("button", { name: L(lang, "الإشعارات", "Notifications"), exact: true }).first().click(); await page.waitForTimeout(500); },
    altAr: "قائمة الإشعارات من جرس الشريط العلوي: التنبيهات الأخيرة مع تحديد الكل كمقروء", captionAr: "جرس الإشعارات",
    altEn: "The notifications list from the top-bar bell: recent alerts with mark all as read", captionEn: "Notification bell",
  },
  {
    id: "b2b-10-a", step: "b2b-10", slug: "finance", role: "owner", route: "/revenue", viewports: both, waitFor: "main",
    altAr: "شاشة الإيرادات: إجمالي الإيرادات واستخدام الأسطول والإيرادات اليومية واتجاهها", captionAr: "شاشة الإيرادات",
    altEn: "Revenue screen: total revenue, fleet utilization and daily revenue trend", captionEn: "Revenue screen",
  },
  {
    id: "b2b-10-b", step: "b2b-10", slug: "contracts-dues", role: "employee", route: "/employee/contracts", viewports: both, waitFor: "main",
    altAr: "قائمة العقود مع حالة كل عقد والمبالغ", captionAr: "العقود والمبالغ",
    altEn: "Contracts list with each contract's status and amounts", captionEn: "Contracts and amounts",
  },
];

import type { SketchItem } from "@/lib/tajeer";
// ─────────────────────────────────────────────────────────────
//  Maarkbh · مركبة — Mock data & type definitions
// ─────────────────────────────────────────────────────────────

// Customer-history mock dates were authored around 2025-05-31. rebase() shifts them by the same number of days so that moment is "today" —
// the history, debts, disputes and join dates always read as recent instead of ageing a year and a half.
const MOCK_HISTORY_ANCHOR = Date.UTC(2025, 4, 31);
const MOCK_HISTORY_OFFSET_DAYS = (() => {
  const t = new Date();
  return Math.round(
    (Date.UTC(t.getFullYear(), t.getMonth(), t.getDate()) -
      MOCK_HISTORY_ANCHOR) /
      86_400_000,
  );
})();
export function rebase(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  const out = new Date(Date.UTC(y, m - 1, d + MOCK_HISTORY_OFFSET_DAYS));
  return out.toISOString().slice(0, 10);
}

export type CarStatus =
  | "available"
  | "rented"
  | "overdue"
  | "maintenance"
  | "reserved"
  | "inactive"
  | "draft"
  | "inspection";
export type BookingStatus =
  | "confirmed"
  | "pending"
  | "late"
  | "on-time"
  | "active"
  | "completed"
  | "cancelled";
export type KycStatus = "pending" | "verified" | "rejected";
export type RefundStatus = "pending" | "refunded" | "disputed";
export type LateStatus = "active" | "disputed" | "resolved";

// ── Car ────────────────────────────────────────────────────────
export interface MaintenanceRecord {
  id: string;
  date: string; // yyyy-mm-dd
  description: string;
  cost: number; // SAR
  /** periodic = scheduled service; corrective = repair. Absent on older records. */
  type?: "periodic" | "corrective";
}

export interface Car {
  id: number;
  name: string;
  plate: string; // display plate, e.g. "ABC 1234"
  make: string;
  model: string;
  type: string;
  color: string;
  year: number;
  status: CarStatus;
  customer?: string;
  returnTime?: string;
  speed?: number | null;
  location?: string;
  mapX: number;
  mapY: number;
  dailyRate: number;
  kmCap: number | "Unlimited";
  utilization: number;
  registrationTypeCode?: 1 | 3; // 1 = private, 3 = private transport
  operationCardNumber?: string;
  operationCardExpiryDate?: string;
  lastMaintenanceDate?: string; // date the maintenance panel (odometer + km interval) was last recorded, yyyy-mm-dd
  odometerReading?: number; // km reading recorded at that last maintenance
  oilChangeKmDistance?: number; // km interval selected at that last maintenance (5000 / 7000 / 10000)
  insuranceAmount?: number;
  purchasePrice?: number; // what the office paid for the vehicle (SAR)
  expectedResaleValue?: number; // what it is expected to sell for when it leaves the fleet (SAR)
  maintenanceRecords?: MaintenanceRecord[]; // every maintenance job and its cost
  otherNotes?: string;
  equipment?: string[]; // optional equipment this vehicle actually has (keys from VEHICLE_EQUIPMENT); undefined = all of it

  // ── Tajeer-required vehicle data ──────────────────────────────
  // Plate split — Tajeer needs digits + 3 Arabic letters separately
  // (not the "ABC 1234" display string). Letters must be "ا" not "أ"
  // and "ى" not "ي" per Tajeer V9.3 normalization.
  plateNumber: number;
  plateChar1: string;
  plateChar2: string;
  plateChar3: string;
  chassisNumber: string; // VIN — mandatory for Validate Contract
  fuelTypeCode: 1 | 2 | 3 | 4; // 1=Petrol 2=Diesel 3=Electric 4=Hybrid
  extraKmCost: number; // SAR per km over the allowance — mandatory in Payment Details
  fullFuelCost: number; // SAR — mandatory in Payment Details
  lateFeePerHour: number; // SAR per hour of late return, past the allowed grace period
  enduranceAmount: number; // deductible default; cannot be edited after a contract is saved
  bodyType: string;
  seats: number;
  transmission: "Automatic" | "Manual";
  istamaraNumber: string;
  istamaraExpiry: string;
  periodicInspectionExpiry: string;
  insuranceCompany: string;
  insurancePolicyNumber: string;
  insuranceExpiry: string;
  insuranceType: "شامل" | "ضد الغير";

  /** Marketplace (B2C) listing of this vehicle — what the customer-facing platform shows and offers. Absent = not listed. */
  b2c?: B2CListing;
}

/** Condition grades, the same 4-step scale the handover checklist uses. */
export type B2CGrade = "medium" | "good" | "veryGood" | "excellent";

/** How a vehicle appears on the marketplace. The photos, price, specs, policies and mileage are read from the vehicle file itself;
 *  what is kept here is what only the marketplace needs: which branch offers it, whether it is published, its Arabic name, the
 *  services it comes with, and its latest known condition and body-damage marks (updated from the last return). */
export interface B2CListing {
  published: boolean;
  /** The offering branch — a key of lib/b2c/data's OFFICES (a plain string here to keep the two modules independent). */
  officeKey: string;
  /** Id of the rental company's own branch (BRANCHES) that holds this vehicle. */
  branchId?: string;
  /** The daily rate (SAR) the marketplace shows for this car, when it is not the vehicle's own daily rate (the office's counter price); absent = the vehicle's own. */
  platformDailyRate?: number;
  /** Unlimited km as a paid add-on: the fee (SAR per day) the office asks for it on the marketplace; absent = no fee for it. */
  unlimitedKmFee?: number;
  /** Fee (SAR per booking) for dropping this car at another branch of the office in the pick-up city; absent = not allowed. */
  otherBranchFee?: number;
  /** Fee (SAR per day) for the extra insurance add-on on this car, like unlimited km; absent = not offered. */
  extraInsuranceFee?: number;
  /** Daily fee (SAR per day) for renting this car with a driver; absent = not offered with a driver. */
  driverDailyFee?: number;
  /** Other cities this car may be dropped off in (CITIES values) and the fee for each (SAR per booking); absent or empty = none. */
  returnCities?: { city: string; fee: number }[];
  /** Requests for this car are accepted automatically, without the receptionist's approval. */
  autoAccept?: boolean;
  /** English name shown to customers; defaults to "make model". */
  nameEn?: string;
  nameAr?: string;
  /** Service keys of lib/b2c/data: childSeat, gps, unlimitedKm, delivery. */
  services: string[];
  condition: {
    tires: B2CGrade;
    glass: B2CGrade;
    fuel: 0 | 1 | 2 | 3;
    spareKey: boolean;
    smokeSmell: boolean;
  };
  /** Body-damage marks on the diagram (2196 × 1003 canvas) as of the last return. */
  damages: SketchItem[];
  /** YYYY-MM-DD the condition was last confirmed. */
  conditionUpdated?: string;
}

// Odometer log: the last recorded readings per car from pickup/return
// events. Used to derive a live km/day usage rate — the next oil-change
// date is never entered by staff, it's projected from this rate plus
// the odometer + date recorded at the last maintenance save.
export interface OdometerLogEntry {
  carId: number;
  dateISO: string; // yyyy-mm-dd
  odometer: number;
}

export const ODOMETER_LOG: OdometerLogEntry[] = [
  { carId: 1, dateISO: "2026-08-10", odometer: 47300 },
  { carId: 1, dateISO: "2026-08-25", odometer: 47820 },
  { carId: 2, dateISO: "2026-08-05", odometer: 60300 },
  { carId: 2, dateISO: "2026-08-20", odometer: 61200 },
  { carId: 3, dateISO: "2026-08-10", odometer: 32800 },
  { carId: 3, dateISO: "2026-08-24", odometer: 33500 },
  { carId: 4, dateISO: "2026-08-01", odometer: 11800 },
  { carId: 4, dateISO: "2026-08-20", odometer: 12400 },
  { carId: 5, dateISO: "2026-08-05", odometer: 58200 },
  { carId: 5, dateISO: "2026-08-22", odometer: 58900 },
  { carId: 6, dateISO: "2026-08-01", odometer: 70500 },
  { carId: 6, dateISO: "2026-08-18", odometer: 71200 },
  { carId: 7, dateISO: "2026-08-08", odometer: 28900 },
  { carId: 7, dateISO: "2026-08-23", odometer: 29800 },
  { carId: 8, dateISO: "2026-08-10", odometer: 65900 },
  { carId: 8, dateISO: "2026-08-26", odometer: 66500 },
  { carId: 9, dateISO: "2026-08-01", odometer: 8200 },
  { carId: 9, dateISO: "2026-08-20", odometer: 8900 },
  { carId: 10, dateISO: "2026-08-08", odometer: 51400 },
  { carId: 10, dateISO: "2026-08-24", odometer: 52100 },
];

// Called at pickup/return handover — records the odometer reading captured
// at that operation so the oil-change projection stays current automatically.
// Listeners for in-memory data edits made by app flows (the handover storage persists them).
export const dataChangeListeners: Array<() => void> = [];
const notifyDataChanged = () => dataChangeListeners.forEach((fn) => fn());

export function setCarEquipment(carId: number, equipment: string[]) {
  const car = CARS.find((c) => c.id === carId);
  if (car) {
    car.equipment = equipment;
    notifyDataChanged();
  }
}

// The money side of a vehicle's file: purchase price, expected resale value and its maintenance records.
export function setCarFinancials(
  carId: number,
  patch: Pick<Car, "purchasePrice" | "expectedResaleValue" | "maintenanceRecords">,
) {
  const car = CARS.find((c) => c.id === carId);
  if (car) {
    Object.assign(car, patch);
    notifyDataChanged();
  }
}

// Fleet status changes made by handover flows (e.g. the vehicle's status after a return).
export function setCarStatus(carId: number, status: CarStatus) {
  const car = CARS.find((c) => c.id === carId);
  if (car) {
    car.status = status;
    notifyDataChanged();
  }
}

// Registers a new vehicle in the fleet (in-memory, like the other mock stores). Returns the created car.
export function addCar(
  input: Omit<
    Car,
    "id" | "name" | "mapX" | "mapY" | "utilization" | "status"
  > & { status?: CarStatus },
): Car {
  const car: Car = {
    ...input,
    id: Math.max(0, ...CARS.map((c) => c.id)) + 1,
    name: `${input.make} ${input.model} ${input.year}`,
    status: input.status ?? "available",
    mapX: 0,
    mapY: 0,
    utilization: 0,
  };
  CARS.push(car);
  notifyDataChanged();
  return car;
}

// City of a saved address ("الرياض، العليا" → "الرياض", "Riyadh, Olaya" → "Riyadh") — the part before the first comma.
export function cityFromAddress(address?: string): string {
  return (address ?? "").split(/[،,]/)[0].trim();
}

// The branch a vehicle is based at (Tajeer branch id: 1 Riyadh · 2 Jeddah · 3 Dammam), derived from its current location.
export function carBranchId(car: Pick<Car, "location">): number {
  const loc = car.location ?? "";
  if (loc.includes("Jeddah") || loc.includes("Tahlia")) return 2;
  if (loc.includes("Dammam")) return 3;
  return 1;
}

// Removes a vehicle from the fleet. Returns false (and does nothing) while it is out with a customer or reserved.
export function removeCar(carId: number): boolean {
  const i = CARS.findIndex((c) => c.id === carId);
  if (i < 0) return false;
  if (["rented", "overdue", "reserved"].includes(CARS[i].status)) return false;
  CARS.splice(i, 1);
  notifyDataChanged();
  return true;
}

export function logOdometerReading(
  carId: number,
  odometer: number,
  dateISO: string = new Date().toISOString().split("T")[0],
) {
  ODOMETER_LOG.push({ carId, dateISO, odometer });
  notifyDataChanged();
}

// Oil-change reminder: due when either the projected km-remaining or the
// projected date threshold is crossed, whichever comes first.
export type OilChangeStatus = "ok" | "due-soon" | "overdue";

export interface OilChangeInfo {
  status: OilChangeStatus;
  remainingKm: number | null;
  remainingDays: number | null;
  dueDate: string | null; // yyyy-mm-dd, projected — null when there isn't enough usage history yet
  currentOdometer: number | null; // latest reading from the pickup/return log
}

// The oil-change reminders belong to the alert system (Settings → Notifications): the "due soon" threshold
// comes from the oil_due_soon rule, and each reminder (badge, fleet alert, dashboard list) is shown only
// while its rule is enabled. These are the fallbacks if the rule is missing.
const OIL_CHANGE_KM_WARNING = 500;
const OIL_CHANGE_DAYS_WARNING = 7;

/** Whether the alert system currently has the reminder for this oil-change status switched on. */
export function isOilReminderEnabled(
  status: "ok" | "due-soon" | "overdue",
): boolean {
  if (status === "ok") return false;
  const rule = NOTIFICATION_RULES.find(
    (r) => r.id === (status === "overdue" ? "oil_overdue" : "oil_due_soon"),
  );
  return rule ? rule.enabled : true;
}

export function getOilChangeStatus(
  car: Car,
  today: Date = new Date(),
): OilChangeInfo {
  const baselineOdometer = car.odometerReading;
  const kmInterval = car.oilChangeKmDistance;
  const logs = ODOMETER_LOG.filter((l) => l.carId === car.id).sort((a, b) =>
    a.dateISO.localeCompare(b.dateISO),
  );
  const currentOdometer =
    logs.length > 0 ? logs[logs.length - 1].odometer : null;

  if (baselineOdometer == null || kmInterval == null || logs.length < 2) {
    return {
      status: "ok",
      remainingKm: null,
      remainingDays: null,
      dueDate: null,
      currentOdometer,
    };
  }

  const prev = logs[logs.length - 2];
  const latest = logs[logs.length - 1];
  const daySpan =
    (new Date(latest.dateISO).getTime() - new Date(prev.dateISO).getTime()) /
    86400000;
  const kmPerDay =
    daySpan > 0 ? (latest.odometer - prev.odometer) / daySpan : 0;

  const remainingKm = kmInterval - (latest.odometer - baselineOdometer);
  const remainingDays = kmPerDay > 0 ? Math.ceil(remainingKm / kmPerDay) : null;
  const dueDate =
    remainingDays != null
      ? new Date(today.getTime() + remainingDays * 86400000)
          .toISOString()
          .split("T")[0]
      : null;

  const overdue =
    remainingKm <= 0 || (remainingDays != null && remainingDays < 0);
  const threshold = NOTIFICATION_RULES.find(
    (r) => r.id === "oil_due_soon",
  )?.threshold;
  const kmWarning = threshold?.km ?? OIL_CHANGE_KM_WARNING;
  const daysWarning = threshold?.days ?? OIL_CHANGE_DAYS_WARNING;
  const dueSoon =
    remainingKm <= kmWarning ||
    (remainingDays != null && remainingDays <= daysWarning);

  return {
    status: overdue ? "overdue" : dueSoon ? "due-soon" : "ok",
    remainingKm,
    remainingDays,
    dueDate,
    currentOdometer,
  };
}

// ── Booking ─────────────────────────────────────────────────
export interface Booking {
  id: string;
  customer: string;
  customerInitials: string;
  phone: string;
  car: string;
  plate: string;
  date: string;
  time: string;
  dropoff: string;
  branch: string;
  type: "pickup" | "return";
  status: BookingStatus;
  kyc: KycStatus;
  amount: number;
  flagged?: boolean;
  // Where the car changes hands. Default "branch"; "delivery" = delivered to the customer's location (add-on), "agent" = an agent collects it from the customer (add-on).
  pickupPlace?: "branch" | "delivery";
  returnPlace?: "branch" | "agent";
  createdBy?: string; // StaffMember.username of the employee who issued this contract
  cancelReason?: string; // set when status is "cancelled"
}

// ── KYC ───────────────────────────────────────────────────────
export interface KycEntry {
  id: number;
  name: string;
  phone: string;
  since: string;
  booking: string;
  status: KycStatus;
  sla: boolean;
  docs: string[];
  initials: string;
  avatarGradient?: string;
}

// ── Late Return ───────────────────────────────────────────────
export interface LateReturn {
  ref: string;
  customer: string;
  car: string;
  due: string;
  returned: string;
  lateBy: string;
  calc: string;
  penalty: number;
  status: LateStatus;
}

// ── Traffic Violation ───────────────────────────────────────────
// Violations (Saher/MOI) are often reported to the office weeks or months
// after the vehicle was returned — long after the rental contract closed
// and any deposit hold was released. Each entry tracks whether it could be
// auto-matched to the contract/customer who had the car on the violation date.
export type ViolationStatus =
  "unresolved" | "matched" | "billed" | "unrecoverable";

export interface TrafficViolation {
  id: string;
  plate: string;
  car: string;
  type: string;
  violationDate: string; // when the violation actually occurred
  reportedDate: string; // when the traffic authority notified the office
  amount: number;
  contractRef?: string; // BOOKINGS.id this was matched to, if resolved
  customer?: string; // resolved from the matched contract
  contractClosed?: boolean;
  status: ViolationStatus;
}

// ── Blacklist Entry ───────────────────────────────────────────
export interface BlacklistEntry {
  id: string;
  idType: "Saudi ID" | "Iqama" | "Passport";
  office: string;
  reason: string;
  date: string;
  verified: boolean;
}

// ── Refund ────────────────────────────────────────────────────
export interface Refund {
  ref: string;
  customer: string;
  reason: string;
  window: string;
  original: number;
  refundAmount: number;
  status: RefundStatus;
}

// ── Staff Member ──────────────────────────────────────────────
export interface StaffMember {
  name: string;
  username: string;
  password: string; // login credential — set at creation, changed via "Reset password" in Staff & Roles
  email?: string;
  phone?: string;
  idType?: "Saudi ID" | "Iqama" | "Passport" | "GCC ID";
  idNumber?: string;
  idExpiryDate?: string;
  birthDate?: string;
  hijriBirthDate?: number;
  nationality?: string;
  // Any of the 4 built-in role names, or a CustomRole.name created by the
  // office owner — loosened from a literal union so custom roles can be
  // assigned without widening this type on every creation.
  role: string;
  branch: string;
  lastActive: string;
  permissions: string;
  status: "active" | "inactive";
}

// ── Custom Roles ─────────────────────────────────────────────
// Atomic permissions a role can be built from. Built-in roles (Owner,
// Manager, Front Desk, Accountant) keep their own free-text `permissions`
// summary; custom roles compose their summary from a subset of this catalog.
// A category can carry `children` — finer-grained actions nested under it
// (e.g. "Bookings" → "New booking") — each with its own independent level,
// matching how the office's actual UI screens break down.
export interface PermissionDef {
  key: string;
  labelEn: string;
  labelAr: string;
  children?: PermissionDef[];
}

export const PERMISSION_CATALOG: PermissionDef[] = [
  {
    key: "bookings",
    labelEn: "Bookings & contracts",
    labelAr: "الحجوزات والعقود",
    children: [
      { key: "bookings.new", labelEn: "New booking", labelAr: "حجز جديد" },
      {
        key: "bookings.actions",
        labelEn: "Booking actions (edit / cancel)",
        labelAr: "إجراءات الحجز (تعديل / إلغاء)",
      },
      {
        key: "bookings.extend",
        labelEn: "Extend contract",
        labelAr: "تمديد العقد",
      },
    ],
  },
  { key: "kyc", labelEn: "KYC verification", labelAr: "التحقق من الهوية" },
  {
    key: "returns",
    labelEn: "Pickup / return handling",
    labelAr: "تسليم واستلام المركبات",
  },
  {
    key: "customers",
    labelEn: "Customer search & profiles",
    labelAr: "بحث وملفات العملاء",
  },
  {
    key: "fleet",
    labelEn: "Fleet management",
    labelAr: "إدارة الأسطول",
    children: [
      { key: "fleet.add", labelEn: "Add vehicle", labelAr: "إضافة مركبة" },
      {
        key: "fleet.condition",
        labelEn: "Vehicle condition check",
        labelAr: "فحص حالة المركبة",
      },
    ],
  },
  {
    key: "finance",
    labelEn: "Finance & revenue (read-only)",
    labelAr: "المالية والإيرادات (قراءة فقط)",
  },
  { key: "refunds", labelEn: "Refund review", labelAr: "مراجعة الاستردادات" },
  {
    key: "reports",
    labelEn: "Reports & analytics",
    labelAr: "التقارير والتحليلات",
  },
  {
    key: "staff",
    labelEn: "Manage staff & roles",
    labelAr: "إدارة الموظفين والأدوار",
  },
  {
    key: "billing",
    labelEn: "Billing & subscription settings",
    labelAr: "الفواتير وإعدادات الاشتراك",
  },
];

// Depth-first flattening — every category and its children as one list,
// so lookups (by key) don't need to know about nesting.
function flattenPermissionDefs(defs: PermissionDef[]): PermissionDef[] {
  return defs.flatMap((p) => [
    p,
    ...(p.children ? flattenPermissionDefs(p.children) : []),
  ]);
}

export const FLAT_PERMISSION_CATALOG: PermissionDef[] =
  flattenPermissionDefs(PERMISSION_CATALOG);

export const BUILTIN_ROLE_NAMES = [
  "Owner",
  "Manager",
  "Front Desk",
  "Operator",
];

// Built-in roles are fixed by the platform (not composed from PERMISSION_CATALOG
// like custom roles are) — this is their reference summary for the roles table
// and each role's read-only detail page. `slug` is the route id in /roles/[id].
export interface BuiltinRoleRef {
  slug: string;
  role: string;
  roleAr: string;
  permsEn: string[];
  permsAr: string[];
}

export const BUILTIN_ROLES_REF: BuiltinRoleRef[] = [
  {
    slug: "owner",
    role: "Owner",
    roleAr: "المالك",
    permsEn: [
      "Full platform access",
      "All branches",
      "Billing & settings",
      "Add/remove staff",
    ],
    permsAr: [
      "صلاحية كاملة للمنصة",
      "جميع الفروع",
      "الفواتير والإعدادات",
      "إضافة/حذف الموظفين",
    ],
  },
  {
    slug: "manager",
    role: "Manager",
    roleAr: "مدير",
    permsEn: [
      "All permissions, no exceptions",
    ],
    permsAr: [
      "كل الصلاحيات بدون استثناء",
    ],
  },
  {
    slug: "front-desk",
    role: "Front Desk",
    roleAr: "موظف استقبال",
    permsEn: [
      "Home & fleet",
      "Contracts & new contract",
      "Return receiving",
      "Customer verification & list",
      "Drivers",
    ],
    permsAr: [
      "الرئيسية والأسطول",
      "العقود وعقد جديد",
      "استلام الإرجاع",
      "الاستعلام عن عميل وقائمة العملاء",
      "بيانات السائقين",
    ],
  },
  {
    slug: "operator",
    role: "Operator",
    roleAr: "موظف تشغيل",
    permsEn: [
      "Vehicle handover",
      "Return receiving",
    ],
    permsAr: [
      "تسليم المركبة",
      "استلام الإرجاع",
    ],
  },
];

// Matches the office's real access tiers, ordered richest to none — "Limited"
// sits between Editor and Viewer (day-to-day edit rights but not everything
// Editor unlocks), and "No Access" always renders last/separated in a picker.
export type PermissionLevel =
  "full" | "editor" | "limited" | "viewer" | "no-access";

export const PERMISSION_LEVELS: {
  value: PermissionLevel;
  labelEn: string;
  labelAr: string;
}[] = [
  { value: "full", labelEn: "Full Control", labelAr: "تحكم كامل" },
  { value: "editor", labelEn: "Editor", labelAr: "محرر" },
  { value: "limited", labelEn: "Limited", labelAr: "محدود" },
  { value: "viewer", labelEn: "Viewer", labelAr: "عرض فقط" },
  { value: "no-access", labelEn: "No Access", labelAr: "بدون صلاحية" },
];

export function permissionLevelLabel(
  level: PermissionLevel,
  ar: boolean,
): string {
  return (PERMISSION_LEVELS.find((l) => l.value === level) ??
    PERMISSION_LEVELS[4])[ar ? "labelAr" : "labelEn"];
}

// Starting point for each built-in role's editable permission tree — a
// structured equivalent of its free-text `permsEn`/`permsAr` bullets above,
// so the same module-level tree used for custom roles can also represent
// (and edit, for every built-in role except Owner) a built-in role's access.
// Unlisted keys read as "no-access", same rule as everywhere else.
export const BUILTIN_ROLE_DEFAULT_PERMISSIONS: Record<
  string,
  Record<string, PermissionLevel>
> = {
  owner: {
    bookings: "full",
    kyc: "full",
    returns: "full",
    customers: "full",
    fleet: "full",
    finance: "full",
    refunds: "full",
    reports: "full",
    staff: "full",
    billing: "full",
  },
  manager: {
    bookings: "full",
    kyc: "full",
    returns: "full",
    customers: "full",
    fleet: "full",
    finance: "full",
    refunds: "full",
    reports: "full",
    staff: "full",
    billing: "full",
  },
  "front-desk": {
    bookings: "full",
    kyc: "full",
    returns: "viewer",
    customers: "full",
    fleet: "viewer",
    finance: "no-access",
    refunds: "no-access",
    reports: "no-access",
    staff: "no-access",
    billing: "no-access",
  },
  // Handover operator: only the pickup / return work, never money or the office's other modules.
  operator: {
    bookings: "no-access",
    kyc: "no-access",
    returns: "editor",
    customers: "no-access",
    fleet: "no-access",
    finance: "no-access",
    refunds: "no-access",
    reports: "no-access",
    staff: "no-access",
    billing: "no-access",
  },
};

export interface CustomRole {
  id: string;
  name: string;
  description?: string;
  // Whether the role can currently be assigned/used — an inactive role stays
  // on record (and keeps its permissions) but is disabled everywhere it's
  // picked from, without deleting it outright.
  active: boolean;
  // Every grantable key (categories + their children) mapped to its level —
  // a key missing from the map reads as "no-access".
  permissions: Record<string, PermissionLevel>;
}

// Caps what a session can hand out when defining a new custom role — an
// owner can grant anything, anyone else is capped to their own day-to-day
// permission set, so a custom role can never escalate beyond its creator.
export function grantablePermissionKeys(
  sessionRole: "owner" | "frontdesk" | "operator",
): string[] {
  if (sessionRole === "owner") return FLAT_PERMISSION_CATALOG.map((p) => p.key);
  if (sessionRole === "operator") return [];
  return [
    "bookings",
    "bookings.new",
    "bookings.actions",
    "bookings.extend",
    "kyc",
    "returns",
    "customers",
  ];
}

export function customRolePermissionsLabel(
  permissions: Record<string, PermissionLevel>,
  ar: boolean,
): string {
  return Object.entries(permissions)
    .filter(([, level]) => level !== "no-access")
    .map(([key, level]) => {
      const def = FLAT_PERMISSION_CATALOG.find((p) => p.key === key);
      if (!def) return null;
      return `${ar ? def.labelAr : def.labelEn} (${permissionLevelLabel(level, ar)})`;
    })
    .filter((s): s is string => !!s)
    .join(" · ");
}

// ── Branch ───────────────────────────────────────────────────
/** One weekday of a branch's opening hours: HH:mm times, or closed all day. */
export interface BranchDayHours {
  day: number;
  open: string;
  close: string;
  closed?: boolean;
}

export interface Branch {
  id: string;
  name: string;
  nameAr: string;
  city: string;
  cityAr: string;
  address: string;
  addressAr: string;
  phone: string;
  tajeerBranchId: string; // maps to workingBranchId/receiveBranchId/returnBranchId in Tajeer's Get All Branches
  hoursFrom: string; // HH:mm
  hoursTo: string; // HH:mm
  /** Hours per weekday when they differ (Sunday = 0 … Saturday = 6); without it the branch keeps hoursFrom–hoursTo every day. The customer app shows these. */
  weekly?: BranchDayHours[];
  vehicleCount: number;
  staffCount: number;
  active: boolean;
  /** Registration / address details (Tajeer-style branch record). Optional: seeded branches carry only the basics. */
  type?: "main" | "branch";
  licenseNo?: string;
  crName?: string;
  crNumber?: string;
  region?: string;
  regionAr?: string;
  district?: string;
  districtAr?: string;
  street?: string;
  streetAr?: string;
  buildingNo?: string;
  postalCode?: string;
  additionalNo?: string;
  email?: string;
  issueDate?: string; // Hijri YYYYMMDD (HijriDatePicker format)
  expiryDate?: string;
  /** Where the branch sits on the map (picked on the add/edit page). */
  lat?: number;
  lng?: number;
}

// ── Revenue Day ───────────────────────────────────────────────
export interface RevenueDay {
  day: string;
  value: number;
  prev?: number;
}

// =============================================================
//  Mock data
// =============================================================

export const CARS: Car[] = [
  {
    id: 1,
    name: "Toyota Camry 2024",
    plate: "ABC 1234",
    make: "Toyota",
    model: "Camry",
    type: "Sedan",
    color: "أبيض",
    year: 2024,
    status: "rented",
    customer: "Ahmed Al-Otaibi",
    returnTime: "Sun 18:00",
    speed: 64,
    location: "King Fahd Road",
    mapX: 28,
    mapY: 42,
    dailyRate: 360,
    kmCap: 250,
    utilization: 78,
    registrationTypeCode: 1,
    operationCardNumber: "OPC-100234",
    operationCardExpiryDate: "2026-11-30",
    insuranceAmount: 80000,
    plateNumber: 1234,
    plateChar1: "ا",
    plateChar2: "ب",
    plateChar3: "ج",
    chassisNumber: "JTNBE46K003123451",
    fuelTypeCode: 1,
    extraKmCost: 1.5,
    fullFuelCost: 200,
    lateFeePerHour: 45,
    enduranceAmount: 1500,
    bodyType: "سيدان",
    seats: 5,
    transmission: "Automatic",
    istamaraNumber: "1100234511",
    istamaraExpiry: "2027-03-10",
    periodicInspectionExpiry: "2027-01-15",
    insuranceCompany: "الراجحي تكافل",
    insurancePolicyNumber: "POL-10023451",
    insuranceExpiry: "2027-02-01",
    insuranceType: "شامل",
    odometerReading: 46500,
    oilChangeKmDistance: 5000,
    lastMaintenanceDate: "2026-07-01",
  },
  {
    id: 2,
    name: "Hyundai Sonata 2023",
    plate: "DEF 5678",
    make: "Hyundai",
    model: "Sonata",
    type: "Sedan",
    color: "رمادي",
    year: 2023,
    status: "overdue",
    customer: "Fahad Al-Qahtani",
    returnTime: "Thu 09:30",
    speed: 0,
    location: "Olaya Street",
    mapX: 71,
    mapY: 56,
    dailyRate: 280,
    kmCap: 250,
    utilization: 84,
    registrationTypeCode: 1,
    operationCardNumber: "OPC-100235",
    operationCardExpiryDate: "2026-08-12",
    insuranceAmount: 60000,
    otherNotes: "Overdue return — follow up with customer.",
    plateNumber: 5678,
    plateChar1: "د",
    plateChar2: "ه",
    plateChar3: "و",
    chassisNumber: "KMHL14JA1PA567802",
    fuelTypeCode: 1,
    extraKmCost: 1.5,
    fullFuelCost: 200,
    lateFeePerHour: 35,
    enduranceAmount: 1500,
    bodyType: "سيدان",
    seats: 5,
    transmission: "Automatic",
    istamaraNumber: "1100235678",
    istamaraExpiry: "2026-12-20",
    periodicInspectionExpiry: "2026-11-05",
    insuranceCompany: "ولاء",
    insurancePolicyNumber: "POL-10023567",
    insuranceExpiry: "2026-10-18",
    insuranceType: "شامل",
    odometerReading: 52000,
    oilChangeKmDistance: 7000,
    lastMaintenanceDate: "2026-05-15",
  },
  {
    id: 3,
    name: "Kia Sportage 2024",
    plate: "GHI 9012",
    make: "Kia",
    model: "Sportage",
    type: "SUV",
    color: "أسود",
    year: 2024,
    status: "rented",
    customer: "Layla Al-Harbi",
    returnTime: "Mon 11:00",
    speed: 112,
    location: "Tahlia St, Jeddah",
    mapX: 82,
    mapY: 22,
    dailyRate: 420,
    kmCap: 200,
    utilization: 71,
    registrationTypeCode: 1,
    operationCardNumber: "OPC-100236",
    operationCardExpiryDate: "2027-01-20",
    insuranceAmount: 100000,
    plateNumber: 9012,
    plateChar1: "ز",
    plateChar2: "ح",
    plateChar3: "ط",
    chassisNumber: "KNAPX81CDL9012345",
    fuelTypeCode: 1,
    extraKmCost: 2,
    fullFuelCost: 300,
    lateFeePerHour: 50,
    enduranceAmount: 2000,
    bodyType: "دفع رباعي",
    seats: 5,
    transmission: "Automatic",
    istamaraNumber: "1100239012",
    istamaraExpiry: "2027-04-02",
    periodicInspectionExpiry: "2027-02-11",
    insuranceCompany: "تشير",
    insurancePolicyNumber: "POL-10023901",
    insuranceExpiry: "2027-03-05",
    insuranceType: "شامل",
    odometerReading: 30000,
    oilChangeKmDistance: 10000,
    lastMaintenanceDate: "2026-07-20",
  },
  {
    id: 4,
    name: "Nissan Patrol 2024",
    plate: "JKL 3456",
    make: "Nissan",
    model: "Patrol",
    type: "Luxury",
    color: "فضي",
    year: 2024,
    status: "available",
    customer: undefined,
    returnTime: undefined,
    speed: null,
    location: undefined,
    mapX: 35,
    mapY: 18,
    dailyRate: 950,
    kmCap: 200,
    utilization: 62,
    registrationTypeCode: 3,
    operationCardNumber: "OPC-100237",
    operationCardExpiryDate: "2026-12-01",
    insuranceAmount: 200000,
    plateNumber: 3456,
    plateChar1: "ى",
    plateChar2: "ك",
    plateChar3: "ل",
    chassisNumber: "JN1TANY62U0034567",
    fuelTypeCode: 1,
    extraKmCost: 3,
    fullFuelCost: 450,
    lateFeePerHour: 120,
    enduranceAmount: 3000,
    bodyType: "دفع رباعي فاخر",
    seats: 7,
    transmission: "Automatic",
    istamaraNumber: "1100234356",
    istamaraExpiry: "2026-07-30",
    periodicInspectionExpiry: "2027-01-25",
    insuranceCompany: "بوبا العربية",
    insurancePolicyNumber: "POL-10023435",
    insuranceExpiry: "2026-12-15",
    insuranceType: "شامل",
    odometerReading: 10500,
    oilChangeKmDistance: 5000,
    lastMaintenanceDate: "2026-06-01",
  },
  {
    id: 5,
    name: "Mazda CX-5 2023",
    plate: "MNO 7890",
    make: "Mazda",
    model: "CX-5",
    type: "SUV",
    color: "أحمر",
    year: 2023,
    status: "rented",
    customer: "Reem Al-Dosari",
    returnTime: "Today 10:00",
    speed: 88,
    location: "King Abdulaziz Rd",
    mapX: 48,
    mapY: 30,
    dailyRate: 320,
    kmCap: 250,
    utilization: 88,
    registrationTypeCode: 1,
    operationCardNumber: "OPC-100238",
    operationCardExpiryDate: "2026-09-25",
    insuranceAmount: 90000,
    plateNumber: 7890,
    plateChar1: "م",
    plateChar2: "ن",
    plateChar3: "ه",
    chassisNumber: "JM3KFBCM0P0789012",
    fuelTypeCode: 1,
    extraKmCost: 2,
    fullFuelCost: 280,
    lateFeePerHour: 40,
    enduranceAmount: 2000,
    bodyType: "دفع رباعي",
    seats: 5,
    transmission: "Automatic",
    istamaraNumber: "1100237890",
    istamaraExpiry: "2026-11-18",
    periodicInspectionExpiry: "2026-12-02",
    insuranceCompany: "مدى للتأمين",
    insurancePolicyNumber: "POL-10023789",
    insuranceExpiry: "2026-09-30",
    insuranceType: "شامل",
    odometerReading: 52500,
    oilChangeKmDistance: 5000,
    lastMaintenanceDate: "2026-06-10",
  },
  {
    id: 6,
    name: "Hyundai Elantra 2024",
    plate: "PQR 1357",
    make: "Hyundai",
    model: "Elantra",
    type: "Economy",
    color: "أبيض",
    year: 2024,
    status: "maintenance",
    customer: undefined,
    returnTime: undefined,
    speed: null,
    location: undefined,
    mapX: 0,
    mapY: 0,
    dailyRate: 210,
    kmCap: "Unlimited",
    utilization: 45,
    registrationTypeCode: 1,
    operationCardNumber: "OPC-100239",
    operationCardExpiryDate: "2026-07-28",
    insuranceAmount: 50000,
    otherNotes: "In for scheduled maintenance.",
    plateNumber: 1357,
    plateChar1: "ص",
    plateChar2: "ق",
    plateChar3: "ر",
    chassisNumber: "KMHD35LE1RU135790",
    fuelTypeCode: 1,
    extraKmCost: 1,
    fullFuelCost: 170,
    lateFeePerHour: 25,
    enduranceAmount: 1500,
    bodyType: "سيدان",
    seats: 5,
    transmission: "Automatic",
    istamaraNumber: "1100231357",
    istamaraExpiry: "2026-09-05",
    periodicInspectionExpiry: "2026-07-10",
    insuranceCompany: "الاتحاد التجاري",
    insurancePolicyNumber: "POL-10023135",
    insuranceExpiry: "2026-08-22",
    insuranceType: "شامل",
    odometerReading: 65000,
    oilChangeKmDistance: 5000,
    lastMaintenanceDate: "2026-05-01",
  },
  {
    id: 7,
    name: "Toyota Land Cruiser 2024",
    plate: "STU 2468",
    make: "Toyota",
    model: "Land Cruiser",
    type: "Luxury",
    color: "أسود",
    year: 2024,
    status: "rented",
    customer: "Omar Al-Shehri",
    returnTime: "Sat 20:00",
    speed: 42,
    location: "Madinah Road",
    mapX: 18,
    mapY: 68,
    dailyRate: 1180,
    kmCap: 200,
    utilization: 56,
    registrationTypeCode: 3,
    operationCardNumber: "OPC-100240",
    operationCardExpiryDate: "2027-02-14",
    insuranceAmount: 300000,
    plateNumber: 2468,
    plateChar1: "س",
    plateChar2: "ت",
    plateChar3: "ع",
    chassisNumber: "JTMHV05J004246801",
    fuelTypeCode: 1,
    extraKmCost: 3,
    fullFuelCost: 480,
    lateFeePerHour: 150,
    enduranceAmount: 3000,
    bodyType: "دفع رباعي فاخر",
    seats: 7,
    transmission: "Automatic",
    istamaraNumber: "1100232468",
    istamaraExpiry: "2027-05-08",
    periodicInspectionExpiry: "2027-03-19",
    insuranceCompany: "ميدغلف",
    insurancePolicyNumber: "POL-10023246",
    insuranceExpiry: "2027-04-12",
    insuranceType: "شامل",
    odometerReading: 25000,
    oilChangeKmDistance: 10000,
    lastMaintenanceDate: "2026-07-05",
  },
  {
    id: 8,
    name: "Chevrolet Tahoe 2023",
    plate: "VWX 1098",
    make: "Chevrolet",
    model: "Tahoe",
    type: "SUV",
    color: "رمادي",
    year: 2023,
    status: "available",
    customer: undefined,
    returnTime: undefined,
    speed: null,
    location: undefined,
    mapX: 58,
    mapY: 78,
    dailyRate: 540,
    kmCap: 250,
    utilization: 74,
    registrationTypeCode: 1,
    operationCardNumber: "OPC-100241",
    operationCardExpiryDate: "2026-10-09",
    insuranceAmount: 120000,
    plateNumber: 1098,
    plateChar1: "ف",
    plateChar2: "و",
    plateChar3: "خ",
    chassisNumber: "1GNSKCKC5PR109876",
    fuelTypeCode: 1,
    extraKmCost: 2.5,
    fullFuelCost: 350,
    lateFeePerHour: 70,
    enduranceAmount: 2500,
    bodyType: "دفع رباعي",
    seats: 7,
    transmission: "Automatic",
    istamaraNumber: "1100241098",
    istamaraExpiry: "2026-12-27",
    periodicInspectionExpiry: "2026-11-11",
    insuranceCompany: "ساب تكافل",
    insurancePolicyNumber: "POL-10024109",
    insuranceExpiry: "2026-11-01",
    insuranceType: "شامل",
    odometerReading: 61800,
    oilChangeKmDistance: 5000,
    lastMaintenanceDate: "2026-05-20",
  },
  {
    id: 9,
    name: "MG ZS 2024",
    plate: "YZA 5544",
    make: "MG",
    model: "ZS",
    type: "Economy",
    color: "أبيض",
    year: 2024,
    status: "draft",
    customer: undefined,
    returnTime: undefined,
    speed: null,
    location: undefined,
    mapX: 0,
    mapY: 0,
    dailyRate: 180,
    kmCap: "Unlimited",
    utilization: 0,
    registrationTypeCode: 1,
    operationCardNumber: "OPC-100242",
    operationCardExpiryDate: "2027-01-30",
    insuranceAmount: 40000,
    plateNumber: 5544,
    plateChar1: "ى",
    plateChar2: "ظ",
    plateChar3: "ا",
    chassisNumber: "LSGGD545XPD055441",
    fuelTypeCode: 1,
    extraKmCost: 1,
    fullFuelCost: 150,
    lateFeePerHour: 25,
    enduranceAmount: 1000,
    bodyType: "هاتشباك",
    seats: 5,
    transmission: "Automatic",
    istamaraNumber: "1100245544",
    istamaraExpiry: "2027-06-19",
    periodicInspectionExpiry: "2027-05-02",
    insuranceCompany: "GIG",
    insurancePolicyNumber: "POL-10024554",
    insuranceExpiry: "2027-05-20",
    insuranceType: "ضد الغير",
    odometerReading: 6000,
    oilChangeKmDistance: 7000,
    lastMaintenanceDate: "2026-06-01",
  },
  {
    id: 10,
    name: "Honda Civic 2023",
    plate: "BCD 3311",
    make: "Honda",
    model: "Civic",
    type: "Sedan",
    color: "أزرق",
    year: 2023,
    status: "available",
    customer: undefined,
    returnTime: undefined,
    speed: null,
    location: undefined,
    mapX: 0,
    mapY: 0,
    dailyRate: 230,
    kmCap: 250,
    utilization: 66,
    registrationTypeCode: 1,
    operationCardNumber: "OPC-100243",
    operationCardExpiryDate: "2026-09-17",
    insuranceAmount: 70000,
    plateNumber: 3311,
    plateChar1: "ب",
    plateChar2: "ج",
    plateChar3: "د",
    chassisNumber: "2HGFC2F5XPH033112",
    fuelTypeCode: 1,
    extraKmCost: 1.5,
    fullFuelCost: 200,
    lateFeePerHour: 30,
    enduranceAmount: 1500,
    bodyType: "سيدان",
    seats: 5,
    transmission: "Automatic",
    istamaraNumber: "1100243311",
    istamaraExpiry: "2026-10-14",
    periodicInspectionExpiry: "2026-09-28",
    insuranceCompany: "Allianz",
    insurancePolicyNumber: "POL-10024331",
    insuranceExpiry: "2026-09-08",
    insuranceType: "شامل",
    odometerReading: 46000,
    oilChangeKmDistance: 5000,
    lastMaintenanceDate: "2026-06-01",
  },
];

// Marketplace listings of the fleet (seed data): which branch offers each vehicle and its latest condition. Edited per vehicle in the
// fleet screen's "Marketplace listing" panel. A vehicle in maintenance / inspection / inactive / draft is never offered, listed or not.
const B2C_SEED: Record<number, B2CListing> = {
  1: {
    published: true,
    officeKey: "falcon",
    driverDailyFee: 140,
    returnCities: [{ city: "jeddah", fee: 150 }, { city: "dammam", fee: 150 }],
    nameAr: "تويوتا كامري",
    services: ["gps", "childSeat", "delivery"],
    condition: {
      tires: "veryGood",
      glass: "excellent",
      fuel: 3,
      spareKey: true,
      smokeSmell: false,
    },
    damages: [
      {
        type: "small-scratch",
        x: 1296,
        y: 768,
        note: "خدش سطحي في الباب الأمامي الأيمن / Light scratch on the front right door",
      },
    ],
    conditionUpdated: "2026-07-02",
  },
  2: {
    published: true,
    officeKey: "falcon",
    driverDailyFee: 140,
    otherBranchFee: 75,
    returnCities: [{ city: "jeddah", fee: 120 }, { city: "dammam", fee: 140 }],
    nameAr: "هيونداي سوناتا",
    services: ["gps", "childSeat", "delivery"],
    condition: {
      tires: "good",
      glass: "good",
      fuel: 2,
      spareKey: true,
      smokeSmell: false,
    },
    damages: [],
    conditionUpdated: "2026-06-18",
  },
  3: {
    published: true,
    officeKey: "falcon",
    driverDailyFee: 140,
    nameAr: "كيا سبورتاج",
    services: ["gps", "unlimitedKm", "delivery"],
    condition: {
      tires: "excellent",
      glass: "veryGood",
      fuel: 3,
      spareKey: true,
      smokeSmell: false,
    },
    damages: [
      {
        type: "deep-scratch",
        x: 406,
        y: 508,
        note: "خدش عميق في الصندوق الخلفي / Deep scratch on the rear trunk",
      },
      {
        type: "small-scratch",
        x: 1700,
        y: 260,
        note: "خدش سطحي في الرفرف الأمامي الأيسر / Light scratch on the front left fender",
      },
    ],
    conditionUpdated: "2026-07-21",
  },
  4: {
    published: true,
    officeKey: "falcon",
    driverDailyFee: 140,
    returnCities: [{ city: "jeddah", fee: 150 }, { city: "dammam", fee: 150 }],
    nameAr: "نيسان باترول",
    services: ["gps", "childSeat", "unlimitedKm", "delivery"],
    condition: {
      tires: "excellent",
      glass: "excellent",
      fuel: 3,
      spareKey: true,
      smokeSmell: false,
    },
    damages: [],
    conditionUpdated: "2026-06-02",
  },
  5: {
    published: true,
    officeKey: "falcon",
    driverDailyFee: 140,
    otherBranchFee: 75,
    returnCities: [{ city: "jeddah", fee: 120 }, { city: "dammam", fee: 140 }],
    nameAr: "مازدا CX-5",
    services: ["gps", "delivery"],
    condition: {
      tires: "good",
      glass: "veryGood",
      fuel: 1,
      spareKey: false,
      smokeSmell: false,
    },
    damages: [
      {
        type: "bend-in-body",
        x: 191,
        y: 418,
        note: "انحناء بسيط في الصدام الخلفي / Slight dent in the rear bumper",
      },
    ],
    conditionUpdated: "2026-06-11",
  },
  6: {
    published: true,
    officeKey: "falcon",
    driverDailyFee: 140,
    nameAr: "هيونداي إلنترا",
    services: ["gps"],
    condition: {
      tires: "medium",
      glass: "good",
      fuel: 2,
      spareKey: true,
      smokeSmell: false,
    },
    damages: [],
    conditionUpdated: "2026-05-02",
  },
  7: {
    published: true,
    officeKey: "falcon",
    driverDailyFee: 140,
    returnCities: [{ city: "jeddah", fee: 150 }, { city: "dammam", fee: 150 }],
    nameAr: "تويوتا لاند كروزر",
    services: ["gps", "childSeat", "unlimitedKm", "delivery"],
    condition: {
      tires: "veryGood",
      glass: "excellent",
      fuel: 3,
      spareKey: true,
      smokeSmell: false,
    },
    damages: [],
    conditionUpdated: "2026-07-05",
  },
  8: {
    published: true,
    officeKey: "falcon",
    driverDailyFee: 140,
    otherBranchFee: 75,
    returnCities: [{ city: "jeddah", fee: 120 }, { city: "dammam", fee: 140 }],
    nameAr: "شيفروليه تاهو",
    services: ["gps", "childSeat", "delivery"],
    condition: {
      tires: "good",
      glass: "good",
      fuel: 2,
      spareKey: true,
      smokeSmell: true,
    },
    damages: [
      {
        type: "small-scratch",
        x: 960,
        y: 250,
        note: "خدش سطحي في الباب الخلفي الأيسر / Light scratch on the rear left door",
      },
    ],
    conditionUpdated: "2026-06-25",
  },
  10: {
    published: true,
    officeKey: "falcon",
    driverDailyFee: 140,
    nameAr: "هوندا سيفيك",
    services: ["gps", "delivery"],
    condition: {
      tires: "veryGood",
      glass: "good",
      fuel: 3,
      spareKey: true,
      smokeSmell: false,
    },
    damages: [],
    conditionUpdated: "2026-07-12",
  },
};
for (const c of CARS) {
  const l = B2C_SEED[c.id];
  if (l) c.b2c = l;
}

const MARKET_KEY = "mk-fleet-marketplace";
let marketLoaded = false;

/** Applies the marketplace listings this browser has saved on top of the seed data. Client-only and run once (after mount, so the
 *  first render still matches the server's). */
export function loadStoredMarketplace() {
  if (marketLoaded || typeof window === "undefined") return;
  marketLoaded = true;
  try {
    const raw = window.localStorage.getItem(MARKET_KEY);
    if (!raw) return;
    const saved = JSON.parse(raw) as Record<string, B2CListing | null>;
    for (const c of CARS) {
      if (String(c.id) in saved) c.b2c = saved[String(c.id)] ?? undefined;
    }
  } catch {
    /* unreadable: keep the seed */
  }
}

/** Saves a vehicle's marketplace listing: in memory for this session, and in this browser so it survives a reload. */
export function setCarMarketplace(
  carId: number,
  listing: B2CListing | undefined,
) {
  const car = CARS.find((c) => c.id === carId);
  if (!car) return;
  car.b2c = listing;
  try {
    const raw = window.localStorage.getItem(MARKET_KEY);
    const saved = raw
      ? (JSON.parse(raw) as Record<string, B2CListing | null>)
      : {};
    saved[String(carId)] = listing ?? null;
    window.localStorage.setItem(MARKET_KEY, JSON.stringify(saved));
  } catch {
    /* private mode: not persisted */
  }
  notifyDataChanged();
}

export const BOOKINGS: Booking[] = [
  {
    id: "MK-2419",
    customer: "Ahmed Al-Otaibi",
    customerInitials: "AO",
    phone: "+966 50 4192 ••",
    car: "Toyota Camry · 2024",
    plate: "ABC 1234",
    date: "Today",
    time: "14:00",
    dropoff: "Sun, 18:00",
    branch: "Riyadh — Olaya",
    type: "pickup",
    status: "active",
    kyc: "verified",
    amount: 1420,
    flagged: false,
    pickupPlace: "delivery",
    createdBy: "khalid.mansour",
  },
  {
    id: "MK-2420",
    customer: "Fahad Al-Qahtani",
    customerInitials: "FQ",
    phone: "+966 55 8821 ••",
    car: "Hyundai Sonata · 2023",
    plate: "DEF 5678",
    date: "Today",
    time: "09:30",
    dropoff: "Thu, 09:30",
    branch: "Riyadh — Olaya",
    type: "return",
    status: "late",
    kyc: "verified",
    amount: 980,
    flagged: false,
    createdBy: "salem.ghamdi",
  },
  {
    id: "MK-2421",
    customer: "Layla Al-Harbi",
    customerInitials: "LH",
    phone: "+966 53 9043 ••",
    car: "Kia Sportage · 2024",
    plate: "GHI 9012",
    date: "Tomorrow",
    time: "11:00",
    dropoff: "Mon, 11:00",
    branch: "Jeddah — Tahlia",
    type: "pickup",
    status: "pending",
    kyc: "pending",
    amount: 2100,
    flagged: true,
    returnPlace: "agent",
    createdBy: "yara.faraj",
  },
  {
    id: "MK-2422",
    customer: "Mohammed Al-Saadi",
    customerInitials: "MS",
    phone: "+966 56 1124 ••",
    car: "Nissan Patrol · 2024",
    plate: "JKL 3456",
    date: "Today",
    time: "16:30",
    dropoff: "Sat, 16:30",
    branch: "Riyadh — Olaya",
    type: "pickup",
    status: "pending",
    kyc: "verified",
    amount: 3800,
    flagged: false,
    pickupPlace: "delivery",
    returnPlace: "agent",
    createdBy: "khalid.mansour",
  },
  {
    id: "MK-2423",
    customer: "Reem Al-Dosari",
    customerInitials: "RD",
    phone: "+966 50 2298 ••",
    car: "Mazda CX-5 · 2023",
    plate: "MNO 7890",
    date: "Yesterday",
    time: "10:00",
    dropoff: "Today, 10:00",
    branch: "Riyadh — Olaya",
    type: "return",
    status: "active",
    kyc: "verified",
    amount: 640,
    flagged: false,
    createdBy: "salem.ghamdi",
  },
  {
    id: "MK-2424",
    customer: "Khalid Al-Mansour",
    customerInitials: "KM",
    phone: "+966 54 5571 ••",
    car: "Hyundai Elantra · 2024",
    plate: "PQR 1357",
    date: "Mon",
    time: "08:00",
    dropoff: "Wed, 18:00",
    branch: "Jeddah — Tahlia",
    type: "pickup",
    status: "completed",
    kyc: "verified",
    amount: 560,
    flagged: false,
    createdBy: "yara.faraj",
  },
  {
    id: "MK-2425",
    customer: "Saud Al-Ghamdi",
    customerInitials: "SG",
    phone: "+966 55 1182 ••",
    car: "Toyota Camry · 2024",
    plate: "ABC 1234",
    date: "Today",
    time: "12:00",
    dropoff: "Fri, 12:00",
    branch: "Riyadh — Olaya",
    type: "pickup",
    status: "pending",
    kyc: "pending",
    amount: 1800,
    flagged: false,
    createdBy: "khalid.mansour",
  },
  {
    id: "MK-2418",
    customer: "Omar Al-Shehri",
    customerInitials: "OS",
    phone: "+966 58 3321 ••",
    car: "Toyota Land Cruiser 2024",
    plate: "STU 2468",
    date: "Today",
    time: "08:00",
    dropoff: "Sat, 20:00",
    branch: "Riyadh — Olaya",
    type: "pickup",
    status: "active",
    kyc: "verified",
    amount: 4720,
    flagged: false,
    createdBy: "salem.ghamdi",
  },
  {
    id: "MK-2427",
    customer: "Khaled Al-Otaibi",
    customerInitials: "KO",
    phone: "+966 50 4417 ••",
    car: "Chevrolet Tahoe · 2023",
    plate: "VWX 1098",
    date: "Yesterday",
    time: "10:00",
    dropoff: "Fri, 14:00",
    branch: "Riyadh — Olaya",
    type: "return",
    status: "late",
    kyc: "verified",
    amount: 2160,
    flagged: false,
    createdBy: "salem.ghamdi",
  },
  {
    id: "MK-2428",
    customer: "Nasser Al-Harbi",
    customerInitials: "NH",
    phone: "+966 53 2290 ••",
    car: "Honda Civic · 2023",
    plate: "BCD 3311",
    date: "Yesterday",
    time: "09:00",
    dropoff: "Fri, 13:00",
    branch: "Riyadh — Olaya",
    type: "return",
    status: "late",
    kyc: "verified",
    amount: 690,
    flagged: false,
    createdBy: "salem.ghamdi",
  },
  {
    id: "MK-2429",
    customer: "Maha Al-Zahrani",
    customerInitials: "MZ",
    phone: "+966 56 7743 ••",
    car: "MG ZS · 2024",
    plate: "YZA 5544",
    date: "Yesterday",
    time: "11:00",
    dropoff: "Fri, 15:00",
    branch: "Riyadh — Olaya",
    type: "return",
    status: "late",
    kyc: "verified",
    amount: 540,
    flagged: false,
    createdBy: "yara.faraj",
  },
  {
    id: "MK-2430",
    customer: "Abdulaziz Al-Mutairi",
    customerInitials: "AM",
    phone: "+966 54 1186 ••",
    car: "Kia Sportage · 2024",
    plate: "GHI 9012",
    date: "Yesterday",
    time: "18:00",
    dropoff: "Today, 18:00",
    branch: "Riyadh — Olaya",
    type: "return",
    status: "active",
    kyc: "verified",
    amount: 840,
    flagged: false,
    createdBy: "salem.ghamdi",
  },
  {
    id: "MK-2431",
    customer: "Lama Al-Subaie",
    customerInitials: "LS",
    phone: "+966 55 3902 ••",
    car: "Toyota Camry · 2024",
    plate: "ABC 1234",
    date: "Today",
    time: "11:00",
    dropoff: "Tomorrow, 11:00",
    branch: "Riyadh — Olaya",
    type: "return",
    status: "active",
    kyc: "verified",
    amount: 720,
    flagged: false,
    createdBy: "yara.faraj",
  },
  {
    id: "MK-2432",
    customer: "Turki Al-Dawsari",
    customerInitials: "TD",
    phone: "+966 50 6618 ••",
    car: "Hyundai Sonata · 2023",
    plate: "DEF 5678",
    date: "Yesterday",
    time: "09:00",
    dropoff: "Today, 09:00",
    branch: "Riyadh — Olaya",
    type: "return",
    status: "active",
    kyc: "verified",
    amount: 560,
    flagged: false,
    createdBy: "khalid.mansour",
  },
  {
    id: "MK-2417",
    customer: "Nawaf Al-Rashid",
    customerInitials: "NR",
    phone: "+966 50 7734 ••",
    car: "MG ZS 2024",
    plate: "YZA 5544",
    date: "Yesterday",
    time: "17:00",
    dropoff: "Sun, 17:00",
    branch: "Riyadh — Olaya",
    type: "pickup",
    status: "cancelled",
    kyc: "verified",
    amount: 540,
    flagged: false,
    createdBy: "khalid.mansour",
    cancelReason: "Customer requested cancellation",
  },
];

export const KYC_ENTRIES: KycEntry[] = [
  {
    id: 1,
    name: "Layla Al-Harbi",
    phone: "+966 53 9043 ••",
    since: "8 min ago",
    booking: "MK-2421",
    status: "pending",
    sla: false,
    docs: ["Saudi National ID", "Driving License"],
    initials: "LH",
  },
  {
    id: 2,
    name: "Saud Al-Ghamdi",
    phone: "+966 55 1182 ••",
    since: "42 min ago",
    booking: "MK-2425",
    status: "pending",
    sla: false,
    docs: ["Saudi National ID", "Driving License"],
    initials: "SG",
    avatarGradient: "linear-gradient(135deg,#4171E2,#7F43DD)",
  },
  {
    id: 3,
    name: "Hassan Al-Zahrani",
    phone: "+966 56 7723 ••",
    since: "2h 14m ago",
    booking: "MK-2426",
    status: "pending",
    sla: true,
    docs: ["Saudi National ID", "Driving License"],
    initials: "HZ",
  },
  {
    id: 4,
    name: "Aisha Al-Rashid",
    phone: "+966 50 3398 ••",
    since: "3h 02m ago",
    booking: "MK-2427",
    status: "pending",
    sla: true,
    docs: ["Iqama", "Driving License"],
    initials: "AR",
    avatarGradient: "linear-gradient(135deg,#ec4899,#7c3aed)",
  },
  {
    id: 5,
    name: "Nora Al-Shammari",
    phone: "+966 54 6612 ••",
    since: "Yesterday",
    booking: "MK-2415",
    status: "verified",
    sla: false,
    docs: ["Saudi National ID"],
    initials: "NS",
    avatarGradient: "linear-gradient(135deg,#059669,#065f46)",
  },
  {
    id: 6,
    name: "Tariq Al-Mutairi",
    phone: "+966 58 9901 ••",
    since: "2 days ago",
    booking: "MK-2412",
    status: "rejected",
    sla: false,
    docs: ["Passport"],
    initials: "TM",
  },
];

// Late-return fee (business rule): a 1-hour grace period, then whole hours are billed at daily rate ÷ 8 per hour, and 4 hours or more
// is one full extra day. Beyond 24h every full day is billed at the daily rate and the remainder follows the same rule.
export const LATE_GRACE_MINUTES = 60;
export const LATE_FULL_DAY_HOURS = 4;

export interface LateFee {
  fee: number; // SAR
  hourlyRate: number; // daily rate ÷ 8
  billedHours: number; // whole hours billed at the hourly rate (remainder after full days)
  fullDays: number; // full extra days billed at the daily rate
  withinGrace: boolean;
}

export function calcLateFee(dailyRate: number, lateMinutes: number): LateFee {
  const hourlyRate = dailyRate / 8;
  if (lateMinutes <= LATE_GRACE_MINUTES)
    return {
      fee: 0,
      hourlyRate,
      billedHours: 0,
      fullDays: 0,
      withinGrace: true,
    };
  const days = Math.floor(lateMinutes / 1440);
  const rem = lateMinutes - days * 1440;
  const hours = rem <= LATE_GRACE_MINUTES ? 0 : Math.floor(rem / 60);
  const capped = hours >= LATE_FULL_DAY_HOURS;
  const fullDays = days + (capped ? 1 : 0);
  const billedHours = capped ? 0 : hours;
  return {
    fee: Math.round(fullDays * dailyRate + billedHours * hourlyRate),
    hourlyRate,
    billedHours,
    fullDays,
    withinGrace: false,
  };
}

/** "2h 14m" / "42m" → minutes (the format the late-returns data uses). */
export function parseLateBy(text: string): number {
  const h = /(\d+)\s*h/.exec(text)?.[1];
  const m = /(\d+)\s*m/.exec(text)?.[1];
  return (h ? Number(h) * 60 : 0) + (m ? Number(m) : 0);
}

/** Active returns whose return time has just passed but are still inside the 1h grace period (no fee yet): contract → minutes past due. */
export const GRACE_RETURNS: Record<string, number> = { "MK-2432": 35 };

export const LATE_RETURNS: LateReturn[] = [
  {
    ref: "MK-2420",
    customer: "Fahad Al-Qahtani",
    car: "Hyundai Sonata",
    due: "Thu 09:30",
    returned: "—",
    lateBy: "2h 14m",
    calc: "35 × 2 = 70",
    penalty: 70,
    status: "active",
  },
  {
    ref: "MK-2427",
    customer: "Khaled Al-Otaibi",
    car: "Chevrolet Tahoe",
    due: "Fri 14:00",
    returned: "—",
    lateBy: "3h 20m",
    calc: "67.5 × 3 = 203",
    penalty: 203,
    status: "active",
  },
  {
    ref: "MK-2428",
    customer: "Nasser Al-Harbi",
    car: "Honda Civic",
    due: "Fri 13:00",
    returned: "—",
    lateBy: "2h 40m",
    calc: "28.75 × 2 = 58",
    penalty: 58,
    status: "active",
  },
  {
    ref: "MK-2429",
    customer: "Maha Al-Zahrani",
    car: "MG ZS",
    due: "Fri 15:00",
    returned: "—",
    lateBy: "1h 25m",
    calc: "22.5 × 1 = 23",
    penalty: 23,
    status: "active",
  },
  {
    ref: "MK-2418",
    customer: "Omar Al-Shehri",
    car: "Toyota Land Cruiser",
    due: "Fri 12:00",
    returned: "—",
    lateBy: "5h 02m",
    calc: "Full extra day",
    penalty: 1180,
    status: "active",
  },
  {
    ref: "MK-2401",
    customer: "Saleh Al-Bukhari",
    car: "Kia Sportage",
    due: "Apr 28 18:00",
    returned: "Apr 28 21:30",
    lateBy: "3h 30m",
    calc: "35 × 3 = 105",
    penalty: 105,
    status: "disputed",
  },
  {
    ref: "MK-2398",
    customer: "Yousef Al-Anezi",
    car: "Toyota Camry",
    due: "Apr 25 09:00",
    returned: "Apr 25 10:42",
    lateBy: "42m",
    calc: "Within grace period",
    penalty: 0,
    status: "resolved",
  },
];

export const TRAFFIC_VIOLATIONS: TrafficViolation[] = [
  {
    id: "VIO-1042",
    plate: "ABC 1234",
    car: "Toyota Camry · 2024",
    type: "Speeding · 20-30 km/h over",
    violationDate: "Mar 04, 2026",
    reportedDate: "Aug 06, 2026",
    amount: 300,
    contractRef: "MK-2419",
    customer: "Ahmed Al-Otaibi",
    contractClosed: true,
    status: "matched",
  },
  {
    id: "VIO-1041",
    plate: "DEF 5678",
    car: "Hyundai Sonata · 2023",
    type: "Red light violation",
    violationDate: "Feb 18, 2026",
    reportedDate: "Jul 22, 2026",
    amount: 500,
    contractRef: "MK-2420",
    customer: "Fahad Al-Qahtani",
    contractClosed: true,
    status: "billed",
  },
  {
    id: "VIO-1040",
    plate: "STU 2468",
    car: "Toyota Land Cruiser · 2024",
    type: "Parking violation",
    violationDate: "Jan 09, 2026",
    reportedDate: "Jun 30, 2026",
    amount: 150,
    contractRef: undefined,
    customer: undefined,
    contractClosed: undefined,
    status: "unresolved",
  },
  {
    id: "VIO-1039",
    plate: "MNO 7890",
    car: "Mazda CX-5 · 2023",
    type: "Speeding · 10-20 km/h over",
    violationDate: "Dec 22, 2025",
    reportedDate: "Jun 02, 2026",
    amount: 200,
    contractRef: "MK-2423",
    customer: "Reem Al-Dosari",
    contractClosed: true,
    status: "unrecoverable",
  },
  {
    id: "VIO-1038",
    plate: "PQR 1357",
    car: "Hyundai Elantra · 2024",
    type: "No seatbelt",
    violationDate: "Jul 28, 2026",
    reportedDate: "Aug 03, 2026",
    amount: 150,
    contractRef: "MK-2424",
    customer: "Khalid Al-Mansour",
    contractClosed: true,
    status: "matched",
  },
];

export const BLACKLIST: BlacklistEntry[] = [
  {
    id: "1098••2244",
    idType: "Iqama",
    office: "Al-Jazirah Rentals · Jeddah",
    reason: "Damage left undisclosed",
    date: "Mar 14, 2026",
    verified: true,
  },
  {
    id: "1077••5512",
    idType: "Saudi ID",
    office: "Najm Auto Lease · Riyadh",
    reason: "Multiple late returns (>72h)",
    date: "Feb 02, 2026",
    verified: true,
  },
  {
    id: "PA••8893",
    idType: "Passport",
    office: "Maarkbh Network · Jeddah",
    reason: "Disputed payment chargeback",
    date: "Jan 21, 2026",
    verified: false,
  },
  {
    id: "1099••3312",
    idType: "Saudi ID",
    office: "Gulf Rent · Dammam",
    reason: "Vehicle theft — under review",
    date: "Dec 10, 2025",
    verified: true,
  },
  {
    id: "IM••6671",
    idType: "Iqama",
    office: "Maarkbh Network · Riyadh",
    reason: "No-show · repeated 3×",
    date: "Nov 28, 2025",
    verified: true,
  },
];

export const REFUNDS: Refund[] = [
  {
    ref: "MK-2412",
    customer: "Nawaf Al-Rashid",
    reason: "Customer cancelled",
    window: "36h before · 100%",
    original: 680,
    refundAmount: 680,
    status: "pending",
  },
  {
    ref: "MK-2411",
    customer: "Sara Al-Mutairi",
    reason: "Customer cancelled",
    window: "6h before · 50%",
    original: 420,
    refundAmount: 210,
    status: "pending",
  },
  {
    ref: "MK-2407",
    customer: "Bandar Al-Saad",
    reason: "Office cancelled (maint.)",
    window: "Full refund · ops",
    original: 950,
    refundAmount: 950,
    status: "pending",
  },
  {
    ref: "MK-2402",
    customer: "Nora Al-Dosari",
    reason: "Customer cancelled",
    window: "3h before · 50%",
    original: 560,
    refundAmount: 280,
    status: "refunded",
  },
  {
    ref: "MK-2395",
    customer: "Faisal Al-Harbi",
    reason: "Office cancelled (fleet)",
    window: "Full refund · ops",
    original: 1260,
    refundAmount: 1260,
    status: "refunded",
  },
];

export const STAFF: StaffMember[] = [
  {
    name: "Abdullah Al-Otaibi",
    username: "abdullah.otaibi",
    password: "Maarkbh@123",
    email: "abdullah.otaibi@maarkbh.sa",
    phone: "+966 50 123 4567",
    idType: "Saudi ID",
    idNumber: "1028558326",
    role: "Owner",
    branch: "All branches",
    lastActive: "Just now",
    permissions: "Full access",
    status: "active",
  },
  {
    name: "Mariam Al-Sulaiman",
    username: "mariam.sulaiman",
    password: "Maarkbh@123",
    email: "mariam.sulaiman@maarkbh.sa",
    phone: "+966 55 234 5678",
    idType: "Saudi ID",
    idNumber: "1035572291",
    role: "Manager",
    branch: "Riyadh — Olaya",
    lastActive: "3 min ago",
    permissions: "Branch operations",
    status: "active",
  },
  {
    name: "Khalid Al-Mansour",
    username: "khalid.mansour",
    password: "Maarkbh@123",
    email: "khalid.mansour@maarkbh.sa",
    phone: "+966 54 345 6789",
    idType: "Saudi ID",
    idNumber: "1092214477",
    role: "Front Desk",
    branch: "Riyadh — Olaya",
    lastActive: "Active now",
    permissions: "Bookings · KYC · Returns",
    status: "active",
  },
  {
    name: "Salem Al-Ghamdi",
    username: "salem.ghamdi",
    password: "Maarkbh@123",
    email: "salem.ghamdi@maarkbh.sa",
    phone: "+966 56 456 7890",
    idType: "Saudi ID",
    idNumber: "1077563345",
    role: "Front Desk",
    branch: "Riyadh — Olaya",
    lastActive: "23 min ago",
    permissions: "Bookings · KYC · Returns",
    status: "active",
  },
  {
    name: "Hessa Al-Shammari",
    username: "hessa.shammari",
    password: "Maarkbh@123",
    email: "hessa.shammari@maarkbh.sa",
    phone: "+966 50 567 8901",
    idType: "Saudi ID",
    idNumber: "1044789213",
    role: "Front Desk",
    branch: "All branches",
    lastActive: "Yesterday",
    permissions: "Contracts · Customers",
    status: "active",
  },
  {
    name: "Omar Al-Harbi",
    username: "omar.harbi",
    password: "Maarkbh@123",
    email: "omar.harbi@maarkbh.sa",
    phone: "+966 50 789 0123",
    idType: "Saudi ID",
    idNumber: "1058821407",
    role: "Operator",
    branch: "Riyadh — Olaya",
    lastActive: "Active now",
    permissions: "Handover tasks",
    status: "active",
  },
  {
    name: "Yara Al-Faraj",
    username: "yara.faraj",
    password: "Maarkbh@123",
    email: "yara.faraj@maarkbh.sa",
    phone: "+966 55 678 9012",
    idType: "Saudi ID",
    idNumber: "1066345120",
    role: "Front Desk",
    branch: "Jeddah — Tahlia",
    lastActive: "3 weeks ago",
    permissions: "Bookings · KYC · Returns",
    status: "inactive",
  },
];

export const BRANCHES: Branch[] = [
  {
    id: "BR-01",
    name: "Riyadh — Olaya",
    nameAr: "الرياض — العليا",
    city: "Riyadh",
    cityAr: "الرياض",
    address: "Olaya District, Riyadh 12213",
    addressAr: "حي العليا، الرياض 12213",
    phone: "+966 55 000 1234",
    tajeerBranchId: "10045",
    hoursFrom: "08:00",
    hoursTo: "22:00",
    vehicleCount: 7,
    staffCount: 4,
    active: true,
  },
  {
    id: "BR-02",
    name: "Jeddah — Tahlia",
    nameAr: "جدة — التحلية",
    city: "Jeddah",
    cityAr: "جدة",
    address: "Tahlia Street, Jeddah 23434",
    addressAr: "شارع التحلية، جدة 23434",
    phone: "+966 55 000 5678",
    tajeerBranchId: "10046",
    hoursFrom: "09:00",
    hoursTo: "21:00",
    vehicleCount: 3,
    staffCount: 2,
    active: true,
  },
];

// ── Tajeer "Get All Branches" — mock response for the office's registered
// branches (keyed off its CR number). Two overlap with BRANCHES above (same
// tajeerBranchId) to exercise the "already added" state; one is new.
export type TajeerBranchRecord = Pick<
  Branch,
  | "tajeerBranchId"
  | "name"
  | "nameAr"
  | "city"
  | "cityAr"
  | "address"
  | "addressAr"
  | "phone"
  | "hoursFrom"
  | "hoursTo"
>;

export const TAJEER_BRANCHES: TajeerBranchRecord[] = [
  {
    tajeerBranchId: "10045",
    name: "Riyadh — Olaya",
    nameAr: "الرياض — العليا",
    city: "Riyadh",
    cityAr: "الرياض",
    address: "Olaya District, Riyadh 12213",
    addressAr: "حي العليا، الرياض 12213",
    phone: "+966 55 000 1234",
    hoursFrom: "08:00",
    hoursTo: "22:00",
  },
  {
    tajeerBranchId: "10046",
    name: "Jeddah — Tahlia",
    nameAr: "جدة — التحلية",
    city: "Jeddah",
    cityAr: "جدة",
    address: "Tahlia Street, Jeddah 23434",
    addressAr: "شارع التحلية، جدة 23434",
    phone: "+966 55 000 5678",
    hoursFrom: "09:00",
    hoursTo: "21:00",
  },
  {
    tajeerBranchId: "10047",
    name: "Dammam — Al-Faisaliyah",
    nameAr: "الدمام — الفيصلية",
    city: "Dammam",
    cityAr: "الدمام",
    address: "Al-Faisaliyah District, Dammam 32241",
    addressAr: "حي الفيصلية، الدمام 32241",
    phone: "+966 55 000 9012",
    hoursFrom: "08:00",
    hoursTo: "22:00",
  },
];

// ── Office Policies ─────────────────────────────────────────────
// Distinct from Tajeer's mandatory rent policy (TajeerRentPolicy, managed in
// Pricing settings and sent to Tajeer as rentPolicyId). Office policies are
// informational/operational terms the office itself defines (fuel, smoking,
// pets, cleanliness, geographic use, extra driver, return & late...), shown
// to the employee/customer and snapshotted onto the contract at issuance —
// editing a policy later never changes what already-issued contracts show.
export type OfficePolicyStatus = "draft" | "active" | "inactive";

export type OfficePolicyKind =
  | "fuel"
  | "smoking"
  | "pets"
  | "cleanliness"
  | "geo_use"
  | "extra_driver"
  | "return_late"
  | "custom";

export const OFFICE_POLICY_KIND_LABEL: Record<
  OfficePolicyKind,
  { en: string; ar: string }
> = {
  fuel: { en: "Fuel policy", ar: "سياسة الوقود" },
  smoking: { en: "Smoking policy", ar: "سياسة التدخين داخل المركبة" },
  pets: { en: "Pets policy", ar: "سياسة الحيوانات الأليفة" },
  cleanliness: { en: "Cleanliness policy", ar: "سياسة النظافة" },
  geo_use: {
    en: "Geographic use policy",
    ar: "سياسة الاستخدام الجغرافي للمركبة",
  },
  extra_driver: { en: "Extra driver policy", ar: "سياسة السائق الإضافي" },
  return_late: { en: "Return & late policy", ar: "سياسة الإرجاع والتأخير" },
  custom: { en: "Custom", ar: "أخرى" },
};

export interface OfficePolicy {
  id: number;
  kind: OfficePolicyKind;
  nameEn: string;
  nameAr: string;
  textEn: string;
  textAr: string;
  /** "all" branches, or a list of specific Tajeer branch ids (TajeerBranch.id) this policy applies to. */
  scope: "all" | number[];
  status: OfficePolicyStatus;
  effectiveFrom?: string; // yyyy-mm-dd — optional, "as needed"
  effectiveTo?: string; // yyyy-mm-dd — optional
  order: number;
  updatedAt: string; // yyyy-mm-dd
}

export const OFFICE_POLICIES: OfficePolicy[] = [
  {
    id: 1,
    kind: "fuel",
    nameEn: "Fuel policy",
    nameAr: "سياسة الوقود",
    textEn:
      "The vehicle must be returned with the same fuel level as at pickup. A refueling fee applies for any shortfall.",
    textAr:
      "يجب إعادة المركبة بنفس مستوى الوقود عند الاستلام. تُطبَّق رسوم تعبئة عن أي نقص.",
    scope: "all",
    status: "active",
    order: 1,
    updatedAt: "2026-06-01",
  },
  {
    id: 2,
    kind: "smoking",
    nameEn: "No smoking policy",
    nameAr: "سياسة التدخين داخل المركبة",
    textEn:
      "Smoking inside the vehicle is prohibited. A cleaning fee of 200 SAR applies if violated.",
    textAr:
      "يُمنع التدخين داخل المركبة. تُطبَّق رسوم تنظيف قدرها 200 ريال في حال المخالفة.",
    scope: "all",
    status: "active",
    order: 2,
    updatedAt: "2026-06-01",
  },
  {
    id: 3,
    kind: "return_late",
    nameEn: "Return & late policy",
    nameAr: "سياسة الإرجاع والتأخير",
    textEn:
      "A grace period applies after the agreed return time; late hours beyond it are billed per the office's late fee schedule.",
    textAr:
      "تُمنح مهلة سماح بعد موعد الإرجاع المتفق عليه؛ يُحتسب أي تأخير بعدها وفق جدول غرامات المكتب.",
    scope: "all",
    status: "active",
    order: 3,
    updatedAt: "2026-06-01",
  },
  {
    id: 4,
    kind: "cleanliness",
    nameEn: "Cleanliness policy",
    nameAr: "سياسة النظافة",
    textEn:
      "The vehicle must be returned in a reasonably clean condition. Excessive cleaning needs may incur an additional fee.",
    textAr:
      "يجب إعادة المركبة بحالة نظافة مقبولة. قد تُطبَّق رسوم إضافية عند الحاجة لتنظيف مكثف.",
    scope: "all",
    status: "active",
    order: 4,
    updatedAt: "2026-06-01",
  },
  {
    id: 5,
    kind: "pets",
    nameEn: "Pets policy",
    nameAr: "سياسة الحيوانات الأليفة",
    textEn:
      "Pets are allowed only with prior approval from the branch. A cleaning fee may apply.",
    textAr:
      "يُسمح باصطحاب الحيوانات الأليفة بموافقة مسبقة من الفرع فقط، وقد تُطبَّق رسوم تنظيف.",
    scope: "all",
    status: "draft",
    order: 5,
    updatedAt: "2026-06-01",
  },
  {
    id: 6,
    kind: "geo_use",
    nameEn: "Geographic use policy",
    nameAr: "سياسة الاستخدام الجغرافي للمركبة",
    textEn:
      "The vehicle may not be driven outside the Kingdom of Saudi Arabia without prior written authorization from the office.",
    textAr:
      "لا يجوز استخدام المركبة خارج حدود المملكة العربية السعودية دون تفويض كتابي مسبق من المكتب.",
    scope: [1],
    status: "active",
    order: 6,
    updatedAt: "2026-06-01",
  },
  {
    id: 7,
    kind: "extra_driver",
    nameEn: "Extra driver policy",
    nameAr: "سياسة السائق الإضافي",
    textEn:
      "Any driver not listed on the contract is prohibited from operating the vehicle. Adding an extra driver requires their ID and a valid license at handover.",
    textAr:
      "يُمنع قيادة المركبة من قِبل أي سائق غير مدرج بالعقد. يتطلب إضافة سائق إضافي هويته ورخصة قيادة سارية عند الاستلام.",
    scope: "all",
    status: "inactive",
    order: 7,
    updatedAt: "2026-05-15",
  },
];

/** Applicable, currently-active office policies for a given Tajeer branch id, ordered for display. */
// Master switch for the whole "Office policy" service (Pricing → Policies). When
// off (the default), no office policy is attached to new contracts regardless of each policy's own status.
export const officePolicyService = { enabled: false };

export function getApplicableOfficePolicies(
  policies: OfficePolicy[],
  branchId?: number,
  atDate: Date = new Date(),
): OfficePolicy[] {
  if (!officePolicyService.enabled) return [];
  return policies
    .filter((p) => p.status === "active")
    .filter(
      (p) =>
        p.scope === "all" || (branchId != null && p.scope.includes(branchId)),
    )
    .filter((p) => {
      if (p.effectiveFrom && new Date(p.effectiveFrom) > atDate) return false;
      if (p.effectiveTo && new Date(p.effectiveTo) < atDate) return false;
      return true;
    })
    .sort((a, b) => a.order - b.order);
}

export const REVENUE_WEEK: RevenueDay[] = [
  { day: "Mon", value: 18000 },
  { day: "Tue", value: 22000 },
  { day: "Wed", value: 19000 },
  { day: "Thu", value: 28000 },
  { day: "Fri", value: 25000 },
  { day: "Sat", value: 31000 },
  { day: "Sun", value: 33000 },
];

// Dashboard revenue card — one series per reporting period (labels are short English; the Arabic ones live next to the card).
export type RevenuePeriod = "weekly" | "monthly" | "quarterly" | "yearly";
export const REVENUE_PERIODS: Record<
  RevenuePeriod,
  { total: string; growth: string; points: { label: string; value: number }[] }
> = {
  weekly: {
    total: "32,940",
    growth: "+12.4%",
    points: REVENUE_WEEK.map((d) => ({ label: d.day, value: d.value })),
  },
  monthly: {
    total: "141,200",
    growth: "+9.8%",
    points: [
      { label: "W1", value: 28400 },
      { label: "W2", value: 31200 },
      { label: "W3", value: 29800 },
      { label: "W4", value: 34600 },
      { label: "W5", value: 17200 },
    ],
  },
  quarterly: {
    total: "428,600",
    growth: "+14.2%",
    points: [
      { label: "Jan", value: 124500 },
      { label: "Feb", value: 138700 },
      { label: "Mar", value: 165400 },
    ],
  },
  yearly: {
    total: "1,684,300",
    growth: "+21.6%",
    points: [
      { label: "Jan", value: 112000 },
      { label: "Feb", value: 118400 },
      { label: "Mar", value: 131000 },
      { label: "Apr", value: 126500 },
      { label: "May", value: 139800 },
      { label: "Jun", value: 148200 },
      { label: "Jul", value: 152700 },
      { label: "Aug", value: 144300 },
      { label: "Sep", value: 151600 },
      { label: "Oct", value: 160900 },
      { label: "Nov", value: 173400 },
      { label: "Dec", value: 125500 },
    ],
  },
};

export const REVENUE_28D: number[] = [
  18, 22, 19, 28, 25, 31, 33, 29, 32, 38, 30, 35, 42, 40, 28, 33, 36, 44, 40,
  38, 29, 42, 48, 52, 46, 50, 38, 44,
];

export const REVENUE_BY_CATEGORY = [
  {
    name: "Luxury",
    value: 62400,
    pct: 44,
    color: "var(--color-mk-violet-500)",
  },
  { name: "SUV", value: 38200, pct: 27, color: "var(--color-mk-blue-500)" },
  { name: "Sedan", value: 28800, pct: 20, color: "var(--color-mk-mint-600)" },
  { name: "Economy", value: 13440, pct: 9, color: "var(--color-mk-warning)" },
];

export const KPIS = {
  available: {
    value: "14",
    delta: "+8%",
    label: "Available Cars",
    icon: "Car",
    color: "default" as const,
  },
  rented: {
    value: "6",
    delta: "+12%",
    label: "Active Rentals",
    icon: "KeyRound",
    color: "violet" as const,
  },
  late: {
    value: "2",
    delta: "-15%",
    label: "Late Returns",
    icon: "ClockAlert",
    color: "alert" as const,
  },
  todayRevenue: {
    value: "4,820",
    delta: "+18%",
    label: "Today's Revenue",
    icon: "Banknote",
    color: "mint" as const,
  },
  utilization: {
    value: "68%",
    delta: "-3%",
    label: "Fleet Utilization",
    icon: "Gauge",
    color: "warn" as const,
  },
};

// ── Status labels ──────────────────────────────────────────────
export const CAR_STATUS_LABEL: Record<CarStatus, string> = {
  available: "Available",
  rented: "Rented",
  overdue: "Overdue",
  maintenance: "Maintenance",
  reserved: "Reserved",
  inactive: "Out of service",
  draft: "Draft",
  inspection: "Needs inspection",
};

export const CAR_STATUS_LABEL_AR: Record<CarStatus, string> = {
  available: "متاحة",
  rented: "مؤجرة",
  overdue: "متأخرة",
  maintenance: "صيانة",
  reserved: "محجوزة",
  inactive: "خارج الخدمة",
  draft: "مسودة",
  inspection: "تحتاج فحص",
};

export const BOOKING_STATUS_LABEL: Record<BookingStatus, string> = {
  confirmed: "Confirmed",
  pending: "Pending",
  late: "Late",
  "on-time": "On Time",
  active: "Active",
  completed: "Completed",
  cancelled: "Cancelled",
};

export const CAR_IMAGES: Record<string, string[]> = {
  Camry: [
    "/assets/cars/camry_1.png",
    "/assets/cars/camry_1.png#flipped",
    "/assets/cars/camry_2.png",
    "/assets/cars/camry_2.png#flipped",
  ],
  Sonata: [
    "/assets/cars/sonata_1.png",
    "/assets/cars/sonata_1.png#flipped",
    "/assets/cars/sonata_2.png",
    "/assets/cars/sonata_2.png#flipped",
  ],
  Elantra: [
    "/assets/cars/elantra_1.png",
    "/assets/cars/elantra_1.png#flipped",
    "/assets/cars/elantra_2.png",
    "/assets/cars/elantra_2.png#flipped",
  ],
  Civic: [
    "/assets/cars/sedan_front.png",
    "/assets/cars/sedan_right.png",
    "/assets/cars/sedan_left.png",
    "/assets/cars/sedan_back.png",
  ],
  Sportage: [
    "/assets/cars/sportage_1.png",
    "/assets/cars/sportage_1.png#flipped",
    "/assets/cars/sportage_2.png",
    "/assets/cars/sportage_2.png#flipped",
  ],
  Patrol: [
    "/assets/cars/patrol_1.png",
    "/assets/cars/patrol_1.png#flipped",
    "/assets/cars/patrol_2.png",
    "/assets/cars/patrol_2.png#flipped",
  ],
  "CX-5": [
    "/assets/cars/cx5_1.png",
    "/assets/cars/cx5_1.png#flipped",
    "/assets/cars/cx5_2.png",
    "/assets/cars/cx5_2.png#flipped",
  ],
  "Land Cruiser": [
    "/assets/cars/suv_front.png",
    "/assets/cars/suv_right.png",
    "/assets/cars/suv_left.png",
    "/assets/cars/suv_back.png",
  ],
  Tahoe: [
    "/assets/cars/suv_front.png#flipped",
    "/assets/cars/suv_right.png#flipped",
    "/assets/cars/suv_left.png#flipped",
    "/assets/cars/suv_back.png#flipped",
  ],
  ZS: [
    "/assets/cars/sportage_1.png#flipped",
    "/assets/cars/sportage_1.png",
    "/assets/cars/sportage_2.png#flipped",
    "/assets/cars/sportage_2.png",
  ],
};

// Fleet-screen display image per model: the same background-free cut-out the
// B2C car cards use (public/assets/cars/*_cutout.webp), so a car looks
// identical to the customer and to the office. CAR_IMAGES (4 studio angles)
// stays for inspection photos on pickup/return. Models with no cut-out of
// their own borrow the closest body style (same stand-in CAR_IMAGES uses).
const CUTOUT: Record<string, string> = {
  Camry: "camry",
  Sonata: "sonata",
  Elantra: "elantra",
  Sportage: "sportage",
  Patrol: "patrol",
  "CX-5": "cx5",
  Civic: "camry",
  "Land Cruiser": "patrol",
  Tahoe: "patrol",
  ZS: "sportage",
};
export const CAR_CUTOUTS: Record<string, string[]> = Object.fromEntries(
  Object.entries(CUTOUT).map(([model, file]) => [
    model,
    [`/assets/cars/${file}_cutout.webp`],
  ]),
);

// Demo photos laid out for the vehicle file's photo slots (PhotoManager's
// ANGLES in employee/cars): front, rear, driver side, passenger side, top
// view, interior, odometer & fuel, first-aid + triangle + extinguisher (one
// photo), spare tire + tools (one photo). Each model has its own front
// three-quarter shot and interior; the rear and the two sides borrow the
// sedan set (any vehicle will do for a demo). The odometer, safety-kit and
// spare-tire slots use drawn illustrations. Only the top view stays empty,
// waiting for an upload.
const SIDES = {
  rear: "/assets/cars/sedan_back.png",
  driver: "/assets/cars/sedan_left.png",
  passenger: "/assets/cars/sedan_right.png",
};
// Illustrations for the three equipment slots (drawn for the demo, not photos of a real vehicle).
const EQUIPMENT = {
  odometer: "/assets/cars/slot-odometer.svg",
  safety: "/assets/cars/slot-safety-kit.svg",
  spare: "/assets/cars/slot-spare-tire.svg",
};
const slots = (front: string, interior: string, sides = SIDES): string[] => [
  front,
  sides.rear,
  sides.driver,
  sides.passenger,
  "",
  interior,
  EQUIPMENT.odometer,
  EQUIPMENT.safety,
  EQUIPMENT.spare,
];
export const CAR_PHOTO_SLOTS: Record<string, string[]> = {
  Camry: slots("/assets/cars/camry_1.png", "/assets/cars/camry_2.png"),
  Sonata: slots("/assets/cars/sonata_1.png", "/assets/cars/sonata_2.png"),
  Elantra: slots("/assets/cars/elantra_1.png", "/assets/cars/elantra_2.png"),
  Civic: slots("/assets/cars/sedan_front.png", "/assets/cars/camry_2.png"),
  Sportage: slots("/assets/cars/sportage_1.png", "/assets/cars/sportage_2.png"),
  Patrol: slots("/assets/cars/patrol_1.png", "/assets/cars/patrol_2.png"),
  "CX-5": slots("/assets/cars/cx5_1.png", "/assets/cars/cx5_2.png"),
  "Land Cruiser": slots(
    "/assets/cars/suv_right.png",
    "/assets/cars/suv_left.png",
  ),
  Tahoe: slots("/assets/cars/suv_right.png", "/assets/cars/suv_left.png"),
  ZS: slots("/assets/cars/sportage_1.png", "/assets/cars/sportage_2.png"),
};

// Photos currently saved in each vehicle's file (same slot order as CAR_PHOTO_SLOTS). The vehicle-file
// page writes here when photos change, and other screens (pickup/return) read the shared slots from it.
// In-memory for now — it lives for the session, like the rest of the mock data.
export const PHOTO_SLOT_ODOMETER = 6; // "Odometer & Fuel"
/** The vehicle file's photo slots, in order — the single source for the Photos card and for the captions shown on handover photos. */
export const PHOTO_SLOT_LABELS: { en: string; ar: string }[] = [
  { en: "Front", ar: "أمامي" },
  { en: "Rear", ar: "خلفي" },
  { en: "Driver Side", ar: "جهة السائق" },
  { en: "Passenger Side", ar: "جهة الراكب" },
  { en: "Top View", ar: "من أعلى" },
  { en: "Interior", ar: "داخلية السيارة" },
  { en: "Odometer & Fuel", ar: "قراءة العداد والوقود" },
  {
    en: "First Aid, Triangle & Extinguisher",
    ar: "الإسعافات والمثلث والطفاية",
  },
  { en: "Spare Tire & Tools", ar: "الإطار الاحتياطي والأدوات" },
];
/** The vehicle file's photos that exist, each with its slot caption. */
export function getCarPhotoEntries(
  car: Pick<Car, "id" | "model"> | null | undefined,
): { src: string; en: string; ar: string }[] {
  return getCarPhotos(car).flatMap((src, i) =>
    src
      ? [
          {
            src,
            en: PHOTO_SLOT_LABELS[i]?.en ?? "",
            ar: PHOTO_SLOT_LABELS[i]?.ar ?? "",
          },
        ]
      : [],
  );
}
const CAR_PHOTO_STORE = new Map<number, string[]>();
export function getCarPhotos(
  car: Pick<Car, "id" | "model"> | null | undefined,
): string[] {
  if (!car) return [];
  return CAR_PHOTO_STORE.get(car.id) ?? CAR_PHOTO_SLOTS[car.model] ?? [];
}
export function setCarPhotos(carId: number, photos: string[]) {
  CAR_PHOTO_STORE.set(carId, [...photos]);
}

// Matches a free-form "make model year" string (e.g. "Kia Sportage 2024",
// contract.car) to a CAR_IMAGES key, for screens that only have that display
// string on hand rather than a Car record's own `model` field.
export const CAR_NAME_KEYS = [
  "Camry",
  "Sonata",
  "Elantra",
  "Civic",
  "Sportage",
  "Patrol",
  "CX-5",
  "Land Cruiser",
  "Tahoe",
  "ZS",
];
export function carKeyFor(name: string): string {
  return CAR_NAME_KEYS.find((k) => name.includes(k)) || "Sonata";
}

// ── Drivers ──────────────────────────────────────────────────
export interface DriverProfile {
  id: string;
  name: string;
  nameAr: string;
  phone: string;
  idType: "Saudi ID" | "Iqama" | "Passport" | "GCC ID";
  idTypeCode: 1 | 2 | 3 | 4;
  nationalId: string;
  birthDate?: string;
  hijriBirthDate?: number;
  email?: string;
  passportNumber?: string;
  nationality?: string;
  nationalityCode?: number;
  licenseNumber: string;
  licenseExpiryDate?: string;
  idExpiryDate?: string;
  idCopyNumber?: string;
  licenseIssuePlace?: string;
  borderNumber?: string;
  personAddress: string;
  bookings: number;
  status: "verified" | "pending" | "new" | "rejected";
  tajeerStatus?: "verified" | "pending" | "not_verified" | "error";
  lastBooking: string | null;
  rating: number | null;
  blacklisted: boolean;
  joinDate: string;
  history?: {
    id: string;
    car: string;
    date: string;
    status: string;
    rate: number;
  }[];
  debtAmount?: number;
  debtNote?: string;
  debtNoteAr?: string;
  circularNote?: string;
  circularNoteAr?: string;
}

export const MOCK_DRIVERS: DriverProfile[] = [
  {
    id: "D-1001",
    name: "Khaled Al-Ahmadi",
    nameAr: "خالد الأحمدي",
    phone: "+966 50 447 1928",
    idType: "Saudi ID",
    idTypeCode: 1,
    nationalId: "1077384422",
    hijriBirthDate: 14091230,
    nationality: "سعودي",
    nationalityCode: 682,
    licenseNumber: "LIC-88291",
    licenseExpiryDate: "2029-05-18",
    idExpiryDate: "2031-10-12",
    idCopyNumber: "1",
    personAddress: "الرياض، العليا",
    bookings: 4,
    status: "verified",
    tajeerStatus: "verified",
    lastBooking: "MK-2421",
    rating: 4.8,
    blacklisted: false,
    joinDate: rebase("2025-01-14"),
    history: [
      {
        id: "MK-2410",
        car: "Toyota Camry 2024",
        date: rebase("2025-05-02"),
        status: "completed",
        rate: 360,
      },
      {
        id: "MK-2392",
        car: "Hyundai Elantra 2024",
        date: rebase("2025-04-10"),
        status: "completed",
        rate: 210,
      },
    ],
  },
  {
    id: "D-1002",
    name: "Layla Al-Harbi",
    nameAr: "ليلى الحربي",
    phone: "+966 55 881 2344",
    idType: "Saudi ID",
    idTypeCode: 1,
    nationalId: "2033889917",
    hijriBirthDate: 14150518,
    nationality: "سعودي",
    nationalityCode: 682,
    licenseNumber: "LIC-99014",
    licenseExpiryDate: "2030-08-25",
    idExpiryDate: "2032-04-09",
    idCopyNumber: "1",
    personAddress: "جدة، الروضة",
    bookings: 2,
    status: "verified",
    tajeerStatus: "verified",
    lastBooking: "MK-2418",
    rating: 4.5,
    blacklisted: false,
    joinDate: rebase("2025-04-18"),
    history: [
      {
        id: "MK-2421",
        car: "Kia Sportage 2024",
        date: rebase("2025-05-08"),
        status: "pending",
        rate: 420,
      },
    ],
  },
  {
    id: "D-1003",
    name: "Mohammed Al-Otaibi",
    nameAr: "محمد العتيبي",
    phone: "+966 56 220 0112",
    idType: "Saudi ID",
    idTypeCode: 1,
    nationalId: "1088334441",
    hijriBirthDate: 14050812,
    nationality: "سعودي",
    nationalityCode: 682,
    licenseNumber: "LIC-11203",
    licenseExpiryDate: "2028-12-05",
    idExpiryDate: "2030-11-14",
    idCopyNumber: "2",
    personAddress: "الرياض، السويدي",
    bookings: 7,
    status: "verified",
    tajeerStatus: "verified",
    lastBooking: "MK-2409",
    rating: 4.9,
    blacklisted: false,
    joinDate: rebase("2024-06-22"),
    history: [
      {
        id: "MK-2419",
        car: "Toyota Camry 2024",
        date: rebase("2025-05-07"),
        status: "active",
        rate: 360,
      },
      {
        id: "MK-2381",
        car: "Nissan Patrol 2024",
        date: rebase("2025-03-12"),
        status: "completed",
        rate: 950,
      },
    ],
    debtAmount: 450,
    debtNote:
      "Unpaid late-return fee from contract MK-2381, referred to collections.",
    debtNoteAr: "رسوم تأخير غير مسددة من عقد MK-2381، تم تحويلها للتحصيل.",
  },
  {
    id: "D-1004",
    name: "George Smith",
    nameAr: "جورج سميث",
    phone: "+44 7700 900077",
    idType: "Passport",
    idTypeCode: 3,
    nationalId: "PA889304",
    birthDate: "1990-04-25",
    email: "george@example.com",
    passportNumber: "PA889304",
    nationality: "بريطاني",
    nationalityCode: 840,
    licenseNumber: "LIC-44081",
    licenseExpiryDate: "2028-10-12",
    idExpiryDate: "2027-05-30",
    idCopyNumber: "1",
    licenseIssuePlace: "London",
    borderNumber: "BRD-2205931",
    personAddress: "الدمام، الحزام الذهبي",
    bookings: 1,
    status: "verified",
    tajeerStatus: "verified",
    lastBooking: "MK-2415",
    rating: 5.0,
    blacklisted: false,
    joinDate: rebase("2025-03-10"),
    history: [
      {
        id: "MK-2415",
        car: "Kia Sportage 2024",
        date: rebase("2025-04-25"),
        status: "completed",
        rate: 420,
      },
    ],
  },
  {
    id: "D-1005",
    name: "Fahad Al-Dosari",
    nameAr: "فهد الدوسري",
    phone: "+966 50 339 0881",
    idType: "Saudi ID",
    idTypeCode: 1,
    nationalId: "1099112233",
    hijriBirthDate: 14121102,
    nationality: "سعودي",
    nationalityCode: 682,
    licenseNumber: "LIC-55092",
    licenseExpiryDate: "2030-01-15",
    idExpiryDate: "2032-06-20",
    idCopyNumber: "1",
    personAddress: "الخبر، العقربية",
    bookings: 0,
    status: "new",
    tajeerStatus: "not_verified",
    lastBooking: null,
    rating: null,
    blacklisted: false,
    joinDate: rebase("2025-05-30"),
    history: [],
  },
  {
    id: "D-1006",
    name: "Amir Khan",
    nameAr: "أمير خان",
    phone: "+966 54 664 1002",
    idType: "Iqama",
    idTypeCode: 2,
    nationalId: "2011773402",
    birthDate: "1988-11-05",
    nationality: "باكستاني",
    nationalityCode: 586,
    licenseNumber: "LIC-77402",
    licenseExpiryDate: "2028-09-10",
    idExpiryDate: "2027-12-14",
    idCopyNumber: "3",
    personAddress: "الرياض، البطحاء",
    bookings: 3,
    status: "verified",
    tajeerStatus: "verified",
    lastBooking: "MK-2411",
    rating: 4.7,
    blacklisted: false,
    joinDate: rebase("2024-11-05"),
    history: [
      {
        id: "MK-2411",
        car: "MG ZS 2024",
        date: rebase("2025-04-20"),
        status: "completed",
        rate: 180,
      },
    ],
    circularNote:
      "Flagged by Ministry of Interior circular — Iqama renewal pending, re-check before handover.",
    circularNoteAr:
      "مُدرج ضمن تعميم وزارة الداخلية — تجديد الإقامة قيد الإجراء، يُرجى إعادة التحقق قبل التسليم.",
  },
  {
    id: "D-1007",
    name: "Tariq Al-Mutairi",
    nameAr: "طارق المطيري",
    phone: "+966 58 990 1122",
    idType: "GCC ID",
    idTypeCode: 4,
    nationalId: "GCC388930",
    birthDate: "1992-07-15",
    email: "tariq@gulf.com",
    nationality: "كويتي",
    nationalityCode: 414,
    licenseNumber: "LIC-77402",
    licenseExpiryDate: "2029-01-20",
    idExpiryDate: "2028-11-05",
    idCopyNumber: "1",
    licenseIssuePlace: "Kuwait City",
    personAddress: "الكويت، السالمية",
    bookings: 1,
    status: "rejected",
    tajeerStatus: "error",
    lastBooking: "MK-2412",
    rating: 3.2,
    blacklisted: true,
    joinDate: rebase("2025-03-14"),
    history: [
      {
        id: "MK-2412",
        car: "MG ZS 2024",
        date: rebase("2025-04-01"),
        status: "cancelled",
        rate: 180,
      },
    ],
  },
];

// ── Clients (customer portal) ───────────────────────────────
export interface ClientContract {
  id: string;
  car: string;
  date: string;
  status: "active" | "pending" | "completed" | "expired" | "cancelled";
  rate: number;
}

export interface ClientDispute {
  id: string;
  type: string;
  typeAr: string;
  date: string;
  amount?: number;
  status: "open" | "resolved";
  statusAr: string;
  notes: string;
  notesAr: string;
  office: string;
  officeAr: string;
}

export interface ClientDebt {
  id: string;
  type: string;
  typeAr: string;
  date: string;
  dueDate?: string;
  amount: number;
  status: "unpaid" | "overdue" | "paid";
  statusAr: string;
  contractRef?: string;
  notes: string;
  notesAr: string;
  office: string;
  officeAr: string;
}

// External identity + financial record as returned by a Dynamics network query —
// a customer may have debts/disputes logged against them by other rental offices
// even if they've never rented from Maarkbh before.
export interface DynamicsLookupRecord {
  idNumber: string;
  name: string;
  nameAr: string;
  phone: string;
  idType: string;
  idExpiryDate?: string;
  nationality?: string;
  personAddress?: string;
  /** yyyy-mm-dd */
  birthDate?: string;
  licenseNumber?: string;
  blacklisted: boolean;
  debts: ClientDebt[];
  disputes: ClientDispute[];
}

export interface ClientProfile {
  id: string;
  name: string;
  nameAr: string;
  phone: string;
  email?: string;
  idType: string;
  idNumber: string;
  idExpiryDate?: string;
  birthDate?: string;
  hijriBirthDate?: number;
  nationality?: string;
  nationalityCode?: number;
  personAddress?: string;
  idCopyNumber?: string;
  licenseIssuePlace?: string;
  borderNumber?: string;
  licenseNumber: string;
  licenseExpiryDate?: string;
  contracts: number;
  rating: number;
  kycStatus: "verified" | "pending" | "rejected";
  yakeenStatus?: "verified" | "pending" | "not_verified" | "error";
  tajeerStatus?: "verified" | "pending" | "not_verified" | "error";
  blacklisted: boolean;
  joinDate: string;
  history: ClientContract[];
  disputes?: ClientDispute[];
  debts?: ClientDebt[];
}

export const CLIENTS: ClientProfile[] = [
  {
    id: "C-01",
    name: "Khaled Al-Ahmadi",
    nameAr: "خالد الأحمدي",
    phone: "+966 50 447 1928",
    email: "khaled.ahmadi@example.com",
    idType: "Saudi ID",
    idNumber: "1077••4922",
    idExpiryDate: "2031-10-12",
    hijriBirthDate: 14091230,
    nationality: "سعودي",
    nationalityCode: 682,
    personAddress: "الرياض، العليا",
    idCopyNumber: "1",
    licenseNumber: "LIC-88291",
    licenseExpiryDate: "2029-05-18",
    contracts: 4,
    rating: 4.8,
    kycStatus: "verified",
    yakeenStatus: "verified",
    tajeerStatus: "verified",
    blacklisted: false,
    joinDate: rebase("2025-01-14"),
    history: [
      {
        id: "MK-2410",
        car: "Toyota Camry 2024",
        date: rebase("2025-05-02"),
        status: "completed",
        rate: 360,
      },
      {
        id: "MK-2392",
        car: "Hyundai Elantra 2024",
        date: rebase("2025-04-10"),
        status: "completed",
        rate: 210,
      },
      {
        id: "MK-2350",
        car: "Toyota Camry 2024",
        date: rebase("2025-02-18"),
        status: "expired",
        rate: 360,
      },
      {
        id: "MK-2298",
        car: "Kia Sportage 2024",
        date: rebase("2024-12-05"),
        status: "expired",
        rate: 420,
      },
    ],
    disputes: [
      {
        id: "DISP-095",
        type: "Car Scratch",
        typeAr: "خدوش بالهيكل",
        date: rebase("2025-02-20"),
        amount: 300,
        status: "resolved",
        statusAr: "تمت تسويته",
        notes: "Settled via insurance coverage.",
        notesAr: "تمت التسوية عن طريق تغطية التأمين.",
        office: "Maarkbh",
        officeAr: "مركبة",
      },
    ],
    debts: [
      {
        id: "DEBT-041",
        type: "Traffic fine",
        typeAr: "مخالفة مرورية",
        date: rebase("2025-05-03"),
        dueDate: rebase("2025-05-17"),
        amount: 150,
        status: "paid",
        statusAr: "مسدد",
        contractRef: "MK-2410",
        notes: "Speeding fine settled on return.",
        notesAr: "تم سداد مخالفة السرعة عند الإرجاع.",
        office: "Maarkbh",
        officeAr: "مركبة",
      },
      {
        id: "DEBT-063",
        type: "Late return fee",
        typeAr: "رسوم تأخير إرجاع",
        date: rebase("2025-05-24"),
        dueDate: rebase("2025-06-07"),
        amount: 120,
        status: "unpaid",
        statusAr: "غير مسدد",
        contractRef: "MK-2392",
        notes: "The vehicle came back 3 hours after the agreed return time.",
        notesAr: "أُعيدت المركبة بعد الموعد المتفق عليه بثلاث ساعات.",
        office: "Falcon Motors",
        officeAr: "صقر للسيارات",
      },
    ],
  },
  {
    id: "C-02",
    name: "Ahmed Al-Otaibi",
    nameAr: "أحمد العتيبي",
    phone: "+966 50 419 2244",
    email: "ahmed.otaibi@example.com",
    idType: "Saudi ID",
    idNumber: "1098••1199",
    idExpiryDate: "2030-02-06",
    hijriBirthDate: 14050310,
    nationality: "سعودي",
    nationalityCode: 682,
    personAddress: "الرياض، الملقا",
    idCopyNumber: "2",
    licenseNumber: "LIC-11203",
    licenseExpiryDate: "2028-12-05",
    contracts: 12,
    rating: 4.9,
    kycStatus: "verified",
    yakeenStatus: "verified",
    tajeerStatus: "verified",
    blacklisted: false,
    joinDate: rebase("2024-06-22"),
    history: [
      {
        id: "MK-2419",
        car: "Toyota Camry 2024",
        date: rebase("2025-05-07"),
        status: "active",
        rate: 360,
      },
      {
        id: "MK-2381",
        car: "Nissan Patrol 2024",
        date: rebase("2025-03-12"),
        status: "completed",
        rate: 950,
      },
      {
        id: "MK-2340",
        car: "Hyundai Sonata 2024",
        date: rebase("2025-01-22"),
        status: "expired",
        rate: 260,
      },
      {
        id: "MK-2287",
        car: "Toyota Camry 2024",
        date: rebase("2024-11-30"),
        status: "expired",
        rate: 360,
      },
      {
        id: "MK-2201",
        car: "Nissan Patrol 2024",
        date: rebase("2024-09-08"),
        status: "expired",
        rate: 950,
      },
      {
        id: "MK-2144",
        car: "Kia Sportage 2024",
        date: rebase("2024-07-01"),
        status: "cancelled",
        rate: 420,
      },
    ],
    debts: [
      {
        id: "DEBT-052",
        type: "Late return fee",
        typeAr: "رسوم تأخير إرجاع",
        date: rebase("2025-05-10"),
        dueDate: rebase("2025-05-24"),
        amount: 90,
        status: "unpaid",
        statusAr: "غير مسدد",
        contractRef: "MK-2419",
        notes: "2 hours late return, fee pending collection.",
        notesAr: "تأخير ساعتين عن موعد الإرجاع، الرسوم بانتظار التحصيل.",
        office: "Maarkbh",
        officeAr: "مركبة",
      },
      {
        id: "DEBT-048",
        type: "Unpaid rental balance",
        typeAr: "رصيد إيجار غير مسدد",
        date: rebase("2025-02-11"),
        dueDate: rebase("2025-02-25"),
        amount: 320,
        status: "overdue",
        statusAr: "متأخر السداد",
        notes:
          "Outstanding balance flagged by another office via the Dynamics network.",
        notesAr: "رصيد مستحق مسجل من مكتب آخر عبر شبكة دينامكس.",
        office: "Al Fahd Rent a Car — Jeddah",
        officeAr: "الفهد لتأجير السيارات - جدة",
      },
    ],
  },
  {
    id: "C-03",
    name: "Layla Al-Harbi",
    nameAr: "ليلى الحربي",
    phone: "+966 53 904 3311",
    email: "layla.harbi@example.com",
    idType: "Saudi ID",
    idNumber: "1054••8822",
    idExpiryDate: "2032-04-09",
    hijriBirthDate: 14150518,
    nationality: "سعودي",
    nationalityCode: 682,
    personAddress: "جدة، الروضة",
    idCopyNumber: "1",
    licenseNumber: "LIC-99014",
    licenseExpiryDate: "2030-08-25",
    contracts: 2,
    rating: 4.5,
    kycStatus: "pending",
    yakeenStatus: "pending",
    tajeerStatus: "pending",
    blacklisted: false,
    joinDate: rebase("2025-04-18"),
    history: [
      {
        id: "MK-2421",
        car: "Kia Sportage 2024",
        date: rebase("2025-05-08"),
        status: "pending",
        rate: 420,
      },
    ],
  },
  {
    id: "C-04",
    name: "Mohammed Al-Saadi",
    nameAr: "محمد الصاعدي",
    phone: "+966 56 112 4477",
    email: "mohammed.saadi@example.com",
    idType: "Iqama",
    idNumber: "2284••7712",
    idExpiryDate: "2027-08-19",
    birthDate: "1987-02-11",
    nationality: "مصري",
    nationalityCode: 818,
    personAddress: "الرياض، السويدي",
    idCopyNumber: "1",
    licenseNumber: "LIC-55421",
    licenseExpiryDate: "2028-06-30",
    contracts: 8,
    rating: 4.7,
    kycStatus: "verified",
    yakeenStatus: "verified",
    tajeerStatus: "verified",
    blacklisted: false,
    joinDate: rebase("2024-09-08"),
    history: [
      {
        id: "MK-2422",
        car: "Nissan Patrol 2024",
        date: rebase("2025-05-07"),
        status: "pending",
        rate: 950,
      },
      {
        id: "MK-2360",
        car: "Toyota Camry 2024",
        date: rebase("2025-03-01"),
        status: "active",
        rate: 360,
      },
      {
        id: "MK-2311",
        car: "Hyundai Elantra 2024",
        date: rebase("2025-01-14"),
        status: "active",
        rate: 210,
      },
      {
        id: "MK-2255",
        car: "Nissan Patrol 2024",
        date: rebase("2024-10-20"),
        status: "expired",
        rate: 950,
      },
    ],
    disputes: [
      {
        id: "DISP-088",
        type: "Vehicle damage claim",
        typeAr: "مطالبة تلف مركبة",
        date: rebase("2024-08-02"),
        amount: 600,
        status: "open",
        statusAr: "نشط",
        notes:
          "Open damage claim logged by another office via the Dynamics network — not previously visible to Maarkbh.",
        notesAr:
          "مطالبة تلف مفتوحة سجّلها مكتب آخر عبر شبكة دينامكس - لم تكن ظاهرة لمركبة سابقاً.",
        office: "Dynamic Cars — Riyadh Malaz",
        officeAr: "دينامك كارز - الرياض الملز",
      },
    ],
  },
  {
    id: "C-05",
    name: "Fahad Al-Dosari",
    nameAr: "فهد الدوسري",
    phone: "+966 50 339 0881",
    idType: "Saudi ID",
    idNumber: "1099••2233",
    idExpiryDate: "2032-06-20",
    hijriBirthDate: 14121102,
    nationality: "سعودي",
    nationalityCode: 682,
    personAddress: "الخبر، العقربية",
    idCopyNumber: "1",
    licenseNumber: "LIC-55092",
    licenseExpiryDate: "2030-01-15",
    contracts: 0,
    rating: 0,
    kycStatus: "pending",
    yakeenStatus: "not_verified",
    tajeerStatus: "not_verified",
    blacklisted: false,
    joinDate: rebase("2025-05-30"),
    history: [],
  },
  {
    id: "C-06",
    name: "Noura Al-Shammari",
    nameAr: "نورة الشمري",
    phone: "+966 54 664 1002",
    idType: "Saudi ID",
    idNumber: "2011••3402",
    idExpiryDate: "2032-08-11",
    hijriBirthDate: 14160410,
    nationality: "سعودي",
    nationalityCode: 682,
    personAddress: "الدمام، الريان",
    idCopyNumber: "2",
    licenseNumber: "LIC-77402",
    licenseExpiryDate: "2030-05-02",
    contracts: 3,
    rating: 4.7,
    kycStatus: "verified",
    yakeenStatus: "verified",
    tajeerStatus: "verified",
    blacklisted: false,
    joinDate: rebase("2024-11-05"),
    history: [
      {
        id: "MK-2411",
        car: "MG ZS 2024",
        date: rebase("2025-04-20"),
        status: "completed",
        rate: 180,
      },
    ],
  },
  {
    id: "C-07",
    name: "Tariq Al-Mutairi",
    nameAr: "طارق المطيري",
    phone: "+966 58 990 1122",
    idType: "Passport",
    idNumber: "PA••88930",
    idExpiryDate: "2028-11-05",
    birthDate: "1992-07-15",
    nationality: "كويتي",
    nationalityCode: 414,
    personAddress: "الكويت، السالمية",
    idCopyNumber: "1",
    licenseIssuePlace: "Kuwait City",
    borderNumber: "BRD-3391204",
    licenseNumber: "LIC-77402",
    licenseExpiryDate: "2029-01-20",
    contracts: 1,
    rating: 3.2,
    kycStatus: "rejected",
    yakeenStatus: "error",
    tajeerStatus: "error",
    blacklisted: true,
    joinDate: rebase("2025-03-14"),
    history: [
      {
        id: "MK-2412",
        car: "MG ZS 2024",
        date: rebase("2025-04-01"),
        status: "cancelled",
        rate: 180,
      },
    ],
    disputes: [
      {
        id: "DISP-102",
        type: "Late Return Dispute",
        typeAr: "نزاع حول تأخير تسليم",
        date: rebase("2025-04-05"),
        amount: 450,
        status: "open",
        statusAr: "نشط",
        notes: "Refused to pay for 4 hours of late return fees.",
        notesAr: "رفض دفع رسوم التأخير لمدة 4 ساعات.",
        office: "Maarkbh",
        officeAr: "مركبة",
      },
      {
        id: "DISP-101",
        type: "Traffic Fine unpaid",
        typeAr: "مخالفة مرورية غير مدفوعة",
        date: rebase("2025-04-02"),
        amount: 150,
        status: "open",
        statusAr: "نشط",
        notes: "Speeding ticket in Riyadh, Olaya branch.",
        notesAr: "مخالفة سرعة زائدة في الرياض - فرع العليا.",
        office: "Maarkbh",
        officeAr: "مركبة",
      },
      {
        id: "DISP-076",
        type: "Unreturned vehicle report",
        typeAr: "بلاغ عدم إرجاع مركبة",
        date: rebase("2024-11-19"),
        amount: 2100,
        status: "open",
        statusAr: "نشط",
        notes:
          "Vehicle reported unreturned for 9 days; case referred to authorities.",
        notesAr:
          "بلاغ بعدم إرجاع المركبة لمدة 9 أيام؛ تمت إحالة الحالة للجهات المختصة.",
        office: "Al Salam Rentals — Khobar",
        officeAr: "السلام لتأجير السيارات - الخبر",
      },
    ],
    debts: [
      {
        id: "DEBT-030",
        type: "Late return fee",
        typeAr: "رسوم تأخير إرجاع",
        date: rebase("2025-04-01"),
        dueDate: rebase("2025-04-15"),
        amount: 450,
        status: "overdue",
        statusAr: "متأخر السداد",
        contractRef: "MK-2412",
        notes: "Unpaid since return, sent to collections.",
        notesAr: "غير مسدد منذ الإرجاع، تم تحويله للتحصيل.",
        office: "Maarkbh",
        officeAr: "مركبة",
      },
      {
        id: "DEBT-029",
        type: "Traffic fine",
        typeAr: "مخالفة مرورية",
        date: rebase("2025-04-02"),
        dueDate: rebase("2025-04-16"),
        amount: 150,
        status: "overdue",
        statusAr: "متأخر السداد",
        contractRef: "MK-2412",
        notes: "Speeding fine passed to renter, unpaid.",
        notesAr: "مخالفة سرعة محوّلة للمستأجر، غير مسددة.",
        office: "Maarkbh",
        officeAr: "مركبة",
      },
      {
        id: "DEBT-018",
        type: "Vehicle damage cost",
        typeAr: "تكلفة أضرار مركبة",
        date: rebase("2024-11-28"),
        dueDate: rebase("2024-12-12"),
        amount: 2100,
        status: "overdue",
        statusAr: "متأخر السداد",
        notes: "Full vehicle recovery + damage cost, never settled.",
        notesAr: "تكلفة استرجاع المركبة والأضرار كاملة، لم تُسدد.",
        office: "Al Salam Rentals — Khobar",
        officeAr: "السلام لتأجير السيارات - الخبر",
      },
    ],
  },
];

// ── Dynamics network lookup — customers who have never rented from Maarkbh
// but appear in the shared industry registry with debts/disputes logged by
// other offices. Used by the Customer Inquiry screen to surface risk before
// a first-time walk-in is registered.
export const DYNAMICS_LOOKUP: DynamicsLookupRecord[] = [
  {
    idNumber: "1082••5510",
    name: "Bandar Al-Qahtani",
    nameAr: "بندر القحطاني",
    phone: "+966 55 201 8834",
    idType: "Saudi ID",
    idExpiryDate: "2029-09-02",
    nationality: "سعودي",
    personAddress: "الرياض، حي الملز",
    birthDate: "1986-03-21",
    licenseNumber: "LIC-40218",
    blacklisted: true,
    debts: [
      {
        id: "DEBT-DX-11",
        type: "Unpaid rental balance",
        typeAr: "رصيد إيجار غير مسدد",
        date: rebase("2025-01-15"),
        dueDate: rebase("2025-01-29"),
        amount: 1250,
        status: "overdue",
        statusAr: "متأخر السداد",
        notes:
          "Rented and never returned the vehicle; balance referred to collections.",
        notesAr: "استأجر ولم يُرجع المركبة؛ تم تحويل الرصيد للتحصيل.",
        office: "RentSyst Arabia — Riyadh",
        officeAr: "رنت سيست العربية - الرياض",
      },
    ],
    disputes: [
      {
        id: "DISP-DX-07",
        type: "Vehicle theft report",
        typeAr: "بلاغ سرقة مركبة",
        date: rebase("2025-01-20"),
        status: "open",
        statusAr: "نشط",
        notes: "Formal police report filed after vehicle was not returned.",
        notesAr: "تم تقديم بلاغ رسمي للشرطة بعد عدم إرجاع المركبة.",
        office: "RentSyst Arabia — Riyadh",
        officeAr: "رنت سيست العربية - الرياض",
      },
    ],
  },
  {
    idNumber: "1091••2246",
    name: "Rakan Al-Zahrani",
    nameAr: "راكان الزهراني",
    phone: "+966 50 774 3390",
    idType: "Saudi ID",
    idExpiryDate: "2030-11-20",
    nationality: "سعودي",
    personAddress: "الدمام، حي الشاطئ",
    birthDate: "1992-09-08",
    licenseNumber: "LIC-63590",
    blacklisted: false,
    debts: [
      {
        id: "DEBT-DX-04",
        type: "Traffic fine",
        typeAr: "مخالفة مرورية",
        date: rebase("2025-03-08"),
        dueDate: rebase("2025-03-22"),
        amount: 200,
        status: "unpaid",
        statusAr: "غير مسدد",
        notes: "Unpaid speeding fine from a prior rental.",
        notesAr: "مخالفة سرعة غير مسددة من إيجار سابق.",
        office: "Booqable KSA — Dammam",
        officeAr: "بوكابل السعودية - الدمام",
      },
    ],
    disputes: [],
  },
];

// ── Notifications & Alerts (Owner-only settings) ──────────────────────
// One rule per alert type the platform can fire, grouped by the area of
// the product it comes from (fleet condition, contract lifecycle,
// pickup/return handover, disputes, or the system itself). Each rule
// carries its own enabled flag, delivery channels, and message template —
// edited from the /notifications admin screen — plus a log of what was
// actually sent, kept separately since the log is a record of history and
// shouldn't change if a rule's settings are edited later.
export type NotificationCategory =
  "fleet" | "contracts" | "pickup_return" | "disputes" | "system";
export type NotificationChannel = "in_app" | "sms" | "whatsapp" | "email";

export interface NotificationRule {
  id: string;
  category: NotificationCategory;
  labelEn: string;
  labelAr: string;
  descriptionEn: string;
  descriptionAr: string;
  enabled: boolean;
  channels: NotificationChannel[];
  templateEn: string;
  templateAr: string;
  /** How far ahead of the actual event this rule fires — only set for
   * "due soon" style rules (an already-expired rule like inspection_expired
   * fires the moment the threshold is crossed, with nothing to configure
   * "before"). km and days both present means either one crossing fires it
   * ("whichever comes first"). */
  threshold?: { km?: number; days?: number };
}

export interface NotificationLogEntry {
  id: string;
  ruleId: string;
  dateISO: string; // yyyy-mm-dd HH:mm
  /** Who actually got it — the renter/customer, or an internal team/staff
   * inbox. Drives the "Recipient" column's label; `recipient` stays the
   * literal phone/email/team-name shown underneath it. */
  recipientType: "customer" | "system";
  recipient: string;
  channel: NotificationChannel;
  status: "sent" | "failed";
  previewEn: string;
  previewAr: string;
}

export const NOTIFICATION_CATEGORY_LABELS: Record<
  NotificationCategory,
  { en: string; ar: string }
> = {
  fleet: { en: "Fleet", ar: "الأسطول" },
  contracts: { en: "Contracts", ar: "العقود" },
  pickup_return: { en: "Pickup & Return", ar: "التسليم والاستلام" },
  disputes: { en: "Disputes", ar: "النزاعات" },
  system: { en: "System", ar: "النظام" },
};

export const NOTIFICATION_RULES: NotificationRule[] = [
  {
    id: "istamara_expiring",
    category: "fleet",
    labelEn: "License renewal due soon",
    labelAr: "تجديد الاستمارة قريب",
    descriptionEn:
      "Sent when a vehicle's Istamara is within its renewal window.",
    descriptionAr: "تُرسل عندما تقترب استمارة المركبة من موعد التجديد.",
    enabled: true,
    channels: ["in_app", "sms"],
    threshold: { days: 14 },
    templateEn:
      "Reminder: {car} ({plate}) needs its license renewed by {date}.",
    templateAr:
      "تذكير: مركبة {car} ({plate}) تحتاج تجديد الاستمارة قبل {date}.",
  },
  {
    id: "inspection_expired",
    category: "fleet",
    labelEn: "Periodic inspection expired",
    labelAr: "انتهاء الفحص الدوري",
    descriptionEn:
      "Sent as soon as a vehicle's periodic inspection passes its expiry date.",
    descriptionAr: "تُرسل فور تجاوز الفحص الدوري لمركبة تاريخ انتهائه.",
    enabled: true,
    channels: ["in_app", "email"],
    templateEn:
      "{car} ({plate}) periodic inspection expired on {date}. Schedule a re-inspection.",
    templateAr:
      "الفحص الدوري لمركبة {car} ({plate}) انتهى بتاريخ {date}. برجاء جدولة إعادة الفحص.",
  },
  {
    id: "oil_due_soon",
    category: "fleet",
    labelEn: "Oil change due soon",
    labelAr: "اقتراب موعد تغيير الزيت",
    descriptionEn:
      "Sent when a vehicle is within the km or day threshold below of its next oil change.",
    descriptionAr:
      "تُرسل عندما تقترب المركبة من موعد تغيير الزيت بحسب الحد المضبوط تحت.",
    enabled: true,
    channels: ["in_app"],
    threshold: { km: 500, days: 7 },
    templateEn: "{car} ({plate}) is due for an oil change soon.",
    templateAr: "مركبة {car} ({plate}) قريبة من موعد تغيير الزيت.",
  },
  {
    id: "oil_overdue",
    category: "fleet",
    labelEn: "Oil change overdue",
    labelAr: "تأخر تغيير الزيت",
    descriptionEn: "Sent when a vehicle has passed its oil-change interval.",
    descriptionAr: "تُرسل عند تجاوز المركبة لموعد تغيير الزيت المحدد.",
    enabled: true,
    channels: ["in_app", "sms"],
    templateEn:
      "{car} ({plate}) oil change is overdue — please schedule maintenance.",
    templateAr: "تغيير زيت مركبة {car} ({plate}) متأخر — برجاء جدولة الصيانة.",
  },

  {
    id: "contract_expiring",
    category: "contracts",
    labelEn: "Contract ending soon",
    labelAr: "اقتراب انتهاء العقد",
    descriptionEn:
      "Sent to the renter and office ahead of a contract's scheduled return date.",
    descriptionAr: "تُرسل للمستأجر والمكتب قبل موعد الإرجاع المحدد بالعقد.",
    enabled: true,
    channels: ["in_app", "sms", "whatsapp"],
    templateEn:
      "Your rental of {car} ends on {date}. Extend or prepare for return.",
    templateAr: "إيجار {car} ينتهي بتاريخ {date}. جدّد العقد أو استعد للإرجاع.",
  },
  {
    id: "contract_issued",
    category: "contracts",
    labelEn: "New contract issued",
    labelAr: "إصدار عقد جديد",
    descriptionEn:
      "Sent to the renter once a Tajeer contract is successfully issued.",
    descriptionAr: "تُرسل للمستأجر فور إصدار عقد تاجير بنجاح.",
    enabled: true,
    channels: ["whatsapp"],
    templateEn:
      "Your contract {contractNumber} for {car} is confirmed. Pickup: {date}.",
    templateAr:
      "تم تأكيد عقدك رقم {contractNumber} لمركبة {car}. الاستلام: {date}.",
  },
  {
    id: "contract_cancelled",
    category: "contracts",
    labelEn: "Contract cancelled",
    labelAr: "إلغاء عقد",
    descriptionEn: "Sent when a saved contract is cancelled before issuance.",
    descriptionAr: "تُرسل عند إلغاء عقد محفوظ قبل إبرامه.",
    enabled: false,
    channels: ["in_app"],
    templateEn: "Contract {contractNumber} was cancelled.",
    templateAr: "تم إلغاء العقد رقم {contractNumber}.",
  },

  {
    id: "pickup_reminder",
    category: "pickup_return",
    labelEn: "Pickup reminder",
    labelAr: "تذكير موعد التسليم",
    descriptionEn: "Sent to the renter ahead of their scheduled pickup time.",
    descriptionAr: "تُرسل للمستأجر قبل موعد الاستلام المحدد.",
    enabled: true,
    channels: ["sms", "whatsapp"],
    templateEn: "Reminder: pick up {car} today at {time}, {branch}.",
    templateAr: "تذكير: استلام {car} اليوم الساعة {time}، {branch}.",
  },
  {
    id: "return_reminder",
    category: "pickup_return",
    labelEn: "Return reminder",
    labelAr: "تذكير موعد الإرجاع",
    descriptionEn: "Sent to the renter ahead of their scheduled return time.",
    descriptionAr: "تُرسل للمستأجر قبل موعد الإرجاع المحدد.",
    enabled: true,
    channels: ["sms", "whatsapp"],
    templateEn: "Reminder: return {car} today by {time}, {branch}.",
    templateAr: "تذكير: إرجاع {car} اليوم قبل الساعة {time}، {branch}.",
  },
  {
    id: "return_late",
    category: "pickup_return",
    labelEn: "Late return",
    labelAr: "تأخر الإرجاع",
    descriptionEn:
      "Sent once a contract passes its grace period without being returned.",
    descriptionAr: "تُرسل عند تجاوز العقد لفترة السماح دون إرجاع المركبة.",
    enabled: true,
    channels: ["in_app", "sms", "whatsapp"],
    templateEn: "{car} is overdue for return. Late fees now apply: {rate}/hr.",
    templateAr:
      "مركبة {car} متأخرة عن الإرجاع. غرامة التأخير سارية: {rate}/ساعة.",
  },
  {
    id: "return_completed",
    category: "pickup_return",
    labelEn: "Return completed",
    labelAr: "تأكيد إتمام الإرجاع",
    descriptionEn:
      "Sent to the renter once the return is processed and closed.",
    descriptionAr: "تُرسل للمستأجر فور معالجة الإرجاع وإغلاق العقد.",
    enabled: false,
    channels: ["whatsapp", "email"],
    templateEn: "Thanks for renting with Maarkbh — {car} return is confirmed.",
    templateAr: "شكرًا لاستئجارك من مركبة — تم تأكيد إرجاع {car}.",
  },
  {
    id: "pickup_task",
    category: "pickup_return",
    labelEn: "Pickup task ready",
    labelAr: "مهمة تسليم جاهزة",
    descriptionEn:
      "Sent to the handover operator once the contract is issued and payment is confirmed.",
    descriptionAr: "تُرسل لموظف التشغيل بعد إصدار العقد وتأكيد الدفع.",
    enabled: true,
    channels: ["in_app"],
    templateEn:
      "New pickup task {contractNumber}: {car} ({plate}), {branch}, {time}.",
    templateAr:
      "مهمة تسليم جديدة {contractNumber}: {car} ({plate})، {branch}، {time}.",
  },
  {
    id: "return_request",
    category: "pickup_return",
    labelEn: "Return requested",
    labelAr: "طلب استلام مركبة",
    descriptionEn:
      "Sent to the handover operator when the office requests the vehicle return.",
    descriptionAr: "تُرسل لموظف التشغيل عند طلب المكتب استلام المركبة.",
    enabled: true,
    channels: ["in_app"],
    templateEn: "Return requested for {contractNumber}: {car} ({plate}).",
    templateAr: "طلب استلام للعقد {contractNumber}: {car} ({plate}).",
  },
  {
    id: "pickup_done",
    category: "pickup_return",
    labelEn: "Vehicle handed over",
    labelAr: "تم تسليم المركبة",
    descriptionEn:
      "Sent to the office when the pickup is confirmed and the delivery snapshot is saved.",
    descriptionAr: "تُرسل للمكتب عند تأكيد التسليم وحفظ حالة التسليم.",
    enabled: true,
    channels: ["in_app"],
    templateEn: "{car} handed over for contract {contractNumber}.",
    templateAr: "تم تسليم {car} للعقد {contractNumber}.",
  },

  {
    id: "dispute_opened",
    category: "disputes",
    labelEn: "New dispute opened",
    labelAr: "فتح نزاع جديد",
    descriptionEn:
      "Sent to the office when a customer disputes a charge or fine.",
    descriptionAr: "تُرسل للمكتب عند اعتراض عميل على رسوم أو مخالفة.",
    enabled: true,
    channels: ["in_app", "email"],
    templateEn: "New dispute opened on contract {contractNumber}: {reason}.",
    templateAr: "تم فتح نزاع جديد على العقد {contractNumber}: {reason}.",
  },
  {
    id: "dispute_resolved",
    category: "disputes",
    labelEn: "Dispute resolved",
    labelAr: "إغلاق نزاع",
    descriptionEn: "Sent when a dispute is marked resolved.",
    descriptionAr: "تُرسل عند إغلاق نزاع وتحديد حالته كمُحلول.",
    enabled: false,
    channels: ["in_app"],
    templateEn: "Dispute {disputeId} has been resolved.",
    templateAr: "تم حل النزاع رقم {disputeId}.",
  },
  {
    id: "return_dispute_created",
    category: "disputes",
    labelEn: "Return financial claim created",
    labelAr: "إنشاء مطالبة مالية عند الاستلام",
    descriptionEn:
      "Sent to the office when a return finds differences from the pickup snapshot and needs review.",
    descriptionAr:
      "تُرسل للمكتب عند رصد اختلافات عن حالة التسليم أثناء الاستلام وتحتاج مراجعة.",
    enabled: true,
    channels: ["in_app", "email"],
    templateEn:
      "Financial claim {disputeId} for contract {contractNumber} needs review.",
    templateAr:
      "المطالبة المالية {disputeId} للعقد {contractNumber} بحاجة إلى مراجعة.",
  },

  {
    id: "kyc_pending",
    category: "system",
    labelEn: "KYC review pending",
    labelAr: "طلب مراجعة هوية معلّق",
    descriptionEn:
      "Sent to staff when a KYC submission has waited over the SLA.",
    descriptionAr: "تُرسل للموظفين عند تجاوز طلب توثيق الهوية مهلة المراجعة.",
    enabled: true,
    channels: ["in_app"],
    templateEn: "KYC review for {customer} has been pending over 2 hours.",
    templateAr: "طلب توثيق هوية {customer} معلّق منذ أكثر من ساعتين.",
  },
  {
    id: "staff_added",
    category: "system",
    labelEn: "New staff member added",
    labelAr: "إضافة موظف جديد",
    descriptionEn: "Sent to the owner when a new employee account is created.",
    descriptionAr: "تُرسل للمالك عند إنشاء حساب موظف جديد.",
    enabled: true,
    channels: ["email"],
    templateEn: "New staff account created: {name} ({role}).",
    templateAr: "تم إنشاء حساب موظف جديد: {name} ({role}).",
  },
];

export const NOTIFICATION_LOG: NotificationLogEntry[] = [
  {
    id: "LOG-1042",
    ruleId: "return_late",
    dateISO: "2026-08-28 09:15",
    channel: "sms",
    recipientType: "customer",
    recipient: "+966 55 8821 ••",
    status: "sent",
    previewEn:
      "Hyundai Sonata is overdue for return. Late fees now apply: 35 SAR/hr.",
    previewAr:
      "مركبة هيونداي سوناتا متأخرة عن الإرجاع. غرامة التأخير سارية: 35 ريال/ساعة.",
  },
  {
    id: "LOG-1041",
    ruleId: "istamara_expiring",
    dateISO: "2026-08-28 07:00",
    channel: "in_app",
    recipientType: "system",
    recipient: "Fleet team",
    status: "sent",
    previewEn: "Nissan Patrol (JKL 3456) needs its license renewed by Sep 2.",
    previewAr:
      "مركبة نيسان باترول (JKL 3456) تحتاج تجديد الاستمارة قبل 2 سبتمبر.",
  },
  {
    id: "LOG-1040",
    ruleId: "pickup_reminder",
    dateISO: "2026-08-27 12:30",
    channel: "whatsapp",
    recipientType: "customer",
    recipient: "+966 50 4192 ••",
    status: "sent",
    previewEn: "Reminder: pick up Toyota Camry today at 14:00, Riyadh — Olaya.",
    previewAr:
      "تذكير: استلام تويوتا كامري اليوم الساعة 14:00، الرياض — العليا.",
  },
  {
    id: "LOG-1039",
    ruleId: "oil_overdue",
    dateISO: "2026-08-27 08:00",
    channel: "in_app",
    recipientType: "system",
    recipient: "Fleet team",
    status: "sent",
    previewEn: "Hyundai Elantra (PQR 1357) oil change is overdue.",
    previewAr: "تغيير زيت مركبة هيونداي إلنترا (PQR 1357) متأخر.",
  },
  {
    id: "LOG-1038",
    ruleId: "contract_issued",
    dateISO: "2026-08-26 16:42",
    channel: "whatsapp",
    recipientType: "customer",
    recipient: "+966 50 4192 ••",
    status: "sent",
    previewEn:
      "Your contract MK-2419 for Toyota Camry is confirmed. Pickup: Aug 26.",
    previewAr:
      "تم تأكيد عقدك رقم MK-2419 لمركبة تويوتا كامري. الاستلام: 26 أغسطس.",
  },
  {
    id: "LOG-1037",
    ruleId: "dispute_opened",
    dateISO: "2026-08-26 11:05",
    channel: "email",
    recipientType: "system",
    recipient: "ops@maarkbh.sa",
    status: "failed",
    previewEn: "New dispute opened on contract MK-2412: Late Return Dispute.",
    previewAr: "تم فتح نزاع جديد على العقد MK-2412: نزاع حول تأخير تسليم.",
  },
  {
    id: "LOG-1036",
    ruleId: "return_reminder",
    dateISO: "2026-08-25 09:00",
    channel: "sms",
    recipientType: "customer",
    recipient: "+966 50 2298 ••",
    status: "sent",
    previewEn: "Reminder: return Mazda CX-5 today by 10:00, Riyadh — Olaya.",
    previewAr:
      "تذكير: إرجاع مازدا CX-5 اليوم قبل الساعة 10:00، الرياض — العليا.",
  },
  {
    id: "LOG-1035",
    ruleId: "kyc_pending",
    dateISO: "2026-08-24 15:20",
    channel: "in_app",
    recipientType: "system",
    recipient: "Front desk team",
    status: "sent",
    previewEn: "KYC review for Saud Al-Ghamdi has been pending over 2 hours.",
    previewAr: "طلب توثيق هوية سعود الغامدي معلّق منذ أكثر من ساعتين.",
  },
  {
    id: "LOG-1034",
    ruleId: "inspection_expired",
    dateISO: "2026-08-23 08:00",
    channel: "email",
    recipientType: "system",
    recipient: "fleet@maarkbh.sa",
    status: "sent",
    previewEn:
      "Hyundai Elantra (PQR 1357) periodic inspection expired on Jul 28.",
    previewAr:
      "الفحص الدوري لمركبة هيونداي إلنترا (PQR 1357) انتهى بتاريخ 28 يوليو.",
  },
  {
    id: "LOG-1033",
    ruleId: "staff_added",
    dateISO: "2026-08-20 10:11",
    channel: "email",
    recipientType: "system",
    recipient: "abdullah.otaibi@maarkbh.sa",
    status: "sent",
    previewEn: "New staff account created: Yara Al-Faraj (Front Desk).",
    previewAr: "تم إنشاء حساب موظف جديد: يارا الفرج (موظف استقبال).",
  },
  {
    id: "LOG-1032",
    ruleId: "contract_expiring",
    dateISO: "2026-08-19 09:30",
    channel: "sms",
    recipientType: "customer",
    recipient: "+966 55 8821 ••",
    status: "sent",
    previewEn:
      "Your rental of Hyundai Sonata ends on Aug 20. Extend or prepare for return.",
    previewAr:
      "إيجار هيونداي سوناتا ينتهي بتاريخ 20 أغسطس. جدّد العقد أو استعد للإرجاع.",
  },
  {
    id: "LOG-1031",
    ruleId: "oil_due_soon",
    dateISO: "2026-08-18 08:00",
    channel: "in_app",
    recipientType: "system",
    recipient: "Fleet team",
    status: "sent",
    previewEn: "Chevrolet Tahoe (VWX 1098) is due for an oil change soon.",
    previewAr: "مركبة شيفروليه تاهو (VWX 1098) قريبة من موعد تغيير الزيت.",
  },
];

// ── Damage already recorded on a vehicle (shown read-only on the handover sketch) ──────────────
// Coordinates use the sketch canvas (2196 x 1003, see SketchComponent). The sketch is a top-down car with the FRONT on the right,
// so the car's right side is the bottom half: x~1296,y~768 = front right door; x~406,y~508 = trunk lid; x~191,y~418 = rear bumper. Notes are stored per language.
export interface RecordedDamage {
  type: "small-scratch" | "deep-scratch" | "very-deep-scratch" | "bend-in-body";
  x: number;
  y: number;
  noteAr: string;
  noteEn: string;
}

export const RECORDED_DAMAGES: Record<string, RecordedDamage[]> = {
  "ABC 1234": [
    {
      type: "small-scratch",
      x: 1296,
      y: 768,
      noteAr: "خدش سطحي في الباب الأمامي الأيمن",
      noteEn: "Light scratch on the front right door",
    },
    {
      type: "deep-scratch",
      x: 406,
      y: 508,
      noteAr: "خدش عميق في الصندوق الخلفي",
      noteEn: "Deep scratch on the rear trunk",
    },
    {
      type: "bend-in-body",
      x: 191,
      y: 418,
      noteAr: "انحناء بسيط في الصدام الخلفي",
      noteEn: "Slight dent in the rear bumper",
    },
  ],
};

/** The subscribed rental office this panel belongs to (mock tenant until the account API is wired). */
export const OFFICE_NAME = {
  en: "Falcon Motors",
  ar: "صقر للسيارات",
};

// Pickup / return handover model (analysis file "تسليم واستلام المركبة – MVP").
//
// - The vehicle file is the single source of truth: at pickup nothing is entered or edited, the operator only confirms and photographs.
// - Confirming pickup freezes a DeliverySnapshot for that contract. It is never modified afterwards.
// - At return the operator compares against THAT contract's snapshot. Differences never touch the vehicle file:
//   they go to a DisputeReport that the owner rules on before the contract closes.
//
// Stores are in-memory mocks (same approach as ODOMETER_LOG in data.ts) until the backend exists.

import { BOOKINGS, CARS, CAR_IMAGES, ODOMETER_LOG, PHOTO_SLOT_ODOMETER, getCarPhotos, dataChangeListeners, getOilChangeStatus, type Booking, type Car, type CarStatus } from "@/lib/data";
import type { SketchItem } from "@/lib/tajeer";
import { clock12 } from "@/lib/time";

// Persistence state lives at the top of the module: the demo seeds below call persistHandover() while the module is still evaluating.
const STORAGE_KEY = "mk_handover_v2"; // bumped when the demo seeds change, so a browser holding the old copy picks the new seeds up
let storageReady = false;
let storageGeneration = 0; // bumped when saved data replaced the seeds — lets the app re-render once

export const MIN_PHOTOS = 6;
export const MAX_PHOTOS = 12; // the vehicle file alone can supply 9 slots

export type FuelLevel = "empty" | "quarter" | "half" | "threeQuarter" | "full";
export const FUEL_LEVELS: { value: FuelLevel; label: string; labelAr: string }[] = [
  { value: "empty", label: "Empty", labelAr: "فارغ" },
  { value: "quarter", label: "¼", labelAr: "¼" },
  { value: "half", label: "½", labelAr: "½" },
  { value: "threeQuarter", label: "¾", labelAr: "¾" },
  { value: "full", label: "Full", labelAr: "ممتلئ" },
];
export const fuelLabel = (level: FuelLevel, ar: boolean) => {
  const l = FUEL_LEVELS.find(f => f.value === level)!;
  return ar ? l.labelAr : l.label;
};

// Items that have their own dedicated control on the return screen (odometer input, fuel dropdown, damage diagram).
export const RETURN_SPECIAL_KEYS = ["odometer", "fuel", "body"] as const;

// A returned vehicle does NOT go back to "available" automatically: the operator picks one of these (default depends on whether the
// return found any difference).
export type PostReturnStatus = Extract<CarStatus, "available" | "inspection" | "maintenance" | "inactive">;
export const POST_RETURN_STATUSES: { value: PostReturnStatus; labelEn: string; labelAr: string }[] = [
  { value: "available", labelEn: "Available", labelAr: "متاحة" },
  { value: "inspection", labelEn: "Needs inspection", labelAr: "تحتاج فحص" },
  { value: "maintenance", labelEn: "Maintenance", labelAr: "صيانة" },
  { value: "inactive", labelEn: "Out of service", labelAr: "خارج الخدمة" },
];

// Each checklist item has a value scale ordered from worst to best. At return the operator picks the current value from
// that scale (like the fuel dropdown): equal or better than at pickup is accepted, worse is a difference.
export type ItemKind = "condition" | "presence" | "works" | "smoke";
export interface ItemOption { value: string; labelEn: string; labelAr: string }

export const ITEM_OPTIONS: Record<ItemKind, ItemOption[]> = {
  condition: [
    { value: "poor", labelEn: "Poor", labelAr: "سيء" },
    { value: "medium", labelEn: "Medium", labelAr: "متوسط" },
    { value: "good", labelEn: "Good", labelAr: "جيد" },
    { value: "veryGood", labelEn: "Very good", labelAr: "جيد جدًا" },
    { value: "excellent", labelEn: "Excellent", labelAr: "ممتاز" },
  ],
  presence: [
    { value: "absent", labelEn: "Missing", labelAr: "غير موجود" },
    { value: "present", labelEn: "Present", labelAr: "موجود" },
  ],
  works: [
    { value: "broken", labelEn: "Not working", labelAr: "لا يعمل" },
    { value: "works", labelEn: "Works", labelAr: "يعمل" },
  ],
  smoke: [
    { value: "yes", labelEn: "Smoke smell", labelAr: "توجد رائحة" },
    { value: "none", labelEn: "None", labelAr: "لا توجد" },
  ],
};
export const itemRank = (kind: ItemKind, value: string) => ITEM_OPTIONS[kind].findIndex(o => o.value === value);

export interface HandoverItem {
  key: string;
  group: "base" | "dynamic";
  kind: ItemKind;
  value: string; // option code from ITEM_OPTIONS[kind]
  labelEn: string;
  labelAr: string;
  valueEn: string;
  valueAr: string;
}

// Optional equipment recorded on the vehicle file. Only the ones a vehicle actually has appear in its handover checklists.
export const VEHICLE_EQUIPMENT: { key: string; labelEn: string; labelAr: string }[] = [
  { key: "spareKey", labelEn: "Spare key", labelAr: "المفتاح الاحتياطي" },
  { key: "spareTire", labelEn: "Spare tire", labelAr: "الإطار الاحتياطي" },
  { key: "tools", labelEn: "Basic vehicle tools", labelAr: "أدوات السيارة الأساسية" },
  { key: "screen", labelEn: "Screen", labelAr: "الشاشة" },
  { key: "audio", labelEn: "Audio system / radio", labelAr: "النظام الصوتي / الراديو" },
  { key: "power", labelEn: "Power outlet", labelAr: "منفذ الطاقة" },
];
export const ALL_EQUIPMENT_KEYS = VEHICLE_EQUIPMENT.map(e => e.key);

// One current odometer per vehicle: the latest logged reading (pickups/returns/maintenance), else the last maintenance reading.
export const vehicleFileOdometer = (car: Car | null | undefined) =>
  car ? (getOilChangeStatus(car).currentOdometer ?? car.odometerReading ?? 12450 + car.id * 3150) : 47820;

// The vehicle's condition as Tajeer codes (rent-status lookups): the single source for the vehicle file form AND the contract screen,
// so the contract never asks the employee to type what the vehicle file already knows. (Mock values until the Fleet stores them.)
export function vehicleFileRentStatus(car: Car | null | undefined) {
  return {
    ac: 1, radioStereo: 1, screen: 1, speedometer: 5, keys: 5,
    carSeats: 6, tires: 1, spareTire: 1,
    safetyTriangle: 8, fireExtinguisher: 8, firstAidKit: 8, spareTireTools: 8,
    availableFuel: 2, // ¾, same as vehicleFileFuel
    odometerReading: vehicleFileOdometer(car),
  };
}
// The odometer photo saved in the vehicle file ("Odometer & Fuel" slot of the Photos card), when there is one;
// pickup uses it instead of asking the operator for a new photo.
export const vehicleFileOdometerPhoto = (car: Car | null | undefined): string | undefined =>
  getCarPhotos(car)[PHOTO_SLOT_ODOMETER] || undefined;
export const vehicleFileFuel: FuelLevel = "threeQuarter";

// Unified checklist generated from the vehicle file: a fixed mandatory part + a dynamic part built from the equipment
// registered when the vehicle was set up. (Mock values until the Fleet file carries them.)
export function getVehicleFileChecklist(car: Car | null | undefined, damageCount: number): HandoverItem[] {
  const odometer = vehicleFileOdometer(car).toLocaleString();
  const opt = (kind: ItemKind, value: string) => ITEM_OPTIONS[kind].find(o => o.value === value)!;
  const item = (key: string, group: HandoverItem["group"], kind: ItemKind, value: string, labelEn: string, labelAr: string): HandoverItem =>
    ({ key, group, kind, value, labelEn, labelAr, valueEn: opt(kind, value).labelEn, valueAr: opt(kind, value).labelAr });
  // odometer / fuel / body have dedicated controls on both screens; their display values are set below
  const special = (key: string, labelEn: string, labelAr: string, valueEn: string, valueAr: string): HandoverItem =>
    ({ key, group: "base", kind: "presence", value: "present", labelEn, labelAr, valueEn, valueAr });
  const items: HandoverItem[] = [
    special("odometer", "Odometer reading", "قراءة عداد الكيلومترات", `${odometer} km`, `${odometer} كم`),
    special("fuel", "Fuel level", "مستوى الوقود", fuelLabel(vehicleFileFuel, false), fuelLabel(vehicleFileFuel, true)),
    item("tires", "base", "condition", "good", "Tires condition", "حالة الإطارات"),
    item("glass", "base", "condition", "veryGood", "Windshield condition", "حالة الزجاج الأمامي"),
    special("body", "Body & damage diagram", "حالة الهيكل والأضرار", damageCount ? `${damageCount} recorded` : "No damage", damageCount ? `${damageCount} مسجّلة` : "لا أضرار"),
    item("keys", "base", "presence", "present", "Keys", "المفاتيح"),
    item("triangle", "base", "presence", "present", "Warning triangle", "مثلث التحذير"),
    item("firstaid", "base", "presence", "present", "First aid kit", "حقيبة الإسعافات الأولية"),
    item("extinguisher", "base", "presence", "present", "Fire extinguisher", "طفاية الحريق"),
    item("spareKey", "dynamic", "presence", "present", "Spare key", "المفتاح الاحتياطي"),
    item("spareTire", "dynamic", "presence", "present", "Spare tire", "الإطار الاحتياطي"),
    item("tools", "dynamic", "presence", "present", "Basic vehicle tools", "أدوات السيارة الأساسية"),
    item("seats", "dynamic", "condition", "good", "Seats condition", "حالة المقاعد"),
    item("ac", "dynamic", "works", "works", "A/C", "التكييف"),
    item("screen", "dynamic", "works", "works", "Screen", "الشاشة"),
    item("audio", "dynamic", "works", "works", "Audio system / radio", "النظام الصوتي / الراديو"),
    item("power", "dynamic", "works", "works", "Power outlet", "منفذ الطاقة"),
    item("smoke", "dynamic", "smoke", "none", "Smoke smell inside", "رائحة تدخين داخل المركبة"),
  ];
  // Dynamic part: equipment the vehicle doesn't have is not shown as a mandatory check.
  const has = (key: string) => !ALL_EQUIPMENT_KEYS.includes(key) || !car?.equipment || car.equipment.includes(key);
  return items.filter(i => i.group === "base" || has(i.key));
}

// ── Delivery Snapshot (frozen at pickup) ──────────────────────────
export interface DeliverySnapshot {
  readonly id: string;
  readonly contractId: string;
  readonly plate: string;
  readonly createdAt: string;
  readonly operator: string;
  readonly odometer: number;
  readonly fuel: FuelLevel;
  readonly items: readonly HandoverItem[];
  readonly damages: readonly SketchItem[];
  readonly photos: readonly string[]; // vehicle-file photos first, then any new ones taken at pickup
  readonly odometerPhoto?: string; // photo of the reading entered at pickup (from the vehicle file, or attached now)
  readonly baselinePhotoCount: number; // how many of `photos` came from the vehicle file
}

const SNAPSHOTS: DeliverySnapshot[] = [];

export function createDeliverySnapshot(input: Omit<DeliverySnapshot, "id" | "createdAt">): DeliverySnapshot {
  const existing = getDeliverySnapshot(input.contractId);
  if (existing) return existing; // one snapshot per contract, never overwritten
  const snap: DeliverySnapshot = Object.freeze({
    ...input,
    id: `SNP-${input.contractId}`,
    createdAt: new Date().toISOString(),
    items: Object.freeze(input.items.map(i => Object.freeze({ ...i }))),
    damages: Object.freeze(input.damages.map(d => Object.freeze({ ...d }))),
    photos: Object.freeze([...input.photos]),
  });
  SNAPSHOTS.push(snap);
  pushHandoverNotification("pickup_done", snap.contractId);
  persistHandover();
  return snap;
}

export const getDeliverySnapshot = (contractId: string) => SNAPSHOTS.find(s => s.contractId === contractId);

// ── Dispute report (differences found at return) ──────────────────
export interface DisputeDifference {
  key: string;
  labelEn: string;
  labelAr: string;
  beforeEn: string;
  beforeAr: string;
  note: string;
  photo?: string;
}

export type DisputeDecisionType = "accept" | "charge";
export interface DisputeDecision {
  type: DisputeDecisionType; // accept = no charge · charge = bill the customer `amount`
  amount?: number; // SAR
  note: string;
  decidedAt: string;
}

/** Why a return became a dispute: it came back after the due time, over the km cap, or the inspection / equipment / vehicle differs from pickup. */
export type DisputeReason = "late" | "km" | "inspection";

export interface DisputeReport {
  readonly id: string;
  readonly contractId: string;
  readonly snapshotId: string;
  readonly createdAt: string;
  readonly operator: string;
  status: "open" | "resolved"; // the owner rules on it (a fine or none) and that closes the contract
  readonly reasons?: DisputeReason[]; // older records have none: they are inspection disputes
  readonly lateBy?: string; // e.g. "2h 14m", when the return was late
  readonly overKm?: number; // km driven above the contract's cap
  readonly suggestedCharge?: number; // SAR: late fee + extra-km charge the owner starts from
  // Pickup and return happen as usual; the owner sees every dispute / late case, then rules (a fine, or none) and closes the contract, or puts it on hold.
  held?: { note: string; at: string };
  decision?: DisputeDecision;
  readonly differences: DisputeDifference[];
  readonly newDamages: SketchItem[];
  readonly returnOdometer: number;
  readonly returnFuel: FuelLevel;
  readonly returnItems: Record<string, string>; // value picked at return for every checklist item (key → option code), so the whole return report can be shown
  readonly odometerPhoto?: string; // photo of the odometer reading at return
  readonly vehicleStatusAfter?: PostReturnStatus; // status the operator set on the vehicle after this return
  readonly photos: string[];
}

const DISPUTES: DisputeReport[] = [
  // Demo report so the review screen isn't empty (in-memory mock, like the rest of this module)
  {
    id: "DSP-MK-2420", contractId: "MK-2420", snapshotId: "SNP-MK-2420", createdAt: "2026-09-29T10:20:00.000Z", operator: "operator", status: "open", reasons: ["late", "inspection"], lateBy: "2h 14m", suggestedCharge: 70,
    differences: [
      { key: "tires", labelEn: "Tires condition", labelAr: "حالة الإطارات", beforeEn: "Good", beforeAr: "جيد", note: "متوسط / Medium — تآكل ظاهر في الإطار الأمامي الأيسر" },
      { key: "spareKey", labelEn: "Spare key", labelAr: "المفتاح الاحتياطي", beforeEn: "Present", beforeAr: "موجود", note: "غير موجود / Missing" },
    ],
    newDamages: [{ type: "small-scratch", x: 1296, y: 768, note: "خدش سطحي في الباب الأمامي الأيمن / Light scratch on the front right door" }],
    returnOdometer: 21_480, returnFuel: "half", vehicleStatusAfter: "inspection",
    returnItems: { tires: "medium", glass: "veryGood", keys: "present", triangle: "present", firstaid: "present", extinguisher: "present", spareKey: "absent", spareTire: "present", tools: "present", seats: "good", ac: "works", screen: "works", audio: "works", power: "works", smoke: "none" },
    odometerPhoto: CAR_IMAGES["Sonata"]?.[0], photos: (CAR_IMAGES["Sonata"] ?? []).slice(0, 4),
  },
  // A late return the owner already ruled on: fined, contract closed.
  {
    id: "DSP-MK-2424", contractId: "MK-2424", snapshotId: "vehicle-file", createdAt: "2026-10-12T15:40:00.000Z", operator: "operator", status: "resolved",
    reasons: ["late"], lateBy: "1h 45m", suggestedCharge: 35,
    decision: { type: "charge", amount: 35, note: "غرامة تأخير كاملة", decidedAt: "2026-10-12T17:10:00.000Z" },
    differences: [], newDamages: [], returnOdometer: 18_940, returnFuel: "threeQuarter", returnItems: {}, photos: [],
  },
];

export function createDisputeReport(input: Omit<DisputeReport, "id" | "createdAt" | "status" | "decision">): DisputeReport {
  const report: DisputeReport = { ...input, id: `DSP-${input.contractId}`, createdAt: new Date().toISOString(), status: "open" };
  DISPUTES.push(report);
  pushHandoverNotification("dispute_created", report.contractId);
  persistHandover();
  return report;
}

export const getDisputeReport = (contractId: string) => DISPUTES.find(d => d.contractId === contractId);
export const listDisputeReports = () => [...DISPUTES].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
/** Disputes the owner still has to rule on (on hold ones included). */
export const openDisputeCount = () => DISPUTES.filter(d => d.status === "open").length;

/** The owner puts a dispute on hold: the contract stays open until he rules. */
export function holdDisputeReport(id: string, note: string): DisputeReport | undefined {
  const report = DISPUTES.find(d => d.id === id);
  if (!report || report.status === "resolved") return report;
  report.held = { note, at: new Date().toISOString() };
  persistHandover();
  return report;
}

/** Owner's decision on a dispute (a fine, or none). Never edits the vehicle file. Resolving it also closes the contract. */
export function resolveDisputeReport(id: string, decision: Omit<DisputeDecision, "decidedAt">): DisputeReport | undefined {
  const report = DISPUTES.find(d => d.id === id);
  if (!report || report.status === "resolved") return report;
  report.decision = { ...decision, decidedAt: new Date().toISOString() };
  report.status = "resolved";
  report.held = undefined;
  pushHandoverNotification("dispute_resolved", report.contractId);
  setBookingStatus(report.contractId, "completed");
  persistHandover();
  return report;
}

// ── Handover notifications ────────────────────────────────────────
// Pickup task ready · return requested · pickup completed · dispute created · dispute resolved.
// The bell dropdown merges these with its own list. (In-memory mock, like the rest of this module.)
export type HandoverEvent = "pickup_task" | "return_request" | "pickup_done" | "dispute_created" | "dispute_resolved" | "platform_request";

export interface HandoverNotification {
  id: string;
  event: HandoverEvent;
  contractId: string;
  createdAt: string;
  category: "pickup_return" | "disputes" | "contracts";
  href: string;
  titleAr: string; titleEn: string;
  messageAr: string; messageEn: string;
}

const NOTIFICATIONS: HandoverNotification[] = [];

export function pushHandoverNotification(event: HandoverEvent, contractId: string, createdAt: Date = new Date()): HandoverNotification {
  const b = BOOKINGS.find(x => x.id === contractId);
  const who = b ? `${b.customer} · ${b.car} · ${b.plate}` : contractId;
  const base = { id: `hn-${event}-${contractId}-${NOTIFICATIONS.length}`, event, contractId, createdAt: createdAt.toISOString() };
  const templates: Record<HandoverEvent, Omit<HandoverNotification, "id" | "event" | "contractId" | "createdAt">> = {
    pickup_task: {
      category: "pickup_return", href: `/employee/pickup?id=${contractId}`,
      titleAr: `مهمة تسليم جديدة · ${contractId}`, titleEn: `New pickup task · ${contractId}`,
      messageAr: `العقد مؤكد والدفع مكتمل. ${who}${b ? ` · ${b.branch} · ${clock12(b.time)}` : ""}`, messageEn: `Contract confirmed and payment received. ${who}${b ? ` · ${b.branch} · ${clock12(b.time)}` : ""}`,
    },
    return_request: {
      category: "pickup_return", href: `/employee/return?id=${contractId}`,
      titleAr: `طلب استلام مركبة · ${contractId}`, titleEn: `Vehicle return requested · ${contractId}`,
      messageAr: `طلب المكتب استلام المركبة. ${who}`, messageEn: `The office requested the vehicle return. ${who}`,
    },
    pickup_done: {
      category: "pickup_return", href: `/employee/pickup?id=${contractId}`,
      titleAr: `تم تسليم المركبة · ${contractId}`, titleEn: `Vehicle handed over · ${contractId}`,
      messageAr: `حُفظت حالة التسليم للعقد. ${who}`, messageEn: `The pickup snapshot was saved for the contract. ${who}`,
    },
    dispute_created: {
      category: "disputes", href: "/disputes",
      titleAr: `مطالبة مالية جديدة · ${contractId}`, titleEn: `New financial claim · ${contractId}`,
      messageAr: `تأخر أو تجاوز كيلومترات أو اختلافات عند الاستلام. بانتظار قرار المالك. ${who}`, messageEn: `Late return, km over the cap or differences at return. Waiting for the owner. ${who}`,
    },
    platform_request: {
      category: "contracts", href: "/employee/requests",
      titleAr: `طلب حجز جديد من المنصّة · ${contractId}`, titleEn: `New marketplace booking request · ${contractId}`,
      messageAr: "وصل طلب إلى مكتبك — أمامك دقيقة واحدة للقرار.", messageEn: "A request reached your office — you have one minute to decide.",
    },
    dispute_resolved: {
      category: "disputes", href: "/disputes",
      titleAr: `تم البت في المطالبة المالية · ${contractId}`, titleEn: `Financial claim resolved · ${contractId}`,
      messageAr: `سُجّل قرار المكتب. ${who}`, messageEn: `The office decision was recorded. ${who}`,
    },
  };
  const n: HandoverNotification = { ...base, ...templates[event] };
  NOTIFICATIONS.push(n);
  persistHandover();
  return n;
}

export const listHandoverNotifications = () => [...NOTIFICATIONS].sort((a, b) => b.createdAt.localeCompare(a.createdAt));


// Demo pickup snapshot for the demo dispute above, so its pickup report exists (bypasses the "handed over" notification on purpose).
{
  const demoCar = CARS.find(c => c.plate === "DEF 5678");
  const files = (CAR_IMAGES["Sonata"] ?? []).slice(0, 4);
  SNAPSHOTS.push(Object.freeze({
    id: "SNP-MK-2420", contractId: "MK-2420", plate: "DEF 5678", createdAt: "2026-09-27T09:40:00.000Z", operator: "operator",
    odometer: 18_750, fuel: "threeQuarter" as FuelLevel,
    items: getVehicleFileChecklist(demoCar, 0).map(i => i.key === "odometer" ? { ...i, valueEn: "18,750 km", valueAr: "18,750 كم" } : i),
    damages: [], photos: files, baselinePhotoCount: files.length, odometerPhoto: files[0],
  }));
}

// ── Bookings created / advanced by these flows ────────────────────
// A contract issued in the New contract screen becomes a booking (so the pickup / return / contracts lists can show it), and its status
// follows the handover: pending → active when the pickup is confirmed → completed when the return is received with no dispute, or when the owner rules on the dispute.
const ADDED_BOOKINGS: Booking[] = [];

export function addIssuedBooking(b: Booking) {
  if (BOOKINGS.some((x) => x.id === b.id)) return;
  BOOKINGS.unshift(b);
  ADDED_BOOKINGS.push(b);
  persistHandover();
}

function setBookingStatus(contractId: string, status: Booking["status"]) {
  const b = BOOKINGS.find((x) => x.id === contractId);
  if (b && b.status !== status) { b.status = status; persistHandover(); }
}

// ── Handover tasks (operator work queue) ──────────────────────────
// One task per contract per type. Pickup tasks are created when a contract is issued; return tasks when the office requests the return.
// new → assigned (an operator for the branch) → in_progress (operator opened it) → completed · or issue_found (return with differences).
export type TaskType = "pickup" | "return";
export type TaskStatus = "new" | "assigned" | "in_progress" | "completed" | "issue_found";

export interface HandoverTask {
  id: string;
  type: TaskType;
  contractId: string;
  status: TaskStatus;
  createdAt: string;
  assignee?: string; // operator's username
  startedAt?: string;
  completedAt?: string;
  // Contracts created in this session aren't in BOOKINGS: the task carries what the screens need to show.
  info?: Pick<Booking, "customer" | "phone" | "car" | "plate" | "branch" | "date" | "time" | "dropoff" | "kyc" | "pickupPlace" | "returnPlace">;
}

const TASKS: HandoverTask[] = [];

// Operator on duty for a branch (in-memory mock of the assignment rule).
export const OPERATOR_BY_BRANCH: Record<string, string> = { "Riyadh — Olaya": "omar.harbi" };

export function createHandoverTask(type: TaskType, contractId: string, info?: HandoverTask["info"], createdAt: Date = new Date()): HandoverTask {
  const existing = TASKS.find(t => t.type === type && t.contractId === contractId);
  if (existing) return existing;
  const branch = info?.branch ?? BOOKINGS.find(b => b.id === contractId)?.branch ?? "";
  const assignee = OPERATOR_BY_BRANCH[branch];
  const task: HandoverTask = {
    id: `TSK-${type}-${contractId}`, type, contractId, createdAt: createdAt.toISOString(), info,
    status: assignee ? "assigned" : "new", assignee,
  };
  TASKS.push(task);
  pushHandoverNotification(type === "pickup" ? "pickup_task" : "return_request", contractId, createdAt);
  persistHandover();
  return task;
}

export const getHandoverTask = (type: TaskType, contractId: string) => TASKS.find(t => t.type === type && t.contractId === contractId);
export const listHandoverTasks = () => [...TASKS].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

/** The operator opened the task. */
export function startHandoverTask(type: TaskType, contractId: string) {
  const t = getHandoverTask(type, contractId);
  if (t && (t.status === "new" || t.status === "assigned")) { t.status = "in_progress"; t.startedAt = new Date().toISOString(); persistHandover(); }
}

export function completeHandoverTask(type: TaskType, contractId: string, outcome: "completed" | "issue_found" = "completed") {
  const t = getHandoverTask(type, contractId);
  if (t) {
    t.status = outcome; t.completedAt = new Date().toISOString();
    persistHandover();
  }
  // The contract becomes active once the pickup is handed over — even when the booking never had a handover task.
  if (type === "pickup") setBookingStatus(contractId, "active");
  // A return with no dispute closes the contract right away; one with a dispute stays open until the owner rules on it.
  if (type === "return" && outcome === "completed") setBookingStatus(contractId, "completed");
}

/** Contract data for a task: the booking when it exists, otherwise the info stored on the task. */
export function getContractForTask(contractId: string): Booking | undefined {
  const booking = BOOKINGS.find(b => b.id === contractId);
  if (booking) return booking;
  const t = TASKS.find(x => x.contractId === contractId && x.info);
  if (!t?.info) return undefined;
  return { id: contractId, customerInitials: t.info.customer.split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase(), type: t.type, status: "active", amount: 0, ...t.info };
}

// Demo tasks (in-memory): a pickup waiting, a return waiting review, and a finished pickup.
createHandoverTask("pickup", "MK-2419", undefined, new Date(Date.now() - 20 * 60_000));
createHandoverTask("return", "MK-2420", undefined, new Date(Date.now() - 50 * 60_000));
// A late contract whose return the operator is receiving right now (shows as "late · being received" in disputes).
createHandoverTask("return", "MK-2427", undefined, new Date(Date.now() - 15 * 60_000));
startHandoverTask("return", "MK-2427");
{
  const done = createHandoverTask("pickup", "MK-2420", undefined, new Date("2026-09-27T09:00:00.000Z"));
  done.status = "completed"; done.completedAt = "2026-09-27T09:40:00.000Z";
  const ret = getHandoverTask("return", "MK-2420");
  if (ret) { ret.status = "issue_found"; ret.startedAt = "2026-09-29T10:00:00.000Z"; ret.completedAt = "2026-09-29T10:20:00.000Z"; }
}

// A contract whose pickup hasn't been handed over yet is always "pending" (it turns active only when the pickup is confirmed).
for (const t of TASKS) {
  if (t.type !== "pickup" || t.status === "completed") continue;
  const b = BOOKINGS.find(x => x.id === t.contractId);
  if (b && (b.status === "active" || b.status === "late" || b.status === "on-time")) b.status = "pending";
}

// ── Persistence (browser localStorage) ────────────────────────────
// The stores above are module-level mocks. Saving them keeps tasks, snapshots, disputes, notifications and the
// fleet edits made by these flows across a reload. Nothing is read or written until `initHandoverStorage()` has run on the client
// (after hydration), so the first render always matches the server's seed data.

export function persistHandover() {
  if (!storageReady || typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      tasks: TASKS, snapshots: SNAPSHOTS, disputes: DISPUTES, notifications: NOTIFICATIONS,
      cars: CARS.map((c) => ({ id: c.id, status: c.status, equipment: c.equipment })),
      odometer: ODOMETER_LOG,
      bookings: ADDED_BOOKINGS,
      bookingStatus: BOOKINGS.map((b) => [b.id, b.status]),
    }));
  } catch { /* storage full or unavailable: the app keeps working in memory */ }
}

function replaceContents<T>(target: T[], next: T[]) { target.length = 0; target.push(...next); }

/** Loads saved data over the seeds (once) and turns saving on. Returns the generation number (changes when saved data was applied). */
export function initHandoverStorage(): number {
  if (storageReady || typeof window === "undefined") return storageGeneration;
  storageReady = true;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const saved = JSON.parse(raw);
      replaceContents(TASKS, saved.tasks ?? []);
      replaceContents(SNAPSHOTS, (saved.snapshots ?? []).map((s: DeliverySnapshot) => Object.freeze({ ...s, items: Object.freeze([...s.items]), damages: Object.freeze([...s.damages]), photos: Object.freeze([...s.photos]) })));
      replaceContents(DISPUTES, saved.disputes ?? []);
      replaceContents(NOTIFICATIONS, saved.notifications ?? []);
      for (const c of saved.cars ?? []) {
        const car = CARS.find((x) => x.id === c.id);
        if (car) { car.status = c.status; car.equipment = c.equipment; }
      }
      if (Array.isArray(saved.odometer)) replaceContents(ODOMETER_LOG, saved.odometer);
      for (const b of (saved.bookings ?? []) as Booking[]) {
        if (!BOOKINGS.some((x) => x.id === b.id)) BOOKINGS.unshift(b);
        ADDED_BOOKINGS.push(b);
      }
      for (const [id, status] of (saved.bookingStatus ?? []) as [string, Booking["status"]][]) {
        const b = BOOKINGS.find((x) => x.id === id);
        if (b) b.status = status;
      }
      storageGeneration++;
    }
  } catch { /* corrupt data: ignore it and start from the seeds */ }
  return storageGeneration;
}

export const getHandoverStorageGeneration = () => storageGeneration;

/** Forgets everything saved and reloads, so the app starts again from the demo seed data. */
export function resetHandoverStorage() {
  if (typeof window === "undefined") return;
  try { localStorage.removeItem(STORAGE_KEY); } catch { /* ignore */ }
  storageReady = false; // stop the reload from re-saving the current in-memory state
  window.location.reload();
}

// Fleet edits made through lib/data.ts (car status / equipment, odometer log) are saved too.
dataChangeListeners.push(persistHandover);

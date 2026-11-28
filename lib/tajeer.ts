// ─────────────────────────────────────────────────────────────────────────────
//  Maarkbh · مركبة — Tajeer API service layer
//  Mock implementation (MOCK_MODE = true) — swap to real API calls in production
// ─────────────────────────────────────────────────────────────────────────────

const MOCK_MODE = true;

const delay = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
const rand = (min: number, max: number) => Math.floor(Math.random() * (max - min + 1)) + min;

// ─── Types ────────────────────────────────────────────────────────────────────

export type TajeerIdType = 1 | 2 | 3 | 4;
// 1 = Saudi, 2 = Iqama (Resident), 3 = Visitor, 4 = GCC

export type TajeerContractType = 1 | 2 | 3 | 4;
// 1 = daily-no-driver, 2 = hourly-no-driver, 3 = daily-with-driver, 4 = hourly-with-driver

export type DamageType = "small-scratch" | "deep-scratch" | "very-deep-scratch" | "bend-in-body";

export interface SketchItem {
  type: DamageType;
  x: number; // 0–893
  y: number; // 0–429
  note?: string; // Custom description note
  photo?: string; // Data URL of an attached photo
}

export interface TajeerRenter {
  idTypeCode: TajeerIdType;
  idNumber: string;
  mobile: string;
  personAddress: string;
  hijriBirthDate?: number;   // yyyymmdd as integer — Saudi only
  birthDate?: string;        // yyyy-mm-dd — non-Saudi
  email?: string;            // required for Visitor/GCC
  passportNumber?: string;   // required for Visitor outside GCC
  nationalityCode?: number;  // required for Visitor/GCC
  driveLicenseNumber?: string;
  licenseExpiryDate?: string;
  idExpiryDate?: string;
  issuePlaceId?: number;
  idCopyNumber?: string;
}

export interface TajeerAuthorizedDriver {
  idTypeCode: TajeerIdType;
  idNumber: string;
  birthDate?: string;
  hijriBirthDate?: number;
  mobile?: string;
  authorizationStartDate?: string;   // yyyy-mm-dd — optional
  authorizationEndDate?: string;     // yyyy-mm-dd — required when authorizedDriver is set
  authorizationTypeCode?: "internal" | "external";
}

export interface TajeerExtraDriver {
  idTypeCode: TajeerIdType;
  idNumber: string;
  personAddress?: string;
  birthDate?: string;
  hijriBirthDate?: number;
}

export interface TajeerVehicleDetails {
  plateNumber: number;   // digits only
  firstChar: string;     // Arabic letter e.g. "ا"
  secondChar: string;
  thirdChar: string;
  plateType: 1 | 3;     // 1 = private, 3 = private transport
  operationCardNumber?: string;
  operationCardExpiryDate?: string; // yyyy-mm-dd
}

export interface TajeerRentStatus {
  ac: number;                  // 1=Excellent, 2=Good, 3=Weak, 4=Not Working
  radioStereo: number;
  screen: number;
  speedometer: number;         // 4=Not Working, 5=Working
  keys: number;
  carSeats: number;            // 6=Clean, 7=Dirty
  tires: number;               // 1=Excellent, 2=Good, 3=Weak
  spareTire: number;
  safetyTriangle: number;      // 8=Available, 9=Not Available
  fireExtinguisher: number;
  firstAidKit: number;
  spareTireTools: number;
  availableFuel: number;       // 1=Full, 2=3/4, 3=Half, 4=1/4, 5=Empty
  odometerReading: number;
  fuelTypeCode: number;        // 1=Petrol, 2=Diesel, 3=Electric, 4=Hybrid
  enduranceAmount: number;     // deductible — CANNOT be changed after save
  oilChangeKmDistance: number;
  oilChangeDate: string;       // yyyy-mm-dd
  oilType: string;
  sketchInfo?: string;         // JSON string of SketchItem[]
  notes?: string;              // max 130 chars
}

export interface TajeerPaymentDetails {
  rentDayCost?: number;        // required for daily contracts; max 50,000
  rentHourCost?: number;       // required for hourly contracts
  extraKmCost: number;
  fullFuelCost: number;
  discount: number;            // 0–100 %
  paid: number;
  paymentMethodCode?: number;  // required if paid > 0
  otherPaymentMethodCode?: number;
  driverFarePerDay?: number;   // required if contractType = 3
  driverFarePerHour?: number;  // required if contractType = 4
  vehicleTransferCost?: number; // required if receiveBranch ≠ returnBranch
  internationalAuthorizationCost?: number;
  extraDriverCost?: number;
  additionalCoverageCost?: number;
  // الخدمات التكميلية — office-defined extras (wash, fragrance, fuel fill…) with their amounts.
  supplementaryServices?: { name: string; nameEn: string; amount: number }[];
  extendedCoverageId?: number;
}

export interface TajeerSaveContractRequest {
  renter: TajeerRenter;
  authorizedDriver?: TajeerAuthorizedDriver;
  extraDriver?: TajeerExtraDriver;
  vehicleDetails: TajeerVehicleDetails;
  paymentDetails: TajeerPaymentDetails;
  rentStatus: TajeerRentStatus;
  workingBranchId: number;
  receiveBranchId: number;
  returnBranchId: number;
  rentPolicyId: number;
  contractStartDate: string;   // ISO
  contractEndDate: string;
  contractTypeCode: TajeerContractType;
  allowedKmPerDay?: number;
  allowedKmPerHour?: number;
  allowedLateHours: number;
  unlimitedKm?: boolean;
  operatorId: number;
  extendedCoverageId?: number;
}

export interface TajeerPaymentSummary {
  paid: number;
  remaining: number;
  total: number;
  vatAmount?: number;
}

export interface TajeerSaveContractResponse {
  contractNumber: number;
  token: string;
  issuanceURL: string;
  mainPaymentDetails: TajeerPaymentSummary;
  totalPaymentDetails: TajeerPaymentSummary;
}

export interface TajeerBranch {
  id: number;
  nameAr: string;
  nameEn: string;
  city: string;
  address: string;
}

// ─── Rent policy terms — office-selectable, bundled into a named policy ────────
// Not sent to Tajeer directly (only rentPolicyId is), but printed on the
// contract. Kept here so both the contract flow and the policy manager in
// Pricing settings share one option list.
export const RENTAL_POLICY_OPTIONS = {
  extension: [
    { key: "auto_renew", ar: "تجديد تلقائي", en: "Auto-renew" },
    { key: "manual_approval", ar: "يتطلب موافقة المكتب", en: "Manual approval required" },
    { key: "no_extension", ar: "لا يسمح بالتمديد", en: "No extension allowed" },
  ],
  earlyReturn: [
    { key: "no_refund", ar: "بدون استرداد عن الأيام المتبقية", en: "No refund for remaining days" },
    { key: "partial_refund", ar: "استرداد جزئي عن الأيام المتبقية", en: "Partial refund for remaining days" },
    { key: "full_refund", ar: "استرداد كامل عن الأيام المتبقية", en: "Full refund for remaining days" },
  ],
  accidentReport: [
    { key: "police_report_required", ar: "يتطلب محضر شرطة فوري", en: "Immediate police report required" },
    { key: "office_notification", ar: "إبلاغ المكتب خلال 24 ساعة", en: "Notify office within 24 hours" },
  ],
  fuelReturn: [
    { key: "same_level", ar: "إعادة بنفس مستوى الاستلام", en: "Return at pickup level" },
    { key: "full_tank", ar: "إعادة بخزان ممتلئ", en: "Return with full tank" },
    { key: "prepaid", ar: "وقود مسبق الدفع، إرجاع فارغ", en: "Prepaid fuel, return empty" },
  ],
  breakdownReport: [
    { key: "call_office", ar: "الاتصال بالمكتب فوراً", en: "Call the office immediately" },
    { key: "roadside_assistance", ar: "الاتصال بخدمة المساعدة على الطريق", en: "Call roadside assistance" },
  ],
} as const;

export interface TajeerRentPolicy {
  id: number;
  nameAr: string;
  nameEn: string;
  description?: string;
  /** "tajeer" = came from Get All Rent Policies; "custom" = created by the office and saved back to Tajeer. */
  source: "tajeer" | "custom";
  /** Whether this policy is currently selectable on new contracts. At least
   * one rent policy must stay active at all times — enforced by the caller. */
  active: boolean;
  extension: typeof RENTAL_POLICY_OPTIONS.extension[number]["key"];
  earlyReturn: typeof RENTAL_POLICY_OPTIONS.earlyReturn[number]["key"];
  accidentReport: typeof RENTAL_POLICY_OPTIONS.accidentReport[number]["key"];
  fuelReturn: typeof RENTAL_POLICY_OPTIONS.fuelReturn[number]["key"];
  breakdownReport: typeof RENTAL_POLICY_OPTIONS.breakdownReport[number]["key"];
}

export interface TajeerExtendedCoverage {
  id: number;
  nameAr: string;
  nameEn: string;
  description?: string;
  maxCostMultiplier?: number; // coverage cost max = dailyRate * this
}

export interface TajeerContract {
  contractNumber: number;
  contractStatusCode: 1 | 2 | 4; // 1=New, 2=Closed, 4=Active
  renter: TajeerRenter;
  vehicleDetails: TajeerVehicleDetails;
  contractStartDate: string;
  contractEndDate: string;
  mainPaymentDetails: TajeerPaymentSummary;
}

// ─── Lookup tables ────────────────────────────────────────────────────────────

export const TAJEER_LOOKUPS = {
  fuelTypes: [
    { code: 1, ar: "بنزين", en: "Petrol" },
    { code: 2, ar: "ديزل", en: "Diesel" },
    { code: 3, ar: "كهربائي", en: "Electric" },
    { code: 4, ar: "هجين", en: "Hybrid" },
  ],
  availableFuelOptions: [
    { code: 1, ar: "ممتلئ", en: "Full" },
    { code: 2, ar: "ثلاثة أرباع", en: "3/4" },
    { code: 3, ar: "نصف", en: "Half" },
    { code: 4, ar: "ربع", en: "1/4" },
    { code: 5, ar: "فارغ", en: "Empty" },
  ],
  acOptions: [
    { code: 1, ar: "ممتاز", en: "Excellent" },
    { code: 2, ar: "جيد", en: "Good" },
    { code: 3, ar: "ضعيف", en: "Weak" },
    { code: 4, ar: "لا يعمل", en: "Not Working" },
  ],
  workingOptions: [
    { code: 5, ar: "يعمل", en: "Working" },
    { code: 4, ar: "لا يعمل", en: "Not Working" },
  ],
  seatsOptions: [
    { code: 6, ar: "نظيف", en: "Clean" },
    { code: 7, ar: "غير نظيف", en: "Dirty" },
  ],
  tiresOptions: [
    { code: 1, ar: "ممتاز", en: "Excellent" },
    { code: 2, ar: "جيد", en: "Good" },
    { code: 3, ar: "ضعيف", en: "Weak" },
  ],
  availableOptions: [
    { code: 8, ar: "موجود", en: "Available" },
    { code: 9, ar: "غير موجود", en: "Not Available" },
  ],
  idTypes: [
    { code: 1, ar: "هوية وطنية", en: "National ID" },
    { code: 2, ar: "مقيم", en: "Iqama" },
    { code: 3, ar: "زائر", en: "Visitor" },
    { code: 4, ar: "خليجي", en: "GCC" },
  ],
  contractTypes: [
    { code: 1, ar: "يومي بدون سائق", en: "Daily - No Driver" },
    { code: 2, ar: "ساعة بدون سائق", en: "Hourly - No Driver" },
    { code: 3, ar: "يومي مع سائق", en: "Daily - With Driver" },
    { code: 4, ar: "ساعة مع سائق", en: "Hourly - With Driver" },
  ],
} as const;

// ─── Mock API implementations ─────────────────────────────────────────────────

function uuid(): string {
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
  });
}

export interface TajeerOfficeCredentials {
  crNumber: string;
  clientId: string;
  appId: string;
  appKey: string;
  authToken: string;
}

export interface TajeerVerifyResult {
  verified: boolean;
  message?: string;
}

// Verifies an office's registration before any Tajeer call is allowed
// (fetching branches, saving a contract, etc.) — all four Rabet-issued
// credentials plus the CR number must be present. Mock mode just checks
// completeness; the real implementation would call Tajeer's auth/verify
// endpoint with these headers and surface its actual error message.
export async function tajeerVerifyOffice(creds: TajeerOfficeCredentials): Promise<TajeerVerifyResult> {
  if (MOCK_MODE) {
    await delay(rand(900, 1300));
    const missing: string[] = [];
    if (!creds.crNumber) missing.push("crNumber");
    if (!creds.clientId) missing.push("clientId");
    if (!creds.appId) missing.push("appId");
    if (!creds.appKey) missing.push("appKey");
    if (!creds.authToken) missing.push("authToken");
    if (missing.length > 0) {
      return { verified: false, message: `Missing: ${missing.join(", ")}` };
    }
    return { verified: true };
  }
  // Real implementation:
  // const res = await fetch(`${BASE_URL}/office/verify`, {
  //   method: "POST",
  //   headers: { "app-id": creds.appId, "app-key": creds.appKey, Authorization: creds.authToken },
  //   body: JSON.stringify({ crNumber: creds.crNumber, clientId: creds.clientId }),
  // });
  // if (!res.ok) return { verified: false, message: await res.text() };
  // return { verified: true };
  throw new Error("Not implemented");
}

export async function tajeerGetBranches(): Promise<TajeerBranch[]> {
  if (MOCK_MODE) {
    await delay(rand(800, 1000));
    return [
      { id: 1, nameAr: "الرياض — العليا", nameEn: "Riyadh — Olaya", city: "Riyadh", address: "طريق الملك فهد، العليا" },
      { id: 2, nameAr: "جدة — التهليا", nameEn: "Jeddah — Tahlia", city: "Jeddah", address: "شارع التهليا، جدة" },
      { id: 3, nameAr: "الدمام — الفيصلية", nameEn: "Dammam — Al-Faisaliyah", city: "Dammam", address: "شارع الأمير محمد بن فهد، الدمام" },
    ];
  }
  // Real implementation:
  // const res = await fetch(`${BASE_URL}/branch/all`, { headers: TAJEER_HEADERS });
  // return res.json();
  throw new Error("Not implemented");
}

// Module-level store so a policy created in Pricing settings is immediately
// selectable in the contract flow for the rest of the session (no backend
// to persist it to — same in-memory-during-session approach as the rest of
// this mock app's "create" flows).
const mockRentPolicies: TajeerRentPolicy[] = [
  { id: 101, nameAr: "السياسة القياسية", nameEn: "Standard Policy", description: "سياسة التأجير الافتراضية", source: "tajeer", active: true, extension: "auto_renew", earlyReturn: "no_refund", accidentReport: "police_report_required", fuelReturn: "same_level", breakdownReport: "call_office" },
  { id: 102, nameAr: "سياسة الشركات", nameEn: "Corporate Policy", description: "للعملاء المؤسسيين", source: "tajeer", active: true, extension: "manual_approval", earlyReturn: "partial_refund", accidentReport: "office_notification", fuelReturn: "full_tank", breakdownReport: "roadside_assistance" },
];

export async function tajeerGetRentPolicies(): Promise<TajeerRentPolicy[]> {
  if (MOCK_MODE) {
    await delay(rand(800, 1000));
    return [...mockRentPolicies];
  }
  throw new Error("Not implemented");
}

export async function tajeerCreateRentPolicy(policy: Omit<TajeerRentPolicy, "id" | "source" | "active">): Promise<TajeerRentPolicy> {
  if (MOCK_MODE) {
    await delay(rand(400, 700));
    const newPolicy: TajeerRentPolicy = { ...policy, id: Math.max(0, ...mockRentPolicies.map((p) => p.id)) + 1, source: "custom", active: true };
    mockRentPolicies.push(newPolicy);
    return newPolicy;
  }
  throw new Error("Not implemented");
}

export async function tajeerUpdateRentPolicy(id: number, policy: Omit<TajeerRentPolicy, "id" | "source" | "active">): Promise<TajeerRentPolicy> {
  if (MOCK_MODE) {
    await delay(rand(400, 700));
    const index = mockRentPolicies.findIndex((p) => p.id === id);
    if (index === -1) throw new Error("Rent policy not found");
    const updated: TajeerRentPolicy = { ...policy, id, source: mockRentPolicies[index].source, active: mockRentPolicies[index].active };
    mockRentPolicies[index] = updated;
    return updated;
  }
  throw new Error("Not implemented");
}

// Toggling active/inactive is a lightweight status flip, not a full
// Update Contract Payment-style field edit — kept separate from
// tajeerUpdateRentPolicy so the Pricing panel's Toggle doesn't need to
// round-trip the whole policy form. Enforcing "at least one active policy"
// is the caller's job (see toggleRentPolicyActive in the Pricing page).
export async function tajeerSetRentPolicyActive(id: number, active: boolean): Promise<TajeerRentPolicy> {
  if (MOCK_MODE) {
    await delay(rand(200, 400));
    const index = mockRentPolicies.findIndex((p) => p.id === id);
    if (index === -1) throw new Error("Rent policy not found");
    mockRentPolicies[index] = { ...mockRentPolicies[index], active };
    return mockRentPolicies[index];
  }
  throw new Error("Not implemented");
}

export async function tajeerGetExtendedCoverage(): Promise<TajeerExtendedCoverage[]> {
  if (MOCK_MODE) {
    await delay(rand(800, 1000));
    return [
      { id: 201, nameAr: "تغطية أساسية", nameEn: "Basic Coverage", description: "تغطية الحوادث الأساسية", maxCostMultiplier: 1 },
      { id: 202, nameAr: "تغطية شاملة", nameEn: "Comprehensive Coverage", description: "تغطية كاملة بدون تحمل شخصي", maxCostMultiplier: 2 },
      { id: 203, nameAr: "تغطية مميزة", nameEn: "Premium Coverage", description: "تغطية شاملة مع خدمات إضافية", maxCostMultiplier: 2 },
    ];
  }
  throw new Error("Not implemented");
}

export async function tajeerSaveContract(
  data: TajeerSaveContractRequest
): Promise<TajeerSaveContractResponse> {
  if (MOCK_MODE) {
    await delay(rand(1000, 1200));

    const contractNumber = 21000000000000 + rand(100000, 999999);
    const token = uuid();
    const issuanceURL = `https://tajeer.logisti.sa/#/public-contract/${contractNumber}/${token}`;

    const dailyRate = data.paymentDetails.rentDayCost ?? data.paymentDetails.rentHourCost ?? 0;
    const subtotal = dailyRate;
    // Prices are VAT-exclusive — 15% VAT is added on top.
    const vat = Math.round(subtotal * 0.15 * 100) / 100;
    const total = Math.round((subtotal + vat) * 100) / 100;

    return {
      contractNumber,
      token,
      issuanceURL,
      mainPaymentDetails: {
        paid: data.paymentDetails.paid,
        remaining: total - data.paymentDetails.paid,
        total,
        vatAmount: vat,
      },
      totalPaymentDetails: {
        paid: data.paymentDetails.paid,
        remaining: total - data.paymentDetails.paid,
        total,
        vatAmount: vat,
      },
    };
  }
  throw new Error("Not implemented");
}

export async function tajeerGetContract(
  contractNumber: number
): Promise<TajeerContract> {
  if (MOCK_MODE) {
    await delay(rand(800, 1000));
    return {
      contractNumber,
      contractStatusCode: 4, // Active
      renter: {
        idTypeCode: 1,
        idNumber: "1077002211",
        mobile: "966501234567",
        personAddress: "Riyadh",
        hijriBirthDate: 14430109,
      },
      vehicleDetails: {
        plateNumber: 1234,
        firstChar: "ا",
        secondChar: "ب",
        thirdChar: "ج",
        plateType: 1,
      },
      contractStartDate: new Date().toISOString(),
      contractEndDate: new Date(Date.now() + 4 * 24 * 60 * 60 * 1000).toISOString(),
      mainPaymentDetails: {
        paid: 0,
        remaining: 1500,
        total: 1500,
        vatAmount: 195,
      },
    };
  }
  throw new Error("Not implemented");
}

export async function tajeerCancelContract(contractNumber: number, reason: string): Promise<void> {
  if (MOCK_MODE) {
    await delay(rand(800, 1000));
    console.log(`[Tajeer Mock] Contract ${contractNumber} cancelled — reason: ${reason}`);
    return;
  }
  throw new Error("Not implemented");
}

export async function tajeerValidateContract(
  data: TajeerSaveContractRequest
): Promise<void> {
  if (MOCK_MODE) {
    await delay(rand(600, 900));
    // No-op in mock mode
    return;
  }
  throw new Error("Not implemented");
}

export async function tajeerGetContractPDF(
  contractNumber: number
): Promise<Blob> {
  if (MOCK_MODE) {
    await delay(rand(800, 1200));
    // Return minimal PDF bytes
    const pdfContent = `%PDF-1.4\n1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] >>\nendobj\nxref\n0 4\n0000000000 65535 f\n0000000009 00000 n\n0000000058 00000 n\n0000000115 00000 n\ntrailer\n<< /Size 4 /Root 1 0 R >>\nstartxref\n190\n%%EOF`;
    return new Blob([pdfContent], { type: "application/pdf" });
  }
  throw new Error("Not implemented");
}

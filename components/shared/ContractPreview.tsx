"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import Image from "next/image";
import { SketchComponent } from "@/components/shared/SketchComponent";
import type { SketchItem } from "@/lib/tajeer";
import { useOfficeLogo } from "@/lib/officeProfile";
import { clock12 } from "@/lib/time";
import { OFFICE_POLICIES, getApplicableOfficePolicies } from "@/lib/data";

/* LOCKED — intentionally standalone hex literals, not --color-mk-* tokens.
 * This renders the printed/PDF Tajeer contract, a fixed legal document that
 * must not theme-shift with light/dark mode. #69DAD1 (mint) / #4171E2 (blue)
 * match the official brand kit exactly (see branding/.../Identity/PDF/Color.pdf)
 * and also happen to equal --color-mk-mint-500 / --color-mk-blue-500 — same
 * color, just written literal here on purpose for the fixed print output. */

// ─── Types ────────────────────────────────────────────────────────────────────
interface Branch   { id: number; nameAr: string; nameEn: string }
interface Customer { name: string; nameAr: string; phone: string }
interface Car {
  make: string; model: string; year: number; plate: string; type: string; color: string;
  chassisNumber: string; fuelTypeCode: number;
  istamaraNumber: string; istamaraExpiry: string; periodicInspectionExpiry: string;
  insuranceCompany: string; insurancePolicyNumber: string; insuranceExpiry: string; insuranceType: string;
}
interface RentStatus {
  availableFuel?: number; odometerReading?: number; oilType?: string;
  ac?: number; radioStereo?: number; screen?: number; speedometer?: number;
  keys?: number; carSeats?: number; tires?: number; spareTire?: number;
  spareTireTools?: number; safetyTriangle?: number; fireExtinguisher?: number;
  firstAidKit?: number; oilChangeKmDistance?: number; enduranceAmount?: number;
  oilChangeDate?: string;
}
interface LOOKUP { readonly code: number; readonly ar: string; readonly en: string }
interface TAJEER_LOOKUPS_TYPE {
  readonly idTypes: readonly LOOKUP[];
  readonly fuelTypes: readonly LOOKUP[];
  readonly availableFuelOptions: readonly LOOKUP[];
  readonly acOptions: readonly LOOKUP[];
  readonly workingOptions: readonly LOOKUP[];
  readonly seatsOptions: readonly LOOKUP[];
  readonly tiresOptions: readonly LOOKUP[];
  readonly availableOptions: readonly LOOKUP[];
  readonly contractTypes: readonly LOOKUP[];
}

const ESSENTIAL_ADDON_KEYS = ["child", "internet", "delivery", "navigation", "special_needs"];

export interface ContractPreviewProps {
  ar: boolean;
  selectedCustomer: Customer;
  car: Car;
  idTypeCode: number;
  newIdNumber: string;
  renterIdExpiry: string;
  renterLicenseNumber: string;
  renterLicenseExpiry: string;
  renterBirthDate: string;
  renterHijriBirth: string;
  renterIdCopyNumber: string;
  renterAddress: string;
  renterCity?: string;
  renterNationalityCode: string;
  renterEmail: string;
  renterPassport?: string;
  renterLicenseIssuePlace?: string;
  renterBorderNumber?: string;
  contractTypeCode: number;
  contractStartDate: string;
  contractEndDate: string;
  days: number;
  rentDayCost: number;
  rentHourCost: number;
  extraKmCost: number;
  allowedKmPerDay: number;
  allowedKmPerHour: number;
  allowedLateHours: number;
  lateFeePerHour: number;
  unlimitedKm: boolean;
  base: number;
  subtotal: number;
  vat: number;
  total: number;
  advanceAmount: number;
  remaining: number;
  payType: string;
  addons: Record<string, boolean>;
  addonPrices: Record<string, number>;
  /** A marketplace request with a driver: the driver's fee on the contract (before VAT) and the office's daily fee (VAT included). */
  platformDriverFare?: number;
  platformDriverPerDay?: number;
  ADD_ONS: { k: string; nameAr: string; nameEn: string }[];
  /** "essential" | "other" (supplementary) per add-on key, as set in Pricing settings. */
  addonCategory?: Record<string, "essential" | "other">;
  rentStatus: RentStatus;
  sketchItems: SketchItem[];
  receiveBranchId: number;
  returnBranchId: number;
  workingBranchId: number;
  branches: Branch[];
  tajeerResponse: { contractNumber?: string | number; totalPaymentDetails?: { paid: number; remaining: number; total: number } } | null;
  contractStep: string;
  signed: boolean;
  rentPolicies?: { id: number; name?: string; nameAr?: string; nameEn?: string }[];
  rentPolicyId?: number;
  TAJEER_LOOKUPS: TAJEER_LOOKUPS_TYPE;

  // Authorized driver ("المفوض") — shown when the renter isn't the driver
  isRenterDriver: boolean;
  authDriverIdType?: number;
  authDriverIdNumber?: string;
  authDriverBirthDate?: string;
  authDriverMobile?: string;
  authDriverAddress?: string;
  authorizationStartDate?: string;
  authorizationEndDate?: string;
  authorizationTypeCode?: "internal" | "external";
  authorizationCountry?: string;

  // Extra driver
  selectedExtraDriver?: { name: string; nameAr: string; phone: string; licenseNumber?: string; licenseExpiryDate?: string; birthDate?: string } | null;
  extraDriverIdType?: number;
  extraDriverIdNumber?: string;
  extraDriverAddress?: string;
  extraDriverBirthDate?: string;
  extraDriverHijriBirth?: string;

  // Billing & Discounts
  discountPercent?: number;
  discountAmount?: number;
  payMethod?: string;
  otherPayMethod?: string;
  employeeId?: string;

  // Vehicle data
  registrationTypeCode?: 1 | 3;
  operationCardNumber?: string;
  operationCardExpiry?: string;
  vehicleOtherNotes?: string;

  // Insurance
  insuranceAmount?: number;

  // Financial
  internationalAuthorizationCost?: number;
  driverFarePerDay?: number;
  driverFarePerHour?: number;
  vehicleTransferCost?: number;
  fullFuelCost?: number;

  // Cancellation policy — refund % per time-to-pickup tier (the office's Pricing settings)
  cancelTiers?: { k: string; windowEn: string; windowAr: string; refundPct: number }[];

  // Rental policy (already-resolved bilingual text per selection)
  rentalPolicyText?: {
    extension: { ar: string; en: string };
    earlyReturn: { ar: string; en: string };
    accidentReport: { ar: string; en: string };
    fuelReturn: { ar: string; en: string };
    breakdownReport: { ar: string; en: string };
  };
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
const T = (en: string, ar: string, isAr: boolean) => isAr ? ar : en;

const lookup = (arr: readonly LOOKUP[], code?: number, isAr = false) => {
  if (!code && code !== 0) return "—";
  const item = arr.find(o => o.code === code);
  return item ? (isAr ? item.ar : item.en) : "—";
};

// ─── Sub-components ───────────────────────────────────────────────────────────
const SectionHeader = ({ ar: arLabel, en: enLabel }: { ar: string; en: string }) => {
  // The Arabic label is stored as "title - 3"; the number leads the title (at the start edge) as its own element so the bidi algorithm can't reorder it.
  const m = arLabel.match(/^(.*\S)\s*-\s*(\d+)$/);
  const title = m ? m[1] : arLabel;
  return (
    <div style={{
      color: "#0F1430", padding: "0 2px 7px",
      display: "flex", justifyContent: "space-between", alignItems: "center",
      fontSize: 11, fontWeight: 700,
    }}>
      <span style={{ direction: "rtl", display: "inline-flex", alignItems: "center", gap: 6 }}>
        {m && <bdi>{m[2]}</bdi>}
        <span>{title}</span>
      </span>
      <span style={{ direction: "ltr" }}>{enLabel.replace(/^(\d+)-\s*/, "$1 ").replace(/:$/, "")}</span>
    </div>
  );
};

// Hairline cells inside one rounded frame: the grid is nudged 1px out so the last column / row's own rule is clipped by the frame instead of doubling it.
const FieldGrid = ({ children, cols = 4 }: { children: React.ReactNode; cols?: number }) => (
  <div style={{ border: "1px solid #DEDFE6", borderRadius: 10, overflow: "hidden", background: "#fff" }}>
    <div style={{ display: "grid", gridTemplateColumns: `repeat(${cols}, 1fr)`, margin: "0 -1px -1px 0" }}>
      {children}
    </div>
  </div>
);

const Field = ({
  label, labelAr, value, span = 1
}: { label: string; labelAr: string; value?: string | number; span?: number }) => (
  <div style={{
    borderRight: "1px solid #EFF0F4", borderBottom: "1px solid #EFF0F4",
    padding: "9px 12px", gridColumn: span > 1 ? `span ${span}` : undefined,
  }}>
    <div style={{ fontSize: 8.5, color: "#8A8FA8", display: "flex", justifyContent: "space-between", gap: 6 }}>
      <span style={{ direction: "rtl" }}>{labelAr}</span>
      <span style={{ direction: "ltr" }}>{label}</span>
    </div>
    <div style={{ fontSize: 11, fontWeight: 600, color: "#0F1430", marginTop: 4, minHeight: 14 }}>
      {value ?? "—"}
    </div>
  </div>
);

// One charge on the invoice: the Arabic name leads, the English name follows it in grey, the amount sits at the far end.
const AmountRow = ({ ar: arLabel, en: enLabel, amount }: { ar: string; en: string; amount: string }) => (
  <div style={{
    display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12,
    padding: "9px 14px", borderBottom: "1px solid #EFF0F4", fontSize: 11,
  }}>
    <span style={{ direction: "rtl", fontWeight: 600, color: "#0F1430" }}>
      {arLabel} <span style={{ direction: "ltr", unicodeBidi: "isolate", color: "#8A8FA8", fontWeight: 400, fontSize: 10, marginInlineStart: 8 }}>{enLabel}</span>
    </span>
    <strong style={{ direction: "ltr", whiteSpace: "nowrap", color: "#0F1430" }}>{amount}</strong>
  </div>
);

/** The contract is a fixed A4-width document (794px), like the PDF it stands for: on a narrower screen it is shrunk to fit the width instead of
 *  reflowing, so a phone shows the same page layout as the printed contract (just smaller) and nothing wraps or squeezes. */
function FitToWidth({ ar, children }: { ar: boolean; children: ReactNode }) {
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [height, setHeight] = useState<number | null>(null);
  useEffect(() => {
    const o = outer.current;
    const i = inner.current;
    if (!o || !i) return;
    const measure = () => {
      const s = Math.min(1, o.clientWidth / 794);
      setScale(s);
      setHeight(s < 1 ? i.scrollHeight * s : null);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(o);
    ro.observe(i);
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={outer} style={{ direction: "ltr", width: "100%", height: height ?? undefined, overflow: height === null ? undefined : "hidden" }}>
      <div ref={inner} style={{ width: 794, transform: scale < 1 ? `scale(${scale})` : undefined, transformOrigin: "top left", marginLeft: ar && scale === 1 ? "auto" : 0 }}>
        {children}
      </div>
    </div>
  );
}

// Used when the contract carries no tiers of its own (e.g. one issued before they were recorded).
const DEFAULT_CANCEL_TIERS = [
  { k: "t1", windowEn: "24h+ before pickup", windowAr: "قبل 24س+ من التسليم", refundPct: 100 },
  { k: "t2", windowEn: "2 – 24h before", windowAr: "قبل 2 – 24 ساعة", refundPct: 50 },
  { k: "t3", windowEn: "Under 2h", windowAr: "أقل من ساعتين", refundPct: 0 },
];

// The Maarkbh mark closes every page: the page header belongs to the office.
const PageFooter = ({ ar }: { ar: boolean }) => (
  <div style={{
    borderTop: "1px solid #DEDFE6", padding: "6px 16px", marginTop: 8,
    display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12,
    fontSize: 9, color: "#6E738F",
  }}>
    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
      <Image src="/assets/logo-symbol-v2.png" alt="Maarkbh" width={34} height={16} style={{ objectFit: "contain" }} />
    </div>
    <span>{T("This contract is documented under Council of Ministers Resolution No. (41)", "هذا العقد موثّق بموجب قرار مجلس الوزراء رقم (41) وتاريخ هـ13/01/1442", ar)}</span>
    <span style={{ direction: "ltr" }}>maarkbh.com</span>
  </div>
);

// ─── Main Component ───────────────────────────────────────────────────────────
/** A contract's start / end as "YYYY-MM-DD HH:MM": the employee flow stores ISO instants, the customer side and the contract page store
 *  "date time" (or the date alone when no time was recorded); all read the same here, in the viewer's local time. */
function dateTimeLabel(value?: string) {
  if (!value) return "—";
  if (!/^\d{4}-\d{2}-\d{2}T/.test(value)) return clock12(value);
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  const p = (n: number) => String(n).padStart(2, "0");
  return clock12(`${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`);
}

export default function ContractPreview({
  ar,
  selectedCustomer, car, idTypeCode, newIdNumber,
  renterIdExpiry, renterLicenseNumber, renterLicenseExpiry,
  renterBirthDate, renterHijriBirth, renterIdCopyNumber, renterAddress, renterCity, renterNationalityCode,
  contractTypeCode, contractStartDate, contractEndDate, days,
  rentDayCost, rentHourCost, extraKmCost,
  allowedKmPerDay, allowedKmPerHour, allowedLateHours, lateFeePerHour, unlimitedKm,
  base, vat, total, advanceAmount, remaining, payType,
  addons, addonPrices, ADD_ONS, addonCategory, platformDriverFare, platformDriverPerDay,
  rentStatus, sketchItems,
  receiveBranchId, returnBranchId, workingBranchId, branches,
  tajeerResponse, contractStep, signed,
  rentPolicies, rentPolicyId,
  TAJEER_LOOKUPS,
  isRenterDriver, authDriverIdType, authDriverIdNumber, authDriverBirthDate, authDriverMobile, authDriverAddress,
  authorizationStartDate, authorizationEndDate, authorizationTypeCode, authorizationCountry,
  selectedExtraDriver, extraDriverIdType, extraDriverIdNumber, extraDriverAddress, extraDriverBirthDate, extraDriverHijriBirth,
  discountPercent, discountAmount, payMethod, otherPayMethod, employeeId,
  registrationTypeCode, operationCardNumber, operationCardExpiry, vehicleOtherNotes,
  insuranceAmount,
  internationalAuthorizationCost, driverFarePerDay, driverFarePerHour, vehicleTransferCost,
  fullFuelCost,
  rentalPolicyText,
  cancelTiers,
  renterEmail, renterPassport, renterLicenseIssuePlace, renterBorderNumber,
}: ContractPreviewProps) {
  // The office's own logo (Settings → Office Profile); falls back to the Maarkbh mark until one is uploaded.
  const officeLogo = useOfficeLogo();

  const contractNumber = tajeerResponse?.contractNumber ?? "—";
  const isDaily = contractTypeCode === 1 || contractTypeCode === 3;
  const receiveB = branches.find(b => b.id === receiveBranchId);
  const returnB  = branches.find(b => b.id === returnBranchId);
  const workingB = branches.find(b => b.id === workingBranchId);
  const contractTypeName = ar
    ? TAJEER_LOOKUPS.contractTypes.find(t => t.code === contractTypeCode)?.ar
    : TAJEER_LOOKUPS.contractTypes.find(t => t.code === contractTypeCode)?.en;

  const rentPolicyName = (() => {
    if (!rentPolicies || !rentPolicyId) return rentPolicyId ? `#${rentPolicyId}` : "—";
    const p = rentPolicies.find(r => r.id === rentPolicyId);
    if (!p) return `#${rentPolicyId}`;
    return ar ? (p.nameAr ?? p.name ?? `#${rentPolicyId}`) : (p.nameEn ?? p.name ?? `#${rentPolicyId}`);
  })();

  const contractStatus = contractStep === "issued" ? T("Closed · مغلق", "مغلق", ar) : T("New", "جديد", ar);

  const plateFull = car.plate;

  // Fuel / tech condition helpers
  const fuelLabel = lookup(TAJEER_LOOKUPS.availableFuelOptions, rentStatus.availableFuel, ar);
  const acLabel   = lookup(TAJEER_LOOKUPS.acOptions, rentStatus.ac, ar);
  const radioLabel = lookup(TAJEER_LOOKUPS.acOptions, rentStatus.radioStereo, ar);
  const screenLabel = lookup(TAJEER_LOOKUPS.acOptions, rentStatus.screen, ar);
  const speedoLabel = lookup(TAJEER_LOOKUPS.workingOptions, rentStatus.speedometer, ar);
  const keysLabel   = lookup(TAJEER_LOOKUPS.workingOptions, rentStatus.keys, ar);
  const seatsLabel  = lookup(TAJEER_LOOKUPS.seatsOptions, rentStatus.carSeats, ar);
  const tiresLabel  = lookup(TAJEER_LOOKUPS.tiresOptions, rentStatus.tires, ar);
  const spareLabel  = lookup(TAJEER_LOOKUPS.tiresOptions, rentStatus.spareTire, ar);
  const spareToolsLabel = lookup(TAJEER_LOOKUPS.availableOptions, rentStatus.spareTireTools, ar);
  const triangleLabel   = lookup(TAJEER_LOOKUPS.availableOptions, rentStatus.safetyTriangle, ar);
  const fireLabel       = lookup(TAJEER_LOOKUPS.availableOptions, rentStatus.fireExtinguisher, ar);
  const firstAidLabel   = lookup(TAJEER_LOOKUPS.availableOptions, rentStatus.firstAidKit, ar);

  const pageStyle: React.CSSProperties = {
    background: "#fff", color: "#0F1430", fontFamily: "'Madani Arabic', 'Inter', 'Segoe UI', Arial, sans-serif",
    fontSize: 11, direction: "rtl", width: 794,
    borderBottom: "1px solid #DEDFE6", marginBottom: 16,
  };

  const pageBreak: React.CSSProperties = {
    pageBreakBefore: "always", paddingTop: 8, marginTop: 16,
  };

  return (
    <div style={{ background: "#EFF0F4", width: "100%" }}>
    <FitToWidth ar={ar}>

      {/* ── PAGE 1 ──────────────────────────────────────────────────── */}
      <div style={pageStyle}>

        {/* Header — three equal-weight columns so the title stays centred whatever the side content is:
            Maarkbh mark (start/right) · title with the contract no. under it · the office's own logo (end/left). */}
        <div style={{
          display: "grid", gridTemplateColumns: "1fr auto 1fr", alignItems: "center", columnGap: 24,
          padding: "18px 22px 14px", borderBottom: "1px solid #DEDFE6", marginBottom: 6,
        }}>
          {/* The office's own logo takes the start side; the Maarkbh mark moved to the footer. */}
          <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "flex-start", gap: 3 }}>
            {officeLogo && (
              <Image src={officeLogo} alt="Office logo" width={140} height={77} unoptimized style={{ objectFit: "contain", maxWidth: 140, maxHeight: 77 }} />
            )}
          </div>

          <div style={{ textAlign: "center" }}>
            <div style={{ fontSize: 15, fontWeight: 800, color: "#0F1430", lineHeight: 1.4 }}>عقد تأجير سيارة</div>
            <div style={{ fontSize: 13, fontWeight: 700, color: "#0F1430", direction: "ltr" }}>Car Lease Contract</div>
            <div style={{ marginTop: 2, direction: "ltr", display: "flex", justifyContent: "center", alignItems: "baseline", gap: 8 }}>
              <span style={{ fontSize: 9, color: "#6E738F" }}>Contract No. / رقم العقد</span>
              <span style={{ fontSize: 13, fontWeight: 800, color: "#0F1430", fontFamily: "monospace", letterSpacing: 1 }}>
                {contractNumber}
              </span>
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "flex-end", gap: 3 }}>
            <div style={{ fontSize: 9, color: "#6E738F", textAlign: "end" }}>
              بموجب قرار مجلس الوزراء رقم (41)
            </div>
          </div>
        </div>

        {/* ── Section 1: Contract Information ── */}
        <div style={{ margin: "14px 14px 0" }}>
          <SectionHeader ar="بيانات العقد - 1" en="1- Contract Information:" />
          <FieldGrid cols={4}>
            <Field label="Contract Number" labelAr="رقم العقد" value={contractNumber} />
            <Field label="Contract Location" labelAr="مكان إبرام العقد"
              value={ar ? (workingB?.nameAr ?? "—") : (workingB?.nameEn ?? "—")} />
            <Field label="Start Date/Time" labelAr="تاريخ ووقت بداية العقد" value={dateTimeLabel(contractStartDate)} />
            <Field label="End Date/Time" labelAr="تاريخ ووقت نهاية العقد" value={dateTimeLabel(contractEndDate)} />
            <Field label="Contract Type" labelAr="نوع العقد" value={contractTypeName} />
            <Field label="Contract Status" labelAr="حالة العقد" value={contractStatus} />
            <Field label="Data Entry (Employee)" labelAr="مدخل البيانات (ID الموظف)" value={employeeId || "EMP-102"} />
            <Field label="Extension Number" labelAr="رقم التمديد" value="—" />
          </FieldGrid>
        </div>

        {/* ── Section 2: Lessor Information ── */}
        <div style={{ margin: "14px 14px 0" }}>
          <SectionHeader ar="بيانات المؤجر (الطرف الأول) - 2" en="2- Lessor Information: (First Party)" />
          <FieldGrid cols={4}>
            <Field label="Name" labelAr="الاسم" value="مركبة — Maarkbh" span={2} />
            <Field label="Phone/Mobile" labelAr="الهاتف/الجوال" value="+966 XX XXX XXXX" />
            <Field label="License Category" labelAr="فئة الترخيص" value="B" />
            <Field label="License No." labelAr="رقم الترخيص" value="—" />
            <Field label="E-mail" labelAr="البريد الإلكتروني" value="info@maarkbh.com" />
            <Field label="CR No." labelAr="السجل التجاري" value="—" />
            <Field label="VAT Reg. No." labelAr="الرقم الضريبي" value="—" />
            <Field label="Address" labelAr="العنوان"
              value={ar ? (workingB?.nameAr ?? "الرياض") : (workingB?.nameEn ?? "Riyadh")} span={2} />
          </FieldGrid>
        </div>

        {/* ── Section 3: Lessee Information ── */}
        <div style={{ margin: "14px 14px 0" }}>
          <SectionHeader ar="بيانات المستأجر (الطرف الثاني) - 3" en="3- Lessee Information: (Second Party)" />
          <FieldGrid cols={4}>
            <Field label="Name" labelAr="الاسم"
              value={`${selectedCustomer.nameAr}  /  ${selectedCustomer.name}`} span={2} />
            <Field label="ID Type" labelAr="نوع الهوية"
              value={ar
                ? TAJEER_LOOKUPS.idTypes.find(t => t.code === idTypeCode)?.ar
                : TAJEER_LOOKUPS.idTypes.find(t => t.code === idTypeCode)?.en} />
            <Field label="ID No." labelAr="رقم الهوية" value={newIdNumber} />
            <Field label="Version No." labelAr="رقم نسخة الهوية" value={renterIdCopyNumber || "—"} />
            <Field label="ID Expire Date" labelAr="انتهاء الهوية" value={renterIdExpiry || "—"} />
            <Field label="Date of Birth" labelAr="تاريخ الميلاد"
              value={renterBirthDate || renterHijriBirth || "—"} />
            <Field label="Nationality" labelAr="الجنسية"
              value={renterNationalityCode ? `${renterNationalityCode}` : "Saudi Arabia"} />
            <Field label="Mobile No." labelAr="رقم الجوال" value={selectedCustomer.phone} />
            <Field label="License No." labelAr="رقم الرخصة" value={renterLicenseNumber || "—"} />
            <Field label="License Expiry" labelAr="انتهاء الرخصة" value={renterLicenseExpiry || "—"} />
            <Field label="License Type" labelAr="نوع الرخصة" value="Private / خصوصي" />
            <Field label="City" labelAr="المدينة" value={renterCity || "Riyadh"} />
            <Field label="Address" labelAr="العنوان" value={renterAddress || "Riyadh"} />
            <Field label="E-mail" labelAr="البريد الإلكتروني" value={renterEmail || "—"} span={2} />
            {idTypeCode === 3 && (
              <>
                <Field label="Passport No." labelAr="رقم الجواز" value={renterPassport || "—"} />
                <Field label="Border No." labelAr="رقم الحدود" value={renterBorderNumber || "—"} />
              </>
            )}
            {(idTypeCode === 3 || idTypeCode === 4) && (
              <Field label="License Issue Place" labelAr="مكان إصدار الرخصة" value={renterLicenseIssuePlace || "—"} />
            )}
          </FieldGrid>
          {/* Notes (the signatures are only in the closing Signatures section) */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr", border: "1px solid #DEDFE6", borderRadius: 10, overflow: "hidden", marginTop: 14, background: "#EFF0F4" }}>
            <div style={{ padding: "10px 12px", background: "#fff" }}>
              <div style={{ fontSize: 9, color: "#6E738F", marginBottom: 6 }}>ملاحظات / Notes</div>
              <div style={{ minHeight: 28 }} />
            </div>
          </div>
        </div>

        {/* ── Section 4a: Authorized Driver ("المفوض") ── */}
        {!isRenterDriver && (
          <div style={{ margin: "14px 14px 0" }}>
            <SectionHeader ar="بيانات السائق المفوض (التأجير مع سائق)" en="Authorized Driver Information:" />
            <FieldGrid cols={4}>
              <Field label="ID Type" labelAr="نوع الهوية (مواطن/مقيم)"
                value={ar
                  ? TAJEER_LOOKUPS.idTypes.find(t => t.code === authDriverIdType)?.ar
                  : TAJEER_LOOKUPS.idTypes.find(t => t.code === authDriverIdType)?.en} />
              <Field label="ID No." labelAr="رقم الهوية" value={authDriverIdNumber || "—"} />
              <Field label="Date of Birth" labelAr="تاريخ الميلاد (هجري/ميلادي)" value={authDriverBirthDate || "—"} />
              <Field label="Mobile No." labelAr="رقم الجوال" value={authDriverMobile || "—"} />
              <Field label="Address" labelAr="العنوان" value={authDriverAddress || "الرياض"} />
              <Field label="Authorization Start" labelAr="بداية التفويض" value={authorizationStartDate || "—"} />
              <Field label="Authorization End (Auto 6 mo)" labelAr="نهاية التفويض (تلقائي 6 شهور)" value={authorizationEndDate || "—"} />
              <Field label="Authorization Type" labelAr="نوع التفويض"
                value={authorizationTypeCode === "external" ? T("External / خارجي", "خارجي", ar) : T("Internal / داخلي", "داخلي", ar)} />
              {authorizationTypeCode === "external" && (
                <Field label="Country Code / Countries" labelAr="رمز الدولة (التفويض الخارجي)" value={authorizationCountry || "—"} span={2} />
              )}
            </FieldGrid>
          </div>
        )}

        {/* ── Section 4b: Extra Driver ── */}
        <div style={{ margin: "14px 14px 0" }}>
          <SectionHeader ar="بيانات السائق الإضافي" en="Additional Driver Information:" />
          <FieldGrid cols={4}>
            <Field label="Name" labelAr="الاسم"
              value={addons.driver && selectedExtraDriver ? `${selectedExtraDriver.nameAr} / ${selectedExtraDriver.name}` : "—"} span={2} />
            <Field label="ID Type" labelAr="نوع الهوية"
              value={addons.driver
                ? (ar ? TAJEER_LOOKUPS.idTypes.find(t => t.code === extraDriverIdType)?.ar : TAJEER_LOOKUPS.idTypes.find(t => t.code === extraDriverIdType)?.en)
                : "—"} />
            <Field label="ID No." labelAr="رقم الهوية" value={addons.driver ? (extraDriverIdNumber || "—") : "—"} />
            <Field label="Date of Birth" labelAr="تاريخ الميلاد (هجري/ميلادي)"
              value={addons.driver ? (extraDriverBirthDate || extraDriverHijriBirth || selectedExtraDriver?.birthDate || "—") : "—"} />
            <Field label="License No." labelAr="رقم الرخصة" value={addons.driver ? (selectedExtraDriver?.licenseNumber || "—") : "—"} />
            <Field label="License Expiry" labelAr="انتهاء الرخصة" value={addons.driver ? (selectedExtraDriver?.licenseExpiryDate || "—") : "—"} />
            <Field label="Mobile No." labelAr="رقم الجوال" value={addons.driver ? (selectedExtraDriver?.phone || "—") : "—"} />
            <Field label="Address" labelAr="العنوان" value={addons.driver ? (extraDriverAddress || "—") : "—"} span={2} />
          </FieldGrid>
        </div>

        {/* ── Section 4c: Additional Services ── */}
        <div style={{ margin: "14px 14px 0" }}>
          <SectionHeader ar="الخدمات الاضافية" en="Additional Services" />
          <FieldGrid cols={5}>
            <Field label="Child seat (SAR)" labelAr="مقعد اطفال (الكم)"
              value={(addons.child ? (addonPrices.child ?? 0) : 0).toFixed(1)} />
            <Field label="Internet (SAR)" labelAr="الانترنت (الكم)"
              value={(addons.internet ? (addonPrices.internet ?? 0) : 0).toFixed(1)} />
            <Field label="Car delivery (SAR)" labelAr="قيمة توصيل السيارة (الكم)"
              value={(addons.delivery ? (addonPrices.delivery ?? 0) : 0).toFixed(1)} />
            <Field label="Navigation system (SAR)" labelAr="نظام الملاحة (الكم)"
              value={(addons.navigation ? (addonPrices.navigation ?? 0) : 0).toFixed(1)} />
            <Field label="Disability assistance (SAR)" labelAr="وسائل خاصة لذوي الإعاقة (الكم)"
              value={(addons.special_needs ? (addonPrices.special_needs ?? 0) : 0).toFixed(1)} />
          </FieldGrid>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", border: "1px solid #DEDFE6", borderRadius: 10, overflow: "hidden", marginTop: 14, columnGap: 1, background: "#EFF0F4" }}>
            <div style={{ padding: "10px 12px", background: "#fff" }}>
              <div style={{ fontSize: 9, color: "#6E738F", display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                <span style={{ direction: "rtl" }}>قيمة تفويض سائق إضافي</span>
                <span style={{ direction: "ltr" }}>Additional Driver Authorization</span>
              </div>
              <div style={{ fontSize: 12, fontWeight: 700, color: "#0F1430" }}>
                {(0).toFixed(1)} SAR
              </div>
            </div>
          </div>
        </div>

        {/* ── Section 5: Car Info ── */}
        <div style={{ margin: "14px 14px 10px" }}>
          <SectionHeader ar="بيانات المركبة - 5" en="5- Car Information" />
          <FieldGrid cols={4}>
            <Field label="Name (Model)" labelAr="الموديل" value={`${car.make} ${car.model}`} />
            <Field label="Manufacture Year" labelAr="سنة الصنع" value={String(car.year)} />
            <Field label="Color" labelAr="اللون" value={car.color || "—"} />
            <Field label="Plate No. & Letters" labelAr="رقم اللوحة والأحرف" value={`${plateFull} (حرف 1 · حرف 2 · حرف 3)`} />
            <Field label="Plate Type (Reg. Code)" labelAr="نوع اللوحة (رمز نوع التسجيل)"
              value={registrationTypeCode === 3 ? T("Private transport / نقل خاص", "نقل خاص", ar) : T("Private / خصوصي", "خصوصي", ar)} />
            <Field label="Car Type" labelAr="نوع السيارة" value={car.type || "—"} />
            <Field label="Chassis No. (VIN)" labelAr="رقم الشاسيه (VIN)" value={car.chassisNumber || "—"} />
            <Field label="Fuel Type" labelAr="نوع الوقود" value={lookup(TAJEER_LOOKUPS.fuelTypes, car.fuelTypeCode, ar)} />
            <Field label="Istamara No." labelAr="رقم الاستمارة" value={car.istamaraNumber || "—"} />
            <Field label="Istamara Expiry" labelAr="انتهاء الاستمارة" value={car.istamaraExpiry || "—"} />
            <Field label="Periodic Inspection Expiry" labelAr="انتهاء الفحص الدوري" value={car.periodicInspectionExpiry || "—"} />
            <Field label="Operation Card No." labelAr="رقم بطاقة التشغيل" value={operationCardNumber || "—"} />
            <Field label="Operation Card Expiry" labelAr="تاريخ انتهاء بطاقة التشغيل" value={operationCardExpiry || "—"} />
            <Field label="Insurance Company" labelAr="شركة التأمين" value={car.insuranceCompany || "—"} />
            <Field label="Insurance Policy No." labelAr="رقم وثيقة التأمين" value={car.insurancePolicyNumber || "—"} />
            <Field label="Insurance Expiry" labelAr="انتهاء التأمين" value={car.insuranceExpiry || "—"} />
            <Field label="Insurance Type" labelAr="نوع التأمين"
              value={car.insuranceType === "شامل" ? T("Comprehensive / شامل", "شامل", ar) : T("Third Party / ضد الغير", "ضد الغير", ar)} />
            <Field label="Insurance Amount" labelAr="مبلغ التأمين" value={`${(insuranceAmount ?? 0).toLocaleString()} SAR`} />
            <Field label="Endurance Amount (Fixed)" labelAr="مبلغ التحمل (ثابت لا يتغير)"
              value={`${rentStatus.enduranceAmount ?? 0} SAR`} />
            <Field label="Next Oil Change" labelAr="موعد استدعاء الزيت القادم"
              value={rentStatus.oilChangeDate || "—"} />
            <Field label="Other" labelAr="أخرى" value={vehicleOtherNotes || "—"} span={2} />
          </FieldGrid>
        </div>

        <PageFooter ar={ar} />

      </div>{/* end page 1 */}


      {/* ── PAGE 2 ──────────────────────────────────────────────────── */}
      <div style={{ ...pageStyle, ...pageBreak }}>

        {/* Mini header */}
        <div style={{
          display: "flex", justifyContent: "space-between", alignItems: "center",
          padding: "14px 20px 10px", borderBottom: "1px solid #DEDFE6", marginBottom: 8,
        }}>
          <div style={{ minWidth: 40, display: "flex", alignItems: "center" }}>{officeLogo && <Image src={officeLogo} alt="Office logo" width={40} height={28} unoptimized style={{ objectFit: "contain", maxHeight: 28 }} />}</div>
          <div style={{ fontSize: 12, fontWeight: 700, color: "#0F1430" }}>
            عقد تأجير سيارة &nbsp;/&nbsp; Car Lease Contract &nbsp;
            <span style={{ background: "#EFF0F4", color: "#0F1430", padding: "1px 8px", borderRadius: 3, fontSize: 10 }}>(2)</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div style={{ fontSize: 10, color: "#0F1430", fontFamily: "monospace" }}>{contractNumber}</div>
          </div>
        </div>

        {/* ── Section 6: Lease Info ── */}
        <div style={{ margin: "0 14px 12px" }}>
          <SectionHeader ar="خصائص ومعلومات الإيجار - 6" en="6- Lease Information:" />
          <FieldGrid cols={4}>
            <Field label="Rental Type Code" labelAr="رمز نوع التأجير" value={contractTypeName} />
            <Field label="Lease Term (days)" labelAr="مدة الإيجار" value={isDaily ? (days === 1 ? (ar ? "يوم واحد" : "1 day") : `${days} ${ar ? "أيام" : "days"}`) : `${days} ${ar ? "ساعات" : "hours"}`} />
            <Field label="Daily Rent Rate" labelAr="تعرفة التأجير اليومي" value={`${rentDayCost} SAR`} />
            <Field label="Hourly Rent Rate" labelAr="تعرفة التأجير بالساعة" value={`${rentHourCost} SAR`} />
            <Field label="Allowed KM / Day" labelAr="عدد الكيلو المسموح باليوم" value={unlimitedKm ? T("Unlimited", "غير محدود", ar) : `${allowedKmPerDay} km`} />
            <Field label="Allowed KM / Hour" labelAr="عدد الكيلو المسموح بالساعة" value={unlimitedKm ? T("Unlimited", "غير محدود", ar) : `${allowedKmPerHour} km`} />
            <Field label="Unlimited KM (Optional)" labelAr="كيلومتر مفتوح" value={unlimitedKm ? T("Yes / نعم", "نعم", ar) : T("No / لا", "لا", ar)} />
            <Field label="Extra KM Cost" labelAr="تكلفة الكيلومتر الزائد" value={`${extraKmCost} SAR/km`} />
            <Field label="Delay Hours Allowed" labelAr="ساعات التأخير المسموحة" value={`${allowedLateHours} hr`} />
            <Field label="Delay Fare/Hour" labelAr="أجرة التأخير/ساعة" value={`${lateFeePerHour} SAR/hr`} />
            <Field label="Pickup Location Code" labelAr="رمز موقع الاستلام" value={ar ? (receiveB?.nameAr ?? "—") : (receiveB?.nameEn ?? "—")} />
            <Field label="Return Location Code" labelAr="رمز موقع التسليم" value={ar ? (returnB?.nameAr ?? "—") : (returnB?.nameEn ?? "—")} />
            <Field label="Issue Branch Code" labelAr="رمز الفرع المبرم للعقد" value={ar ? (workingB?.nameAr ?? "—") : (workingB?.nameEn ?? "—")} />
            <Field label="Rent Policy Code" labelAr="رمز السياسة" value={rentPolicyName} />
            <Field label="Additional Coverage Code/Cost" labelAr="رمز التغطية الإضافية (باليوم)"
              value={addons.insurance ? `${addonPrices.insurance ?? 50} SAR/day` : T("None", "غير مختارة", ar)} span={2} />
          </FieldGrid>
        </div>

        {/* ── Section 7: Car Receipt (Handover) ── */}
        <div style={{ margin: "0 14px 12px" }}>
          <SectionHeader ar="بيانات استلام السيارة - 7" en="7- Car Receipt Information:" />
          <FieldGrid cols={3}>
            <Field label="Exit Location" labelAr="موقع الخروج"
              value={ar ? (receiveB?.nameAr ?? "—") : (receiveB?.nameEn ?? "—")} />
            <Field label="Fuel at Handover" labelAr="الوقود عند الاستلام" value={fuelLabel} />
            <Field label="Odometer at Exit" labelAr="العداد عند الخروج"
              value={`${(rentStatus.odometerReading ?? 0).toLocaleString()} km`} />
          </FieldGrid>
        </div>

        {/* ── Section 8: Car Return ── */}
        <div style={{ margin: "0 14px 12px" }}>
          <SectionHeader ar="بيانات تسليم السيارة - 8" en="8- Car Return Information:" />
          <FieldGrid cols={3}>
            <Field label="Return Location" labelAr="موقع الوصول"
              value={ar ? (returnB?.nameAr ?? "—") : (returnB?.nameEn ?? "—")} />
            <Field label="Fuel at Return" labelAr="الوقود عند التسليم" value="—" />
            <Field label="Odometer at Return" labelAr="العداد عند الدخول" value="—" />
          </FieldGrid>
        </div>

        {/* ── Section 9: Leasing Policy ── */}
        <div style={{ margin: "0 14px 12px" }}>
          <SectionHeader ar="سياسة الإيجار - 9" en="9- Leasing Policy" />
          <div style={{ border: "1px solid #DEDFE6", borderRadius: 10, padding: "10px 14px" }}>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, fontSize: 10 }}>
              <div>
                <strong>Fuel Return Policy / سياسة إعادة الوقود:</strong>
                <p style={{ margin: "2px 0 0", color: "#2D335A" }}>
                  {rentalPolicyText ? (ar ? rentalPolicyText.fuelReturn.ar : rentalPolicyText.fuelReturn.en) : "—"}
                </p>
              </div>
              <div>
                <strong>Contract Extension / آلية تمديد العقد:</strong>
                <p style={{ margin: "2px 0 0", color: "#2D335A" }}>
                  {rentalPolicyText ? (ar ? rentalPolicyText.extension.ar : rentalPolicyText.extension.en) : "—"}
                </p>
              </div>
              <div>
                <strong>Early Return Policy / سياسة الإرجاع المبكر:</strong>
                <p style={{ margin: "2px 0 0", color: "#2D335A" }}>
                  {rentalPolicyText ? (ar ? rentalPolicyText.earlyReturn.ar : rentalPolicyText.earlyReturn.en) : "—"}
                </p>
              </div>
              <div>
                <strong>Accident Reporting / سياسة الإبلاغ عن حوادث:</strong>
                <p style={{ margin: "2px 0 0", color: "#2D335A" }}>
                  {rentalPolicyText ? (ar ? rentalPolicyText.accidentReport.ar : rentalPolicyText.accidentReport.en) : "—"}
                </p>
              </div>
              <div>
                <strong>Breakdown Reporting / سياسة الإبلاغ عن أعطال:</strong>
                <p style={{ margin: "2px 0 0", color: "#2D335A" }}>
                  {rentalPolicyText ? (ar ? rentalPolicyText.breakdownReport.ar : rentalPolicyText.breakdownReport.en) : "—"}
                </p>
              </div>
              {/* Undefined = contract issued before tiers were recorded (default tiers); [] = cancellation policies switched off */}
              {(cancelTiers ?? DEFAULT_CANCEL_TIERS).length > 0 && <div>
                <strong>Cancellation Policy / سياسة الإلغاء:</strong>
                {(cancelTiers ?? DEFAULT_CANCEL_TIERS).map((t) => (
                  <p key={t.k} style={{ margin: "2px 0 0", color: "#2D335A" }}>
                    {ar ? t.windowAr : t.windowEn}: {t.refundPct > 0 ? (ar ? `استرداد ${t.refundPct}٪` : `${t.refundPct}% refund`) : (ar ? "بدون استرداد" : "No refund")}
                  </p>
                ))}
              </div>}
            </div>
          </div>
        </div>

        {/* ── Section 10: Additional Office Policies — the office's own
             operational terms, separate from Tajeer's mandatory leasing
             policy in Section 9 above. Snapshotted as-of issuance date. ── */}
        {(() => {
          const officePolicies = getApplicableOfficePolicies(OFFICE_POLICIES, workingBranchId || undefined);
          if (officePolicies.length === 0) return null;
          return (
            <div style={{ margin: "0 14px 12px" }}>
              <SectionHeader ar="سياسات إضافية خاصة بالمكتب - 10" en="10- Additional Office Policies" />
              <div style={{ border: "1px solid #DEDFE6", borderRadius: 10, padding: "10px 14px" }}>
                <p style={{ margin: "0 0 8px", fontSize: 9, color: "#6E738F" }}>
                  Set by the rental office, in addition to — and not a substitute for — the mandatory Tajeer leasing policy above.
                  {" / "}
                  شروط تشغيلية يضعها مكتب التأجير، تُضاف إلى سياسة تأجير الإلزامية أعلاه ولا تحل محلها.
                </p>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, fontSize: 10 }}>
                  {officePolicies.map((p) => (
                    <div key={p.id}>
                      <strong>{p.nameEn} / {p.nameAr}:</strong>
                      <p style={{ margin: "2px 0 0", color: "#2D335A" }}>{ar ? p.textAr : p.textEn}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          );
        })()}

        <PageFooter ar={ar} />

      </div>{/* end page 2 */}


      {/* ── PAGE 3 ──────────────────────────────────────────────────── */}
      <div style={{ ...pageStyle, ...pageBreak }}>

        {/* Mini header */}
        <div style={{
          display: "flex", justifyContent: "space-between", alignItems: "center",
          padding: "14px 20px 10px", borderBottom: "1px solid #DEDFE6", marginBottom: 8,
        }}>
          <div style={{ minWidth: 40, display: "flex", alignItems: "center" }}>{officeLogo && <Image src={officeLogo} alt="Office logo" width={40} height={28} unoptimized style={{ objectFit: "contain", maxHeight: 28 }} />}</div>
          <div style={{ fontSize: 12, fontWeight: 700, color: "#0F1430" }}>
            عقد تأجير سيارة &nbsp;/&nbsp; Car Lease Contract &nbsp;
            <span style={{ background: "#EFF0F4", color: "#0F1430", padding: "1px 8px", borderRadius: 3, fontSize: 10 }}>(3)</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div style={{ fontSize: 10, color: "#0F1430", fontFamily: "monospace" }}>{contractNumber}</div>
          </div>
        </div>

        {/* ── Section 10: Technical Condition ── */}
        <div style={{ margin: "0 14px 12px" }}>
          <SectionHeader ar="الحالة الفنية للسيارة - 10" en="10- Car Technical Condition:" />
          <div style={{ border: "1px solid #DEDFE6", borderRadius: 10, overflow: "hidden" }}>
            {/* Table header */}
            <div style={{
              display: "grid", gridTemplateColumns: "2fr 1fr 1fr",
              borderBottom: "1px solid #DEDFE6", background: "#F4F5F7",
            }}>
              <div style={{ padding: "5px 8px", fontSize: 10, fontWeight: 700, borderRight: "1px solid #DEDFE6" }}>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <span style={{ direction: "rtl" }}>العناصر</span>
                  <span style={{ direction: "ltr" }}>Elements</span>
                </div>
              </div>
              <div style={{ padding: "5px 8px", fontSize: 10, fontWeight: 700, borderRight: "1px solid #DEDFE6", textAlign: "center" }}>
                At Lease / عند الإيجار
              </div>
              <div style={{ padding: "5px 8px", fontSize: 10, fontWeight: 700, textAlign: "center" }}>
                At Return / عند التسليم
              </div>
            </div>
            {/* Condition rows */}
            {[
              { en: "A/C Condition", ar: "حالة التكييف", val: acLabel },
              { en: "Radio/Recorder", ar: "حالة الراديو/المسجل", val: radioLabel },
              { en: "Interior Screen", ar: "حالة الشاشة الداخلية", val: screenLabel },
              { en: "Speedometer", ar: "حالة عداد السرعة", val: speedoLabel },
              { en: "Interior Upholstery", ar: "حالة الفرش الداخلي", val: seatsLabel },
              { en: "Wheels Condition", ar: "حالة العجلات", val: tiresLabel },
              { en: "Spare Wheel", ar: "حالة العجلة الاحتياطية", val: spareLabel },
              { en: "Spare Tire Equipment", ar: "معدات الكفر الاحتياطية", val: spareToolsLabel },
              { en: "Safety Triangle", ar: "توفر المثلث العاكس", val: triangleLabel },
              { en: "Fire Extinguisher", ar: "توفر طفاية الحريق", val: fireLabel },
              { en: "First Aid Kit", ar: "حالة حقيبة الاسعافات الأولية", val: firstAidLabel },
              { en: "Key Condition", ar: "حالة المفتاح", val: keysLabel },
              { en: "Next Oil Change Date", ar: "موعد استدعاء الزيت القادم", val: rentStatus.oilChangeDate || "—" },
            ].map((row) => (
              <div key={row.en} style={{
                display: "grid", gridTemplateColumns: "2fr 1fr 1fr",
                borderBottom: "1px solid #EFF0F4",
              }}>
                <div style={{ padding: "4px 8px", fontSize: 10, borderRight: "1px solid #DEDFE6", display: "flex", justifyContent: "space-between" }}>
                  <span style={{ direction: "rtl" }}>{row.ar}</span>
                  <span style={{ direction: "ltr" }}>{row.en}</span>
                </div>
                <div style={{ padding: "4px 8px", fontSize: 10, textAlign: "center", borderRight: "1px solid #DEDFE6", color: "#0F1430", fontWeight: 600 }}>{row.val}</div>
                <div style={{ padding: "4px 8px", fontSize: 10, textAlign: "center", color: "#BCBFCC" }}>—</div>
              </div>
            ))}
            {/* Damage sketch — car diagram with any marked damages, read-only */}
            <div style={{ padding: "8px 10px", borderTop: "1px solid #DEDFE6" }}>
              <div style={{ fontSize: 10, fontWeight: 700, marginBottom: 6, display: "flex", justifyContent: "space-between" }}>
                <span>Car Diagram</span><span>مخطط السيارة</span>
              </div>
              <div style={{ border: "1px solid #DEDFE6", borderRadius: 4, padding: 6, background: "#F4F5F7", display: "flex", justifyContent: "center" }}>
                <SketchComponent value={sketchItems} onChange={() => {}} ar={ar} disabled bodyColor="#ffffff" />
              </div>
              {sketchItems.length > 0 && (
                <div style={{ fontSize: 10, marginTop: 6 }}>
                  ⚠️ {T(`${sketchItems.length} damage(s) registered on the car diagram.`, `تم تسجيل ${sketchItems.length} ضرر/خدش على مخطط السيارة.`, ar)}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* ── Section 11: Main Financial Data ── */}
        <div style={{ margin: "0 14px 12px" }}>
          <SectionHeader ar="بيانات الفوترة والمالية - 11" en="11- Main Financial Data & Billing:" />
          <FieldGrid cols={4}>
            <Field label="Total Base Lease Cost" labelAr="إجمالي قيمة الإيجار الأساسي" value={`${base.toLocaleString()} SAR`} />
            <Field label="Driver Fare / Day" labelAr="أجرة السائق باليوم" value={`${(platformDriverPerDay ?? driverFarePerDay ?? 0).toLocaleString()} SAR/day`} />
            <Field label="Driver Fare / Hour" labelAr="أجرة السائق بالساعة" value={`${(driverFarePerHour ?? 0).toLocaleString()} SAR/hr`} />
            <Field label="Extra Driver Cost" labelAr="تكلفة السائق الإضافي" value={`${(addons.driver ? (addonPrices.driver ?? 0) : 0).toLocaleString()} SAR`} />
            <Field label="Full Fuel Tank Cost" labelAr="قيمة خزان الوقود ممتلئ" value={`${(fullFuelCost ?? 0).toLocaleString()} SAR`} />
            <Field label="Vehicle Transfer Cost" labelAr="أجرة نقل المركبة" value={`${(vehicleTransferCost ?? 0).toLocaleString()} SAR`} />
            <Field label="Int. Authorization Cost" labelAr="قيمة التفويض الدولي" value={`${(internationalAuthorizationCost ?? 0).toLocaleString()} SAR`} />
            <Field label="Add. Coverage Cost/Day" labelAr="قيمة التغطية الإضافية (باليوم)" value={`${addons.insurance ? (addonPrices.insurance ?? 50) : 0} SAR/day`} />
            <Field label="Discount Rate & Amount" labelAr="نسبة وقيمة الخصم" value={discountAmount ? `${discountAmount.toLocaleString()} SAR (${discountPercent ?? 0}%)` : "0 SAR (0%)"} />
            <Field label="Payment Method Code" labelAr="رمز طريقة الدفع" value={payMethod === "cash" ? T("1 - Cash / نقداً", "1 - نقدي", ar) : T("2 - POS / نقطة بيع", "2 - نقطة بيع", ar)} />
            <Field label="Other Payment Code (Opt.)" labelAr="رمز طريقة الدفع أخرى (اختياري)" value={otherPayMethod || T("None / لا يوجد", "لا يوجد", ar)} span={2} />
          </FieldGrid>

          {/* Financial breakdown — an invoice card: one line per charge, VAT, then the total */}
          <div style={{ border: "1px solid #DEDFE6", borderRadius: 10, overflow: "hidden", marginTop: 14, background: "#fff" }}>
            {[
              { en: `Car Rental (${days} days)`, ar: `قيمة إيجار السيارة (${days} أيام)`, amount: base, group: "" },
              ...(platformDriverFare ? [{ en: `Driver (${platformDriverPerDay ?? 0} SAR × ${days} days, incl. VAT)`, ar: `السائق (${platformDriverPerDay ?? 0} ريال × ${days} أيام شامل الضريبة)`, amount: platformDriverFare, group: "" }] : []),
              ...(["essential", "other"] as const).flatMap((grp) =>
                Object.entries(addons)
                  .filter(([k, v]) => v && ADD_ONS.some(a => a.k === k) && (addonCategory?.[k] ?? (ESSENTIAL_ADDON_KEYS.includes(k) ? "essential" : "other")) === grp)
                  .map(([k]) => {
                    const ao = ADD_ONS.find(a => a.k === k);
                    return { en: ao?.nameEn ?? k, ar: ao?.nameAr ?? k, amount: addonPrices[k] ?? 0, group: grp };
                  })),
            ].map((row, i, arr) => (
              <div key={i}>
                {row.group && row.group !== arr[i - 1]?.group && (
                  <div style={{ display: "flex", justifyContent: "space-between", padding: "5px 14px", background: "#F4F5F7", fontSize: 9.5, fontWeight: 700, color: "#6E738F", borderBottom: "1px solid #EFF0F4" }}>
                    <span style={{ direction: "rtl" }}>{row.group === "essential" ? "خدمات إضافية أساسية" : "خدمات تكميلية"}</span>
                    <span style={{ direction: "ltr" }}>{row.group === "essential" ? "Essential add-ons" : "Supplementary services"}</span>
                  </div>
                )}
                <AmountRow ar={row.ar} en={row.en} amount={`${row.amount.toLocaleString()} SAR`} />
              </div>
            ))}

            <AmountRow ar="ضريبة القيمة المضافة · 15٪ (مضافة على المجموع)" en="VAT · 15% (added to subtotal)" amount={`${vat.toLocaleString()} SAR`} />

            <div style={{
              display: "flex", justifyContent: "space-between", alignItems: "center",
              padding: "10px 14px", background: "#F4F5F7", color: "#0F1430", fontSize: 13, fontWeight: 700,
            }}>
              <span style={{ direction: "rtl" }}>الإجمالي <span style={{ color: "#6E738F", fontWeight: 600 }}>/ Total</span></span>
              <span style={{ direction: "ltr", fontSize: 14 }}>{total.toLocaleString()} SAR</span>
            </div>
          </div>

          {/* Payment details */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", columnGap: 1, background: "#EFF0F4", border: "1px solid #DEDFE6", borderRadius: 10, overflow: "hidden", marginTop: 14 }}>
            {[
              { label: "طريقة الدفع / Payment Method", value: payMethod === "cash" ? T("Cash / نقدي", "نقدي", ar) : T("POS / نقطة بيع", "نقطة بيع", ar) },
              { label: "المدفوع / Paid", value: tajeerResponse?.totalPaymentDetails
                  ? `${tajeerResponse.totalPaymentDetails.paid.toLocaleString()} SAR`
                  : (payType === "advance" ? `${advanceAmount.toLocaleString()} SAR` : `${total.toLocaleString()} SAR`) },
              { label: "المتبقي / Remaining", value: tajeerResponse?.totalPaymentDetails
                  ? `${tajeerResponse.totalPaymentDetails.remaining.toLocaleString()} SAR`
                  : (payType === "advance" ? `${remaining.toLocaleString()} SAR` : "0 SAR") },
            ].map((c) => (
              <div key={c.label} style={{ padding: "10px 12px", background: "#fff", textAlign: "center" }}>
                <div style={{ fontSize: 8.5, color: "#8A8FA8" }}>{c.label}</div>
                <div style={{ fontSize: 12, fontWeight: 700, color: "#0F1430", marginTop: 4, direction: "ltr" }}>{c.value}</div>
              </div>
            ))}
          </div>
        </div>

        {/* ── Section 12: Other Financial ── */}
        <div style={{ margin: "0 14px 12px" }}>
          <SectionHeader ar="البيانات المالية الأخرى - 12" en="12- Other Financial Data:" />
          <FieldGrid cols={4}>
            <Field label="Extra KM Cost Total" labelAr="إجمالي تكلفة الكيلومترات الزائدة" value="0 SAR" />
            <Field label="Delay Cost Total" labelAr="إجمالي قيمة التأخير" value="0 SAR" />
            <Field label="Deductible Amount" labelAr="مبلغ التحمل"
              value={`${rentStatus.enduranceAmount ?? 0} SAR`} />
            <Field label="VAT" labelAr="الضريبة" value={`${vat.toLocaleString()} SAR`} />
            <Field label="Total" labelAr="الإجمالي" value={`${total.toLocaleString()} SAR`} />
            <Field label="Spare Parts Cost" labelAr="تكلفة قطع الغيار" value="0 SAR" />
            <Field label="Supplementary Services" labelAr="الخدمات التكميلية" value={`${Object.entries(addons).filter(([k, v]) => v && ADD_ONS.some(a => a.k === k) && !(addonCategory?.[k] ?? (ESSENTIAL_ADDON_KEYS.includes(k) ? "essential" : "other")) .startsWith("e")).reduce((t, [k]) => t + (addonPrices[k] ?? 0), 0).toLocaleString()} SAR`} />
          </FieldGrid>
        </div>

        {/* ── Final Signatures ── */}
        <div style={{ margin: "0 14px 12px" }}>
          <SectionHeader ar="التواقيع" en="Signatures" />
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", columnGap: 1, background: "#EFF0F4", border: "1px solid #DEDFE6", borderRadius: 10, overflow: "hidden" }}>
            <div style={{ padding: "12px 14px", background: "#fff" }}>
              <div style={{ fontSize: 8.5, color: "#8A8FA8", display: "flex", justifyContent: "space-between", marginBottom: 32 }}>
                <span style={{ direction: "rtl" }}>توقيع المستأجر</span>
                <span style={{ direction: "ltr" }}>Lessee Signature</span>
              </div>
              <div style={{ borderBottom: "1px dashed #BCBFCC", marginBottom: 6 }} />
              <div style={{ fontSize: 10, color: "#6E738F" }}>
                {signed
                  ? `${ar ? selectedCustomer.nameAr : selectedCustomer.name} · ${contractNumber}`
                  : T("Awaiting renter signature (outside the platform)…", "بانتظار توقيع المستأجر (خارج المنصة)…", ar)}
              </div>
            </div>
            <div style={{ padding: "12px 14px", background: "#fff" }}>
              <div style={{ fontSize: 8.5, color: "#8A8FA8", display: "flex", justifyContent: "space-between", marginBottom: 32 }}>
                <span style={{ direction: "rtl" }}>توقيع المؤجر</span>
                <span style={{ direction: "ltr" }}>Lessor Signature</span>
              </div>
              <div style={{ borderBottom: "1px dashed #BCBFCC", marginBottom: 6 }} />
              <div style={{ fontSize: 10, color: "#6E738F" }}>
                {T("Maarkbh · Authorized Representative", "مركبة · المفوض بالتوقيع", ar)}
              </div>
            </div>
          </div>
        </div>

        <PageFooter ar={ar} />

      </div>{/* end page 3 */}

    </FitToWidth>
    </div>
  );
}

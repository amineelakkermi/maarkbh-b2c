"use client";

import { CARS, OFFICES, type OfficeKey } from "@/lib/b2c/data";
import { useRequests } from "@/lib/b2c/requests";
import { officialName, type CustomerSession, type PastContract } from "@/lib/b2c/session";
import { CARS as FLEET } from "@/lib/data";
import { getContractSnapshot, type ContractSnapshot } from "@/lib/contractSnapshots";

/** One row of the customer's contracts: a past contract, or one that came from a request (its branch isn't always recorded yet). */
export type ContractRow = Omit<PastContract, "office" | "status"> & {
  office?: OfficeKey;
  /** The request this contract came from (extensions go through it). */
  ref?: string;
  /** The listing (one car at one branch) it was rented from: the vehicle page it links to. */
  listingId?: string;
  /** Pick-up and return times ("HH:MM") the request was made with, when it recorded them. */
  pickupTime?: string;
  dropoffTime?: string;
  /** The plate and model year of the car asked for, as the request recorded them. */
  plate?: { en: string; ar: string };
  year?: number;
  /** The name and mobile of a request sent without signing in. */
  contact?: { name: string; mobile: string };
  status: PastContract["status"] | "active" | "pending";
};

export const CONTRACT_BADGE: Record<
  ContractRow["status"],
  { variant: "success" | "warning" | "neutral" | "danger" | "info"; en: string; ar: string }
> = {
  active: { variant: "info", en: "Active", ar: "نشط" },
  pending: { variant: "warning", en: "Awaiting handover", ar: "بانتظار التسليم" },
  completed: { variant: "success", en: "Completed", ar: "مكتمل" },
  expired: { variant: "neutral", en: "Expired", ar: "منتهي" },
  cancelled: { variant: "danger", en: "Cancelled", ar: "ملغي" },
};

/** The customer's contracts, newest first: those that came from their requests (a request becomes a contract once it is paid and then
 *  waits for the branch to hand the car over). */
export function useContracts(): ContractRow[] {
  const requests = useRequests();
  const fromRequests: ContractRow[] = requests
    .filter((r) => r.status === "paid" || r.status === "active" || r.status === "completed" || (r.status === "cancelled" && r.cancelledAfterPayment))
    .map((r) => ({
      id: r.contractId ?? r.ref,
      ref: r.ref,
      listingId: r.listingId ?? r.listingIds?.[0],
      // The branch: the accepted listing's office, else the one the request names, else the first listing it was sent to.
      office:
        CARS.find((c) => c.id === r.listingId)?.office ??
        (Object.keys(OFFICES) as OfficeKey[]).find((k) => r.office && (OFFICES[k].ar === r.office || OFFICES[k].en === r.office)) ??
        CARS.find((c) => r.listingIds?.includes(c.id))?.office,
      car: r.title,
      from: r.from ?? r.activatedAt?.slice(0, 10) ?? "",
      to: r.to ?? "",
      pickupTime: r.details?.pickupTime,
      dropoffTime: r.details?.dropoffTime,
      plate: r.details?.plate,
      year: r.details?.year,
      contact: r.contact,
      days: r.days ?? 0,
      rate: r.amount && r.days ? Math.round(r.amount / r.days) : 0,
      total: r.amount ?? 0,
      status: r.status === "completed" ? ("completed" as const) : r.status === "cancelled" ? ("cancelled" as const) : r.status === "paid" ? ("pending" as const) : ("active" as const),
    }));
  // One contract at a time: only the newest open one (requests are newest first) is still open. An older one that the data still shows as
  // active or waiting for its handover — saved before that rule existed — is shown as ended.
  const newestOpen = fromRequests.findIndex((c) => c.status === "active" || c.status === "pending");
  const oneOpen = fromRequests.map((c, i) => {
    if (c.status !== "active" && c.status !== "pending") return c;
    if (i === newestOpen) return c;
    return { ...c, status: "completed" as const };
  });
  return oneOpen;
}

/** The vehicle page of the car a contract was rented from, when the catalogue still has it. */
export function contractListing(h: ContractRow) {
  return (
    CARS.find((c) => c.id === h.listingId) ??
    CARS.find((c) => c.office === h.office && h.car.toLowerCase().startsWith(c.nameEn.toLowerCase())) ??
    // A request that was only matched by the car's name (no branch listing recorded yet).
    CARS.find((c) => h.car.toLowerCase().startsWith(c.nameEn.toLowerCase()) || h.car.startsWith(c.nameAr))
  );
}

const ID_TYPE_CODE = { saudi: 1, resident: 2, gcc: 1, visitor: 3 } as const;

/** What the contract preview shows for a contract: the data saved when the branch issued it, else one built from the row, the
 *  customer's profile and the fleet's vehicle file. Always available, so the preview never has to be greyed out. */
export function contractSnapshotFor(h: ContractRow, customer: CustomerSession | null): ContractSnapshot {
  const saved = getContractSnapshot(h.id);
  if (saved) return saved;
  const f = customer?.form ?? {};
  const model = FLEET.find((c) => h.car.includes(c.model)) ?? FLEET[0];
  // The preview shows the plate and year of the car the request was for, not of another car of the same model.
  const [letters = "", number = ""] = h.plate ? [h.plate.ar.replace(/\s*\d+$/, ""), h.plate.en.replace(/\D/g, "")] : [];
  const [plateChar1 = "", plateChar2 = "", plateChar3 = ""] = letters.split(" ");
  const car = h.plate
    ? { ...model, plate: h.plate.en, plateChar1, plateChar2, plateChar3, plateNumber: Number(number), year: h.year ?? model.year }
    : model;
  const office = h.office ? OFFICES[h.office] : undefined;
  const branch = { id: 1, nameAr: office?.ar ?? "", nameEn: office?.en ?? "" };
  const subtotal = Math.round(h.total / 1.15);
  const days = h.days || 1;
  const name = h.contact?.name ?? (customer ? officialName(customer) : "");
  const mobile = h.contact?.mobile ?? customer?.mobile;
  return {
    selectedCustomer: { name, nameAr: name, phone: mobile ? `0${mobile}` : "" },
    car,
    idTypeCode: ID_TYPE_CODE[customer?.type ?? "saudi"],
    newIdNumber: f.idNo ?? "",
    renterIdExpiry: f.idExp ?? "",
    renterLicenseNumber: f.licNo ?? "",
    renterLicenseExpiry: f.licExp ?? "",
    renterBirthDate: f.dob ?? "",
    renterHijriBirth: "",
    renterIdCopyNumber: "",
    renterAddress: f.address ?? "",
    renterNationalityCode: "",
    renterEmail: f.email ?? "",
    renterLicenseIssuePlace: f.licPlace,
    contractTypeCode: 1,
    // Date and time, as the employee screens show them ("2026-10-21 10:00").
    contractStartDate: [h.from, h.from && h.pickupTime].filter(Boolean).join(" "),
    contractEndDate: [h.to, h.to && h.dropoffTime].filter(Boolean).join(" "),
    days,
    rentDayCost: Math.round(subtotal / days),
    rentHourCost: Math.round(subtotal / days / 8),
    extraKmCost: car.extraKmCost,
    allowedKmPerDay: typeof car.kmCap === "number" ? car.kmCap : 250,
    allowedKmPerHour: 0,
    allowedLateHours: 1,
    lateFeePerHour: car.lateFeePerHour ?? 35,
    unlimitedKm: false,
    base: subtotal,
    subtotal,
    vat: h.total - subtotal,
    total: h.total,
    advanceAmount: h.total,
    remaining: 0,
    payType: "full",
    addons: {},
    addonPrices: {},
    ADD_ONS: [],
    rentStatus: { odometerReading: car.odometerReading, oilChangeKmDistance: car.oilChangeKmDistance, enduranceAmount: car.enduranceAmount },
    sketchItems: [],
    receiveBranchId: branch.id,
    returnBranchId: branch.id,
    workingBranchId: branch.id,
    branches: [branch],
    signed: h.status !== "pending",
    isRenterDriver: true,
    registrationTypeCode: car.registrationTypeCode ?? 1,
    operationCardNumber: car.operationCardNumber,
    operationCardExpiry: car.operationCardExpiryDate,
    insuranceAmount: car.insuranceAmount,
    fullFuelCost: car.fullFuelCost,
  };
}

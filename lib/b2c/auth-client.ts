"use client";

/* Customer authentication service — the real provider behind the login flow.
 * OTP send/verify and the profile fetch go through b2cApiClient (the
 * same-origin /api surface). The verify response was already sanitized by the
 * dedicated route handler — tokens never appear in this module at all.
 */

import {
  ApiMalformedResponseError,
  b2cApiClient,
  isApiHttpError,
  type B2cApiClient,
} from "./api";
import {
  nationalityLabel,
  normalizeMobile,
  type CustomerForm,
  type CustomerType,
} from "./customer";

/** The OTP send/verify surface a code-entry step needs. */
export interface OtpProvider {
  /** Sends a code; resolves with the backend-reported TTL in seconds. */
  requestOtp: (mobile: string) => Promise<{ expiresInSeconds: number }>;
  verifyOtp: (mobile: string, code: string) => Promise<void>;
}

/** Matches the documented 5-minute code life when `expiresInSeconds` is absent. */
const OTP_FALLBACK_SECONDS = 5 * 60;

/** API mobile format: the guide's request examples use the local `05XXXXXXXX` form. */
const apiMobile = (mobile: string) => `0${mobile}`;

/** `POST /api/auth/otp/send` — no channel field; the backend picks dispatch. */
export async function sendLoginOtp(
  mobile: string,
  client: B2cApiClient = b2cApiClient,
): Promise<{ expiresInSeconds: number }> {
  const res = await client.post<{ expiresInSeconds?: number }>(
    "/auth/otp/send",
    { mobile: apiMobile(mobile) },
  );
  const seconds = res.data?.expiresInSeconds;
  return {
    expiresInSeconds:
      typeof seconds === "number" && seconds > 0
        ? seconds
        : OTP_FALLBACK_SECONDS,
  };
}

/** `POST /api/auth/otp/verify` — the dedicated route creates the server
 *  session + cookie; the response carries no tokens, so nothing is kept here. */
export async function verifyLoginOtp(
  mobile: string,
  code: string,
  client: B2cApiClient = b2cApiClient,
): Promise<void> {
  await client.post("/auth/otp/verify", { mobile: apiMobile(mobile), code });
}

/** The real provider for the customer login code step. */
export const loginOtp: OtpProvider = {
  requestOtp: (mobile) => sendLoginOtp(mobile),
  verifyOtp: (mobile, code) => verifyLoginOtp(mobile, code),
};

/** `B2C.NotRegistered` on send — the documented signal to switch to registration. */
export const isNotRegistered = (err: unknown): boolean =>
  isApiHttpError(err) && err.code === "B2C.NotRegistered";

/** `B2C.MobileAlreadyRegistered` on register — the documented signal to switch to sign-in. */
export const isMobileAlreadyRegistered = (err: unknown): boolean =>
  isApiHttpError(err) && err.code === "B2C.MobileAlreadyRegistered";

/** `GET /api/me` data — every field optional; only what the docs/Postman
 *  establish is listed. `warehouseCustomerId`-linked fields appear when set. */
export interface CustomerProfile {
  accountId?: number;
  warehouseCustomerId?: number | null;
  isProfileComplete?: boolean;
  mobileE164?: string;
  identityType?: string | null;
  idNumber?: string | null;
  fullNameAr?: string | null;
  fullNameEn?: string | null;
  email?: string | null;
  address?: string | null;
  birthDate?: string | null;
  isHijriBirthDate?: boolean | null;
  nationalityName?: string | null;
  passportNumber?: string | null;
  licenseNumber?: string | null;
  licenseExpiryDate?: string | null;
  licenseIssuePlace?: string | null;
  identityExpiryDate?: string | null;
}

/** `GET /api/me` — source of truth for the signed-in customer's profile. */
export async function getMyProfile(
  client: B2cApiClient = b2cApiClient,
): Promise<CustomerProfile> {
  const res = await client.get<CustomerProfile>("/me");
  return res.data ?? {};
}

const IDENTITY_TYPE_TO_CUSTOMER: Record<string, CustomerType> = {
  National: "saudi",
  Residence: "resident",
  Gulf: "gcc",
  Visitor: "visitor",
};

/** Maps the /api/me profile to the local session shape (best-effort:
 * `fullNameAr` splits to first/last, typed IDs land on the matching keys).
 * `backend: true` marks the session as server-sourced. */
export function profileToSession(p: CustomerProfile): {
  mobile: string;
  backend: true;
  type?: CustomerType;
  form?: CustomerForm;
  userId?: string;
} {
  const mobile = normalizeMobile(p.mobileE164 ?? "") ?? "";
  const names = (p.fullNameAr ?? p.fullNameEn ?? "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const type = p.identityType
    ? IDENTITY_TYPE_TO_CUSTOMER[p.identityType]
    : undefined;

  const form: CustomerForm = {};
  if (names.length) {
    form.first = names[0];
    if (names.length > 1) form.last = names.slice(1).join(" ");
  }
  if (mobile) form.phone = mobile;
  if (p.email) form.email = p.email;
  if (p.birthDate) form.dob = p.birthDate.slice(0, 10);
  if (p.address) form.address = p.address;
  if (p.nationalityName) form.nationality = p.nationalityName;
  if (p.licenseNumber) form.licNo = p.licenseNumber;
  if (p.licenseExpiryDate) form.licExp = p.licenseExpiryDate.slice(0, 10);
  if (p.licenseIssuePlace) form.licPlace = p.licenseIssuePlace;
  if (p.passportNumber) form.passportNo = p.passportNumber;
  if (p.idNumber) {
    if (type === "saudi") form.idNo = p.idNumber;
    else if (type === "resident") form.iqamaNo = p.idNumber;
    else if (type === "gcc") form.gccIdNo = p.idNumber;
  }
  if (p.identityExpiryDate) {
    const d = p.identityExpiryDate.slice(0, 10);
    if (type === "resident") form.iqamaExp = d;
    else if (type === "gcc") form.gccIdExp = d;
    else if (type === "visitor") form.passportExp = d;
  }

  return {
    mobile,
    backend: true,
    ...(type ? { type } : {}),
    ...(Object.keys(form).length ? { form } : {}),
    ...(p.accountId != null ? { userId: `C-${p.accountId}` } : {}),
  };
}

// ---------------------------------------------------------------------------
// Registration
// ---------------------------------------------------------------------------

/** `POST /api/auth/register` — exactly the documented field set, no `channel`. */
export interface RegisterCustomerDto {
  mobile: string;
  identityType: "National" | "Residence" | "Visitor" | "Gulf";
  idNumber: string;
  firstName: string;
  lastName: string;
  fullNameEn: string | null;
  birthDate: string;
  hijriBirthDate: string | null;
  email: string | null;
  nationalityName: string | null;
  passportNumber: string | null;
  identityExpiryDate: string | null;
  licenseExpiryDate: string;
  licenseNumber: string | null;
  licenseAttachmentId: number | null;
}

const CUSTOMER_TO_IDENTITY_TYPE = {
  saudi: "National",
  resident: "Residence",
  visitor: "Visitor",
  gcc: "Gulf",
} as const;

/** The identity document each type's form actually collects. */
const ID_NUMBER_KEY: Record<CustomerType, string> = {
  saudi: "idNo",
  resident: "iqamaNo",
  gcc: "gccIdNo",
  visitor: "passportNo",
};

const IDENTITY_EXPIRY_KEY: Record<CustomerType, string | null> = {
  saudi: null,
  resident: "iqamaExp",
  gcc: "gccIdExp",
  visitor: "passportExp",
};

const trimmedOrNull = (v: string | undefined): string | null => {
  const t = v?.trim();
  return t ? t : null;
};

/** Maps the register form (type + fields) to the documented DTO.
 *  `licenseAttachmentId` stays null — the caller fills it after a successful upload. */
export function buildRegisterDto(input: {
  type: CustomerType;
  form: CustomerForm;
  /** Normalized 9-digit mobile. */
  mobile: string;
}): RegisterCustomerDto {
  const { type, form, mobile } = input;
  const expKey = IDENTITY_EXPIRY_KEY[type];
  return {
    mobile: apiMobile(mobile),
    identityType: CUSTOMER_TO_IDENTITY_TYPE[type],
    idNumber: form[ID_NUMBER_KEY[type]]?.trim() ?? "",
    firstName: form.first?.trim() ?? "",
    lastName: form.last?.trim() ?? "",
    fullNameEn: null,
    birthDate: form.dob?.trim() ?? "",
    hijriBirthDate: trimmedOrNull(form.dobHijri),
    email: trimmedOrNull(form.email),
    // GCC picks from a list of values; the backend wants the name.
    nationalityName:
      type === "gcc"
        ? trimmedOrNull(nationalityLabel(form.nationality ?? "", false))
        : trimmedOrNull(form.nationality),
    passportNumber: trimmedOrNull(form.passportNo),
    identityExpiryDate: expKey ? trimmedOrNull(form[expKey]) : null,
    licenseExpiryDate: form.licExp?.trim() ?? "",
    licenseNumber: trimmedOrNull(form.licNo),
    licenseAttachmentId: null,
  };
}

const dataUrlToFile = (dataUrl: string, name: string): File => {
  const m = /^data:([^;,]+)?(;base64)?,([\s\S]*)$/.exec(dataUrl);
  if (!m) throw new Error("not a data URL");
  const mime = m[1] ?? "application/octet-stream";
  const text = m[2] ? atob(m[3]) : decodeURIComponent(m[3]);
  const bytes = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i++) bytes[i] = text.charCodeAt(i);
  return new File([bytes], name, { type: mime });
};

/** `POST /api/auth/register/license` — uploads the form's licence photo (a
 *  data URL) as multipart field `file`; returns `licenseAttachmentId`. */
export async function uploadLicenseImage(
  dataUrl: string,
  client: B2cApiClient = b2cApiClient,
): Promise<number> {
  const form = new FormData();
  form.append("file", dataUrlToFile(dataUrl, "license"));
  const res = await client.upload<{ licenseAttachmentId?: number }>(
    "/auth/register/license",
    form,
  );
  const id = res.data?.licenseAttachmentId;
  if (typeof id !== "number") {
    throw new ApiMalformedResponseError(res.status, JSON.stringify(res.raw));
  }
  return id;
}

/** `POST /api/auth/register` — creates the draft and sends the OTP; the
 *  session only exists after the dedicated verify route runs. */
export async function registerCustomer(
  dto: RegisterCustomerDto,
  client: B2cApiClient = b2cApiClient,
): Promise<{ expiresInSeconds: number }> {
  const res = await client.post<{ expiresInSeconds?: number }>(
    "/auth/register",
    dto,
  );
  const seconds = res.data?.expiresInSeconds;
  return {
    expiresInSeconds:
      typeof seconds === "number" && seconds > 0
        ? seconds
        : OTP_FALLBACK_SECONDS,
  };
}

/** `PUT /api/me` — the documented profile-completion field set. */
export interface ProfileCompletionDto {
  identityType: string;
  idNumber: string;
  fullNameAr: string;
  fullNameEn: string | null;
  email: string | null;
  address: string | null;
  birthDate: string | null;
  isHijriBirthDate: boolean;
  passportNumber: string | null;
  licenseNumber: string | null;
  licenseExpiryDate: string | null;
  licenseIssuePlace: string | null;
  identityExpiryDate: string | null;
  nationalityName: string | null;
}

/** Builds the completion body from the register form; null when a required
 *  field (identityType, idNumber, fullNameAr) isn't available. */
export function buildProfileCompletionDto(input: {
  type: CustomerType;
  form: CustomerForm;
}): ProfileCompletionDto | null {
  const { type, form } = input;
  const idNumber = form[ID_NUMBER_KEY[type]]?.trim() ?? "";
  const fullNameAr = [form.first, form.last]
    .map((s) => s?.trim())
    .filter(Boolean)
    .join(" ");
  if (!idNumber || !fullNameAr) return null;
  const expKey = IDENTITY_EXPIRY_KEY[type];
  return {
    identityType: CUSTOMER_TO_IDENTITY_TYPE[type],
    idNumber,
    fullNameAr,
    fullNameEn: null,
    email: trimmedOrNull(form.email),
    address: null,
    // `birthDate` is the Gregorian one, so the flag is always false.
    birthDate: trimmedOrNull(form.dob),
    isHijriBirthDate: false,
    passportNumber: trimmedOrNull(form.passportNo),
    licenseNumber: trimmedOrNull(form.licNo),
    licenseExpiryDate: trimmedOrNull(form.licExp),
    licenseIssuePlace: trimmedOrNull(form.licPlace),
    identityExpiryDate: expKey ? trimmedOrNull(form[expKey]) : null,
    nationalityName:
      type === "gcc"
        ? trimmedOrNull(nationalityLabel(form.nationality ?? "", false))
        : trimmedOrNull(form.nationality),
  };
}

/** `PUT /api/me` — completes an incomplete profile (Bearer via the session). */
export async function putMyProfile(
  dto: ProfileCompletionDto,
  client: B2cApiClient = b2cApiClient,
): Promise<void> {
  await client.put("/me", dto);
}

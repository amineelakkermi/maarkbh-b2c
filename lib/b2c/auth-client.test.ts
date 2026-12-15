/* Account-API client unit tests (§3.4–3.6) — run `npm run test:api`.
 * An injected stub client records calls; no network is touched. */

import { test } from "node:test";
import assert from "node:assert/strict";

import { ApiHttpError } from "./api";
import type { ApiResult, B2cApiClient } from "./api";
import {
  buildUpdateProfileDto,
  deleteMyAccount,
  isDeleteBlockedByContract,
  isDeleteBlockedByDebt,
  isMobileAlreadyUsed,
  isMobileChangeTicketInvalid,
  isMobileInvalid,
  isMobileUnchanged,
  profileToSession,
  sendMobileOtpCurrent,
  sendMobileOtpNew,
  updateMyProfile,
  uploadMyLicensePhoto,
  verifyMobileOtpCurrent,
  verifyMobileOtpNew,
  type CustomerProfile,
} from "./auth-client";

type Call = { method: string; path: string; body: unknown };

const ok = <T,>(data: T): ApiResult<T> => ({
  status: 200,
  data,
  message: null,
  raw: { data },
});

function stubClient(data: unknown = {}): {
  client: B2cApiClient;
  calls: Call[];
} {
  const calls: Call[] = [];
  const record = <T,>(method: string, path: string, body?: unknown) => {
    calls.push({ method, path, body });
    return Promise.resolve(ok(data) as ApiResult<T>);
  };
  const client = {
    request: <T,>(path: string) => record<T>("REQ", path),
    get: <T,>(path: string) => record<T>("GET", path),
    post: <T,>(path: string, body?: unknown) => record<T>("POST", path, body),
    put: <T,>(path: string, body?: unknown) => record<T>("PUT", path, body),
    patch: <T,>(path: string, body?: unknown) => record<T>("PATCH", path, body),
    delete: <T,>(path: string) => record<T>("DELETE", path),
    upload: <T,>(path: string, form: FormData) => record<T>("UPLOAD", path, form),
  } as B2cApiClient;
  return { client, calls };
}

// --- profile: PUT /api/me -----------------------------------------------------

test("buildUpdateProfileDto maps the form to the documented §3.4 body", () => {
  const dto = buildUpdateProfileDto({
    type: "saudi",
    displayName: "K. S",
    licenseAttachmentId: 99,
    form: {
      idNo: "1234567891",
      first: "kkk",
      last: "sss",
      email: "k@x.sa",
      dob: "1981-12-02",
      dobHijri: "14021205",
      licNo: "555",
      licExp: "2027-02-25",
      licPlace: "Riyadh",
      address: "Olaya",
      nationality: "saudi",
    },
  });
  assert.ok(dto);
  assert.equal(dto.identityType, "National");
  assert.equal(dto.idNumber, "1234567891");
  assert.equal(dto.firstName, "kkk");
  assert.equal(dto.lastName, "sss");
  assert.equal(dto.fullNameAr, "kkk sss");
  assert.equal(dto.displayName, "K. S");
  assert.equal(dto.birthDate, "1981-12-02");
  assert.equal(dto.hijriBirthDate, "14021205");
  assert.equal(dto.isHijriBirthDate, false);
  assert.equal(dto.licenseNumber, "555");
  assert.equal(dto.licenseExpiryDate, "2027-02-25");
  assert.equal(dto.licenseIssuePlace, "Riyadh");
  assert.equal(dto.licenseAttachmentId, 99);
  assert.equal("mobile" in dto, false); // mobile never updates through PUT
});

test("buildUpdateProfileDto keeps the profile's attachment id by default", () => {
  const dto = buildUpdateProfileDto({
    type: "saudi",
    form: { idNo: "1", first: "a", last: "b", licAttachmentId: "42" },
  });
  assert.equal(dto?.licenseAttachmentId, 42);
});

test("buildUpdateProfileDto returns null when required fields are missing", () => {
  assert.equal(
    buildUpdateProfileDto({ type: "saudi", form: { first: "a" } }),
    null,
  );
  assert.equal(
    buildUpdateProfileDto({ type: "saudi", form: { idNo: "1", first: "a" } }),
    null,
  );
});

test("updateMyProfile PUTs the DTO and returns the profile-shaped data", async () => {
  const profile: CustomerProfile = { accountId: 42, displayName: "K" };
  const { client, calls } = stubClient(profile);
  const res = await updateMyProfile({} as never, client);
  assert.deepEqual(calls[0], { method: "PUT", path: "/me", body: {} });
  assert.equal(res.accountId, 42);
});

test("uploadMyLicensePhoto posts multipart `file` to /me/license", async () => {
  const { client, calls } = stubClient({ licenseAttachmentId: 7 });
  const res = await uploadMyLicensePhoto("data:image/png;base64,aGk=", client);
  assert.equal(calls[0].method, "UPLOAD");
  assert.equal(calls[0].path, "/me/license");
  assert.ok(calls[0].body instanceof FormData);
  assert.ok((calls[0].body as FormData).get("file") instanceof File);
  assert.equal(res.licenseAttachmentId, 7);
});

test("uploadMyLicensePhoto without licenseAttachmentId is malformed — never silently kept", async () => {
  const { client } = stubClient({ contentType: "image/png", sizeBytes: 10 });
  await assert.rejects(() =>
    uploadMyLicensePhoto("data:image/png;base64,aGk=", client),
  );
});

// --- mobile change: the ticketed OTP chain ------------------------------------

test("send-current POSTs an empty body; verify-current returns the ticket", async () => {
  const { client, calls } = stubClient();
  await sendMobileOtpCurrent(client);
  assert.deepEqual(calls[0], {
    method: "POST",
    path: "/me/mobile/otp/send-current",
    body: {},
  });

  const t = stubClient({ mobileChangeTicket: "tk-1", ticketExpiresInSeconds: 900 });
  const r = await verifyMobileOtpCurrent("1111", t.client);
  assert.deepEqual(t.calls[0], {
    method: "POST",
    path: "/me/mobile/otp/verify-current",
    body: { code: "1111" },
  });
  assert.equal(r.mobileChangeTicket, "tk-1");
  assert.equal(r.ticketExpiresInSeconds, 900);
});

test("verify-current without a ticket is a malformed response", async () => {
  const { client } = stubClient({});
  await assert.rejects(() => verifyMobileOtpCurrent("1111", client));
});

test("send-new carries the ticket + 05-prefixed mobile; verify-new sends ticket+mobile+code", async () => {
  const { client, calls } = stubClient({ expiresInSeconds: 300 });
  await sendMobileOtpNew("tk-1", "544444444", client);
  assert.deepEqual(calls[0], {
    method: "POST",
    path: "/me/mobile/otp/send-new",
    body: { mobileChangeTicket: "tk-1", newMobile: "0544444444" },
  });

  const v = stubClient({ mobileE164: "966544444444", accountId: 42 });
  const res = await verifyMobileOtpNew("tk-1", "544444444", "2222", v.client);
  assert.deepEqual(v.calls[0], {
    method: "POST",
    path: "/me/mobile/otp/verify-new",
    body: { mobileChangeTicket: "tk-1", newMobile: "0544444444", code: "2222" },
  });
  assert.equal(res.mobileE164, "966544444444");
});

// --- delete -------------------------------------------------------------------

test("deleteMyAccount issues DELETE /api/me", async () => {
  const { client, calls } = stubClient({ deleted: true });
  const res = await deleteMyAccount(client);
  assert.deepEqual(calls[0], { method: "DELETE", path: "/me", body: undefined });
  assert.equal(res.deleted, true);
});

// --- error code predicates ----------------------------------------------------

test("documented §3.5/§3.6 error codes map to their predicates", async () => {
  const http = (code: string) =>
    new ApiHttpError({ status: 400, code, message: code });
  assert.equal(isMobileAlreadyUsed(http("B2C.MobileAlreadyUsed")), true);
  assert.equal(isMobileUnchanged(http("B2C.MobileUnchanged")), true);
  assert.equal(isMobileInvalid(http("B2C.MobileInvalid")), true);
  assert.equal(
    isMobileChangeTicketInvalid(http("B2C.MobileChangeTicketInvalid")),
    true,
  );
  assert.equal(
    isDeleteBlockedByContract(http("B2C.AccountDeleteBlocked.InProgressContract")),
    true,
  );
  assert.equal(
    isDeleteBlockedByDebt(http("B2C.AccountDeleteBlocked.OpenDebt")),
    true,
  );
  assert.equal(isMobileAlreadyUsed(http("B2C.Other")), false);
  assert.equal(isMobileAlreadyUsed(new Error("nope")), false);
});

// --- profile → session mapping ------------------------------------------------

test("profileToSession prefers firstName/lastName, carries displayName and the licence attachment id", () => {
  const s = profileToSession({
    mobileE164: "966544444444",
    identityType: "National",
    firstName: "kkk",
    lastName: "sss",
    fullNameAr: "ignored names",
    displayName: "Kay",
    licenseAttachmentId: 99,
    accountId: 42,
  });
  assert.equal(s.form?.first, "kkk");
  assert.equal(s.form?.last, "sss");
  assert.equal(s.displayName, "Kay");
  assert.equal(s.form?.licAttachmentId, "99");
});

test("profileToSession without a backend displayName omits the key (local one survives)", () => {
  const s = profileToSession({ mobileE164: "966544444444", displayName: null });
  assert.equal("displayName" in s, false);
});

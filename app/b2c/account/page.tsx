"use client";

import { Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  BadgeCheck,
  Camera,
  ClipboardList,
  FileText,
  Heart,
  CarFront,
  Wallet,
  Eye,
  Check,
  CalendarPlus,
  CheckCircle2,
  Pencil,
  UserRound,
  UserRoundCheck,
  X as XIcon,
  XCircle,
  Star,
  Search,
  Trash2,
  Timer,
  Loader2,
  CloudOff,
  RefreshCw,
} from "lucide-react";
import { useAdmin } from "@/contexts/AdminContext";
import { CustomerAvatar } from "@/components/b2c/CustomerAvatar";
import { ActionMenu, AlertBanner, Badge, Button, DatePicker, InfoCell, Input, Modal, ModalFooter, Pagination, type ActionMenuItem } from "@/components/ui";
import { CustomerDataFields } from "@/components/b2c/CustomerDataFields";
import { Footer } from "@/components/b2c/Footer";
import { LandingHeader } from "@/components/b2c/LandingHeader";
import {
  imageToDataUrl,
  LICENSE_PHOTO_KEY,
  TYPE_LABEL,
  validateCustomer,
  type CustomerForm,
  type CustomerType,
  nationalityLabel,
} from "@/lib/b2c/customer";
import { formatHijri, gregorianToHijri } from "@/lib/hijri";
import { useMyReviews } from "@/lib/b2c/reviews";
import { AccountRow } from "@/components/b2c/AccountRow";
import { AccountSettings, ChangePhoneModal, DeleteAccountModal, DisplayNameModal, displayNameError, LostPhoneHelpModal, useDeleteBlockers } from "@/components/b2c/AccountSettings";
import { CancelContractDialog } from "@/components/b2c/CancelContractDialog";
import { DeleteReviewDialog, ReviewModal } from "@/components/b2c/ReviewModal";
import ContractPreview from "@/components/shared/ContractPreview";
import { TAJEER_LOOKUPS } from "@/lib/tajeer";
import { PaymentModal } from "@/components/b2c/PaymentModal";
import {
  activateRequest,
  approveRequest,
  cancelRequest,
  removeClosedRequests,
  removeRequest,
  daysBetween,
  rejectionReasonText,
  closedReason,
  requestExtension,
  requestStatus,
  useRequests,
  type RequestStatus,
} from "@/lib/b2c/requests";
import { CARS, CITIES, OFFICES, baseCity, branchHref, carHref, findGroup, modelKey, officeCity, similarListings, useCatalogue, countBranches } from "@/lib/b2c/data";
import { CarCard } from "@/components/b2c/CarCard";
import { apiFavoriteKey, parseApiFavoriteKey, toggleFavorite, toggleModelFavorite, useFavorites } from "@/lib/b2c/favorites";
import { getVehicle, type VehicleDetail } from "@/lib/b2c/vehicles";
import { vehicleDetailToListing } from "../search/search-api";
import {
  buildUpdateProfileDto,
  profileToSession,
  updateMyProfile,
  uploadMyLicensePhoto,
} from "@/lib/b2c/auth-client";
import { isApiHttpError } from "@/lib/b2c/api";
import { DEMO_MOBILE, customerName, officialName, useCustomer } from "@/lib/b2c/session";
import { CONTRACT_BADGE, contractListing, contractSnapshotFor, useContracts, type ContractRow } from "@/lib/b2c/contracts";
import { BOOKINGS, CLIENTS } from "@/lib/data";
import { driverTypeLabel } from "@/lib/b2c/chauffeur-trip";

const T = (en: string, ar: string, isAr: boolean) => (isAr ? ar : en);

const REQUEST_STATUS: Record<
  RequestStatus,
  {
    variant: "warning" | "info" | "success" | "neutral" | "danger";
    en: string;
    ar: string;
  }
> = {
  processing: {
    variant: "warning",
    en: "Awaiting office approval",
    ar: "بانتظار موافقة المكتب",
  },
  approved: {
    variant: "info",
    en: "Payment due",
    ar: "بانتظار الدفع",
  },
  paid: {
    variant: "info",
    en: "Paid — awaiting handover",
    ar: "تم الدفع — بانتظار التسليم",
  },
  active: { variant: "success", en: "Contract active", ar: "العقد نشط" },
  completed: { variant: "success", en: "Trip completed", ar: "اكتملت الرحلة" },
  cancelled: { variant: "neutral", en: "Cancelled", ar: "ملغي" },
  expired: {
    variant: "danger",
    en: "Payment window ended",
    ar: "انتهت مهلة الدفع",
  },
};

const REQUESTS_SHOWN = 5;

type TabKey = "basic" | "debts" | "contracts" | "requests" | "favorites";

/** The customer's profile, built like the system's customer screen but split into tabs: basic data, claims & debts, contracts and
 *  the requests this customer has sent. The contracts and debts come from the branches; until that data is connected the test
 *  account shows the matching customer's history from the system's data, and any other account has none yet. */
function AccountContent() {
  const { dir } = useAdmin();
  const ar = dir === "rtl";
  const { customer, signIn, authChecked, authError, retryAuth } = useCustomer();
  // True once a session existed this visit — mid-page sign-out shows the card, never a redirect.
  const [sawCustomer, setSawCustomer] = useState(customer !== null);
  if (customer && !sawCustomer) setSawCustomer(true);
  const requests = useRequests();
  // The Requests tab is a short working list, not an archive: a request that became a contract lives under Contracts, and only the
  // last REQUESTS_SHOWN operations are shown. (The requests themselves are kept — contracts and the branch's history are built from them.)
  const openRequests = requests
    .filter((r) => !["paid", "active", "completed"].includes(requestStatus(r)) && !r.cancelledAfterPayment)
    .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime())
    .slice(0, REQUESTS_SHOWN);
  useCatalogue(); // favourites resolve against the live catalogue
  const favoriteKeys = useFavorites();
  // One entry per model, however it was saved (the model itself, or one of its branches).
  const favorites = favoriteKeys
    .flatMap((k) => {
      const g = findGroup(k);
      return g ? [g] : [];
    })
    .filter((g, i, all) => all.findIndex((x) => x.key === g.key) === i);
  // Backend vehicles saved through §3.13 — each resolves through the vehicle
  // detail endpoint (the favorites list only carries ids).
  const apiFavorites = favoriteKeys.flatMap((k) => {
    const id = parseApiFavoriteKey(k);
    return id ? [id] : [];
  });
  const favoritesCount = favorites.length + apiFavorites.length;
  const avatarInput = useRef<HTMLInputElement>(null);
  const [payingRef, setPayingRef] = useState<string | null>(null);
  // Extension of an active contract: the request being extended and the return date picked.
  const [extendingRef, setExtendingRef] = useState<string | null>(null);
  const [extendTo, setExtendTo] = useState("");
  // Review of a completed rental: the contract being reviewed (written, or edited when it already has one).
  const myReviews = useMyReviews();
  const [reviewing, setReviewing] = useState<ContractRow | null>(null);
  const [deletingReview, setDeletingReview] = useState<ContractRow | null>(null);
  const [cancelling, setCancelling] = useState<ContractRow | null>(null);
  // Deleting previous (cancelled / expired) requests: one request's ref, or "all" of them, waiting for the confirmation.
  const [deletingRequest, setDeletingRequest] = useState<string | null>(null);
  // The contracts list is paged: the reader picks 10, 20 or 50 rows a page.
  const [contractsPage, setContractsPage] = useState(1);
  const [contractsPageSize, setContractsPageSize] = useState(10);
  // Preview of an issued contract (read from the snapshot saved when the office issued it).
  const [previewId, setPreviewId] = useState<string | null>(null);

  // `?tab=debts` etc. (the header menu, the booking dialog) opens that tab — on arrival and also when the link is followed while
  // this page is already open (the URL changes, the page does not remount).
  const searchParams = useSearchParams();
  const router = useRouter();
  // Arriving signed out goes straight to the sign-in form (and comes back here, with the same tab, after). The check waits for
  // `authChecked` — a real backend session restores asynchronously through the /api/me probe first. A failed probe (server
  // unreachable) or a mid-page sign-out shows the cards below instead of redirecting.
  useEffect(() => {
    if (authChecked && !customer && !authError && !sawCustomer)
      router.replace(`/b2c/login?next=${encodeURIComponent(`/b2c/account${window.location.search}`)}`);
  }, [router, authChecked, customer, authError, sawCustomer]);
  const tabParam = searchParams.get("tab");
  const asTab = (t: string | null): TabKey | null =>
    t === "debts" || t === "contracts" || t === "requests" || t === "favorites" ? t : t === "settings" ? "basic" : null;
  const [tabState, setTab] = useState<TabKey>(asTab(tabParam) ?? "contracts");
  const [seenTabParam, setSeenTabParam] = useState(tabParam);
  if (tabParam !== seenTabParam) {
    setSeenTabParam(tabParam);
    const next = asTab(tabParam);
    if (next) setTab(next);
  }
  const [editing, setEditing] = useState(false);
  // The mobile number is changed only through the code flow (current number first, then the new one), also from the profile form.
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [nameOpen, setNameOpen] = useState(false);
  const [dispName, setDispName] = useState("");
  const [dispNameErr, setDispNameErr] = useState("");
  const [phoneDialog, setPhoneDialog] = useState<null | "change" | "lost">(null);
  // The tab the customer was on when they started editing: saving or cancelling goes back to it.
  const [returnTab, setReturnTab] = useState<TabKey>("contracts");
  const [type, setType] = useState<CustomerType>("saudi");
  const [form, setForm] = useState<CustomerForm>({});
  const [errors, setErrors] = useState<Record<string, string>>({});

  const notProvided = T("Not provided", "غير مسجل", ar);
  const complete = Boolean(customer?.type && customer.form);
  // An account made by a "with a driver" request has only a name and mobile: it is usable as it is (notifications, following the
  // rental). Only an account with no name yet starts on the details form.
  const usable = complete || Boolean(customer?.form?.first);
  const showForm = editing || (customer && !usable);
  // The account opens on the contracts; the profile data is reached from the header button (a new customer who has not filled it in yet starts there).
  const tab: TabKey = customer && !usable ? "basic" : tabState;
  const f = customer?.form ?? {};
  const customerType = customer?.type;

  // The system's own customer record for the test account; a new customer starts with nothing on file.
  const sysClient =
    customer && customer.mobile === DEMO_MOBILE
      ? CLIENTS.find((c) => c.id === "C-01")
      : undefined;
  const contracts = useContracts();
  const debts = sysClient?.debts ?? [];
  const deleteBlockers = useDeleteBlockers(debts.filter((d) => d.status !== "paid").length);
  const openContracts = contracts.filter((h) => h.status === "active").length;

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  // The licence-attachment id the profile carries (hydrated from /me into
  // `form.licAttachmentId`) — echoed on PUT so the photo survives other saves.
  const [licAttachment, setLicAttachment] = useState<number | null>(null);

  function startEdit() {
    const startForm = { ...(customer?.form ?? {}) };
    setType(customer?.type ?? "saudi");
    setForm(startForm);
    setErrors({});
    setSaveError("");
    setLicAttachment(
      startForm.licAttachmentId ? Number(startForm.licAttachmentId) : null,
    );
    setDispName(customer ? customerName(customer) : "");
    setDispNameErr("");
    setReturnTab(tab);
    setEditing(true);
  }

  function stopEdit() {
    setEditing(false);
    setTab(returnTab);
  }

  /** Backend 422 field name → the form key it lands on (per the PUT DTO). */
  const putFieldToForm = (name: string): string | null => {
    switch (name.toLowerCase()) {
      case "idnumber": return idNumberKey[type];
      case "firstname":
      case "fullnamear": return "first";
      case "lastname": return "last";
      case "email": return "email";
      case "birthdate":
      case "hijribirthdate": return "dob";
      case "passportnumber": return "passportNo";
      case "licensenumber": return "licNo";
      case "licenseexpirydate": return "licExp";
      case "licenseissueplace": return "licPlace";
      case "identityexpirydate": return idExpKey[type] ?? null;
      case "nationalityname": return "nationality";
      case "address": return "address";
      default: return null;
    }
  };

  async function save() {
    if (!customer || saving) return;
    const e = validateCustomer(type, form, ar, false);
    setErrors(e);
    const nameErr = complete ? displayNameError(dispName, ar) : "";
    setDispNameErr(nameErr);
    if (Object.values(e).some(Boolean) || nameErr) return;
    // The display name is the official one unless the customer wrote something else (then nothing extra is stored).
    const shownName = dispName.trim().replace(/\s+/g, " ");
    const officialNow = [form.first, form.last].filter(Boolean).join(" ").trim();
    const displayName =
      shownName && shownName !== officialNow && shownName !== officialName(customer)
        ? shownName
        : undefined;
    if (!customer.backend) {
      signIn({ mobile: customer.mobile, type, form, ...(complete ? { displayName } : {}) });
      stopEdit();
      return;
    }

    // Backend session — §3.4: a fresh licence photo uploads first so the PUT
    // can carry its attachment id; mobile is never updated here.
    const photo = form[LICENSE_PHOTO_KEY];
    const photoChanged = photo !== (customer.form?.[LICENSE_PHOTO_KEY] ?? undefined);
    setSaving(true);
    setSaveError("");
    try {
      let attachment: number | null = licAttachment;
      if (photoChanged) {
        // The upload contract guarantees licenseAttachmentId on success — a
        // missing one throws instead of silently echoing the old attachment.
        attachment = photo
          ? (await uploadMyLicensePhoto(photo)).licenseAttachmentId
          : null;
      }
      const dto = buildUpdateProfileDto({
        type,
        form,
        displayName: complete ? displayName : undefined,
        licenseAttachmentId: attachment,
      });
      if (!dto) {
        setSaveError(T("Required details are missing.", "حقول مطلوبة ناقصة.", ar));
        return;
      }
      const updated = await updateMyProfile(dto);
      // The response is the new source of truth — the session re-hydrates
      // from it (local form values fill whatever the profile omitted).
      const next = profileToSession(updated);
      signIn({
        mobile: next.mobile || customer.mobile,
        backend: true,
        type: next.type ?? type,
        form: { ...form, ...next.form },
        ...(next.displayName !== undefined || displayName !== undefined
          ? { displayName: next.displayName ?? displayName }
          : {}),
      });
      stopEdit();
    } catch (err) {
      if (isApiHttpError(err) && err.fieldErrors) {
        const mapped: Record<string, string> = {};
        for (const [name, msgs] of Object.entries(err.fieldErrors)) {
          const key = putFieldToForm(name);
          const msg = msgs[0];
          if (key && msg) mapped[key] = msg;
          if (name.toLowerCase() === "displayname" && msg) setDispNameErr(msg);
        }
        if (Object.keys(mapped).length) {
          setErrors((prev) => ({ ...prev, ...mapped }));
          return;
        }
      }
      setSaveError(
        T(
          "Your changes couldn't be saved — try again.",
          "تعذّر حفظ التعديلات — حاول مجدداً.",
          ar,
        ),
      );
    } finally {
      setSaving(false);
    }
  }

  // Identity & license rows in the system's order and wording, from the data the customer entered.
  const idNumberKey = {
    saudi: "idNo",
    resident: "iqamaNo",
    gcc: "gccIdNo",
    visitor: "passportNo",
  } as const;
  const idExpKey = {
    saudi: undefined,
    resident: "iqamaExp",
    gcc: "gccIdExp",
    visitor: "passportExp",
  } as const;
  const identityRows: [string, React.ReactNode][] = customerType
    ? [
        [
          T("ID Type", "نوع الهوية", ar),
          T(TYPE_LABEL[customerType].en, TYPE_LABEL[customerType].ar, ar),
        ],
        [
          T(
            customerType === "visitor" ? "Passport No." : "Identity Number",
            customerType === "visitor" ? "رقم الجواز" : "رقم الإثبات",
            ar,
          ),
          f[idNumberKey[customerType]] || notProvided,
        ],
        ...(customerType === "visitor"
          ? ([
              [T("Border No.", "رقم الحدود", ar), f.borderNo || notProvided],
            ] as [string, React.ReactNode][])
          : []),
        ...(customerType === "gcc"
          ? ([
              [
                T("Passport No.", "رقم الجواز", ar),
                f.passportNo || notProvided,
              ],
            ] as [string, React.ReactNode][])
          : []),
        [
          T("ID Expiry Date", "انتهاء الهوية", ar),
          (idExpKey[customerType] && f[idExpKey[customerType]!]) || notProvided,
        ],
        [
          T("Date of Birth", "تاريخ الميلاد", ar),
          f.dob ? `${f.dob} م · ${formatHijri(f.dobHijri || gregorianToHijri(f.dob))} هـ` : notProvided,
        ],
        [
          T("Nationality", "الجنسية", ar),
          customerType === "saudi" ? T("Saudi", "سعودي", ar) : f.nationality ? nationalityLabel(f.nationality, ar) : notProvided,
        ],
        [T("Driving License", "رقم رخصة القيادة", ar), f.licNo || notProvided],
        [T("License Expiry", "انتهاء الرخصة", ar), f.licExp || notProvided],
        ...(f.licPlace
          ? ([
              [T("License Issue Place", "مكان إصدار الرخصة", ar), f.licPlace],
            ] as [string, React.ReactNode][])
          : []),
        ...(f.address
          ? ([[T("Address", "العنوان الوطني", ar), f.address]] as [
              string,
              React.ReactNode,
            ][])
          : []),
      ]
    : [];

  // Is the licence still valid? Read from the expiry date on file (the same date the photo is checked against).
  const licExpMs = f.licExp ? new Date(f.licExp).getTime() : NaN;
  const licenceDaysLeft = Number.isNaN(licExpMs) ? null : Math.ceil((licExpMs - new Date().getTime()) / 86_400_000);
  const licence =
    licenceDaysLeft === null
      ? ({ variant: "neutral", en: "Expiry not on file", ar: "تاريخ الانتهاء غير مسجل" } as const)
      : licenceDaysLeft < 0
        ? ({ variant: "danger", en: "Expired", ar: "منتهية" } as const)
        : licenceDaysLeft <= 30
          ? ({ variant: "warning", en: "Expires soon", ar: "تنتهي قريبًا" } as const)
          : ({ variant: "success", en: "Valid", ar: "سارية" } as const);

  const displayNameCell = customer ? (
    <InfoCell
      label={T("Display name", "اسم العرض", ar)}
      value={
        <div className="flex min-w-0 items-center gap-2">
          <span className="min-w-0 break-words">{customer.displayName?.trim() || officialName(customer)}</span>
          <button
            type="button"
            onClick={() => setNameOpen(true)}
            aria-label={T("Edit display name", "تعديل اسم العرض", ar)}
            className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent text-mk-ink-500 transition-colors hover:bg-mk-ink-50 hover:text-mk-ink-900"
          >
            <Pencil size={13} />
          </button>
        </div>
      }
    />
  ) : null;

  const sectionTabs = (
    [
      { key: "contracts", icon: FileText, label: T("Contracts", "العقود", ar), count: contracts.length },
      { key: "requests", icon: ClipboardList, label: T("Requests", "الطلبات", ar), count: openRequests.length },
      { key: "debts", icon: Wallet, label: T("Debts", "المديونيات", ar), count: debts.length },
      { key: "favorites", icon: Heart, label: T("Favorites", "المفضلة", ar), count: favorites.length },
    ] as { key: TabKey; icon: typeof FileText; label: string; count: number }[]
  );

  return (
    <div className="mk-b2b-page mk-glow-page mk-glow-page--header isolate flex min-h-screen flex-col bg-mk-bg">
      <LandingHeader standalone />

      {/* Page header, with the same soft blue + mint glow as the home page (the same fading header band as the results screen, a little taller). */}
      <section className="relative">
        <div aria-hidden="true" className="mk-page-glow mk-page-glow--header mk-page-glow--band pointer-events-none absolute inset-x-0 top-0 -z-10" />
        <div className="relative z-10 mx-auto w-full max-w-7xl px-4 pt-24 md:px-6 xl:pt-28">
          <div className="pb-6">
          {customer && (
            <div className={showForm ? "flex flex-wrap items-center gap-3 sm:gap-4" : "flex flex-col items-center gap-3 text-center lg:flex-row lg:gap-4 lg:text-start"}>
              <div className="relative shrink-0">
                  <input
                    ref={avatarInput}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      e.target.value = "";
                      if (!file || !customer) return;
                      try {
                        signIn({
                          ...customer,
                          avatar: await imageToDataUrl(file, 320),
                        });
                      } catch {
                        /* not an image: ignored */
                      }
                    }}
                  />
                <CustomerAvatar customer={customer} size="xl" />
                <button
                  type="button"
                  onClick={() => avatarInput.current?.click()}
                  title={T("Change profile picture", "تغيير صورة البروفايل", ar)}
                  aria-label={T("Change profile picture", "تغيير صورة البروفايل", ar)}
                  className="mk-surface absolute -bottom-1 -end-1 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-mk-ink-200 text-mk-ink-900 shadow-md"
                >
                  <Camera size={15} />
                </button>
              </div>
              <div className={showForm ? "min-w-0 flex-1 sm:basis-48" : "min-w-0 lg:flex-1 lg:basis-48"}>
                <div className="mk-h3 leading-tight text-mk-ink-900">{customerName(customer)}</div>
                <p className="mk-caption mt-1 font-mono text-mk-ink-500">ID: {customer.userId ?? `C-${customer.mobile.slice(-6)}`}</p>
              </div>
              {/* While editing on a phone the actions stay pinned to the bottom of the screen as the form scrolls. */}
              <div className={`${showForm ? "ms-auto" : "lg:ms-auto"} flex items-center gap-2 ${showForm ? "w-full max-sm:fixed max-sm:inset-x-0 max-sm:bottom-0 max-sm:z-40 max-sm:w-auto max-sm:border-t max-sm:border-mk-ink-100 max-sm:bg-mk-bg max-sm:px-4 max-sm:pt-3 max-sm:pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:w-auto" : ""}`}>
                {showForm ? (
                  <>
                    {usable && (
                      <Button
                        variant="outline"
                        size="sm"
                        className="flex-1 sm:flex-none !border-mk-ink-300 !bg-transparent hover:!border-mk-ink-400"
                        onClick={stopEdit}
                      >
                        <XIcon size={14} /> {T("Cancel", "إلغاء", ar)}
                      </Button>
                    )}
                    <Button size="sm" className="flex-1 sm:flex-none" onClick={save} disabled={saving}>
                      {saving ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />} {saving ? T("Saving…", "جارٍ الحفظ…", ar) : T("Save changes", "حفظ التعديلات", ar)}
                    </Button>
                  </>
                ) : (
                  <Button
                    variant="outline"
                    size="sm"
                    className="!border-mk-ink-300 !bg-transparent hover:!border-mk-ink-400"
                    onClick={() => {
                      setTab("basic");
                      startEdit();
                    }}
                  >
                    <Pencil size={14} /> {T("Profile", "الملف الشخصي", ar)}
                  </Button>
                )}
              </div>
            </div>
          )}
          </div>
        </div>
      </section>

      <main className={`mx-auto flex w-full flex-1 max-w-7xl flex-col gap-6 px-4 pt-2 md:px-6 md:pt-2 ${showForm ? "pb-28 sm:pb-16" : "pb-16"}`}>
        {!customer ? (
          !authChecked ? (
            // The /api/me session probe is still running — a real session restores here.
            <div className="mk-surface mk-card mk-card--frosted mx-auto my-auto w-full max-w-[440px] !rounded-[24px] !border-transparent !p-12 !shadow-[var(--shadow-xs)]">
              <div className="flex flex-col items-center gap-4 text-center">
                <Loader2 size={28} className="animate-spin text-mk-blue-600" aria-hidden="true" />
                <p className="mk-body-sm text-mk-ink-500">
                  {T("Loading your account…", "جارٍ تحميل حسابك…", ar)}
                </p>
              </div>
            </div>
          ) : authError ? (
            // The probe failed on the network/backend — retry instead of bouncing to sign-in.
            <div className="mk-surface mk-card mk-card--frosted mx-auto my-auto w-full max-w-[440px] !rounded-[24px] !border-transparent !p-12 !shadow-[var(--shadow-xs)]">
              <div className="flex flex-col items-center gap-4 text-center">
                <div className="flex size-16 items-center justify-center rounded-full bg-mk-danger-50 text-mk-danger">
                  <CloudOff size={28} strokeWidth={1.75} />
                </div>
                <div className="flex flex-col gap-2">
                  <div className="mk-card-title text-mk-ink-900">
                    {T("Couldn't load your profile", "تعذّر تحميل ملفك", ar)}
                  </div>
                  <p className="mk-body-sm text-mk-ink-500">
                    {T(
                      "The server didn't answer — check your connection and try again.",
                      "لم يستجب الخادم — تحقق من اتصالك وحاول مجدداً.",
                      ar,
                    )}
                  </p>
                </div>
                <Button size="lg" className="w-full" onClick={retryAuth}>
                  <RefreshCw size={15} aria-hidden="true" />
                  {T("Try again", "حاول مجدداً", ar)}
                </Button>
              </div>
            </div>
          ) : (
          // Signed out: the same card as the sign-in form (48px padding, 24px corners, the card shadow), centred, with the same empty-state
          // look as the tabs (round tonal icon, title, one line, button).
          <div className="mk-surface mk-card mk-card--frosted mx-auto my-auto w-full max-w-[440px] !rounded-[24px] !border-transparent !p-12 !shadow-[var(--shadow-xs)]">
            <div className="flex flex-col items-center gap-4 text-center">
              <div className="flex size-16 items-center justify-center rounded-full bg-mk-blue-50 text-mk-blue-600 [[data-theme=dark]_&]:bg-mk-blue-500/15">
                <UserRound size={28} strokeWidth={1.75} />
              </div>
              <div className="flex flex-col gap-2">
                <div className="mk-card-title text-mk-ink-900">
                  {T("Sign in to see your profile", "سجّل الدخول لعرض ملفك", ar)}
                </div>
                <p className="mk-body-sm text-mk-ink-500">
                  {T(
                    "Follow your contracts, requests and saved cars in one place.",
                    "تابع عقودك وطلباتك وسياراتك المحفوظة في مكان واحد.",
                    ar,
                  )}
                </p>
              </div>
              <Link
                href={`/b2c/login?next=${encodeURIComponent("/b2c/account")}`}
                className="w-full no-underline"
              >
                <Button size="lg" className="w-full">{T("Sign In", "تسجيل الدخول", ar)}</Button>
              </Link>
            </div>
          </div>
          )
        ) : (
          <div className={`grid flex-1 content-start items-start gap-x-4 gap-y-3 lg:items-stretch ${editing ? "" : "lg:grid-cols-[14rem_minmax(0,1fr)]"}`}>
            {/* The sections as a vertical list at the start side (right in Arabic); a sideways-scrolling strip on small screens. */}
            {!editing && <nav
              aria-label={T("Account sections", "أقسام الحساب", ar)}
              className="mk-surface mk-card mk-card--frosted mk-scrollbar-none flex gap-1 overflow-x-auto rounded-lg p-1 lg:flex-col lg:p-1.5 lg:self-start lg:overflow-visible"
            >
              {sectionTabs.map((n) => {
                const active = tab === n.key;
                return (
                  <button
                    key={n.key}
                    type="button"
                    aria-current={active ? "page" : undefined}
                    onClick={() => setTab(n.key)}
                    // The system's tab-button style (the one the admin's contracts tabs use): the strip has the card's own surface; in light mode the active tab is a neutral grey on it (white would vanish), in dark it keeps the system's dark-blue pill and an inactive one darkens its text and tints its surface on hover.
                    className={`mk-view-btn ${active ? "mk-view-btn--active" : ""} mk-body-sm shrink-0 whitespace-nowrap rounded-md px-2.5 py-1.5 text-start lg:w-full lg:px-3 lg:py-2 !justify-start !gap-2 lg:!gap-3 [&.mk-view-btn--active:hover]:!shadow-[var(--shadow-xs)] [:root:not([data-theme=dark])_&.mk-view-btn--active]:!bg-mk-ink-100 [:root:not([data-theme=dark])_&.mk-view-btn--active]:!shadow-none [:root:not([data-theme=dark])_&.mk-view-btn--active]:!text-mk-ink-900`}
                  >
                    <n.icon size={16} aria-hidden="true" />
                    <span className="mk-body-sm flex-1">{n.label}</span>
                    {n.count > 0 && (
                      // The same red count badge as the admin's sidebar.
                      <Badge variant="danger" size="sm" className="-me-[var(--space-xs)] min-w-5 justify-center">
                        {n.count}
                      </Badge>
                    )}
                  </button>
                );
              })}
            </nav>}

            <div className="flex min-w-0 flex-col gap-4">
            {/* Basic data */}
            {tab === "basic" && (
              <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[3fr_2fr]">
                <div className="flex min-w-0 flex-col gap-4">
                <div className="mk-surface mk-card mk-card--frosted rounded-lg p-4">
                  <div className="mb-4 flex min-h-8 px-2 items-center justify-between gap-3">
                    <div className="mk-card-title text-mk-ink-900">
                      {T("Profile", "الملف الشخصي", ar)}
                    </div>
                    {!showForm && (
                      <Button variant="ghost" size="sm" onClick={startEdit}>
                        <Pencil size={12} /> {T("Edit", "تعديل", ar)}
                      </Button>
                    )}
                  </div>

                  {showForm ? (
                    <div className="flex flex-col gap-4">
                      {!complete && (
                        <p className="mk-caption rounded-md bg-mk-ink-50 px-3 py-2 text-mk-ink-600">
                          {T(
                            "Complete your details once — they're used in your requests and your rental contract.",
                            "أكمل بياناتك مرة واحدة — تُستخدم في طلباتك وعقد التأجير.",
                            ar,
                          )}
                        </p>
                      )}
                      {complete && (
                        <Input
                          label={T("Display name", "اسم العرض", ar)}
                          variant="muted"
                          value={dispName}
                          maxLength={40}
                          helpText={T(
                            "Shown on your bookings. Contracts keep your official name.",
                            "يظهر في حجوزاتك، والعقود تبقى باسمك الرسمي.",
                            ar,
                          )}
                          error={dispNameErr || undefined}
                          onChange={(e) => {
                            setDispName(e.target.value);
                            setDispNameErr("");
                          }}
                        />
                      )}
                      {saveError && (
                        <AlertBanner
                          kind="danger"
                          variant="tonal"
                          smallTitle
                          dismissible={false}
                          allowPermanentDismiss={false}
                          title={saveError}
                        />
                      )}
                      <CustomerDataFields
                        type={type}
                        onTypeChange={(t) => {
                          setType(t);
                          setErrors({});
                        }}
                        form={form}
                        onChange={(k, v) => {
                          setForm((p) => ({ ...p, [k]: v }));
                          if (errors[k]) setErrors((x) => ({ ...x, [k]: "" }));
                        }}
                        errors={errors}
                        showPhone={false}
                        verifiedMobile={usable ? { mobile: customer.mobile, onChange: () => setPhoneDialog("change") } : undefined}
                        ar={ar}
                      />
                    </div>
                  ) : (
                    <>
                      <div className="mb-4 grid grid-cols-1 gap-x-4 gap-y-4 sm:grid-cols-2">
                        {displayNameCell}
                        <InfoCell
                          label={T("Mobile phone", "رقم الجوال", ar)}
                          value={
                            <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                              <span dir="ltr">+966 {customer.mobile}</span>
                              <Badge
                                variant="success"
                                className="mk-caption shrink-0 px-2 py-1 leading-none"
                              >
                                <BadgeCheck size={13} aria-hidden="true" />
                                {T("Verified", "تم التحقق", ar)}
                              </Badge>
                            </div>
                          }
                        />
                        <InfoCell
                          label={T("Email", "البريد الإلكتروني", ar)}
                          value={
                            f.email ? (
                              <span className="min-w-0 break-all">
                                {f.email}
                              </span>
                            ) : (
                              notProvided
                            )
                          }
                        />
                      </div>

                      <div className="mb-4 h-px bg-mk-ink-100" />

                      <div className="mb-4 grid grid-cols-2 gap-x-4 gap-y-4">
                        {identityRows.map(([k, v], i) => (
                          <InfoCell key={i} label={k} value={v} />
                        ))}
                      </div>

                      <div className="mb-4 h-px bg-mk-ink-100" />

                      <div className="grid grid-cols-2 gap-x-4 gap-y-4">
                        <InfoCell
                          label={T("Registration date", "تاريخ التسجيل", ar)}
                          value={customer.joined ?? notProvided}
                        />
                      </div>
                    </>
                  )}
                </div>
                </div>

                <div className="flex min-w-0 flex-col gap-4">
                <div className="mk-surface mk-card mk-card--frosted rounded-lg p-4">
                  <div className="mb-4 flex min-h-8 px-2 items-center justify-between gap-3">
                    <div className="mk-card-title text-mk-ink-900">{T("Driving licence", "رخصة القيادة", ar)}</div>
                    <Badge variant={licence.variant} size="sm">
                      {T(licence.en, licence.ar, ar)}
                    </Badge>
                  </div>
                  {f[LICENSE_PHOTO_KEY] ? (
                    // eslint-disable-next-line @next/next/no-img-element -- a data URL held in the browser
                    <img
                      src={f[LICENSE_PHOTO_KEY]}
                      alt={T("Driving licence", "رخصة القيادة", ar)}
                      className="aspect-[16/10] w-full rounded-md bg-mk-ink-50 object-contain"
                    />
                  ) : (
                    <p className="mk-caption flex aspect-[16/10] items-center justify-center rounded-md bg-mk-ink-50 p-3 text-center text-mk-ink-400">
                      {T("No licence photo on file yet", "لا توجد صورة رخصة بعد", ar)}
                    </p>
                  )}
                  {/* What the licence photo is checked against: the holder's name and ID number and the expiry date on the card. */}
                  <dl className="mt-4 flex flex-col">
                    {[
                      [T("Holder name", "اسم صاحب الرخصة", ar), officialName(customer)],
                      [T("Holder ID number", "رقم هوية صاحب الرخصة", ar), (customerType && f[idNumberKey[customerType]]) || notProvided],
                      [T("Licence number", "رقم الرخصة", ar), f.licNo || notProvided],
                      [T("Licence expiry", "انتهاء الرخصة", ar), f.licExp || notProvided],
                    ].map(([k, v]) => (
                      <div key={k} className="flex items-center justify-between gap-3 border-t border-mk-ink-100 py-3 first:border-t-0 first:pt-0">
                        <dt className="mk-caption text-mk-ink-500">{k}</dt>
                        <dd className="mk-label text-mk-ink-900">{v}</dd>
                      </div>
                    ))}
                  </dl>
                  <p className="mk-caption mt-1 rounded-md bg-mk-blue-50 px-3 py-2 text-mk-blue-700">
                    {T(
                      "We check the licence photo against these details — name, ID number and expiry date — before a booking is confirmed.",
                      "نتحقق من صورة الرخصة مقابل هذه البيانات — الاسم ورقم الهوية وتاريخ الانتهاء — قبل تأكيد الحجز.",
                      ar,
                    )}
                  </p>
                </div>
                {/* Every account can be deleted, including one made from just a name and mobile. */}
                {usable && (
                  <AccountSettings part="aside" customer={customer} ar={ar} unpaidDebts={debts.filter((d) => d.status !== "paid").length} />
                )}
                </div>
              </div>
            )}

            {/* Claims & debts */}
            {tab === "debts" && (
              <div className={`mk-surface mk-card mk-card--frosted flex w-full min-w-0 flex-col rounded-lg p-4 lg:justify-self-stretch ${debts.length === 0 ? "lg:self-start" : ""}`}>
                <div className="mb-4 flex min-h-8 px-2 items-center justify-between gap-3">
                  <div className="mk-card-title text-mk-ink-900">
                    {T("Claims & Debts", "المطالبات والمديونيات", ar)}
                  </div>
                </div>
                {debts.length > 0 ? (
                  <ul className="-mt-2 flex flex-col">
                    {debts.map((d) => {
                      // The contract the claim is about: its car (and the picture of it) and the branch that raised it.
                      const booking = d.contractRef ? BOOKINGS.find((x) => x.id === d.contractRef) : undefined;
                      // The contract's car: from the booking, else from this customer's rental history ("Toyota Camry 2024").
                      const carFull = booking?.car ?? sysClient?.history?.find((h) => h.id === d.contractRef)?.car;
                      const carName = carFull?.split(" · ")[0].replace(/\s+\d{4}$/, "");
                      const listing = carName ? CARS.find((c) => carName.toLowerCase().startsWith(c.nameEn.toLowerCase())) : undefined;
                      return (
                        <AccountRow
                          key={d.id}
                          img={listing?.img}
                          leading={
                            listing ? undefined : (
                              <span className={`flex h-12 w-12 items-center justify-center rounded-md ${d.status === "paid" ? "bg-mk-success/10 text-mk-success" : d.status === "overdue" ? "bg-mk-danger/10 text-mk-danger" : "bg-mk-warning/10 text-mk-warning"}`}>
                                <CarFront size={20} aria-hidden="true" />
                              </span>
                            )
                          }
                          title={ar ? d.typeAr : d.type}
                          meta={
                            <>
                              {d.contractRef && <bdi dir="ltr" className="font-mono text-mk-blue-600">{d.contractRef}</bdi>}
                              <span>{d.contractRef ? "· " : ""}{ar ? d.officeAr : d.office}</span>
                            </>
                          }
                          trip={
                            <>
                              {carName && <div>{ar && listing ? listing.nameAr : carName}</div>}
                              <div>
                                {T("Raised", "تاريخ المطالبة", ar)} <bdi dir="ltr" className="whitespace-nowrap">{d.date}</bdi>
                                {d.dueDate ? <> · {T("Due", "الاستحقاق", ar)} <bdi dir="ltr" className="whitespace-nowrap">{d.dueDate}</bdi></> : null}
                              </div>
                            </>
                          }
                          price={<div className="mk-label text-mk-ink-900">{d.amount} {T("SAR", "ريال", ar)}</div>}
                          status={
                            <Badge variant={d.status === "paid" ? "success" : d.status === "overdue" ? "danger" : "warning"}>
                              {d.status === "paid"
                                ? T("Paid", "مسدد", ar)
                                : d.status === "overdue"
                                  ? T("Overdue", "متأخر السداد", ar)
                                  : T("Unpaid", "غير مسدد", ar)}
                            </Badge>
                          }
                        />
                      );
                    })}
                  </ul>
                ) : (
                  <div className="flex flex-col items-center gap-4 px-4 pb-6 pt-3 text-center">
                    <div className="flex size-16 items-center justify-center rounded-full bg-mk-success/10 text-mk-success">
                      <CheckCircle2 size={28} strokeWidth={1.75} />
                    </div>
                    <div className="flex max-w-sm flex-col gap-2">
                      <div className="mk-card-title text-mk-ink-900">
                        {T("No outstanding claims or debts", "لا توجد مطالبات أو مديونيات مستحقة", ar)}
                      </div>
                      <p className="mk-body-sm text-mk-ink-500">
                        {T("Anything an office claims from you will appear here.", "أي مبلغ يطالبك به مكتب سيظهر هنا.", ar)}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Contracts */}
            {tab === "contracts" && (
              <div className={`mk-surface mk-card mk-card--frosted flex w-full min-w-0 flex-col rounded-lg p-4 lg:justify-self-stretch ${contracts.length === 0 ? "lg:self-start" : ""}`}>
                <div className="mb-4 flex min-h-8 px-2 items-center justify-between gap-3">
                  <div className="mk-card-title text-mk-ink-900">
                    {T("Contracts", "العقود", ar)}
                  </div>
                  <div className="flex items-center gap-2">
                    {openContracts > 0 && (
                      <Badge
                        variant="neutral"
                        className="mk-caption bg-mk-ink-100 px-2 py-0 text-mk-ink-700"
                      >
                        {T(
                          `${openContracts} active`,
                          `${openContracts} نشط`,
                          ar,
                        )}
                      </Badge>
                    )}
                    {contracts.length > 0 && (
                      <span className="mk-caption font-normal text-mk-ink-400">
                        {T(
                          `${contracts.length} on file`,
                          `${contracts.length} سجل`,
                          ar,
                        )}
                      </span>
                    )}
                  </div>
                </div>
                {contracts.length === 0 ? (
                  <div className="flex flex-col items-center gap-4 px-4 pb-6 pt-3 text-center">
                    <div className="flex size-16 items-center justify-center rounded-full bg-mk-blue-50 text-mk-blue-600 [[data-theme=dark]_&]:bg-mk-blue-500/15">
                      <FileText size={28} strokeWidth={1.75} />
                    </div>
                    <div className="flex max-w-sm flex-col gap-2">
                      <div className="mk-card-title text-mk-ink-900">
                        {T("No rental contracts yet", "لا توجد عقود تأجير بعد", ar)}
                      </div>
                      <p className="mk-body-sm text-mk-ink-500">
                        {T(
                          "Your contracts appear here once an office accepts your request and you pay.",
                          "تظهر عقودك هنا بعد أن يقبل المكتب طلبك وتدفع.",
                          ar,
                        )}
                      </p>
                    </div>
                    <Link href="/b2c/search">
                      <Button>{T("Search now", "ابحث الآن", ar)}</Button>
                    </Link>
                  </div>
                ) : (
                  <div className="flex flex-col">
                  <ul className="-mt-2 flex flex-col">
                    {contracts.slice((Math.min(contractsPage, Math.max(1, Math.ceil(contracts.length / contractsPageSize))) - 1) * contractsPageSize, Math.min(contractsPage, Math.max(1, Math.ceil(contracts.length / contractsPageSize))) * contractsPageSize).map((h) => {
                      const req = h.ref ? requests.find((q) => q.ref === h.ref) : undefined;
                      const items: ActionMenuItem[] = [];
                      // Every contract has the item.
                      items.push({
                        key: "preview",
                        label: T("Contract preview", "معاينة العقد", ar),
                        icon: <Eye size={14} />,
                        onClick: () => setPreviewId(h.id),
                      });
                      if (h.status === "active" && h.ref && !(req?.extensions ?? []).some((x) => x.status === "pending"))
                        items.push({
                          key: "extend",
                          label: T("Extend rental", "تمديد التأجير", ar),
                          icon: <CalendarPlus size={14} />,
                          onClick: () => {
                            setExtendingRef(h.ref!);
                            setExtendTo("");
                          },
                        });
                      if (h.status === "completed")
                        items.push({
                          key: "review",
                          label: myReviews.some((x) => x.contractId === h.id) ? T("Edit your review", "تعديل التقييم", ar) : T("Write a review", "اكتب رأيك", ar),
                          icon: <Star size={14} />,
                          onClick: () => setReviewing(h),
                        });
                      if (h.status === "completed" && myReviews.some((x) => x.contractId === h.id))
                        items.push({
                          key: "delete-review",
                          label: T("Delete review", "حذف التقييم", ar),
                          icon: <Trash2 size={14} />,
                          tone: "danger",
                          onClick: () => setDeletingReview(h),
                        });
                      // A paid contract can be cancelled (always the last item): before the handover everything is refunded, after it the unused days.
                      if ((h.status === "pending" || h.status === "active") && h.ref)
                        items.push({
                          key: "cancel-contract",
                          label: T("Cancel contract", "إلغاء العقد", ar),
                          icon: <XCircle size={14} />,
                          tone: "danger",
                          onClick: () => setCancelling(h),
                        });
                      // What the row says about itself (not an action): late fee, refund, extension state, reviewed.
                      const exts = req?.extensions ?? [];
                      const pendingExt = exts.find((x) => x.status === "pending");
                      const lastExt = exts[exts.length - 1];
                      const notes: ReactNode[] = [];
                      if (h.status === "completed" && (req?.settlement?.lateFee ?? 0) > 0)
                        notes.push(<span key="fee" className="mk-caption text-mk-warning">{T(`Late-return fee ${req!.settlement!.lateFee.toLocaleString("en-US")} SAR`, `رسم تأخير ${req!.settlement!.lateFee.toLocaleString("en-US")} ريال`, ar)}</span>);
                      if ((h.status === "active" || h.status === "cancelled" || h.status === "completed") && req?.refund)
                        notes.push(<span key="refund" className="mk-caption font-medium text-mk-success-700">{T(`${req.refund.amount.toLocaleString("en-US")} SAR will be refunded`, `سيُردّ لك ${req.refund.amount.toLocaleString("en-US")} ريال`, ar)}</span>);
                      if (pendingExt)
                        notes.push(<span key="pext" className="mk-caption text-mk-warning">{T(`Extension to ${pendingExt.newTo} is under review`, `طلب التمديد إلى ${pendingExt.newTo} قيد المراجعة`, ar)}</span>);
                      else if (h.status === "active" && lastExt?.status === "approved")
                        notes.push(<span key="aext" className="mk-caption text-mk-success">{T(`Extended to ${lastExt.newTo}`, `تم التمديد إلى ${lastExt.newTo}`, ar)}</span>);
                      else if (h.status === "active" && lastExt?.status === "declined")
                        notes.push(<span key="dext" className="mk-caption text-mk-danger">{T("The last extension request wasn't available", "آخر طلب تمديد لم يكن متاحاً", ar)}{lastExt.reason ? ` · ${lastExt.reason}` : ""}</span>);
                      // A rental the customer has reviewed shows its rating with their comment.
                      const myReview = h.status === "completed" ? myReviews.find((x) => x.contractId === h.id) : undefined;
                      if (myReview)
                        notes.push(
                          <span key="rev" className="mk-caption flex flex-col gap-1 text-mk-ink-600">
                            <span className="inline-flex items-center gap-1">
                              <Star size={12} fill="currentColor" className="text-mk-warning" aria-hidden="true" />
                              <span>{myReview.rating}/5</span>
                            </span>
                            {myReview.text && <span className="line-clamp-2 text-mk-ink-500">{myReview.text}</span>}
                          </span>,
                        );

                      return (
                        // Like the other tabs: one card with its title row, then the list. The whole row opens the contract's page (the title link is stretched over it); the actions menu sits above that link.
                        <AccountRow
                          key={h.id}
                          img={contractListing(h)?.img}
                          title={h.car}
                          href={`/b2c/contracts/${encodeURIComponent(h.id)}`}
                          // The list keeps what tells one rental from another; its number, rate, length and trip are on its page.
                          meta={h.office ? <span>{T(OFFICES[h.office].en, OFFICES[h.office].ar, ar)}</span> : undefined}
                          trip={
                            h.from && h.to ? (
                              <bdi dir="ltr" className="whitespace-nowrap">{req?.details?.driver ? h.from : `${h.from} → ${h.to}`}</bdi>
                            ) : undefined
                          }
                          price={<div className="mk-label text-mk-ink-900">{h.total.toLocaleString("en-US")} {T("SAR", "ريال", ar)}</div>}
                          status={
                            /* A reviewed rental shows its rating and comment instead of the "completed" badge. */
                            !myReview || req?.details?.driver ? (
                              <div className="flex flex-wrap items-center gap-1.5">
                                {!myReview && (
                                  <Badge variant={CONTRACT_BADGE[h.status].variant}>
                                    {T(CONTRACT_BADGE[h.status].en, CONTRACT_BADGE[h.status].ar, ar)}
                                  </Badge>
                                )}
                                {req?.details?.driver && (
                                  <Badge variant="info" size="sm">
                                    <UserRoundCheck size={12} aria-hidden="true" />
                                    {driverTypeLabel(req.details.driver.trip, ar)}
                                  </Badge>
                                )}
                              </div>
                            ) : undefined
                          }
                          notes={notes.length > 0 ? <>{notes}</> : undefined}
                          actions={items.length > 0 ? <ActionMenu label={T("Actions", "إجراءات", ar)} items={items} /> : undefined}
                        />
                      );
                    })}
                  </ul>
                  <Pagination
                    className="mt-2 border-t border-mk-ink-100 !px-2 pb-0"
                    total={contracts.length}
                    page={contractsPage}
                    pageSize={contractsPageSize}
                    onPage={setContractsPage}
                    onPageSize={(n) => {
                      setContractsPageSize(n);
                      setContractsPage(1);
                    }}
                    ar={ar}
                  />
                  </div>
                )}
              </div>
            )}

            {/* Favorites */}
            {tab === "favorites" && (
              <div className={`mk-surface mk-card mk-card--frosted flex w-full min-w-0 flex-col rounded-lg p-4 lg:justify-self-stretch ${favoritesCount === 0 ? "lg:self-start" : ""}`}>
                <div className="mb-4 flex min-h-8 px-2 items-center justify-between gap-3">
                  <div className="mk-card-title text-mk-ink-900">
                    {T("My favorites", "المفضلة", ar)}
                  </div>
                  {favoritesCount > 0 && (
                    <span className="mk-caption font-normal text-mk-ink-400">
                      {T(`${favoritesCount} saved`, `${favoritesCount} محفوظة`, ar)}
                    </span>
                  )}
                </div>
                {favoritesCount === 0 ? (
                  <div className="flex flex-col items-center gap-4 px-4 pb-6 pt-3 text-center">
                    <div className="flex size-16 items-center justify-center rounded-full bg-mk-danger/10 text-mk-danger">
                      <Heart size={28} strokeWidth={1.75} />
                    </div>
                    <div className="flex max-w-sm flex-col gap-2">
                      <div className="mk-card-title text-mk-ink-900">
                        {T("No saved cars yet", "لا توجد سيارات محفوظة بعد", ar)}
                      </div>
                      <p className="mk-body-sm text-mk-ink-500">
                        {T(
                          "Tap the heart on a car to save it here.",
                          "اضغط على القلب في أي سيارة لحفظها هنا.",
                          ar,
                        )}
                      </p>
                    </div>
                    <Link href="/b2c/search">
                      <Button variant="secondary">{T("Search now", "ابحث الآن", ar)}</Button>
                    </Link>
                  </div>
                ) : (
                  <ul className="grid auto-rows-fr grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 [&_.mk-b2c-card:hover]:!shadow-[var(--shadow-xs)]">
                    {favorites.map(({ key, cars }) => (
                      <li key={key} className="flex">
                        <div className="flex w-full">
                          <CarCard
                            car={cars[0]}
                            ar={ar}
                            branches={countBranches(cars)}
                            saved
                            onToggleSaved={() => toggleModelFavorite(favoriteKeys, key)}
                            href={carHref(key)}
                          />
                        </div>
                      </li>
                    ))}
                    {apiFavorites.map((id) => (
                      <li key={apiFavoriteKey(id.tenantId, id.vehicleId)} className="flex">
                        <ApiFavoriteCard tenantId={id.tenantId} vehicleId={id.vehicleId} ar={ar} />
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {/* Requests */}
            {tab === "requests" && (
              <div className={`mk-surface mk-card mk-card--frosted flex w-full min-w-0 flex-col rounded-lg p-4 lg:justify-self-stretch ${openRequests.length === 0 ? "lg:self-start" : ""}`}>
                <div className="mb-4 flex min-h-8 px-2 items-center justify-between gap-3">
                  <div className="mk-card-title text-mk-ink-900">
                    {T("My requests", "طلباتي", ar)}
                  </div>
                  {openRequests.length > 0 && (
                    <div className="flex items-center gap-3">
                      {openRequests.filter((r) => ["cancelled", "expired"].includes(requestStatus(r))).length > 0 && (
                        <Button variant="ghost" size="xs" className="!text-mk-ink-600 hover:!bg-mk-ink-100 hover:!text-mk-ink-900" onClick={() => setDeletingRequest("all")}>
                          <Trash2 size={13} aria-hidden="true" /> {T("Delete all", "حذف الكل", ar)}
                        </Button>
                      )}
                      <span className="mk-caption font-normal text-mk-ink-400">
                        {T(
                          `${openRequests.length} on file`,
                          `${openRequests.length} طلب`,
                          ar,
                        )}
                      </span>
                    </div>
                  )}
                </div>
                {openRequests.length === 0 ? (
                  <div className="flex flex-col items-center gap-4 px-4 pb-6 pt-3 text-center">
                    <div className="flex size-16 items-center justify-center rounded-full bg-mk-blue-50 text-mk-blue-600 [[data-theme=dark]_&]:bg-mk-blue-500/15">
                      <Search size={28} strokeWidth={1.75} />
                    </div>
                    <div className="flex max-w-sm flex-col gap-2">
                      <div className="mk-card-title text-mk-ink-900">
                        {T("You haven't sent a booking request yet", "لم ترسل أي طلب حجز بعد", ar)}
                      </div>
                      <p className="mk-body-sm text-mk-ink-500">
                        {T(
                          "Find a car, pick your dates and send a request to the offices.",
                          "ابحث عن سيارة، اختر مواعيدك وأرسل طلبك إلى المكاتب.",
                          ar,
                        )}
                      </p>
                    </div>
                    <Link href="/b2c/search">
                      <Button>{T("Search now", "ابحث الآن", ar)}</Button>
                    </Link>
                  </div>
                ) : (
                  <ul className="-mt-2 flex flex-col">
                    {openRequests.map((r) => {
                      const st = requestStatus(r);
                        const car =
                          CARS.find((c) => c.id === r.listingId) ??
                          CARS.find((c) => r.listingIds?.includes(c.id)) ??
                          CARS.find((c) => r.title.toLowerCase().startsWith(c.nameEn.toLowerCase()) || r.title.startsWith(c.nameAr));
                        const why = closedReason(r);
                        const whyText =
                          // A request the customer withdrew needs no reason (they know); only the ones that ended without them do.
                          why === "withdrawn"
                            ? null
                            : why === "no_branch"
                              ? T("No office accepted it", "لم يقبل أي مكتب الطلب", ar)
                              : null; // an expired payment is told with the branch that approved (in its response below)
                      return (
                        <AccountRow
                          key={r.ref}
                          img={car?.img}
                          title={r.title}
                          meta={<bdi dir="ltr" className="font-mono text-mk-blue-600">{r.ref}</bdi>}
                          trip={
                            r.from && r.to ? (
                              <bdi dir="ltr" className="whitespace-nowrap">{r.details?.driver ? r.from : `${r.from} → ${r.to}`}</bdi>
                            ) : undefined
                          }
                          price={
                            r.amount ? (
                              <div className="mk-label text-mk-ink-900">{r.amount.toLocaleString("en-US")} {T("SAR", "ريال", ar)}</div>
                            ) : (
                              <div className="mk-caption text-mk-ink-400">—</div>
                            )
                          }
                          reason={
                            whyText ? (
                              <>
                                <div className="mk-caption text-mk-ink-500">{T("Reason", "السبب", ar)}</div>
                                <div className="mk-body-sm text-mk-danger">{whyText}</div>
                              </>
                            ) : (
                              // No reason (the request is still going): an empty cell that only keeps the column in place.
                              <div aria-hidden="true" />
                            )
                          }
                          status={
                            <div className="flex flex-wrap items-center gap-1.5">
                              <Badge variant={REQUEST_STATUS[st].variant}>
                                {T(REQUEST_STATUS[st].en, REQUEST_STATUS[st].ar, ar)}
                              </Badge>
                              {r.details?.driver && (
                                <Badge variant="info" size="sm">
                                  <UserRoundCheck size={12} aria-hidden="true" />
                                  {driverTypeLabel(r.details.driver.trip, ar)}
                                </Badge>
                              )}
                            </div>
                          }
                          below={
                            <>
                              {/* The branches' answers on one side, what can be done with the request on the other: one row. */}
                              <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
                          {/* How the branches answered: who declined and why, who didn't reply in time. */}
                          {(() => {
                            const replies = r.attempts ?? [];
                            if (replies.length === 0) return null;
                            return (
                              <div className="flex flex-col gap-2">
                                <div className="mk-overline text-mk-ink-500">
                                  {T("Office responses", "ردود المكاتب", ar)}
                                </div>
                                <ul className="flex flex-col gap-2">
                                  {replies.map((a, i) => {
                                    const why = rejectionReasonText(a.reason, ar);
                                    const declined = a.result === "rejected";
                                    const accepted = a.result === "accepted";
                                    return (
                                      <li key={`${a.office}-${i}`} className="min-w-0">
                                        <p className="mk-body-sm text-mk-ink-700">
                                          <span className="font-medium text-mk-ink-900">{a.office}</span>
                                          {" — "}
                                          <span className={accepted ? "text-mk-success" : declined ? "text-mk-danger" : "text-mk-ink-500"}>
                                            {accepted ? T("approved", "وافق", ar) : declined ? T("declined", "اعتذر", ar) : T("didn't reply in time", "لم يرد في الوقت المحدد", ar)}
                                          </span>
                                        </p>
                                        {declined && why && (
                                          <p className="mk-caption mt-0.5 text-mk-ink-500">
                                            {T("Reason: ", "السبب: ", ar)}
                                            {why}
                                          </p>
                                        )}
                                        {accepted && st === "expired" && (
                                          <p className="mk-caption mt-0.5 text-mk-danger">
                                            {T("Reason: ", "السبب: ", ar)}
                                            {T("the payment window ended before payment", "انتهت مهلة الدفع قبل إتمام الدفع", ar)}
                                          </p>
                                        )}
                                      </li>
                                    );
                                  })}
                                </ul>
                              </div>
                            );
                          })()}
                              {/* What can be done with the request, as buttons under the row: pay, or withdraw it, and so on. */}
                              {(st === "approved" || st === "processing" || st === "active" || st === "paid") && (
                                <div className="ms-auto flex flex-wrap items-center justify-end gap-2">
                                  {st === "approved" && (
                                    <Button size="sm" onClick={() => setPayingRef(r.ref)}>
                                      {T("Pay now", "ادفع الآن", ar)}
                                    </Button>
                                  )}
                                  {(st === "processing" || st === "approved") && (
                                    <Button variant="outline" size="sm" onClick={() => cancelRequest(r.ref)}>
                                      {T("Cancel request", "إلغاء الطلب", ar)}
                                    </Button>
                                  )}
                                  {st === "active" && (
                                    <Button variant="outline" size="sm" onClick={() => setTab("contracts")}>
                                      {T("View contract", "عرض العقد", ar)} <span dir="ltr">{r.contractId}</span>
                                    </Button>
                                  )}
                                  {/* Until branches are connected, their two decisions are simulated here. */}
                                  {st === "processing" && (
                                    <Button variant="ghost" size="sm" onClick={() => approveRequest(r.ref)}>
                                      {T("Simulate: office approves", "محاكاة: موافقة المكتب", ar)}
                                    </Button>
                                  )}
                                  {st === "paid" && (
                                    <Button variant="ghost" size="sm" onClick={() => activateRequest(r.ref)}>
                                      {T("Simulate: office hands the car over", "محاكاة: تسليم المركبة من المكتب", ar)}
                                    </Button>
                                  )}
                                </div>
                              )}
                              </div>
                              {/* A request every office turned down (not one the customer withdrew, nor an expired payment): other offices that still have this one (or a close match), with where they are and how far. */}
                              {why === "no_branch" && car && (() => {
                                const cityValue = baseCity(car.city ?? officeCity(car.office));
                                const origin = CITIES.find((c) => c.value === cityValue) ?? null;
                                const options = similarListings(car, { city: cityValue, origin, limit: 3 });
                                if (options.length === 0) return null;
                                return (
                                  <div className="mt-3 flex flex-col gap-2 border-t border-mk-ink-200 pt-3">
                                    <div className="mk-overline text-mk-ink-500">{T("Similar cars at other offices", "سيارات مشابهة في مكاتب أخرى", ar)}</div>
                                    <p className="mk-body-sm m-0 flex items-center gap-2 font-medium text-mk-blue-600">
                                      <Timer size={16} className="shrink-0" aria-hidden="true" />
                                      {T("These offers are held for you for 30 minutes", "هذه العروض متاحة لك لمدة 30 دقيقة", ar)}
                                    </p>
                                    <ul className="m-0 flex list-none flex-col divide-y divide-mk-ink-200 p-0">
                                      {options.map(({ car: c, km, place }) => (
                                        <li key={c.id}>
                                          <Link href={branchHref(modelKey(c), c.id, { city: cityValue })} className="flex items-center justify-between gap-3 px-4 py-3 no-underline transition-colors duration-base ease-standard hover:bg-mk-ink-50">
                                            <span className="flex min-w-0 flex-col gap-1">
                                              <span className="mk-body-sm block truncate font-medium text-mk-ink-900">{T(c.nameEn, c.nameAr, ar)} {c.year}</span>
                                              <span className="mk-caption block truncate text-mk-ink-500">{T(OFFICES[c.office].en, OFFICES[c.office].ar, ar)}</span>
                                              <span className="mk-caption block truncate text-mk-ink-500">
                                                {T(place.en, place.ar, ar)}
                                                {km !== null && ` · ${T(`${km.toFixed(1)} km away`, `يبعد ${km.toFixed(1)} كم`, ar)}`}
                                              </span>
                                            </span>
                                            <span className="mk-body-sm shrink-0 font-medium text-mk-ink-900">
                                              {c.perDay.toLocaleString("en-US")} {T("SAR/day", "ر.س / يوم", ar)}
                                            </span>
                                          </Link>
                                        </li>
                                      ))}
                                    </ul>
                                  </div>
                                );
                              })()}
                            </>
                          }
                        />
                      );
                    })}
                  </ul>
                )}
              </div>
            )}
            </div>
          </div>
        )}
      </main>

      {(() => {
        const ext = requests.find((q) => q.ref === extendingRef);
        const extra = ext?.to && extendTo ? daysBetween(ext.to, extendTo) : 0;
        const rate = ext?.amount && ext.days ? Math.round(ext.amount / ext.days) : 0;
        return (
          <Modal
            open={extendingRef !== null}
            onClose={() => setExtendingRef(null)}
            variant="centered"
            size="md"
            title={T("Extend your rental", "تمديد التأجير", ar)}
          >
            <div dir={ar ? "rtl" : "ltr"} className="flex flex-col gap-4">
              <p className="mk-body-sm text-mk-ink-600">
                {T(
                  `Current return date: ${ext?.to ?? "—"}. An extension depends on the car's availability and pricing, and the office confirms it.`,
                  `تاريخ الإرجاع الحالي: ${ext?.to ?? "—"}. التمديد يخضع لتوافر المركبة والتسعير، ويؤكده المكتب.`,
                  ar,
                )}
              </p>
              <DatePicker
                label={T("New return date", "تاريخ الإرجاع الجديد", ar)}
                variant="muted"
                ar={ar}
                value={extendTo}
                onChange={setExtendTo}
              />
              {extra > 0 ? (
                <div className="flex items-center justify-between rounded-md bg-mk-ink-50 px-4 py-3">
                  <span className="mk-body-sm text-mk-ink-700">
                    {T(`${extra} extra day(s) · ${rate} SAR/day`, `${extra} يوم إضافي · ${rate} ريال/يوم`, ar)}
                  </span>
                  <span className="mk-label text-mk-ink-900">
                    {(extra * rate).toLocaleString("en-US")} {T("SAR incl. 15% VAT", "ريال شامل ضريبة القيمة المضافة 15٪", ar)}
                  </span>
                </div>
              ) : extendTo ? (
                <p className="mk-caption text-mk-danger">
                  {T("Pick a date after the current return date.", "اختر تاريخاً بعد تاريخ الإرجاع الحالي.", ar)}
                </p>
              ) : null}
              <ModalFooter>
                <Button variant="outline" className="flex-1 justify-center" onClick={() => setExtendingRef(null)}>
                  {T("Cancel", "إلغاء", ar)}
                </Button>
                <Button
                  className="flex-1 justify-center"
                  disabled={extra < 1}
                  onClick={() => {
                    if (extendingRef) requestExtension(extendingRef, extendTo);
                    setExtendingRef(null);
                  }}
                >
                  {T("Send extension request", "إرسال طلب التمديد", ar)}
                </Button>
              </ModalFooter>
            </div>
          </Modal>
        );
      })()}

      {(() => {
        const previewRow = previewId ? contracts.find((c) => c.id === previewId) : undefined;
        const snap = previewRow ? contractSnapshotFor(previewRow, customer) : undefined;
        return (
          <Modal
            open={previewId !== null && !!snap}
            onClose={() => setPreviewId(null)}
            variant="centered"
            size="contract"
            dismissOnOutside
            title={T("Contract preview", "معاينة العقد", ar)} flush>
            <div className="flex justify-center bg-mk-bg-muted px-6 py-6">
              {snap && (
                <ContractPreview
                  ar={ar}
                  TAJEER_LOOKUPS={TAJEER_LOOKUPS}
                  {...snap}
                  contractStep="issued"
                  tajeerResponse={{ contractNumber: previewId! }}
                />
              )}
            </div>
          </Modal>
        );
      })()}

      <ReviewModal
        open={reviewing !== null}
        onClose={() => setReviewing(null)}
        ar={ar}
        car={reviewing?.car ?? ""}
        contractId={reviewing?.id ?? ""}
        author={customer?.form?.first || T("Customer", "عميل", ar)}
        existing={reviewing ? myReviews.find((x) => x.contractId === reviewing.id) : undefined}
      />

      <Modal
        open={deletingRequest !== null}
        onClose={() => setDeletingRequest(null)}
        variant="centered"
        size="sm"
        title={deletingRequest === "all" ? T("Delete previous requests?", "حذف الطلبات السابقة؟", ar) : T("Delete this request?", "حذف الطلب؟", ar)}
      >
        <div dir={ar ? "rtl" : "ltr"} className="flex flex-col gap-4">
          <p className="mk-body-sm text-mk-ink-600">
            {deletingRequest === "all"
              ? T("All your cancelled and expired requests will be removed from the list. Requests in progress and contracts are not affected.", "ستُحذف كل طلباتك الملغاة والمنتهية من القائمة. الطلبات الجارية والعقود لا تتأثر.", ar)
              : T("This request will be removed from the list. Requests in progress and contracts are not affected.", "سيُحذف هذا الطلب من القائمة. الطلبات الجارية والعقود لا تتأثر.", ar)}
          </p>
          <ModalFooter>
            <Button variant="outline" className="flex-1 justify-center" onClick={() => setDeletingRequest(null)}>
              {T("Cancel", "إلغاء", ar)}
            </Button>
            <Button
              variant="danger"
              className="flex-1 justify-center"
              onClick={() => {
                if (deletingRequest === "all") removeClosedRequests();
                else if (deletingRequest) removeRequest(deletingRequest);
                setDeletingRequest(null);
              }}
            >
              {T("Delete", "حذف", ar)}
            </Button>
          </ModalFooter>
        </div>
      </Modal>

      <CancelContractDialog
        open={cancelling !== null}
        onClose={() => setCancelling(null)}
        ar={ar}
        request={cancelling?.ref ? requests.find((q) => q.ref === cancelling.ref) : undefined}
        car={cancelling?.car ?? ""}
      />

      <DeleteReviewDialog
        open={deletingReview !== null}
        onClose={() => setDeletingReview(null)}
        ar={ar}
        review={deletingReview ? myReviews.find((x) => x.contractId === deletingReview.id) : undefined}
      />

      <PaymentModal
        open={payingRef !== null}
        onClose={() => setPayingRef(null)}
        request={requests.find((r) => r.ref === payingRef) ?? null}
        ar={ar}
      />

      {customer && phoneDialog === "change" && (
        <ChangePhoneModal open onClose={() => setPhoneDialog(null)} ar={ar} customer={customer} onLost={() => setPhoneDialog("lost")} />
      )}
      {deleteOpen && <DeleteAccountModal open onClose={() => setDeleteOpen(false)} ar={ar} checks={deleteBlockers} />}
      {customer && nameOpen && <DisplayNameModal open onClose={() => setNameOpen(false)} ar={ar} customer={customer} />}
      <LostPhoneHelpModal open={phoneDialog === "lost"} onClose={() => setPhoneDialog(null)} ar={ar} />

      <Footer homeHref="/b2c" />
    </div>
  );
}

/** One saved backend vehicle (§3.13 favorite identity = tenantId+vehicleId):
 *  its card is hydrated through the documented vehicle detail endpoint — the
 *  favorites list itself carries only ids. */
function ApiFavoriteCard({
  tenantId,
  vehicleId,
  ar,
}: {
  tenantId: number;
  vehicleId: number;
  ar: boolean;
}) {
  const [v, setV] = useState<VehicleDetail | "error" | null>(null);
  const [nonce, setNonce] = useState(0);
  useEffect(() => {
    const ctrl = new AbortController();
    void getVehicle(tenantId, vehicleId, { signal: ctrl.signal })
      .then((res) => setV(res.data ?? "error"))
      .catch(() => {
        if (!ctrl.signal.aborted) setV("error");
      });
    return () => ctrl.abort();
  }, [tenantId, vehicleId, nonce]);

  const key = apiFavoriteKey(tenantId, vehicleId);
  if (!v) {
    return (
      <div
        aria-busy="true"
        className="mk-surface mk-card min-h-44 w-full animate-pulse rounded-lg"
      />
    );
  }
  if (v === "error") {
    return (
      <div className="mk-surface mk-card flex w-full flex-col items-center justify-center gap-2 rounded-lg p-4 text-center">
        <Heart size={20} className="text-mk-danger" aria-hidden="true" />
        <p className="mk-body-sm text-mk-ink-500">
          {T("Couldn't load this car", "تعذّر تحميل هذه السيارة", ar)}
        </p>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setNonce((n) => n + 1)}>
            {T("Retry", "إعادة المحاولة", ar)}
          </Button>
          <Button variant="ghost" size="sm" onClick={() => toggleFavorite(key)}>
            {T("Remove", "إزالة", ar)}
          </Button>
        </div>
      </div>
    );
  }
  const listing = vehicleDetailToListing(v);
  return (
    <CarCard
      car={listing}
      ar={ar}
      saved
      onToggleSaved={() => toggleFavorite(key)}
      badge="tag"
      showOffice={false}
      bookLabel={T("Book vehicle", "حجز المركبة", ar)}
      href={branchHref(modelKey(listing), `${v.tenantId}-${v.vehicleId}`)}
    />
  );
}

export default function B2CAccountPage() {
  return (
    <Suspense fallback={null}>
      <AccountContent />
    </Suspense>
  );
}

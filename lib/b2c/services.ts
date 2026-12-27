/* B2C service boundaries — the seam between the UI and its data providers.
 * Everything delegates to the mock providers in lib/b2c/*; when real APIs
 * land, the same surfaces are re-implemented on the `./api` client, which
 * calls same-origin `/api/*` route handlers forwarding to B2C_BACKEND_URL.
 */

import * as catalogue from "./data";
import * as fleet from "./fleet";
import * as policies from "./policies";
import * as requests from "./requests";
import * as contracts from "./contracts";
import * as session from "./session";
import * as customer from "./customer";
import * as reviews from "./reviews";
import * as notifications from "./notifications";
import * as favorites from "./favorites";
import * as chauffeur from "./chauffeur";
import * as chauffeurTrip from "./chauffeur-trip";
import * as payments from "./payments";
import * as otp from "./otp";
import * as authClient from "./auth-client";
import * as locations from "./locations";
import * as vehicles from "./vehicles";
import * as officesApi from "./offices";
import * as customerRequests from "./requests-api";
import * as customerPayments from "./payments-api";
import * as customerContracts from "./contracts-api";

/** Vehicle catalogue + search/availability: the listings every screen reads. */
export const catalogueService = {
  /** The marketplace listings (rebuilt from the fleet mock + illustrative samples). */
  listings: () => catalogue.CARS,
  refresh: catalogue.refreshCatalogue,
  useCatalogue: catalogue.useCatalogue,
  isListingAvailable: catalogue.isListingAvailable,
  findGroup: catalogue.findGroup,
  groupByModel: catalogue.groupByModel,
  nearestListing: catalogue.nearestListing,
  similarListings: catalogue.similarListings,
  listingUnit: catalogue.listingUnit,
  officeVariants: catalogue.officeVariants,
  modelKey: catalogue.modelKey,
  modelYears: catalogue.modelYears,
  monthlyOffer: catalogue.monthlyOffer,
  monthlyDiscountOf: catalogue.monthlyDiscountOf,
  carDetails: catalogue.carDetails,
  carColor: catalogue.carColor,
  carPlate: catalogue.carPlate,
  listingReturnsAt: catalogue.listingReturnsAt,
  heldListingIds: requests.heldListingIds,
} as const;

/** Location typeahead — the first member backed by the real API (`/api/locations/suggest`). */
export const locationsService = {
  suggest: locations.suggestPlaces,
} as const;

/** Vehicle search — `POST /api/vehicles/search`, documented request/response
 *  contract (full guide §3.8). Wired to the UI in the search phase. */
export const vehiclesService = {
  search: vehicles.searchVehicles,
  /** `GET /api/vehicles/{tenantId}/{vehicleId}` — listing detail (§3.11). */
  detail: vehicles.getVehicle,
} as const;

/** Rental offices, their branches, hours and geo/delivery quotes. */
export const officesService = {
  offices: catalogue.OFFICES,
  officeCity: catalogue.officeCity,
  officeHref: catalogue.officeHref,
  officePageHref: catalogue.officePageHref,
  officeHours: catalogue.officeHours,
  officeOffersInterBranch: catalogue.officeOffersInterBranch,
  branchOfListing: catalogue.branchOfListing,
  returnBranchesOf: catalogue.returnBranchesOf,
  branchesInCity: catalogue.branchesInCity,
  branchCountOf: catalogue.branchCountOf,
  countBranches: catalogue.countBranches,
  listingPlace: catalogue.listingPlace,
  listingPoint: catalogue.listingPoint,
  deliveryQuote: catalogue.deliveryQuote,
  /** `POST /api/offices/search` — the area offices picker on the results page. */
  searchOffices: officesApi.searchOffices,
  /** `GET /api/offices/{tenantId}/{branchId}/vehicles` — branch fleet (§3.12). */
  branchVehicles: officesApi.getOfficeVehicles,
} as const;

/** Per-listing vehicle file: photos, damage marks and the condition checklist. */
export const vehicleFileService = {
  listingFleetFile: fleet.listingFleetFile,
  fleetCarOf: catalogue.fleetCarOf,
} as const;

/** Per-listing additional services, policies and rental terms (incl. delivery / return fees). */
export const rentalTermsService = {
  listingExtras: policies.listingExtras,
  listingPolicies: policies.listingPolicies,
  otherBranchFee: catalogue.otherBranchFee,
  carAllowsOtherBranch: catalogue.carAllowsOtherBranch,
  cityReturnFee: catalogue.cityReturnFee,
  carAllowsCityReturn: catalogue.carAllowsCityReturn,
  cityReturnAgentFee: catalogue.cityReturnAgentFee,
  driverDailyFee: catalogue.driverDailyFee,
  carOffersDriver: catalogue.carOffersDriver,
  lowestDriverFee: catalogue.lowestDriverFee,
} as const;

/** Booking requests: sending, branch routing, payment state, extensions and cancellation. */
export const bookingService = {
  useRequests: requests.useRequests,
  addRequest: requests.addRequest,
  requestStatus: requests.requestStatus,
  isOpenRequest: requests.isOpenRequest,
  cancelRequest: requests.cancelRequest,
  closedReason: requests.closedReason,
  cancelContract: requests.cancelContract,
  cancellationRefund: requests.cancellationRefund,
  payRequest: requests.payRequest,
  failPayment: requests.failPayment,
  requestExtension: requests.requestExtension,
  removeRequest: requests.removeRequest,
  removeClosedRequests: requests.removeClosedRequests,
  rejectionReasonText: requests.rejectionReasonText,
  daysBetween: requests.daysBetween,
  /** Routing + simulated branch answers (mock engine — replaced by backend routing). */
  askOffice: requests.askOffice,
  approveRequest: requests.approveRequest,
  rejectRequest: requests.rejectRequest,
  timeoutRequest: requests.timeoutRequest,
  proposeAlternative: requests.proposeAlternative,
  acceptProposal: requests.acceptProposal,
  declineProposal: requests.declineProposal,
  resetRouting: requests.resetRouting,
  markCustomerChecked: requests.markCustomerChecked,
  activateRequest: requests.activateRequest,
  setForegroundRequest: requests.setForegroundRequest,
} as const;

/** Customer Requests: real backend API (§ Requests). */
export const customerRequestsService = {
  create: customerRequests.createCustomerRequest,
  list: customerRequests.getCustomerRequests,
  detail: customerRequests.getCustomerRequest,
  cancel: customerRequests.cancelCustomerRequest,
  acceptProposal: customerRequests.acceptCustomerProposal,
  declineProposal: customerRequests.declineCustomerProposal,
} as const;

/** Customer Contracts: real backend API (list + detail by booking-request id). */
export const customerContractsService = {
  list: customerContracts.getCustomerContracts,
  detail: customerContracts.getCustomerContract,
} as const;

/** Customer Payments: real backend API (create, detail, confirm). */
export const customerPaymentsService = {
  create: customerPayments.createPayment,
  detail: customerPayments.getPayment,
  confirm: customerPayments.confirmPayment,
} as const;


/** Customer authentication: the signed-in session + the real login/register API calls. */
export const authService = {
  useCustomer: session.useCustomer,
  isSignedIn: session.isSignedIn,
  accountFor: session.accountFor,
  signIn: session.saveCustomer,
  deleteAccount: session.deleteAccount,
  mobileTaken: session.mobileTaken,
  normalizeMobile: customer.normalizeMobile,
  refreshCustomerSession: session.refreshCustomerSession,
  getMyProfile: authClient.getMyProfile,
  putMyProfile: authClient.putMyProfile,
  buildProfileCompletionDto: authClient.buildProfileCompletionDto,
  /** §3.4 — profile Save Changes + licence photo upload. */
  updateMyProfile: authClient.updateMyProfile,
  buildUpdateProfileDto: authClient.buildUpdateProfileDto,
  uploadMyLicensePhoto: authClient.uploadMyLicensePhoto,
  /** §3.5 — the ticketed mobile-change OTP chain. */
  sendMobileOtpCurrent: authClient.sendMobileOtpCurrent,
  verifyMobileOtpCurrent: authClient.verifyMobileOtpCurrent,
  sendMobileOtpNew: authClient.sendMobileOtpNew,
  verifyMobileOtpNew: authClient.verifyMobileOtpNew,
  isMobileAlreadyUsed: authClient.isMobileAlreadyUsed,
  isMobileUnchanged: authClient.isMobileUnchanged,
  isMobileInvalid: authClient.isMobileInvalid,
  isMobileChangeTicketInvalid: authClient.isMobileChangeTicketInvalid,
  /** §3.6 — DELETE /api/me. */
  deleteMyAccount: authClient.deleteMyAccount,
  isDeleteBlockedByContract: authClient.isDeleteBlockedByContract,
  isDeleteBlockedByDebt: authClient.isDeleteBlockedByDebt,
  registerCustomer: authClient.registerCustomer,
  buildRegisterDto: authClient.buildRegisterDto,
  uploadLicenseImage: authClient.uploadLicenseImage,
  isMobileAlreadyRegistered: authClient.isMobileAlreadyRegistered,
} as const;

/** OTP verification: the mock provider (requestOtp/verifyOtp) stays for the
 *  flows still without a backend; the login flow uses the real provider. */
export const otpService = {
  requestOtp: otp.requestOtp,
  verifyOtp: otp.verifyOtp,
  lockOtp: otp.lockOtp,
  otpLockedUntil: otp.otpLockedUntil,
  codeLength: otp.OTP_CODE_LENGTH,
  validSeconds: otp.OTP_VALID_SECONDS,
  maxResends: otp.OTP_MAX_RESENDS,
  lockSeconds: otp.OTP_LOCK_SECONDS,
  sendLoginOtp: authClient.sendLoginOtp,
  verifyLoginOtp: authClient.verifyLoginOtp,
  loginOtp: authClient.loginOtp,
  isNotRegistered: authClient.isNotRegistered,
} as const;

/** Customer profile: the form schema, validation and derived display names. */
export const profileService = {
  customerFields: customer.customerFields,
  validateCustomer: customer.validateCustomer,
  imageToDataUrl: customer.imageToDataUrl,
  nationalityLabel: customer.nationalityLabel,
  officialName: session.officialName,
  customerName: session.customerName,
} as const;

/** Customer contracts: issued contracts, previews and listing links. */
export const contractsService = {
  useContracts: contracts.useContracts,
  contractListing: contracts.contractListing,
  contractSnapshotFor: contracts.contractSnapshotFor,
} as const;

/** Customer reviews: read per model, write/edit/delete the customer's own. */
export const reviewsService = {
  useModelReviews: reviews.useModelReviews,
  useMyReviews: reviews.useMyReviews,
  addReview: reviews.addReview,
  updateReview: reviews.updateReview,
  deleteReview: reviews.deleteReview,
  averageScore: reviews.averageScore,
} as const;

/** Customer notifications, derived from request audit trails (mock) and read state. */
export const notificationsService = {
  useCustomerNotifications: notifications.useCustomerNotifications,
  buildNotifications: notifications.buildNotifications,
  markNotificationsRead: notifications.markNotificationsRead,
} as const;

/** Saved cars (favourites). */
export const favoritesService = {
  useFavorites: favorites.useFavorites,
  toggleFavorite: favorites.toggleFavorite,
  toggleModelFavorite: favorites.toggleModelFavorite,
  savedKeysOf: favorites.savedKeysOf,
  clearFavorites: favorites.clearFavorites,
  currentFavorites: favorites.currentFavorites,
  apiFavoriteKey: favorites.apiFavoriteKey,
  parseApiFavoriteKey: favorites.parseApiFavoriteKey,
  listFavorites: favorites.listFavorites,
  addFavorite: favorites.addFavorite,
  removeFavorite: favorites.removeFavorite,
  syncFavorites: favorites.syncFavorites,
} as const;

/** Chauffeur ("car with a driver") search values, saved search and priced trip. */
export const chauffeurService = {
  chauffeurQuery: chauffeur.chauffeurQuery,
  parseChauffeurQuery: chauffeur.parseChauffeurQuery,
  missingChauffeurFields: chauffeur.missingChauffeurFields,
  useChauffeurSearch: chauffeurTrip.useChauffeurSearch,
  chauffeurTripOf: chauffeurTrip.chauffeurTripOf,
  serviceDates: chauffeurTrip.serviceDates,
  billedDays: chauffeurTrip.billedDays,
  searchCount: chauffeurTrip.searchCount,
  tripCount: chauffeurTrip.tripCount,
  driverTypeLabel: chauffeurTrip.driverTypeLabel,
} as const;

/** Payment methods and the (mock) gateway charge. */
export const paymentsService = {
  methods: payments.PAYMENT_METHODS,
  chargeBooking: payments.chargeBooking,
} as const;

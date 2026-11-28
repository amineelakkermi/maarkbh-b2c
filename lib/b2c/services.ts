/* B2C service boundaries — the seam between the UI and its data providers.
 *
 * Every member delegates to the MOCK providers in lib/b2c/* today (an
 * in-memory catalogue plus localStorage-backed stores; there is no backend
 * and no app/api layer yet). When the real APIs land, the same surfaces are
 * re-implemented with fetch calls — the UI keeps calling these operations,
 * or the modules the services expose, unchanged.
 *
 * No endpoints are defined here on purpose: backend contracts are not known
 * yet, so the boundaries describe capabilities, not URLs.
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

/** Customer authentication: the signed-in session (mock OTP lives in otpService). */
export const authService = {
  useCustomer: session.useCustomer,
  isSignedIn: session.isSignedIn,
  accountFor: session.accountFor,
  signIn: session.saveCustomer,
  deleteAccount: session.deleteAccount,
  mobileTaken: session.mobileTaken,
  normalizeMobile: customer.normalizeMobile,
} as const;

/** OTP verification (mock — any complete code passes; replace the provider, not the UI). */
export const otpService = {
  requestOtp: otp.requestOtp,
  verifyOtp: otp.verifyOtp,
  lockOtp: otp.lockOtp,
  otpLockedUntil: otp.otpLockedUntil,
  codeLength: otp.OTP_CODE_LENGTH,
  validSeconds: otp.OTP_VALID_SECONDS,
  maxResends: otp.OTP_MAX_RESENDS,
  lockSeconds: otp.OTP_LOCK_SECONDS,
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

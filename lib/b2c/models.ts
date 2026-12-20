/* B2C domain models — one import surface for the TypeScript interfaces the
 * customer app consumes. These are the shapes the real API responses will be
 * mapped into; nothing here is a mock, the types describe the contract.
 *
 * Sources of truth stay in their domain modules (re-exported here):
 *   lib/b2c/data.ts            catalogue, offices, places, trips, pricing
 *   lib/b2c/fleet.ts           per-listing vehicle file (photos, condition)
 *   lib/b2c/policies.ts        per-listing extras and rental policies
 *   lib/b2c/requests.ts        booking requests and their lifecycle
 *   lib/b2c/contracts.ts       customer contracts (derived from requests)
 *   lib/b2c/session.ts         the signed-in customer
 *   lib/b2c/customer.ts        customer profile form and field schema
 *   lib/b2c/reviews.ts         customer reviews
 *   lib/b2c/notifications.ts   customer notifications
 *   lib/b2c/chauffeur.ts       chauffeur search values
 *   lib/b2c/chauffeur-trip.ts  chauffeur search record and priced trip
 *   lib/b2c/vehicles.ts        vehicle search request/response (documented)
 *   lib/b2c/offices.ts         offices area search (documented)
 *   lib/b2c/payments.ts        payment methods and outcomes
 */

export type {
  // Catalogue
  Listing,
  CarGroup,
  CarDetails,
  Category,
  CarTag,
  OfficeKey,
  Transmission,
  Insurance,
  Service,
  Make,
  FeatureKey,
  PriceBandKey,
  // Places & trips
  Place,
  PlaceArt,
  OpeningDay,
  Trip,
} from "./data";

export type {
  // Vehicle file
  ListingFleetFile,
  FleetPhoto,
  ConditionItem,
  ConditionTone,
  OverallCondition,
} from "./fleet";

export type { ExtraService, ListingPolicies } from "./policies";

export type { PlaceType, PlaceSuggestion } from "./locations";
export type { FavoriteItem, FavoriteList } from "./favorites";

export type {
  VehicleSearchRequest,
  VehicleSearchResponse,
  VehicleSearchGroup,
  VehicleSearchSort,
  VehicleDetail,
  InterCityFee,
  PagedResponse,
} from "./vehicles";

export type {
  OfficeSearchRequest,
  OfficeSearchItem,
  OfficeSearchResponse,
  OfficeVehiclesResponse,
} from "./offices";

export type {
  // Booking requests
  SentRequest,
  RequestStatus,
  RequestDetails,
  AuditEntry,
  ExtensionRequest,
} from "./requests";


export type {
  CreateCustomerRequestPayload,
  CustomerRequestSummary,
  CustomerRequestDetails,
  CustomerRequestsResponse,
} from "./requests-api";

export type {
  CreatePaymentPayload,
  PaymentDto,
} from "./payments-api";

export type { ContractRow } from "./contracts";

export type { CustomerSession, PastContract } from "./session";

export type { CustomerType, CustomerForm, FieldDef } from "./customer";

export type { Review, ReviewCriterion, ReviewScores } from "./reviews";

export type {
  CustomerNotification,
  NotificationKind,
  NotificationTone,
} from "./notifications";

export type { ChauffeurKind, ChauffeurValues } from "./chauffeur";

export type {
  ChauffeurSearch,
  ChauffeurTrip,
  TripStop,
  ExtraDestination,
  KindInputs,
  ParkedInputs,
  VehicleClass,
} from "./chauffeur-trip";

export type {
  PaymentMethod,
  PaymentMethodKey,
  PaymentOutcome,
} from "./payments";

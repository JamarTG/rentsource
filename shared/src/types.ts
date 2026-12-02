import type { AvailabilityStatus, ListingStatus, PricePeriod } from './constants/listings.js';
import type { EnquiryStatus, Fulfilment, ReplyTime } from './constants/enquiries.js';
import type { PromotionType } from './constants/promotions.js';
import type { OrderStatus, PackageKind, PaymentStatus } from './constants/payments.js';
import type { ConversationReportReason, ReportReason } from './constants/reports.js';
import type { RatingReportReason } from './constants/ratings.js';

/** Shapes returned by the API. Kept here so the frontend and backend agree. */

export type UserRole = 'user' | 'admin';

/** `deleted` accounts were erased by their owner: personal details are gone. */
export type UserStatus = 'active' | 'suspended' | 'deleted';

/** The signed-in user's own account. Never returned for other users. */
export interface CurrentUser {
  id: number;
  email: string;
  fullName: string;
  phone: string | null;
  role: UserRole;
  emailVerified: boolean;
  createdAt: string;
}

export interface Parish {
  id: number;
  slug: string;
  name: string;
}

export interface Category {
  id: number;
  slug: string;
  name: string;
  description: string | null;
  children: Category[];
}

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    fieldErrors?: Record<string, string[]>;
  };
}

// ---------------------------------------------------------------- Listings

export interface ListingPhoto {
  id: number;
  url: string;
  thumbUrl: string;
  width: number;
  height: number;
}

/** Shown on listing cards in search results and on the homepage. */
export interface ListingSummary {
  id: number;
  slug: string;
  title: string;
  priceCents: number;
  pricePeriod: PricePeriod;
  parish: { slug: string; name: string };
  availabilityStatus: AvailabilityStatus;
  /** The cover photo. */
  photo: ListingPhoto | null;
  /** Up to the first few photos, cover first, so cards can flip through them. */
  photos: ListingPhoto[];
  publishedAt: string | null;
  /** Set while the listing has an active promotion; cards show a "Sponsored" tag. */
  promotion: PromotionType | null;
  deliveryAvailable: boolean;
  deliveryFeeCents: number | null;
}

/** Public owner details. Never includes email or phone. */
export interface PublicOwner {
  displayName: string;
  memberSince: string;
  /** Set while the owner is a verified business: shown as "✓ Verified business". */
  verifiedBusiness: string | null;
  /** How the owner answers rental requests. Null until they've had enough requests to judge. */
  response: OwnerResponse | null;
}

/** An owner's record of answering rental requests (last 180 days). */
export interface OwnerResponse {
  /** Percentage of requests answered, 0–100. */
  rate: number;
  /** Typical (median) time to first reply; null if they haven't answered any. */
  replyTime: ReplyTime | null;
}

/** A business verification as its applicant sees it. */
export interface MyVerification {
  status: 'pending' | 'approved' | 'rejected' | 'revoked';
  businessName: string;
  /** Approved and still within its period. */
  active: boolean;
  verifiedUntil: string | null;
  decisionReason: string | null;
  createdAt: string;
}

/** The current price, from the admin-managed "Business verification" package. */
export interface VerificationOffer {
  priceCents: number;
  durationDays: number;
}

/** A verification application as staff see it. */
export interface AdminVerification {
  id: number;
  status: 'pending' | 'approved' | 'rejected' | 'revoked';
  user: { id: number; fullName: string; email: string };
  businessName: string;
  registrationNumber: string;
  phone: string;
  address: string;
  website: string | null;
  feeCents: number;
  durationDays: number;
  paymentNote: string | null;
  decisionReason: string | null;
  reviewedBy: string | null;
  reviewedAt: string | null;
  verifiedUntil: string | null;
  createdAt: string;
}

export interface ListingDetail extends ListingSummary {
  description: string;
  category: { slug: string; name: string; parent: { slug: string; name: string } | null };
  pickupAvailable: boolean;
  deliveryAvailable: boolean;
  deliveryNotes: string | null;
  deliveryFeeCents: number | null;
  conditions: string | null;
  availabilityUpdatedAt: string;
  photos: ListingPhoto[];
  owner: PublicOwner;
  /** Which ways the owner can be contacted. The details themselves need a signed-in user. */
  contactMethods: ContactMethod[];
  /** True when the viewer is the owner or an admin previewing a listing that isn't public. */
  isPreview: boolean;
  /** True when the signed-in viewer owns this listing. */
  viewerIsOwner: boolean;
  status?: ListingStatus;
  ratings: ListingRatings;
}

/** A renter's star rating of an item, as everyone sees it. */
export interface PublicRating {
  id: number;
  stars: number;
  comment: string | null;
  renterName: string;
  createdAt: string;
}

export interface ListingRatings {
  /** Average stars to one decimal; null with no ratings. */
  average: number | null;
  count: number;
  /** Newest first, up to 20. */
  items: PublicRating[];
}

/** The owner's own view of a listing, including status and editable ids. */
export interface OwnerListing {
  id: number;
  slug: string;
  title: string;
  description: string;
  categoryId: number;
  parishId: number;
  priceCents: number;
  pricePeriod: PricePeriod;
  pickupAvailable: boolean;
  deliveryAvailable: boolean;
  deliveryNotes: string | null;
  deliveryFeeCents: number | null;
  availabilityStatus: AvailabilityStatus;
  availabilityUpdatedAt: string;
  conditions: string | null;
  status: ListingStatus;
  /** Shown to the owner when a listing is rejected or suspended. */
  moderationReason: string | null;
  submittedAt: string | null;
  activatedAt: string | null;
  expiresAt: string | null;
  createdAt: string;
  updatedAt: string;
  photos: ListingPhoto[];
  /** Current and upcoming promotions. */
  promotions: ListingPromotion[];
}

export interface AdminListing extends OwnerListing {
  owner: { id: number; fullName: string; email: string; status: UserStatus };
  categoryName: string;
  parishName: string;
}

export interface Paginated<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface ListingSearchResults extends Paginated<ListingSummary> {
  /**
   * Matching listings per category slug (parents include their subcategories), using every
   * filter except the category itself, for the "(4)" counts in the sidebar.
   */
  categoryCounts: Record<string, number>;
  /** Featured listings matching the same filters (first page only). */
  featured: ListingSummary[];
}

// ---------------------------------------------------------------- Contact

export type ContactMethod = 'whatsapp' | 'phone' | 'email';

export interface ContactSettings {
  showEmail: boolean;
  phoneNumber: string | null;
  showPhone: boolean;
  whatsappNumber: string | null;
  showWhatsapp: boolean;
}

/** Contact details for a listing's owner. Only returned to signed-in users. */
export interface ListingContact {
  ownerName: string;
  email: string | null;
  phone: string | null;
  /** The WhatsApp number as the owner entered it, for display. */
  whatsappNumber: string | null;
  /** wa.me link (digits only), or null if the owner doesn't share WhatsApp. */
  whatsappUrl: string | null;
}

// ---------------------------------------------------------------- Enquiries

/** A rental request as the listing owner sees it (includes the renter's details). */
export interface ReceivedEnquiry {
  id: number;
  conversationId: number | null;
  status: EnquiryStatus;
  createdAt: string;
  startDate: string;
  endDate: string | null;
  fulfilment: Fulfilment;
  message: string;
  renter: { name: string; email: string; phone: string | null; memberSince: string };
  listing: { id: number; slug: string; title: string; thumbUrl: string | null };
}

/** A rental request as the renter who sent it sees it. */
export interface SentEnquiry {
  id: number;
  conversationId: number | null;
  status: EnquiryStatus;
  createdAt: string;
  startDate: string;
  endDate: string | null;
  fulfilment: Fulfilment;
  message: string;
  ownerName: string;
  listing: { slug: string; title: string; thumbUrl: string | null };
  /** The renter's rating of this item, if they've left one (from this or an earlier request). */
  rating: { stars: number; comment: string | null } | null;
  /** The owner responded and the start date has passed, so the item can be rated. */
  canRate: boolean;
}

// ---------------------------------------------------------------- Promotions

export interface ListingPromotion {
  id: number;
  type: PromotionType;
  startsAt: string;
  endsAt: string;
  /** True while running now (started, not ended, not cancelled). */
  isActive: boolean;
}

export interface ListingPackage {
  id: number;
  kind: PackageKind;
  name: string;
  durationDays: number;
  priceCents: number;
  isActive: boolean;
  sortOrder: number;
}

export interface OrderItem {
  kind: PackageKind;
  name: string;
  durationDays: number;
  priceCents: number;
}

export interface Order {
  id: number;
  status: OrderStatus;
  totalCents: number;
  currency: string;
  createdAt: string;
  paidAt: string | null;
  fulfilledAt: string | null;
  listing: {
    id: number;
    title: string;
    slug: string;
    status: ListingStatus;
    expiresAt: string | null;
  };
  items: OrderItem[];
  paymentStatus: PaymentStatus | null;
}

export interface CheckoutResult {
  orderId: number;
  checkoutUrl: string;
}

export interface TestCheckout {
  reference: string;
  amountCents: number;
  currency: string;
  status: PaymentStatus;
  order: Order;
}

export interface AdminUserSummary {
  id: number;
  fullName: string;
  email: string;
  phone: string | null;
  role: UserRole;
  status: UserStatus;
  emailVerified: boolean;
  createdAt: string;
  lastSignInAt: string | null;
  listingCount: number;
  liveListingCount: number;
  requestsSent: number;
  requestsReceived: number;
  suspendedAt: string | null;
  suspensionReason: string | null;
}

export interface AdminUserActivity {
  type: 'ban' | 'unban' | 'verify_email';
  reason: string | null;
  adminName: string;
  createdAt: string;
}

export interface AdminUserRequest {
  id: number;
  listing: { slug: string; title: string };
  otherParty: { id: number; name: string };
  otherPartyName: string;
  status: EnquiryStatus;
  /** When the owner first replied or acted on it; null if they never did. */
  ownerRespondedAt: string | null;
  /** Stars the renter gave the item for this request, if any. */
  ratingStars: number | null;
  startDate: string;
  endDate: string | null;
  createdAt: string;
}

export interface AdminUserDetail extends AdminUserSummary {
  listings: {
    id: number;
    slug: string;
    title: string;
    status: ListingStatus;
    thumbUrl: string | null;
    createdAt: string;
  }[];
  requestsSentList: AdminUserRequest[];
  requestsReceivedList: AdminUserRequest[];
  orders: {
    id: number;
    status: OrderStatus;
    totalCents: number;
    listingTitle: string;
    createdAt: string;
  }[];
  history: AdminUserActivity[];
  /** Owner response record, as renters see it on listings. */
  response: OwnerResponse | null;
  ratingsGiven: AdminRating[];
  ratingsReceived: AdminRating[];
  reportsFiled: AdminUserReport[];
  reportsAgainst: AdminUserReport[];
}

/** A rating as staff see it, with everything needed to trace where it came from. */
export interface AdminRating {
  id: number;
  stars: number;
  comment: string | null;
  createdAt: string;
  hidden: boolean;
  listing: { id: number; slug: string; title: string };
  renter: { id: number; fullName: string };
  owner: { id: number; fullName: string };
  /** The request that allowed the rating (null if that request was later deleted). */
  request: { id: number; startDate: string; endDate: string | null } | null;
  report: {
    reason: RatingReportReason;
    details: string | null;
    by: { id: number; fullName: string };
    at: string;
  } | null;
  reviewedAt: string | null;
}

/** One report on a user's admin page: about a listing, a chat or a rating. */
export interface AdminUserReport {
  kind: 'listing' | 'conversation' | 'rating';
  reason: string;
  details: string | null;
  createdAt: string;
  /** Who filed it (on "against") or who it's about (on "filed"). */
  otherParty: { id: number; fullName: string } | null;
  /** What was reported, e.g. a listing title. */
  subject: string | null;
  status: 'open' | 'dismissed' | 'actioned';
  /** Where staff handle it. */
  link: string;
}

export type ActivityKind =
  | 'user_joined'
  | 'listing_submitted'
  | 'request_sent'
  | 'payment_received'
  | 'listing_moderated'
  | 'user_moderated'
  | 'listing_reported'
  | 'listing_auto_hidden'
  | 'reports_dismissed'
  | 'wanted_posted'
  | 'verification_requested'
  | 'verification_decided'
  | 'promotion_granted'
  | 'account_deleted'
  | 'staff_action'
  | 'conversation_reported'
  | 'rating_posted'
  | 'rating_reported';

export interface ActivityItem {
  kind: ActivityKind;
  at: string;
  text: string;
  userId: number | null;
  link: string | null;
}

export interface AdminOverview {
  users: { total: number; newThisWeek: number; banned: number };
  listings: Record<ListingStatus, number>;
  requestsThisWeek: number;
  revenueThisMonthCents: number;
  openReports: number;
  pendingVerifications: number;
  activity: ActivityItem[];
}

export interface ChatMessage {
  id: number;
  kind: 'text' | 'request';
  body: string;
  mine: boolean;
  createdAt: string;
  request: { startDate: string; endDate: string | null } | null;
}

export interface ConversationSummary {
  id: number;
  role: 'owner' | 'renter';
  otherParty: {
    name: string;
    available: boolean;
    /** Null when the other side is the RentSource team. */
    memberSince: string | null;
    /** Their business name while they're a verified business. */
    verifiedBusiness: string | null;
  };
  listing: {
    id: number;
    slug: string;
    title: string;
    thumbUrl: string | null;
    priceCents: number;
    pricePeriod: PricePeriod;
    live: boolean;
  } | null;
  wanted: { id: number; title: string; open: boolean } | null;
  /**
   * Set for chats with RentSource staff. The user sees the other side as "RentSource team";
   * staff get `userId` to link to the user's admin page (null on the user's side).
   */
  staff: { userId: number | null } | null;
  lastMessage: { body: string; mine: boolean; createdAt: string } | null;
  unread: number;
  lastMessageAt: string;
}

export interface ConversationThread {
  conversation: ConversationSummary;
  messages: ChatMessage[];
  otherLastReadAt: string | null;
}

export interface SavedSearch {
  id: number;
  label: string;
  query: Record<string, string>;
  emailAlerts: boolean;
  createdAt: string;
}

export interface ListingReportGroup {
  listing: {
    id: number;
    slug: string;
    title: string;
    status: ListingStatus;
    thumbUrl: string | null;
    hiddenByReports: boolean;
  };
  owner: { id: number; fullName: string; email: string; status: UserStatus; role: UserRole };
  reports: {
    id: number;
    reason: ReportReason;
    details: string | null;
    reporter: { id: number; fullName: string };
    createdAt: string;
  }[];
  openCount: number;
  lastReportedAt: string;
  resolution: 'dismissed' | 'removed' | null;
}

/** A message as it was when the conversation was reported (kept even if the chat is deleted). */
export interface ReportedMessage {
  /** True when the reporter sent it. */
  fromReporter: boolean;
  kind: 'text' | 'request';
  body: string;
  createdAt: string;
}

/** A reported conversation, as staff review it. */
export interface ConversationReport {
  id: number;
  reason: ConversationReportReason;
  details: string | null;
  createdAt: string;
  /** Null once the conversation itself is gone; the transcript stays. */
  conversationId: number | null;
  /** What the chat was about, copied at report time. */
  subject: string | null;
  reporter: { id: number; fullName: string };
  reported: { id: number; fullName: string; email: string; status: UserStatus; role: UserRole };
  transcript: ReportedMessage[];
  resolution: 'dismissed' | 'actioned' | null;
  resolvedAt: string | null;
}

/** Wanted search results, with live post counts per category for the category filter. */
export interface WantedSearchResults extends Paginated<WantedPost> {
  categoryCounts: Record<string, number>;
}

export interface WantedPost {
  id: number;
  title: string;
  description: string;
  category: { slug: string; name: string };
  parish: { slug: string; name: string };
  budgetCents: number | null;
  budgetPeriod: PricePeriod | null;
  neededFrom: string | null;
  neededUntil: string | null;
  poster: { name: string; memberSince: string };
  status: 'open' | 'closed' | 'removed';
  createdAt: string;
  expiresAt: string;
  replyCount: number;
  viewerIsPoster: boolean;
}

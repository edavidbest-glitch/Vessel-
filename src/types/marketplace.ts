export type CurrencyCode = 'NGN' | 'GHS' | 'KES' | 'USD' | 'GBP';

export type CategoryId =
  | 'bottles_containers'
  | 'electronics'
  | 'furniture'
  | 'fashion'
  | 'household'
  | 'machinery'
  | 'event_equipment'
  | 'general';

export type ListingType = 'sale' | 'rent';
export type ItemCondition = 'new' | 'like_new' | 'used' | 'refurbished';
export type ListingStatus = 'active' | 'paused' | 'sold' | 'flagged' | 'removed';
export type RentalRateUnit = 'none' | 'hourly' | 'daily' | 'weekly' | 'monthly';

export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'shipped'
  | 'completed'
  | 'cancelled'
  | 'disputed';

export type BookingStatus =
  | 'pending'
  | 'approved'
  | 'rejected'
  | 'active'
  | 'completed'
  | 'cancelled'
  | 'disputed';

export type NotificationType =
  | 'message'
  | 'order'
  | 'rental_request'
  | 'booking_update'
  | 'listing_update'
  | 'system';

export type ReportTargetType = 'listing' | 'user' | 'order' | 'booking';
export type ReportStatus = 'open' | 'reviewing' | 'resolved' | 'dismissed';

export type PaymentStatus = 'unconfigured_demo';

export type AppTab =
  | 'home'
  | 'explore'
  | 'sell'
  | 'rentals'
  | 'profile';

export type ProfileSubView =
  | 'overview'
  | 'listings'
  | 'orders'
  | 'bookings'
  | 'favorites'
  | 'messages'
  | 'notifications'
  | 'settings'
  | 'admin';

export interface UserProfile {
  uid: string;
  displayName: string;
  photoURL?: string;
  state: string;
  city: string;
  country: string;
  bio?: string;
  verified: boolean;
  isSuspended: boolean;
  listingCount?: number;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface UserSecret {
  uid: string;
  email: string;
  phone?: string;
  address?: string;
  preferredCurrency: CurrencyCode;
  notificationsEnabled: boolean;
  updatedAt: Date | null;
}

export interface Listing {
  id: string;
  ownerId: string;
  sellerName: string;
  sellerVerified: boolean;
  title: string;
  description: string;
  category: CategoryId;
  listingType: ListingType;
  price: number;
  currency: CurrencyCode;
  condition: ItemCondition;
  quantity: number;
  country: string;
  state: string;
  city: string;
  images: string[];
  featured: boolean;
  status: ListingStatus;
  rentalRateUnit: RentalRateUnit;
  securityDeposit: number;
  rentalTerms: string;
  minDuration: number;
  unavailableDates: string[];
  createdAt: Date | null;
  updatedAt: Date | null;
  isDemo?: boolean;
  originalPrice?: number; // Used strictly for demo special offer visual contrast
}

export interface Favorite {
  id: string;
  userId: string;
  listingId: string;
  createdAt: Date | null;
}

export interface Order {
  id: string;
  listingId: string;
  listingTitle: string;
  listingImage: string;
  buyerId: string;
  buyerName: string;
  sellerId: string;
  sellerName: string;
  quantity: number;
  unitPrice: number;
  totalAmount: number;
  currency: CurrencyCode;
  deliveryState: string;
  deliveryCity: string;
  deliveryNote: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface RentalBooking {
  id: string;
  listingId: string;
  listingTitle: string;
  listingImage: string;
  renterId: string;
  renterName: string;
  ownerId: string;
  ownerName: string;
  startDate: string;
  endDate: string;
  durationUnits: number;
  rateUnit: Exclude<RentalRateUnit, 'none'>;
  unitPrice: number;
  securityDeposit: number;
  rentalSubtotal: number;
  totalEstimate: number;
  currency: CurrencyCode;
  note: string;
  status: BookingStatus;
  paymentStatus: PaymentStatus;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface Conversation {
  id: string;
  participantIds: string[];
  buyerId: string;
  buyerName: string;
  sellerId: string;
  sellerName: string;
  listingId: string;
  listingTitle: string;
  listingImage: string;
  lastMessage: string;
  lastSenderId: string;
  unreadByBuyer: boolean;
  unreadBySeller: boolean;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface Message {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  createdAt: Date | null;
}

export interface AppNotification {
  id: string;
  recipientId: string;
  actorId: string;
  type: NotificationType;
  title: string;
  body: string;
  refId: string;
  read: boolean;
  createdAt: Date | null;
}

export interface Report {
  id: string;
  reporterId: string;
  targetType: ReportTargetType;
  targetId: string;
  reason: string;
  details: string;
  status: ReportStatus;
  createdAt: Date | null;
  updatedAt: Date | null;
}

// Validation limits synced directly with firebase-blueprint.json & firestore.rules
export const FIELD_LIMITS = {
  DISPLAY_NAME_MAX: 80,
  BIO_MAX: 400,
  PHONE_MAX: 32,
  ADDRESS_MAX: 240,
  TITLE_MIN: 3,
  TITLE_MAX: 100,
  DESCRIPTION_MIN: 10,
  DESCRIPTION_MAX: 2000,
  RENTAL_TERMS_MAX: 1000,
  NOTE_MAX: 400,
  MESSAGE_MAX: 1000,
  REASON_MIN: 3,
  REASON_MAX: 120,
  DETAILS_MAX: 1000,
  MAX_IMAGES: 6,
  MAX_UNAVAILABLE_DATES: 60,
} as const;

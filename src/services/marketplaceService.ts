import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  FIELD_LIMITS,
  type AppNotification,
  type BookingStatus,
  type CategoryId,
  type Conversation,
  type CurrencyCode,
  type ItemCondition,
  type Listing,
  type ListingStatus,
  type ListingType,
  type Message,
  type NotificationType,
  type Order,
  type OrderStatus,
  type RentalBooking,
  type RentalRateUnit,
  type Report,
  type ReportStatus,
  type ReportTargetType,
  type UserProfile,
  type UserSecret,
} from '../types/marketplace';

function toDate(val: unknown): Date | null {
  if (val instanceof Timestamp) return val.toDate();
  if (val instanceof Date) return val;
  return null;
}

function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}-${Date.now()}-${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function mapListing(id: string, d: Record<string, unknown>): Listing {
  return {
    id,
    ownerId: String(d.ownerId ?? ''),
    sellerName: String(d.sellerName ?? 'Seller'),
    sellerVerified: Boolean(d.sellerVerified),
    title: String(d.title ?? ''),
    description: String(d.description ?? ''),
    category: (d.category as CategoryId) ?? 'general',
    listingType: (d.listingType as ListingType) ?? 'sale',
    price: Number(d.price ?? 0),
    currency: (d.currency as CurrencyCode) ?? 'NGN',
    condition: (d.condition as ItemCondition) ?? 'new',
    quantity: Number(d.quantity ?? 1),
    country: String(d.country ?? 'NG'),
    state: String(d.state ?? 'Lagos'),
    city: String(d.city ?? 'Ikeja'),
    images: Array.isArray(d.images) ? d.images.map(String) : [],
    featured: Boolean(d.featured),
    status: (d.status as ListingStatus) ?? 'active',
    rentalRateUnit: (d.rentalRateUnit as RentalRateUnit) ?? 'none',
    securityDeposit: Number(d.securityDeposit ?? 0),
    rentalTerms: String(d.rentalTerms ?? ''),
    minDuration: Number(d.minDuration ?? 0),
    unavailableDates: Array.isArray(d.unavailableDates)
      ? d.unavailableDates.map(String)
      : [],
    createdAt: toDate(d.createdAt),
    updatedAt: toDate(d.updatedAt),
    isDemo: false,
  };
}

// ------------------------------------------------------------------
// Users & Private Secrets (PII Isolation)
// ------------------------------------------------------------------
export async function ensureUserDocuments(params: {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
  emailVerified: boolean;
  defaultState?: string;
  defaultCity?: string;
}): Promise<{ profile: UserProfile | null; secret: UserSecret | null }> {
  const userRef = doc(db, 'users', params.uid);
  const secretRef = doc(db, 'userSecrets', params.uid);

  let profile: UserProfile | null = null;
  let secret: UserSecret | null = null;

  try {
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      const d = snap.data();
      profile = {
        uid: String(d.uid),
        displayName: String(d.displayName ?? params.displayName),
        photoURL: d.photoURL ? String(d.photoURL) : undefined,
        state: String(d.state ?? 'Lagos'),
        city: String(d.city ?? 'Ikeja'),
        country: String(d.country ?? 'NG'),
        bio: d.bio ? String(d.bio) : '',
        verified: Boolean(d.verified),
        isSuspended: Boolean(d.isSuspended),
        listingCount: Number(d.listingCount ?? 0),
        createdAt: toDate(d.createdAt),
        updatedAt: toDate(d.updatedAt),
      };
    } else if (params.emailVerified) {
      const cleanName = (params.displayName || params.email.split('@')[0] || 'Vessel Member').slice(
        0,
        FIELD_LIMITS.DISPLAY_NAME_MAX
      );
      const safePhoto =
        params.photoURL && params.photoURL.startsWith('https://')
          ? params.photoURL.slice(0, 500)
          : '';
      await setDoc(userRef, {
        uid: params.uid,
        displayName: cleanName,
        photoURL: safePhoto,
        state: params.defaultState ?? 'Lagos',
        city: params.defaultCity ?? 'Ikeja',
        country: 'NG',
        bio: '',
        verified: false,
        isSuspended: false,
        listingCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      profile = {
        uid: params.uid,
        displayName: cleanName,
        photoURL: safePhoto || undefined,
        state: params.defaultState ?? 'Lagos',
        city: params.defaultCity ?? 'Ikeja',
        country: 'NG',
        bio: '',
        verified: false,
        isSuspended: false,
        listingCount: 0,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${params.uid}`);
  }

  try {
    const sSnap = await getDoc(secretRef);
    if (sSnap.exists()) {
      const d = sSnap.data();
      secret = {
        uid: String(d.uid),
        email: String(d.email ?? params.email),
        phone: d.phone ? String(d.phone) : '',
        address: d.address ? String(d.address) : '',
        preferredCurrency: (d.preferredCurrency as CurrencyCode) ?? 'NGN',
        notificationsEnabled: Boolean(d.notificationsEnabled),
        updatedAt: toDate(d.updatedAt),
      };
    } else if (params.emailVerified) {
      await setDoc(secretRef, {
        uid: params.uid,
        email: params.email.slice(0, 160),
        phone: '',
        address: '',
        preferredCurrency: 'NGN',
        notificationsEnabled: true,
        updatedAt: serverTimestamp(),
      });
      secret = {
        uid: params.uid,
        email: params.email,
        phone: '',
        address: '',
        preferredCurrency: 'NGN',
        notificationsEnabled: true,
        updatedAt: new Date(),
      };
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `userSecrets/${params.uid}`);
  }

  return { profile, secret };
}

export async function updateUserProfile(
  uid: string,
  updates: {
    displayName: string;
    state: string;
    city: string;
    bio: string;
    photoURL?: string;
  }
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const payload: Record<string, unknown> = {
      displayName: updates.displayName.trim().slice(0, FIELD_LIMITS.DISPLAY_NAME_MAX),
      state: updates.state,
      city: updates.city,
      bio: updates.bio.trim().slice(0, FIELD_LIMITS.BIO_MAX),
      updatedAt: serverTimestamp(),
    };
    if (updates.photoURL !== undefined) {
      payload.photoURL = updates.photoURL.startsWith('https://')
        ? updates.photoURL.slice(0, 500)
        : '';
    }
    await updateDoc(doc(db, 'users', uid), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function updateUserSecret(
  uid: string,
  updates: {
    phone: string;
    address: string;
    preferredCurrency: CurrencyCode;
    notificationsEnabled: boolean;
  }
): Promise<void> {
  const path = `userSecrets/${uid}`;
  try {
    await updateDoc(doc(db, 'userSecrets', uid), {
      phone: updates.phone.trim().slice(0, FIELD_LIMITS.PHONE_MAX),
      address: updates.address.trim().slice(0, FIELD_LIMITS.ADDRESS_MAX),
      preferredCurrency: updates.preferredCurrency,
      notificationsEnabled: updates.notificationsEnabled,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function fetchAllPublicUsers(): Promise<UserProfile[]> {
  try {
    const q = query(collection(db, 'users'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) => {
      const d = docSnap.data();
      return {
        uid: String(d.uid ?? docSnap.id),
        displayName: String(d.displayName ?? 'Member'),
        photoURL: d.photoURL ? String(d.photoURL) : undefined,
        state: String(d.state ?? 'Lagos'),
        city: String(d.city ?? 'Ikeja'),
        country: String(d.country ?? 'NG'),
        bio: d.bio ? String(d.bio) : '',
        verified: Boolean(d.verified),
        isSuspended: Boolean(d.isSuspended),
        listingCount: Number(d.listingCount ?? 0),
        createdAt: toDate(d.createdAt),
        updatedAt: toDate(d.updatedAt),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'users');
  }
}

export async function adminUpdateUserStatus(
  uid: string,
  patch: { verified?: boolean; isSuspended?: boolean }
): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', uid), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
  }
}

// ------------------------------------------------------------------
// Firebase Storage Upload
// ------------------------------------------------------------------
export async function uploadImageToStorage(
  file: File,
  folder: 'listings' | 'avatars',
  uid: string
): Promise<string> {
  // Public Cloudinary upload configuration (safe to expose in browser code).
  // Environment variables can override these defaults for another deployment.
  const cloudName = (import.meta.env.VITE_CLOUDINARY_CLOUD_NAME || 'whdkjj2l').trim();
  const uploadPreset = (import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET || 'ml_default').trim();

  if (!cloudName || !uploadPreset) {
    throw new Error(
      'Image uploads are not configured yet. Add the Cloudinary cloud name and unsigned upload preset to the app environment, then rebuild.'
    );
  }
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose a valid image file.');
  }

  const maxBytes = folder === 'avatars' ? 4 * 1024 * 1024 : 8 * 1024 * 1024;
  if (file.size > maxBytes) {
    throw new Error(`Image is too large. Maximum size is ${Math.round(maxBytes / 1024 / 1024)} MB.`);
  }

  const body = new FormData();
  body.append('file', file);
  body.append('upload_preset', uploadPreset);
  body.append('folder', `vessel/${folder}/${uid}`);

  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`,
    { method: 'POST', body }
  );
  const result = (await response.json()) as {
    secure_url?: string;
    error?: { message?: string };
  };

  if (!response.ok || !result.secure_url) {
    throw new Error(result.error?.message || `Image upload failed (HTTP ${response.status}). Please try again.`);
  }

  return result.secure_url;
}

// ------------------------------------------------------------------
// Marketplace Listings
// ------------------------------------------------------------------
export async function fetchActiveListings(): Promise<Listing[]> {
  try {
    const q = query(
      collection(db, 'listings'),
      where('status', '==', 'active'),
      limit(60)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapListing(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'listings');
  }
}

export async function fetchMyListings(uid: string): Promise<Listing[]> {
  try {
    const q = query(
      collection(db, 'listings'),
      where('ownerId', '==', uid),
      limit(60)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapListing(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'listings');
  }
}

export interface CreateListingInput {
  ownerId: string;
  sellerName: string;
  title: string;
  description: string;
  category: CategoryId;
  listingType: ListingType;
  price: number;
  currency: CurrencyCode;
  condition: ItemCondition;
  quantity: number;
  state: string;
  city: string;
  images: string[];
  rentalRateUnit: RentalRateUnit;
  securityDeposit: number;
  rentalTerms: string;
  minDuration: number;
  unavailableDates: string[];
}

export async function createListing(input: CreateListingInput): Promise<string> {
  const id = makeId('lst');
  const path = `listings/${id}`;
  try {
    const payload = {
      ownerId: input.ownerId,
      sellerName: input.sellerName.trim().slice(0, FIELD_LIMITS.DISPLAY_NAME_MAX),
      sellerVerified: false,
      title: input.title.trim().slice(0, FIELD_LIMITS.TITLE_MAX),
      description: input.description.trim().slice(0, FIELD_LIMITS.DESCRIPTION_MAX),
      category: input.category,
      listingType: input.listingType,
      price: Math.max(0, Number(input.price)),
      currency: input.currency,
      condition: input.condition,
      quantity: Math.max(1, Math.round(Number(input.quantity))),
      country: 'NG',
      state: input.state,
      city: input.city,
      images: input.images.slice(0, FIELD_LIMITS.MAX_IMAGES),
      featured: false,
      status: 'active',
      rentalRateUnit: input.listingType === 'rent' ? input.rentalRateUnit : 'none',
      securityDeposit: input.listingType === 'rent' ? Math.max(0, Number(input.securityDeposit)) : 0,
      rentalTerms: input.listingType === 'rent' ? input.rentalTerms.trim().slice(0, FIELD_LIMITS.RENTAL_TERMS_MAX) : '',
      minDuration: input.listingType === 'rent' ? Math.max(1, Math.round(Number(input.minDuration))) : 0,
      unavailableDates:
        input.listingType === 'rent'
          ? input.unavailableDates.slice(0, FIELD_LIMITS.MAX_UNAVAILABLE_DATES)
          : [],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'listings', id), payload);
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateListing(
  id: string,
  patch: Partial<{
    title: string;
    description: string;
    category: CategoryId;
    price: number;
    condition: ItemCondition;
    quantity: number;
    state: string;
    city: string;
    images: string[];
    status: ListingStatus;
    rentalRateUnit: RentalRateUnit;
    securityDeposit: number;
    rentalTerms: string;
    minDuration: number;
    unavailableDates: string[];
  }>
): Promise<void> {
  const path = `listings/${id}`;
  try {
    const cleanPatch: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (patch.title !== undefined) cleanPatch.title = patch.title.trim().slice(0, FIELD_LIMITS.TITLE_MAX);
    if (patch.description !== undefined)
      cleanPatch.description = patch.description.trim().slice(0, FIELD_LIMITS.DESCRIPTION_MAX);
    if (patch.category !== undefined) cleanPatch.category = patch.category;
    if (patch.price !== undefined) cleanPatch.price = Math.max(0, Number(patch.price));
    if (patch.condition !== undefined) cleanPatch.condition = patch.condition;
    if (patch.quantity !== undefined) cleanPatch.quantity = Math.max(0, Math.round(Number(patch.quantity)));
    if (patch.state !== undefined) cleanPatch.state = patch.state;
    if (patch.city !== undefined) cleanPatch.city = patch.city;
    if (patch.images !== undefined) cleanPatch.images = patch.images.slice(0, FIELD_LIMITS.MAX_IMAGES);
    if (patch.status !== undefined) cleanPatch.status = patch.status;
    if (patch.rentalRateUnit !== undefined) cleanPatch.rentalRateUnit = patch.rentalRateUnit;
    if (patch.securityDeposit !== undefined)
      cleanPatch.securityDeposit = Math.max(0, Number(patch.securityDeposit));
    if (patch.rentalTerms !== undefined)
      cleanPatch.rentalTerms = patch.rentalTerms.trim().slice(0, FIELD_LIMITS.RENTAL_TERMS_MAX);
    if (patch.minDuration !== undefined)
      cleanPatch.minDuration = Math.max(0, Math.round(Number(patch.minDuration)));
    if (patch.unavailableDates !== undefined)
      cleanPatch.unavailableDates = patch.unavailableDates.slice(0, FIELD_LIMITS.MAX_UNAVAILABLE_DATES);
    await updateDoc(doc(db, 'listings', id), cleanPatch);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteListing(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'listings', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `listings/${id}`);
  }
}

export async function adminModerateListing(
  id: string,
  patch: { status?: ListingStatus; featured?: boolean; sellerVerified?: boolean }
): Promise<void> {
  try {
    await updateDoc(doc(db, 'listings', id), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `listings/${id}`);
  }
}

// ------------------------------------------------------------------
// Favourites
// ------------------------------------------------------------------
export async function fetchUserFavorites(uid: string): Promise<string[]> {
  try {
    const q = query(collection(db, 'favorites'), where('userId', '==', uid), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => String(d.data().listingId));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'favorites');
  }
}

export async function toggleFavorite(
  uid: string,
  listingId: string,
  isCurrentlyFav: boolean
): Promise<void> {
  const favId = `${uid}_${listingId}`.replace(/[^a-zA-Z0-9_-]/g, '');
  const refDoc = doc(db, 'favorites', favId);
  try {
    if (isCurrentlyFav) {
      await deleteDoc(refDoc);
    } else {
      await setDoc(refDoc, {
        userId: uid,
        listingId,
        createdAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(
      err,
      isCurrentlyFav ? OperationType.DELETE : OperationType.CREATE,
      `favorites/${favId}`
    );
  }
}

// ------------------------------------------------------------------
// Notifications Helper
// ------------------------------------------------------------------
export async function createNotification(params: {
  recipientId: string;
  actorId: string;
  type: NotificationType;
  title: string;
  body: string;
  refId: string;
}): Promise<void> {
  const id = makeId('ntf');
  try {
    await setDoc(doc(db, 'notifications', id), {
      recipientId: params.recipientId,
      actorId: params.actorId,
      type: params.type,
      title: params.title.slice(0, 100),
      body: params.body.slice(0, 300),
      refId: params.refId.slice(0, 128),
      read: false,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `notifications/${id}`);
  }
}

export function subscribeNotifications(
  uid: string,
  onData: (items: AppNotification[]) => void
): Unsubscribe {
  const q = query(
    collection(db, 'notifications'),
    where('recipientId', '==', uid),
    limit(50)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            recipientId: String(d.recipientId),
            actorId: String(d.actorId),
            type: d.type as NotificationType,
            title: String(d.title),
            body: String(d.body),
            refId: String(d.refId ?? ''),
            read: Boolean(d.read),
            createdAt: toDate(d.createdAt),
          };
        })
        .sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0));
      onData(items);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'notifications')
  );
}

export async function markNotificationRead(id: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'notifications', id), { read: true });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `notifications/${id}`);
  }
}

// ------------------------------------------------------------------
// Orders (Buying Module)
// ------------------------------------------------------------------
export async function createOrder(params: {
  listing: Listing;
  buyerId: string;
  buyerName: string;
  quantity: number;
  deliveryState: string;
  deliveryCity: string;
  deliveryNote: string;
}): Promise<string> {
  const id = makeId('ord');
  const qty = Math.max(1, Math.min(params.listing.quantity, Math.round(params.quantity)));
  const totalAmount = qty * params.listing.price;
  try {
    await setDoc(doc(db, 'orders', id), {
      listingId: params.listing.id,
      listingTitle: params.listing.title.slice(0, FIELD_LIMITS.TITLE_MAX),
      listingImage: (params.listing.images[0] ?? '').slice(0, 500),
      buyerId: params.buyerId,
      buyerName: params.buyerName.slice(0, FIELD_LIMITS.DISPLAY_NAME_MAX),
      sellerId: params.listing.ownerId,
      sellerName: params.listing.sellerName.slice(0, FIELD_LIMITS.DISPLAY_NAME_MAX),
      quantity: qty,
      unitPrice: params.listing.price,
      totalAmount,
      currency: params.listing.currency,
      deliveryState: params.deliveryState,
      deliveryCity: params.deliveryCity,
      deliveryNote: params.deliveryNote.trim().slice(0, FIELD_LIMITS.NOTE_MAX),
      status: 'pending',
      paymentStatus: 'unconfigured_demo',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await createNotification({
      recipientId: params.listing.ownerId,
      actorId: params.buyerId,
      type: 'order',
      title: 'New purchase order',
      body: `${params.buyerName} ordered ${qty}× ${params.listing.title}`,
      refId: id,
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `orders/${id}`);
  }
}

export async function fetchUserOrders(uid: string): Promise<Order[]> {
  try {
    const [asBuyer, asSeller] = await Promise.all([
      getDocs(query(collection(db, 'orders'), where('buyerId', '==', uid), limit(40))),
      getDocs(query(collection(db, 'orders'), where('sellerId', '==', uid), limit(40))),
    ]);
    const map = new Map<string, Order>();
    [...asBuyer.docs, ...asSeller.docs].forEach((docSnap) => {
      const d = docSnap.data();
      map.set(docSnap.id, {
        id: docSnap.id,
        listingId: String(d.listingId),
        listingTitle: String(d.listingTitle),
        listingImage: String(d.listingImage ?? ''),
        buyerId: String(d.buyerId),
        buyerName: String(d.buyerName),
        sellerId: String(d.sellerId),
        sellerName: String(d.sellerName),
        quantity: Number(d.quantity),
        unitPrice: Number(d.unitPrice),
        totalAmount: Number(d.totalAmount),
        currency: (d.currency as CurrencyCode) ?? 'NGN',
        deliveryState: String(d.deliveryState),
        deliveryCity: String(d.deliveryCity),
        deliveryNote: String(d.deliveryNote ?? ''),
        status: d.status as OrderStatus,
        paymentStatus: 'unconfigured_demo',
        createdAt: toDate(d.createdAt),
        updatedAt: toDate(d.updatedAt),
      });
    });
    return Array.from(map.values()).sort(
      (a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0)
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'orders');
  }
}

export async function updateOrderStatus(
  order: Order,
  newStatus: OrderStatus,
  actorId: string
): Promise<void> {
  try {
    await updateDoc(doc(db, 'orders', order.id), {
      status: newStatus,
      updatedAt: serverTimestamp(),
    });
    const recipientId = actorId === order.buyerId ? order.sellerId : order.buyerId;
    await createNotification({
      recipientId,
      actorId,
      type: 'order',
      title: `Order ${newStatus}`,
      body: `Status updated for ${order.listingTitle}`,
      refId: order.id,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `orders/${order.id}`);
  }
}

// ------------------------------------------------------------------
// Rental Bookings
// ------------------------------------------------------------------
export async function createRentalBooking(params: {
  listing: Listing;
  renterId: string;
  renterName: string;
  startDate: string;
  endDate: string;
  durationUnits: number;
  note: string;
}): Promise<string> {
  const id = makeId('bkn');
  const rateUnit =
    params.listing.rentalRateUnit === 'none' ? 'daily' : params.listing.rentalRateUnit;
  const duration = Math.max(1, Math.round(params.durationUnits));
  const rentalSubtotal = duration * params.listing.price;
  const totalEstimate = rentalSubtotal + params.listing.securityDeposit;
  try {
    await setDoc(doc(db, 'rentalBookings', id), {
      listingId: params.listing.id,
      listingTitle: params.listing.title.slice(0, FIELD_LIMITS.TITLE_MAX),
      listingImage: (params.listing.images[0] ?? '').slice(0, 500),
      renterId: params.renterId,
      renterName: params.renterName.slice(0, FIELD_LIMITS.DISPLAY_NAME_MAX),
      ownerId: params.listing.ownerId,
      ownerName: params.listing.sellerName.slice(0, FIELD_LIMITS.DISPLAY_NAME_MAX),
      startDate: params.startDate,
      endDate: params.endDate,
      durationUnits: duration,
      rateUnit,
      unitPrice: params.listing.price,
      securityDeposit: params.listing.securityDeposit,
      rentalSubtotal,
      totalEstimate,
      currency: params.listing.currency,
      note: params.note.trim().slice(0, FIELD_LIMITS.NOTE_MAX),
      status: 'pending',
      paymentStatus: 'unconfigured_demo',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await createNotification({
      recipientId: params.listing.ownerId,
      actorId: params.renterId,
      type: 'rental_request',
      title: 'New rental booking request',
      body: `${params.renterName} requested ${params.listing.title} (${params.startDate} to ${params.endDate})`,
      refId: id,
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `rentalBookings/${id}`);
  }
}

export async function fetchUserBookings(uid: string): Promise<RentalBooking[]> {
  try {
    const [asRenter, asOwner] = await Promise.all([
      getDocs(query(collection(db, 'rentalBookings'), where('renterId', '==', uid), limit(40))),
      getDocs(query(collection(db, 'rentalBookings'), where('ownerId', '==', uid), limit(40))),
    ]);
    const map = new Map<string, RentalBooking>();
    [...asRenter.docs, ...asOwner.docs].forEach((docSnap) => {
      const d = docSnap.data();
      map.set(docSnap.id, {
        id: docSnap.id,
        listingId: String(d.listingId),
        listingTitle: String(d.listingTitle),
        listingImage: String(d.listingImage ?? ''),
        renterId: String(d.renterId),
        renterName: String(d.renterName),
        ownerId: String(d.ownerId),
        ownerName: String(d.ownerName),
        startDate: String(d.startDate),
        endDate: String(d.endDate),
        durationUnits: Number(d.durationUnits),
        rateUnit: d.rateUnit as Exclude<RentalRateUnit, 'none'>,
        unitPrice: Number(d.unitPrice),
        securityDeposit: Number(d.securityDeposit),
        rentalSubtotal: Number(d.rentalSubtotal),
        totalEstimate: Number(d.totalEstimate),
        currency: (d.currency as CurrencyCode) ?? 'NGN',
        note: String(d.note ?? ''),
        status: d.status as BookingStatus,
        paymentStatus: 'unconfigured_demo',
        createdAt: toDate(d.createdAt),
        updatedAt: toDate(d.updatedAt),
      });
    });
    return Array.from(map.values()).sort(
      (a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0)
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'rentalBookings');
  }
}

export async function updateBookingStatus(
  booking: RentalBooking,
  newStatus: BookingStatus,
  actorId: string
): Promise<void> {
  try {
    await updateDoc(doc(db, 'rentalBookings', booking.id), {
      status: newStatus,
      updatedAt: serverTimestamp(),
    });
    const recipientId = actorId === booking.renterId ? booking.ownerId : booking.renterId;
    await createNotification({
      recipientId,
      actorId,
      type: 'booking_update',
      title: `Rental ${newStatus}`,
      body: `Booking for ${booking.listingTitle} is now ${newStatus}.`,
      refId: booking.id,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `rentalBookings/${booking.id}`);
  }
}

// ------------------------------------------------------------------
// Messaging (Conversations + Subcollection Messages)
// ------------------------------------------------------------------
export async function getOrCreateConversation(params: {
  buyerId: string;
  buyerName: string;
  sellerId: string;
  sellerName: string;
  listingId: string;
  listingTitle: string;
  listingImage: string;
}): Promise<string> {
  const sorted = [params.buyerId, params.sellerId].sort();
  const safeListing = params.listingId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32);
  const convId = `cnv-${sorted[0].slice(0, 20)}-${sorted[1].slice(0, 20)}-${safeListing}`;
  const refDoc = doc(db, 'conversations', convId);
  try {
    const snap = await getDoc(refDoc);
    if (!snap.exists()) {
      await setDoc(refDoc, {
        participantIds: sorted,
        buyerId: params.buyerId,
        buyerName: params.buyerName.slice(0, FIELD_LIMITS.DISPLAY_NAME_MAX),
        sellerId: params.sellerId,
        sellerName: params.sellerName.slice(0, FIELD_LIMITS.DISPLAY_NAME_MAX),
        listingId: params.listingId.slice(0, 128),
        listingTitle: params.listingTitle.slice(0, FIELD_LIMITS.TITLE_MAX),
        listingImage: params.listingImage.slice(0, 500),
        lastMessage: '',
        lastSenderId: '',
        unreadByBuyer: false,
        unreadBySeller: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return convId;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `conversations/${convId}`);
  }
}

export function subscribeConversations(
  uid: string,
  onData: (items: Conversation[]) => void
): Unsubscribe {
  const q = query(
    collection(db, 'conversations'),
    where('participantIds', 'array-contains', uid),
    limit(40)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            participantIds: Array.isArray(d.participantIds) ? d.participantIds.map(String) : [],
            buyerId: String(d.buyerId),
            buyerName: String(d.buyerName),
            sellerId: String(d.sellerId),
            sellerName: String(d.sellerName),
            listingId: String(d.listingId ?? ''),
            listingTitle: String(d.listingTitle ?? ''),
            listingImage: String(d.listingImage ?? ''),
            lastMessage: String(d.lastMessage ?? ''),
            lastSenderId: String(d.lastSenderId ?? ''),
            unreadByBuyer: Boolean(d.unreadByBuyer),
            unreadBySeller: Boolean(d.unreadBySeller),
            createdAt: toDate(d.createdAt),
            updatedAt: toDate(d.updatedAt),
          };
        })
        .sort((a, b) => (b.updatedAt?.getTime() ?? 0) - (a.updatedAt?.getTime() ?? 0));
      onData(items);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'conversations')
  );
}

export function subscribeMessages(
  conversationId: string,
  onData: (items: Message[]) => void
): Unsubscribe {
  const path = `conversations/${conversationId}/messages`;
  const q = query(collection(db, path), orderBy('createdAt', 'asc'), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: docSnap.id,
          senderId: String(d.senderId),
          senderName: String(d.senderName),
          text: String(d.text),
          createdAt: toDate(d.createdAt),
        };
      });
      onData(items);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

export async function sendMessage(params: {
  conversation: Conversation;
  senderId: string;
  senderName: string;
  text: string;
}): Promise<void> {
  const cleanText = params.text.trim().slice(0, FIELD_LIMITS.MESSAGE_MAX);
  if (!cleanText) return;
  const msgId = makeId('msg');
  const convId = params.conversation.id;
  const isBuyer = params.senderId === params.conversation.buyerId;
  try {
    await setDoc(doc(db, 'conversations', convId, 'messages', msgId), {
      senderId: params.senderId,
      senderName: params.senderName.slice(0, FIELD_LIMITS.DISPLAY_NAME_MAX),
      text: cleanText,
      createdAt: serverTimestamp(),
    });
    await updateDoc(doc(db, 'conversations', convId), {
      lastMessage: cleanText.slice(0, 300),
      lastSenderId: params.senderId,
      unreadByBuyer: isBuyer ? false : true,
      unreadBySeller: isBuyer ? true : false,
      updatedAt: serverTimestamp(),
    });
    const recipientId = isBuyer ? params.conversation.sellerId : params.conversation.buyerId;
    await createNotification({
      recipientId,
      actorId: params.senderId,
      type: 'message',
      title: `Message from ${params.senderName}`,
      body: cleanText.slice(0, 120),
      refId: convId,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `conversations/${convId}/messages/${msgId}`);
  }
}

export async function markConversationRead(
  conversation: Conversation,
  uid: string
): Promise<void> {
  const isBuyer = uid === conversation.buyerId;
  if ((isBuyer && !conversation.unreadByBuyer) || (!isBuyer && !conversation.unreadBySeller)) {
    return;
  }
  try {
    await updateDoc(doc(db, 'conversations', conversation.id), {
      unreadByBuyer: isBuyer ? false : conversation.unreadByBuyer,
      unreadBySeller: isBuyer ? conversation.unreadBySeller : false,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `conversations/${conversation.id}`);
  }
}

// ------------------------------------------------------------------
// Reports & Moderation
// ------------------------------------------------------------------
export async function submitReport(params: {
  reporterId: string;
  targetType: ReportTargetType;
  targetId: string;
  reason: string;
  details: string;
}): Promise<string> {
  const id = makeId('rpt');
  try {
    await setDoc(doc(db, 'reports', id), {
      reporterId: params.reporterId,
      targetType: params.targetType,
      targetId: params.targetId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128),
      reason: params.reason.trim().slice(0, FIELD_LIMITS.REASON_MAX),
      details: params.details.trim().slice(0, FIELD_LIMITS.DETAILS_MAX),
      status: 'open',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `reports/${id}`);
  }
}

export async function fetchReports(isAdminView: boolean): Promise<Report[]> {
  const uid = auth.currentUser?.uid;
  if (!uid) return [];
  try {
    const q = isAdminView
      ? query(collection(db, 'reports'), limit(80))
      : query(collection(db, 'reports'), where('reporterId', '==', uid), limit(40));
    const snap = await getDocs(q);
    return snap.docs
      .map((docSnap) => {
        const d = docSnap.data();
        return {
          id: docSnap.id,
          reporterId: String(d.reporterId),
          targetType: d.targetType as ReportTargetType,
          targetId: String(d.targetId),
          reason: String(d.reason),
          details: String(d.details ?? ''),
          status: d.status as ReportStatus,
          createdAt: toDate(d.createdAt),
          updatedAt: toDate(d.updatedAt),
        };
      })
      .sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'reports');
  }
}

export async function adminUpdateReportStatus(
  id: string,
  status: ReportStatus
): Promise<void> {
  try {
    await updateDoc(doc(db, 'reports', id), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `reports/${id}`);
  }
}

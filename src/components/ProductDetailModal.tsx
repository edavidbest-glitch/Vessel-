import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Flag,
  Heart,
  Loader2,
  MapPin,
  MessageSquare,
  ShieldAlert,
  X,
} from 'lucide-react';
import type { Listing } from '../types/marketplace';
import {
  CONDITION_LABELS,
  formatCurrency,
  formatStateLabel,
  getCategoryLabel,
  getCitiesForState,
  NIGERIA_STATES,
  RENTAL_UNIT_LABELS,
} from '../data/nigeria';
import { useAuth } from '../context/AuthContext';
import { getPaymentAvailability } from '../services/paymentService';
import { createOrder, createRentalBooking } from '../services/marketplaceService';
import { ListingMediaFallback } from './ProductCard';

interface ProductDetailModalProps {
  listing: Listing | null;
  isFavorite: boolean;
  onClose: () => void;
  onToggleFavorite: (listing: Listing) => void;
  onMessageSeller: (listing: Listing) => void;
  onReportListing: (listing: Listing) => void;
  onRequireAuth: (reason: string) => void;
  onOrderCreated: () => void;
  onBookingCreated: () => void;
  onCreateOwnListing: () => void;
}

function getDaysBetween(start: string, end: string): number {
  if (!start || !end) return 1;
  const s = new Date(start);
  const e = new Date(end);
  const diff = Math.round((e.getTime() - s.getTime()) / 86400000);
  return Math.max(1, diff);
}

function generateNext14Days(): string[] {
  const days: string[] = [];
  const base = new Date();
  for (let i = 0; i < 14; i++) {
    const d = new Date(base.getTime() + i * 86400000);
    days.push(d.toISOString().slice(0, 10));
  }
  return days;
}

export function ProductDetailModal({
  listing,
  isFavorite,
  onClose,
  onToggleFavorite,
  onMessageSeller,
  onReportListing,
  onRequireAuth,
  onOrderCreated,
  onBookingCreated,
  onCreateOwnListing,
}: ProductDetailModalProps) {
  const { user, profile } = useAuth();
  const [activeImage, setActiveImage] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [deliveryState, setDeliveryState] = useState(profile?.state || 'Lagos');
  const [deliveryCity, setDeliveryCity] = useState(profile?.city || 'Ikeja');
  const [note, setNote] = useState('');

  const todayStr = new Date().toISOString().slice(0, 10);
  const tomorrowStr = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  const [startDate, setStartDate] = useState(todayStr);
  const [endDate, setEndDate] = useState(tomorrowStr);
  const [durationUnits, setDurationUnits] = useState(1);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Reset gallery, form fields, and feedback whenever a different product is opened
  useEffect(() => {
    setActiveImage(0);
    setQuantity(1);
    setNote('');
    setStartDate(new Date().toISOString().slice(0, 10));
    setEndDate(new Date(Date.now() + 86400000).toISOString().slice(0, 10));
    setDurationUnits(Math.max(1, listing?.minDuration || 1));
    setDeliveryState(profile?.state || 'Lagos');
    setDeliveryCity(profile?.city || 'Ikeja');
    setError('');
    setSuccess('');
    setBusy(false);
  }, [listing?.id, listing?.minDuration, profile?.state, profile?.city]);

  const calendarDays = useMemo(() => generateNext14Days(), []);
  const paymentInfo = getPaymentAvailability();

  if (!listing) return null;

  const isRental = listing.listingType === 'rent';
  const isOwner = Boolean(user && user.uid === listing.ownerId);
  const cities = getCitiesForState(deliveryState);
  const blockedSet = new Set(listing.unavailableDates);
  const computedUnits = isRental
    ? listing.rentalRateUnit === 'daily'
      ? getDaysBetween(startDate, endDate)
      : durationUnits
    : quantity;
  const subtotal = isRental
    ? computedUnits * listing.price
    : quantity * listing.price;
  const totalEstimate = isRental ? subtotal + listing.securityDeposit : subtotal;

  const handleStateChange = (newState: string) => {
    setDeliveryState(newState);
    const nextCities = getCitiesForState(newState);
    setDeliveryCity(nextCities[0] || newState);
  };

  const dateConflicts =
    isRental &&
    listing.unavailableDates.some((d) => d >= startDate && d <= endDate);

  const handleBuyOrBook = async () => {
    setError('');
    setSuccess('');

    if (listing.isDemo) {
      setError(
        'This is a sample demonstration listing. Sign in and publish a real listing to test live Firestore orders and bookings.'
      );
      return;
    }

    if (!user) {
      onRequireAuth('Sign in to place orders or request rental bookings.');
      return;
    }

    if (!user.emailVerified) {
      setError('Please verify your email address before placing orders or bookings.');
      return;
    }

    if (isOwner) {
      setError('You cannot order or rent your own listing.');
      return;
    }

    if (isRental) {
      if (endDate < startDate) {
        setError('Return date must be on or after the start date.');
        return;
      }
      if (dateConflicts) {
        setError('Selected dates overlap with unavailable dates.');
        return;
      }
    }

    setBusy(true);
    try {
      const buyerName = profile?.displayName || user.displayName || user.email?.split('@')[0] || 'Buyer';
      if (isRental) {
        await createRentalBooking({
          listing,
          renterId: user.uid,
          renterName: buyerName,
          startDate,
          endDate,
          durationUnits: computedUnits,
          note,
        });
        setSuccess('Rental request submitted (no payment charged — demo payment mode).');
        onBookingCreated();
      } else {
        await createOrder({
          listing,
          buyerId: user.uid,
          buyerName,
          quantity,
          deliveryState,
          deliveryCity: deliveryCity || deliveryState,
          deliveryNote: note,
        });
        setSuccess('Order request recorded (no payment charged — demo payment mode).');
        onOrderCreated();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit request.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/55 backdrop-blur-xs p-0 md:p-6"
      onClick={onClose}
    >
      <div
        className="w-full md:max-w-5xl max-h-[92vh] bg-white dark:bg-[#141619] border border-zinc-200 dark:border-zinc-800 rounded-t-3xl md:rounded-2xl flex flex-col overflow-hidden animate-sheet-in"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-zinc-200 dark:border-zinc-800 shrink-0 gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <button
              type="button"
              onClick={onClose}
              aria-label="Go back"
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400 truncate">
              <span className="truncate">{getCategoryLabel(listing.category)}</span>
              <span aria-hidden="true">·</span>
              <span className="shrink-0">{isRental ? 'Rental' : 'Sale'}</span>
              {listing.isDemo && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="shrink-0">Sample demonstration</span>
                </>
              )}
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onToggleFavorite(listing)}
              aria-label={isFavorite ? 'Remove from favourites' : 'Save to favourites'}
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
            >
              <Heart
                className={`w-4 h-4 ${
                  isFavorite ? 'fill-[#0F5C4D] text-[#0F5C4D] dark:fill-[#2BA088] dark:text-[#2BA088]' : ''
                }`}
              />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close product details"
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable body */}
        <div className="overflow-y-auto flex-1">
          <div className="grid md:grid-cols-12 gap-0">
            {/* Gallery Column */}
            <div className="md:col-span-7 p-5 sm:p-6 md:border-r border-zinc-200 dark:border-zinc-800 space-y-4">
              <div className="aspect-[4/3] rounded-2xl overflow-hidden bg-zinc-100 dark:bg-zinc-900">
                {listing.images[activeImage] ? (
                  <img
                    src={listing.images[activeImage]}
                    alt={listing.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <ListingMediaFallback category={listing.category} title={listing.title} />
                )}
              </div>

              {listing.images.length > 1 && (
                <div className="flex items-center gap-2.5 overflow-x-auto no-scrollbar">
                  {listing.images.map((url, idx) => (
                    <button
                      key={`${url}-${idx}`}
                      type="button"
                      onClick={() => setActiveImage(idx)}
                      className={`w-16 h-12 rounded-xl overflow-hidden shrink-0 border-2 transition-colors cursor-pointer ${
                        idx === activeImage
                          ? 'border-[#0F5C4D] dark:border-[#2BA088]'
                          : 'border-transparent opacity-70 hover:opacity-100'
                      }`}
                    >
                      <img src={url} alt="" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              )}

              <div>
                <h2 className="font-display text-xl sm:text-2xl font-bold text-zinc-900 dark:text-zinc-50 leading-snug">
                  {listing.title}
                </h2>
                <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5" />
                    {listing.city}, {formatStateLabel(listing.state)}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>Condition: {CONDITION_LABELS[listing.condition]}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{listing.quantity} available</span>
                </div>
              </div>

              <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800">
                <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 mb-2">
                  Description
                </h3>
                <p className="text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed whitespace-pre-line">
                  {listing.description}
                </p>
              </div>

              {isRental && listing.rentalTerms && (
                <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800">
                  <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 mb-2">
                    Rental terms & conditions
                  </h3>
                  <p className="text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed">
                    {listing.rentalTerms}
                  </p>
                </div>
              )}

              {/* Seller Row */}
              <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-4 flex-wrap">
                <div>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">Seller</p>
                  <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                    {listing.sellerName}
                    {listing.sellerVerified && (
                      <span className="ml-2 text-xs font-normal text-[#0F5C4D] dark:text-[#2BA088]">
                        Verified
                      </span>
                    )}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {!isOwner && !listing.isDemo && (
                    <button
                      type="button"
                      onClick={() => onMessageSeller(listing)}
                      className="inline-flex items-center gap-2 px-4 min-h-[40px] rounded-xl border border-zinc-300 dark:border-zinc-700 text-xs font-medium text-zinc-800 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800 cursor-pointer"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      Message seller
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onReportListing(listing)}
                    className="inline-flex items-center gap-1.5 px-3 min-h-[40px] rounded-xl text-xs font-medium text-zinc-500 hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
                  >
                    <Flag className="w-3.5 h-3.5" />
                    Report
                  </button>
                </div>
              </div>
            </div>

            {/* Purchase / Rental Action Column */}
            <div className="md:col-span-5 p-5 sm:p-6 bg-zinc-50/70 dark:bg-[#101215] flex flex-col gap-5">
              <div>
                <div className="flex items-baseline gap-2">
                  <span className="font-mono-num text-2xl font-semibold text-zinc-900 dark:text-zinc-50">
                    {formatCurrency(listing.price, listing.currency)}
                  </span>
                  {isRental && listing.rentalRateUnit !== 'none' && (
                    <span className="text-sm text-zinc-500 dark:text-zinc-400">
                      per {RENTAL_UNIT_LABELS[listing.rentalRateUnit]}
                    </span>
                  )}
                  {listing.originalPrice && listing.originalPrice > listing.price && (
                    <span className="font-mono-num text-sm text-zinc-400 line-through">
                      {formatCurrency(listing.originalPrice, listing.currency)}
                    </span>
                  )}
                </div>
                {isRental && listing.securityDeposit > 0 && (
                  <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400 font-mono-num">
                    Refundable deposit: {formatCurrency(listing.securityDeposit, listing.currency)}
                  </p>
                )}
              </div>

              {isRental ? (
                <div className="space-y-4">
                  {/* Availability calendar strip */}
                  <div>
                    <p className="text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-2 flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5" />
                      14-day availability
                    </p>
                    <div className="grid grid-cols-7 gap-1.5">
                      {calendarDays.map((day) => {
                        const blocked = blockedSet.has(day);
                        const inRange = day >= startDate && day <= endDate;
                        const label = day.slice(8);
                        return (
                          <button
                            key={day}
                            type="button"
                            disabled={blocked}
                            onClick={() => {
                              if (day < startDate || startDate !== endDate) {
                                setStartDate(day);
                                setEndDate(day);
                              } else {
                                setEndDate(day);
                              }
                            }}
                            title={blocked ? `${day} unavailable` : day}
                            className={`h-9 rounded-lg text-xs font-mono-num transition-colors ${
                              blocked
                                ? 'bg-zinc-200/80 dark:bg-zinc-800/80 text-zinc-400 line-through cursor-not-allowed'
                                : inRange
                                ? 'bg-[#0F5C4D] dark:bg-[#2BA088] text-white cursor-pointer'
                                : 'bg-white dark:bg-[#141619] border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 cursor-pointer hover:border-[#0F5C4D]'
                            }`}
                          >
                            {label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                        Start date
                      </label>
                      <input
                        type="date"
                        value={startDate}
                        min={todayStr}
                        onChange={(e) => setStartDate(e.target.value)}
                        className="w-full min-h-[42px] px-2.5 rounded-xl bg-white dark:bg-[#141619] border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-900 dark:text-zinc-100"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                        End date
                      </label>
                      <input
                        type="date"
                        value={endDate}
                        min={startDate}
                        onChange={(e) => setEndDate(e.target.value)}
                        className="w-full min-h-[42px] px-2.5 rounded-xl bg-white dark:bg-[#141619] border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-900 dark:text-zinc-100"
                      />
                    </div>
                  </div>

                  {listing.rentalRateUnit !== 'daily' && (
                    <div>
                      <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                        Duration ({RENTAL_UNIT_LABELS[listing.rentalRateUnit]} units)
                      </label>
                      <input
                        type="number"
                        min={Math.max(1, listing.minDuration)}
                        max={365}
                        value={durationUnits}
                        onChange={(e) => setDurationUnits(Math.max(1, Number(e.target.value) || 1))}
                        className="w-full min-h-[42px] px-3 rounded-xl bg-white dark:bg-[#141619] border border-zinc-200 dark:border-zinc-800 text-sm font-mono-num text-zinc-900 dark:text-zinc-100"
                      />
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                      Quantity
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={Math.max(1, listing.quantity)}
                      value={quantity}
                      onChange={(e) =>
                        setQuantity(
                          Math.max(1, Math.min(listing.quantity, Number(e.target.value) || 1))
                        )
                      }
                      className="w-full min-h-[42px] px-3 rounded-xl bg-white dark:bg-[#141619] border border-zinc-200 dark:border-zinc-800 text-sm font-mono-num text-zinc-900 dark:text-zinc-100"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                        Delivery state
                      </label>
                      <select
                        value={deliveryState}
                        onChange={(e) => handleStateChange(e.target.value)}
                        className="w-full min-h-[42px] px-2.5 rounded-xl bg-white dark:bg-[#141619] border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-900 dark:text-zinc-100"
                      >
                        {NIGERIA_STATES.map((s) => (
                          <option key={s} value={s}>
                            {formatStateLabel(s)}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                        City
                      </label>
                      <select
                        value={deliveryCity}
                        onChange={(e) => setDeliveryCity(e.target.value)}
                        className="w-full min-h-[42px] px-2.5 rounded-xl bg-white dark:bg-[#141619] border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-900 dark:text-zinc-100"
                      >
                        {cities.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                  Note for seller (optional)
                </label>
                <textarea
                  rows={2}
                  maxLength={400}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder={isRental ? 'Event type, pickup time...' : 'Delivery preference or landmark...'}
                  className="w-full p-3 rounded-xl bg-white dark:bg-[#141619] border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-900 dark:text-zinc-100"
                />
              </div>

              {/* Price Summary */}
              <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800 space-y-1.5 text-sm">
                <div className="flex justify-between text-zinc-600 dark:text-zinc-400">
                  <span>
                    {isRental
                      ? `${computedUnits} ${RENTAL_UNIT_LABELS[listing.rentalRateUnit]} × ${formatCurrency(listing.price, listing.currency)}`
                      : `${quantity} × ${formatCurrency(listing.price, listing.currency)}`}
                  </span>
                  <span className="font-mono-num">{formatCurrency(subtotal, listing.currency)}</span>
                </div>
                {isRental && listing.securityDeposit > 0 && (
                  <div className="flex justify-between text-zinc-600 dark:text-zinc-400">
                    <span>Refundable deposit</span>
                    <span className="font-mono-num">
                      {formatCurrency(listing.securityDeposit, listing.currency)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between font-semibold text-zinc-900 dark:text-zinc-50 pt-1.5 border-t border-zinc-200/70 dark:border-zinc-800">
                  <span>Total estimate</span>
                  <span className="font-mono-num">{formatCurrency(totalEstimate, listing.currency)}</span>
                </div>
              </div>

              {/* Honest Payment Notice */}
              <div className="flex gap-2.5 p-3 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-600 dark:text-zinc-400">
                <ShieldAlert className="w-4 h-4 shrink-0 text-zinc-500 mt-0.5" />
                <p>
                  <span className="font-medium text-zinc-800 dark:text-zinc-200">
                    Payment unavailable (demo mode).
                  </span>{' '}
                  {paymentInfo.notice}
                </p>
              </div>

              {error && (
                <div className="text-xs text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 rounded-xl p-3 space-y-2">
                  <p>{error}</p>
                  {listing.isDemo && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onCreateOwnListing();
                      }}
                      className="font-medium underline cursor-pointer"
                    >
                      Create your own live listing
                    </button>
                  )}
                </div>
              )}

              {success && (
                <p className="text-xs text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/50 rounded-xl p-3">
                  {success}
                </p>
              )}

              <button
                type="button"
                onClick={handleBuyOrBook}
                disabled={busy || Boolean(success)}
                className="w-full min-h-[48px] flex items-center justify-center gap-2 rounded-xl bg-[#0F5C4D] hover:bg-[#0B4A3E] dark:bg-[#2BA088] dark:hover:bg-[#238974] text-white text-sm font-medium transition-colors cursor-pointer disabled:opacity-60"
              >
                {busy && <Loader2 className="w-4 h-4 animate-spin" />}
                {listing.isDemo
                  ? isRental
                    ? 'Preview rental request (sample)'
                    : 'Preview order request (sample)'
                  : isRental
                  ? 'Request rental booking'
                  : 'Place order request'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  ArrowLeft,
  Bell,
  CalendarClock,
  Check,
  Heart,
  Loader2,
  LogOut,
  MessageSquare,
  Moon,
  Package,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Sun,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  adminModerateListing,
  adminUpdateReportStatus,
  adminUpdateUserStatus,
  deleteListing,
  fetchAllPublicUsers,
  fetchReports,
  markNotificationRead,
  updateBookingStatus,
  updateListing,
  updateOrderStatus,
  updateUserProfile,
  updateUserSecret,
  uploadImageToStorage,
} from '../services/marketplaceService';
import { getPaymentAvailability } from '../services/paymentService';
import {
  CURRENCY_META,
  formatCurrency,
  formatStateLabel,
  getCitiesForState,
  NIGERIA_STATES,
} from '../data/nigeria';
import type {
  AppNotification,
  Conversation,
  CurrencyCode,
  Listing,
  Order,
  ProfileSubView,
  RentalBooking,
  Report,
  UserProfile,
} from '../types/marketplace';
import { MessagesView } from './MessagesView';
import { ProductCard } from './ProductCard';

interface ProfileDashboardViewProps {
  subView: ProfileSubView;
  onSubViewChange: (view: ProfileSubView) => void;
  myListings: Listing[];
  allLiveListings: Listing[];
  orders: Order[];
  bookings: RentalBooking[];
  favorites: Listing[];
  favoriteIds: Set<string>;
  conversations: Conversation[];
  selectedConversationId: string | null;
  onSelectConversation: (id: string | null) => void;
  notifications: AppNotification[];
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onRequireAuth: (reason: string) => void;
  onEditListing: (listing: Listing) => void;
  onToggleFavorite: (listing: Listing) => void;
  onOpenListing: (listing: Listing) => void;
  onRefreshData: () => Promise<void>;
  onToast: (msg: string) => void;
}

export function ProfileDashboardView({
  subView,
  onSubViewChange,
  myListings,
  allLiveListings,
  orders,
  bookings,
  favorites,
  favoriteIds,
  conversations,
  selectedConversationId,
  onSelectConversation,
  notifications,
  darkMode,
  onToggleDarkMode,
  onRequireAuth,
  onEditListing,
  onToggleFavorite,
  onOpenListing,
  onRefreshData,
  onToast,
}: ProfileDashboardViewProps) {
  const { user, profile, secret, authReady, authError, isAdmin, resendVerification, refreshUserDocs, logout } = useAuth();
  const paymentInfo = getPaymentAvailability();
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyActionId, setBusyActionId] = useState<string | null>(null);

  const runAction = async (id: string, fn: () => Promise<void>, successMsg?: string) => {
    setBusyActionId(id);
    try {
      await fn();
      if (successMsg) onToast(successMsg);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Action failed. Please try again.');
    } finally {
      setBusyActionId(null);
    }
  };

  const [displayName, setDisplayName] = useState(profile?.displayName ?? user?.displayName ?? '');
  const [bio, setBio] = useState(profile?.bio ?? '');
  const [stateKey, setStateKey] = useState(profile?.state ?? 'Lagos');
  const [city, setCity] = useState(profile?.city ?? 'Ikeja');
  const [phone, setPhone] = useState(secret?.phone ?? '');
  const [address, setAddress] = useState(secret?.address ?? '');
  const [currency, setCurrency] = useState<CurrencyCode>(secret?.preferredCurrency ?? 'NGN');
  const [notifEnabled, setNotifEnabled] = useState(secret?.notificationsEnabled ?? true);
  const [savingSettings, setSavingSettings] = useState(false);

  const [reports, setReports] = useState<Report[]>([]);
  const [usersList, setUsersList] = useState<UserProfile[]>([]);

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.displayName);
      setBio(profile.bio ?? '');
      setStateKey(profile.state);
      setCity(profile.city);
    }
    if (secret) {
      setPhone(secret.phone ?? '');
      setAddress(secret.address ?? '');
      setCurrency(secret.preferredCurrency);
      setNotifEnabled(secret.notificationsEnabled);
    }
  }, [profile, secret]);

  useEffect(() => {
    if (subView === 'admin' && isAdmin) {
      fetchReports(true).then(setReports).catch(console.error);
      fetchAllPublicUsers().then(setUsersList).catch(console.error);
    }
  }, [subView, isAdmin]);

  if (!authReady) {
    return (
      <div className="max-w-lg mx-auto py-20 px-6 text-center">
        <Loader2 className="w-6 h-6 animate-spin text-[#0F5C4D] dark:text-[#2BA088] mx-auto" />
        <p className="mt-3 text-sm text-zinc-500 dark:text-zinc-400">Checking account session...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-lg mx-auto py-16 px-6 text-center rounded-3xl bg-white dark:bg-[#141619] border border-zinc-200 dark:border-zinc-800 space-y-5">
        <h1 className="font-display text-2xl font-bold text-zinc-900 dark:text-zinc-50">
          Your Vessel account
        </h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400 leading-relaxed">
          Sign in to manage listings, track orders, approve rental requests, message buyers and sellers, and save favourites.
        </p>
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <button
            type="button"
            onClick={() => onRequireAuth('Sign in or create your marketplace account.')}
            className="px-6 min-h-[46px] rounded-xl bg-[#0F5C4D] hover:bg-[#0B4A3E] dark:bg-[#2BA088] text-white text-sm font-medium cursor-pointer"
          >
            Sign in / Register
          </button>
          <button
            type="button"
            onClick={onToggleDarkMode}
            className="inline-flex items-center justify-center gap-2 px-5 min-h-[46px] rounded-xl border border-zinc-300 dark:border-zinc-700 text-sm font-medium text-zinc-800 dark:text-zinc-200 cursor-pointer"
          >
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            {darkMode ? 'Light mode' : 'Dark mode'}
          </button>
        </div>
      </div>
    );
  }

  const unreadNotifs = notifications.filter((n) => !n.read).length;
  const unreadMsgs = conversations.filter((c) =>
    user.uid === c.buyerId ? c.unreadByBuyer : c.unreadBySeller
  ).length;

  const navItems: { id: ProfileSubView; label: string; icon: typeof Package; count?: number }[] = [
    { id: 'overview', label: 'Overview', icon: Package },
    { id: 'listings', label: 'My listings', icon: ShoppingBag, count: myListings.length },
    { id: 'orders', label: 'Orders', icon: Package, count: orders.length },
    { id: 'bookings', label: 'Rentals', icon: CalendarClock, count: bookings.length },
    { id: 'favorites', label: 'Saved', icon: Heart, count: favorites.length },
    { id: 'messages', label: 'Messages', icon: MessageSquare, count: unreadMsgs || undefined },
    { id: 'notifications', label: 'Alerts', icon: Bell, count: unreadNotifs || undefined },
    { id: 'settings', label: 'Settings', icon: Settings },
    ...(isAdmin ? [{ id: 'admin' as ProfileSubView, label: 'Moderation', icon: ShieldCheck }] : []),
  ];

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    if (!user.emailVerified) {
      onToast('Verify your email before updating profile settings.');
      return;
    }
    setSavingSettings(true);
    try {
      await updateUserProfile(user.uid, { displayName, bio, state: stateKey, city });
      await updateUserSecret(user.uid, {
        phone,
        address,
        preferredCurrency: currency,
        notificationsEnabled: notifEnabled,
      });
      await refreshUserDocs();
      onToast('Profile and contact preferences saved.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to save settings.');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleAvatarUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const url = await uploadImageToStorage(file, 'avatars', user.uid);
      await updateUserProfile(user.uid, { displayName, bio, state: stateKey, city, photoURL: url });
      await refreshUserDocs();
      onToast('Profile photo updated.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Avatar upload failed.');
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Header Summary */}
      <div className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-[#141619] border border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          {profile?.photoURL || user.photoURL ? (
            <img
              src={profile?.photoURL || user.photoURL || ''}
              alt={displayName}
              referrerPolicy="no-referrer"
              className="w-14 h-14 rounded-2xl object-cover border border-zinc-200 dark:border-zinc-700 shrink-0"
            />
          ) : (
            <div className="w-14 h-14 rounded-2xl bg-[#0F5C4D]/10 dark:bg-[#2BA088]/20 text-[#0F5C4D] dark:text-[#2BA088] flex items-center justify-center font-display text-xl font-bold shrink-0">
              {(displayName || user.email || 'V')[0].toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <h1 className="font-display text-xl font-bold text-zinc-900 dark:text-zinc-50 truncate">
              {profile?.displayName || user.displayName || 'Vessel Member'}
            </h1>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
              {user.email} · {formatStateLabel(profile?.state || 'Lagos')}
              {user.emailVerified ? ' · Email verified' : ' · Unverified'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleDarkMode}
            aria-label="Toggle theme"
            className="min-w-[42px] min-h-[42px] rounded-xl border border-zinc-200 dark:border-zinc-800 flex items-center justify-center text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 cursor-pointer"
          >
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={logout}
            className="inline-flex items-center gap-2 px-4 min-h-[42px] rounded-xl border border-zinc-200 dark:border-zinc-800 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign out
          </button>
        </div>
      </div>

      {/* Auth Profile Sync Warning */}
      {authError && (
        <div className="p-4 rounded-2xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-red-800 dark:text-red-300">{authError}</p>
          <button
            type="button"
            onClick={() => refreshUserDocs()}
            className="px-3.5 py-2 rounded-xl bg-red-700 text-white text-xs font-medium cursor-pointer"
          >
            Retry sync
          </button>
        </div>
      )}

      {/* Email Verification Prompt */}
      {!user.emailVerified && (
        <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-amber-900 dark:text-amber-200">
            Verify your email address to publish listings, place orders, and send messages.
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() =>
                runAction('resend-verify', resendVerification, 'Verification email sent.')
              }
              className="px-3.5 py-2 rounded-xl bg-amber-900 text-white text-xs font-medium cursor-pointer"
            >
              Resend link
            </button>
            <button
              type="button"
              onClick={() =>
                runAction('refresh-verify', refreshUserDocs, 'Account status refreshed.')
              }
              className="px-3.5 py-2 rounded-xl border border-amber-300 text-amber-900 dark:text-amber-200 text-xs font-medium cursor-pointer"
            >
              I verified
            </button>
          </div>
        </div>
      )}

      {/* Sub-view Back Strip */}
      {subView !== 'overview' && (
        <button
          type="button"
          onClick={() => onSubViewChange('overview')}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to account overview
        </button>
      )}

      {/* Sub-navigation Tabs */}
      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
        {navItems.map(({ id, label, icon: Icon, count }) => (
          <button
            key={id}
            type="button"
            onClick={() => onSubViewChange(id)}
            className={`inline-flex items-center gap-2 px-3.5 min-h-[42px] rounded-xl text-xs font-medium border whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              subView === id
                ? 'bg-[#0F5C4D] dark:bg-[#2BA088] text-white border-transparent'
                : 'bg-white dark:bg-[#141619] text-zinc-700 dark:text-zinc-300 border-zinc-200 dark:border-zinc-800 hover:border-zinc-400'
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            <span>{label}</span>
            {count !== undefined && count > 0 && (
              <span className="font-mono-num opacity-80">{count}</span>
            )}
          </button>
        ))}
      </div>

      {/* Sub-view Bodies */}
      {subView === 'overview' && (
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Active listings', value: myListings.filter((l) => l.status === 'active').length, target: 'listings' as ProfileSubView },
            { label: 'Purchase orders', value: orders.length, target: 'orders' as ProfileSubView },
            { label: 'Rental requests', value: bookings.length, target: 'bookings' as ProfileSubView },
            { label: 'Unread alerts', value: unreadNotifs, target: 'notifications' as ProfileSubView },
          ].map((stat) => (
            <button
              key={stat.label}
              type="button"
              onClick={() => onSubViewChange(stat.target)}
              className="text-left p-5 rounded-2xl bg-white dark:bg-[#141619] border border-zinc-200 dark:border-zinc-800 hover:border-[#0F5C4D]/50 transition-colors cursor-pointer"
            >
              <p className="text-xs text-zinc-500 dark:text-zinc-400">{stat.label}</p>
              <p className="mt-2 font-mono-num text-3xl font-semibold text-zinc-900 dark:text-zinc-50">
                {stat.value}
              </p>
            </button>
          ))}
        </div>
      )}

      {subView === 'listings' && (
        <div className="space-y-4">
          {myListings.length === 0 ? (
            <p className="p-8 text-center text-sm text-zinc-500 dark:text-zinc-400 bg-white dark:bg-[#141619] border border-zinc-200 dark:border-zinc-800 rounded-2xl">
              You have not published any live listings yet.
            </p>
          ) : (
            <div className="grid sm:grid-cols-2 gap-4">
              {myListings.map((item) => (
                <div
                  key={item.id}
                  className="p-4 rounded-2xl bg-white dark:bg-[#141619] border border-zinc-200 dark:border-zinc-800 flex flex-col gap-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        {item.listingType === 'rent' ? 'Rental' : 'Sale'} · {item.status}
                      </p>
                      <h3 className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                        {item.title}
                      </h3>
                      <p className="font-mono-num text-sm text-zinc-700 dark:text-zinc-300 mt-0.5">
                        {formatCurrency(item.price, item.currency)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 pt-2 border-t border-zinc-100 dark:border-zinc-800">
                    <button
                      type="button"
                      onClick={() => onEditListing(item)}
                      className="px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 text-xs font-medium text-zinc-800 dark:text-zinc-200 cursor-pointer"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      disabled={busyActionId === `pause-${item.id}`}
                      onClick={() =>
                        runAction(
                          `pause-${item.id}`,
                          async () => {
                            await updateListing(item.id, {
                              status: item.status === 'active' ? 'paused' : 'active',
                            });
                            await onRefreshData();
                          },
                          `Listing ${item.status === 'active' ? 'paused' : 'reactivated'}.`
                        )
                      }
                      className="px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 text-xs font-medium text-zinc-800 dark:text-zinc-200 cursor-pointer disabled:opacity-50"
                    >
                      {item.status === 'active' ? 'Pause' : 'Activate'}
                    </button>
                    {confirmDeleteId === item.id ? (
                      <div className="ml-auto flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2.5 py-1.5 rounded-lg text-xs text-zinc-500 cursor-pointer"
                        >
                          Keep
                        </button>
                        <button
                          type="button"
                          disabled={busyActionId === `del-${item.id}`}
                          onClick={() =>
                            runAction(
                              `del-${item.id}`,
                              async () => {
                                await deleteListing(item.id);
                                setConfirmDeleteId(null);
                                await onRefreshData();
                              },
                              'Listing deleted.'
                            )
                          }
                          className="px-2.5 py-1.5 rounded-lg bg-red-600 text-white text-xs font-medium cursor-pointer disabled:opacity-50"
                        >
                          Delete
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(item.id)}
                        className="ml-auto p-2 rounded-xl text-zinc-500 hover:text-red-600 cursor-pointer"
                        aria-label="Delete listing"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {subView === 'orders' && (
        <div className="space-y-3">
          {orders.length === 0 ? (
            <p className="p-8 text-center text-sm text-zinc-500 dark:text-zinc-400 bg-white dark:bg-[#141619] border border-zinc-200 dark:border-zinc-800 rounded-2xl">
              No purchase orders yet.
            </p>
          ) : (
            orders.map((ord) => {
              const isSeller = ord.sellerId === user.uid;
              return (
                <div
                  key={ord.id}
                  className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#141619] border border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      {isSeller ? `Sale to ${ord.buyerName}` : `Order from ${ord.sellerName}`} ·{' '}
                      <span className="capitalize font-medium text-zinc-800 dark:text-zinc-200">
                        {ord.status}
                      </span>{' '}
                      · Payment not configured
                    </p>
                    <h3 className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100 mt-0.5">
                      {ord.quantity}× {ord.listingTitle}
                    </h3>
                    <p className="font-mono-num text-xs text-zinc-600 dark:text-zinc-400 mt-0.5">
                      {formatCurrency(ord.totalAmount, ord.currency)} · {ord.deliveryCity}, {formatStateLabel(ord.deliveryState)}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {isSeller && ord.status === 'pending' && (
                      <>
                        <button
                          type="button"
                          disabled={busyActionId === `ord-${ord.id}`}
                          onClick={() =>
                            runAction(
                              `ord-${ord.id}`,
                              async () => {
                                await updateOrderStatus(ord, 'confirmed', user.uid);
                                await onRefreshData();
                              },
                              'Order confirmed.'
                            )
                          }
                          className="px-3.5 py-2 rounded-xl bg-[#0F5C4D] text-white text-xs font-medium cursor-pointer disabled:opacity-50"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          disabled={busyActionId === `ord-${ord.id}`}
                          onClick={() =>
                            runAction(
                              `ord-${ord.id}`,
                              async () => {
                                await updateOrderStatus(ord, 'cancelled', user.uid);
                                await onRefreshData();
                              },
                              'Order cancelled.'
                            )
                          }
                          className="px-3.5 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 text-xs font-medium cursor-pointer disabled:opacity-50"
                        >
                          Cancel
                        </button>
                      </>
                    )}
                    {isSeller && ord.status === 'confirmed' && (
                      <button
                        type="button"
                        disabled={busyActionId === `ord-${ord.id}`}
                        onClick={() =>
                          runAction(
                            `ord-${ord.id}`,
                            async () => {
                              await updateOrderStatus(ord, 'shipped', user.uid);
                              await onRefreshData();
                            },
                            'Order marked shipped.'
                          )
                        }
                        className="px-3.5 py-2 rounded-xl bg-[#0F5C4D] text-white text-xs font-medium cursor-pointer disabled:opacity-50"
                      >
                        Mark shipped
                      </button>
                    )}
                    {!isSeller && ord.status === 'shipped' && (
                      <button
                        type="button"
                        disabled={busyActionId === `ord-${ord.id}`}
                        onClick={() =>
                          runAction(
                            `ord-${ord.id}`,
                            async () => {
                              await updateOrderStatus(ord, 'completed', user.uid);
                              await onRefreshData();
                            },
                            'Order marked received.'
                          )
                        }
                        className="px-3.5 py-2 rounded-xl bg-[#0F5C4D] text-white text-xs font-medium cursor-pointer disabled:opacity-50"
                      >
                        Confirm received
                      </button>
                    )}
                    {!isSeller && ord.status === 'pending' && (
                      <button
                        type="button"
                        disabled={busyActionId === `ord-${ord.id}`}
                        onClick={() =>
                          runAction(
                            `ord-${ord.id}`,
                            async () => {
                              await updateOrderStatus(ord, 'cancelled', user.uid);
                              await onRefreshData();
                            },
                            'Order cancelled.'
                          )
                        }
                        className="px-3.5 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 text-xs font-medium cursor-pointer disabled:opacity-50"
                      >
                        Cancel order
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {subView === 'bookings' && (
        <div className="space-y-3">
          {bookings.length === 0 ? (
            <p className="p-8 text-center text-sm text-zinc-500 dark:text-zinc-400 bg-white dark:bg-[#141619] border border-zinc-200 dark:border-zinc-800 rounded-2xl">
              No rental booking requests yet.
            </p>
          ) : (
            bookings.map((bk) => {
              const isOwner = bk.ownerId === user.uid;
              return (
                <div
                  key={bk.id}
                  className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#141619] border border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-4"
                >
                  <div>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      {isOwner ? `Request from ${bk.renterName}` : `Host: ${bk.ownerName}`} ·{' '}
                      <span className="capitalize font-medium text-zinc-800 dark:text-zinc-200">
                        {bk.status}
                      </span>
                    </p>
                    <h3 className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100 mt-0.5">
                      {bk.listingTitle}
                    </h3>
                    <p className="font-mono-num text-xs text-zinc-600 dark:text-zinc-400 mt-0.5">
                      {bk.startDate} to {bk.endDate} · {formatCurrency(bk.totalEstimate, bk.currency)} est.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {isOwner && bk.status === 'pending' && (
                      <>
                        <button
                          type="button"
                          disabled={busyActionId === `bk-${bk.id}`}
                          onClick={() =>
                            runAction(
                              `bk-${bk.id}`,
                              async () => {
                                await updateBookingStatus(bk, 'approved', user.uid);
                                await onRefreshData();
                              },
                              'Rental booking approved.'
                            )
                          }
                          className="px-3.5 py-2 rounded-xl bg-[#0F5C4D] text-white text-xs font-medium cursor-pointer disabled:opacity-50"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          disabled={busyActionId === `bk-${bk.id}`}
                          onClick={() =>
                            runAction(
                              `bk-${bk.id}`,
                              async () => {
                                await updateBookingStatus(bk, 'rejected', user.uid);
                                await onRefreshData();
                              },
                              'Rental booking rejected.'
                            )
                          }
                          className="px-3.5 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 text-xs font-medium cursor-pointer disabled:opacity-50"
                        >
                          Reject
                        </button>
                      </>
                    )}
                    {isOwner && bk.status === 'approved' && (
                      <button
                        type="button"
                        disabled={busyActionId === `bk-${bk.id}`}
                        onClick={() =>
                          runAction(
                            `bk-${bk.id}`,
                            async () => {
                              await updateBookingStatus(bk, 'active', user.uid);
                              await onRefreshData();
                            },
                            'Rental marked active.'
                          )
                        }
                        className="px-3.5 py-2 rounded-xl bg-[#0F5C4D] text-white text-xs font-medium cursor-pointer disabled:opacity-50"
                      >
                        Start rental
                      </button>
                    )}
                    {isOwner && bk.status === 'active' && (
                      <button
                        type="button"
                        disabled={busyActionId === `bk-${bk.id}`}
                        onClick={() =>
                          runAction(
                            `bk-${bk.id}`,
                            async () => {
                              await updateBookingStatus(bk, 'completed', user.uid);
                              await onRefreshData();
                            },
                            'Rental marked returned.'
                          )
                        }
                        className="px-3.5 py-2 rounded-xl bg-[#0F5C4D] text-white text-xs font-medium cursor-pointer disabled:opacity-50"
                      >
                        Mark returned
                      </button>
                    )}
                    {!isOwner && bk.status === 'pending' && (
                      <button
                        type="button"
                        disabled={busyActionId === `bk-${bk.id}`}
                        onClick={() =>
                          runAction(
                            `bk-${bk.id}`,
                            async () => {
                              await updateBookingStatus(bk, 'cancelled', user.uid);
                              await onRefreshData();
                            },
                            'Rental request cancelled.'
                          )
                        }
                        className="px-3.5 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 text-xs font-medium cursor-pointer disabled:opacity-50"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {subView === 'favorites' && (
        <div>
          {favorites.length === 0 ? (
            <p className="p-8 text-center text-sm text-zinc-500 dark:text-zinc-400 bg-white dark:bg-[#141619] border border-zinc-200 dark:border-zinc-800 rounded-2xl">
              Tap the heart icon on any product to save it here.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {favorites.map((item) => (
                <ProductCard
                  key={item.id}
                  listing={item}
                  isFavorite={favoriteIds.has(item.id)}
                  onToggleFavorite={onToggleFavorite}
                  onOpen={onOpenListing}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {subView === 'messages' && (
        <MessagesView
          conversations={conversations}
          selectedConversationId={selectedConversationId}
          onSelectConversation={onSelectConversation}
        />
      )}

      {subView === 'notifications' && (
        <div className="bg-white dark:bg-[#141619] border border-zinc-200 dark:border-zinc-800 rounded-2xl divide-y divide-zinc-100 dark:divide-zinc-800">
          {notifications.length === 0 ? (
            <p className="p-8 text-center text-sm text-zinc-500 dark:text-zinc-400">
              No notifications yet.
            </p>
          ) : (
            notifications.map((ntf) => (
              <div
                key={ntf.id}
                className="p-4 flex items-start justify-between gap-4"
              >
                <div className="min-w-0">
                  <p className={`text-sm ${ntf.read ? 'font-normal text-zinc-700 dark:text-zinc-300' : 'font-semibold text-zinc-900 dark:text-zinc-100'}`}>
                    {ntf.title}
                  </p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">{ntf.body}</p>
                </div>
                {!ntf.read && (
                  <button
                    type="button"
                    disabled={busyActionId === `ntf-${ntf.id}`}
                    onClick={() =>
                      runAction(
                        `ntf-${ntf.id}`,
                        async () => {
                          await markNotificationRead(ntf.id);
                        },
                        'Marked as read.'
                      )
                    }
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium text-[#0F5C4D] dark:text-[#2BA088] hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer shrink-0 disabled:opacity-50"
                  >
                    <Check className="w-3.5 h-3.5" />
                    Read
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {subView === 'settings' && (
        <form
          onSubmit={handleSaveSettings}
          className="max-w-2xl bg-white dark:bg-[#141619] border border-zinc-200 dark:border-zinc-800 rounded-3xl p-6 space-y-5"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-zinc-900 dark:text-zinc-100">
              Account settings
            </h2>
            <label className="text-xs font-medium text-[#0F5C4D] dark:text-[#2BA088] cursor-pointer hover:underline">
              Change photo
              <input type="file" accept="image/*" onChange={handleAvatarUpload} className="sr-only" />
            </label>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                Display name (public)
              </label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                Preferred currency
              </label>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-sm"
              >
                {(Object.keys(CURRENCY_META) as CurrencyCode[]).map((c) => (
                  <option key={c} value={c}>
                    {CURRENCY_META[c].label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                State
              </label>
              <select
                value={stateKey}
                onChange={(e) => {
                  const st = e.target.value;
                  setStateKey(st);
                  setCity(getCitiesForState(st)[0] || st);
                }}
                className="w-full min-h-[44px] px-3 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-sm"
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
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-sm"
              >
                {getCitiesForState(stateKey).map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
              Store bio (public)
            </label>
            <textarea
              rows={2}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full p-3 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-sm"
            />
          </div>

          <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800 space-y-4">
            <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              Private contact details (visible only to you)
            </p>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                  Phone number
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+234 800 000 0000"
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                  Delivery / pickup address
                </label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-sm"
                />
              </div>
            </div>
            <label className="flex items-center gap-2.5 text-sm text-zinc-700 dark:text-zinc-300 cursor-pointer">
              <input
                type="checkbox"
                checked={notifEnabled}
                onChange={(e) => setNotifEnabled(e.target.checked)}
                className="w-4 h-4 accent-[#0F5C4D]"
              />
              Receive order, message, and rental notifications
            </label>
          </div>

          <div className="p-4 rounded-2xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-600 dark:text-zinc-400 space-y-1">
            <p className="font-semibold text-zinc-800 dark:text-zinc-200">
              Payment provider status
            </p>
            <p>
              Paystack: Not configured · Flutterwave: Not configured. {paymentInfo.notice}
            </p>
          </div>

          <button
            type="submit"
            disabled={savingSettings}
            className="px-6 min-h-[46px] rounded-xl bg-[#0F5C4D] hover:bg-[#0B4A3E] dark:bg-[#2BA088] text-white text-sm font-medium cursor-pointer disabled:opacity-60"
          >
            {savingSettings ? 'Saving...' : 'Save settings'}
          </button>
        </form>
      )}

      {subView === 'admin' && isAdmin && (
        <div className="space-y-6">
          <section className="bg-white dark:bg-[#141619] border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 space-y-3">
            <h2 className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100">
              Open reports & disputes ({reports.length})
            </h2>
            {reports.length === 0 ? (
              <p className="text-sm text-zinc-500">No reports submitted.</p>
            ) : (
              <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {reports.map((rpt) => (
                  <div key={rpt.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                        {rpt.reason}
                      </p>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        {rpt.targetType} · {rpt.targetId} · status: {rpt.status}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={busyActionId === `rpt-${rpt.id}`}
                        onClick={() =>
                          runAction(
                            `rpt-${rpt.id}`,
                            async () => {
                              await adminUpdateReportStatus(rpt.id, 'resolved');
                              setReports(await fetchReports(true));
                            },
                            'Report resolved.'
                          )
                        }
                        className="px-3 py-1.5 rounded-lg bg-[#0F5C4D] text-white text-xs cursor-pointer disabled:opacity-50"
                      >
                        Resolve
                      </button>
                      <button
                        type="button"
                        disabled={busyActionId === `rpt-${rpt.id}`}
                        onClick={() =>
                          runAction(
                            `rpt-${rpt.id}`,
                            async () => {
                              await adminUpdateReportStatus(rpt.id, 'dismissed');
                              setReports(await fetchReports(true));
                            },
                            'Report dismissed.'
                          )
                        }
                        className="px-3 py-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 text-xs cursor-pointer disabled:opacity-50"
                      >
                        Dismiss
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="bg-white dark:bg-[#141619] border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 space-y-3">
            <h2 className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100">
              Live listing moderation ({allLiveListings.length})
            </h2>
            <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {allLiveListings.map((lst) => (
                <div key={lst.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate">
                      {lst.title}
                    </p>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      {lst.sellerName} · {lst.status} {lst.featured ? '· Featured' : ''}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={busyActionId === `adm-lst-${lst.id}`}
                      onClick={() =>
                        runAction(
                          `adm-lst-${lst.id}`,
                          async () => {
                            await adminModerateListing(lst.id, { featured: !lst.featured });
                            await onRefreshData();
                          },
                          lst.featured ? 'Listing unfeatured.' : 'Listing featured.'
                        )
                      }
                      className="px-3 py-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 text-xs cursor-pointer disabled:opacity-50"
                    >
                      {lst.featured ? 'Unfeature' : 'Feature'}
                    </button>
                    <button
                      type="button"
                      disabled={busyActionId === `adm-lst-${lst.id}`}
                      onClick={() =>
                        runAction(
                          `adm-lst-${lst.id}`,
                          async () => {
                            await adminModerateListing(lst.id, {
                              status: lst.status === 'removed' ? 'active' : 'removed',
                            });
                            await onRefreshData();
                          },
                          lst.status === 'removed' ? 'Listing restored.' : 'Listing removed.'
                        )
                      }
                      className="px-3 py-1.5 rounded-lg border border-red-300 text-red-600 text-xs cursor-pointer disabled:opacity-50"
                    >
                      {lst.status === 'removed' ? 'Restore' : 'Remove'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="bg-white dark:bg-[#141619] border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 space-y-3">
            <h2 className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100">
              Registered users ({usersList.length})
            </h2>
            <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {usersList.map((u) => (
                <div key={u.uid} className="py-3 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                      {u.displayName}
                    </p>
                    <p className="text-xs text-zinc-500">
                      {formatStateLabel(u.state)} · {u.verified ? 'Verified' : 'Standard'} · {u.isSuspended ? 'Suspended' : 'Active'}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={busyActionId === `adm-u-${u.uid}`}
                      onClick={() =>
                        runAction(
                          `adm-u-${u.uid}`,
                          async () => {
                            await adminUpdateUserStatus(u.uid, { verified: !u.verified });
                            setUsersList(await fetchAllPublicUsers());
                          },
                          u.verified ? 'User unverified.' : 'User verified.'
                        )
                      }
                      className="px-3 py-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 text-xs cursor-pointer disabled:opacity-50"
                    >
                      {u.verified ? 'Unverify' : 'Verify'}
                    </button>
                    <button
                      type="button"
                      disabled={busyActionId === `adm-u-${u.uid}`}
                      onClick={() =>
                        runAction(
                          `adm-u-${u.uid}`,
                          async () => {
                            await adminUpdateUserStatus(u.uid, { isSuspended: !u.isSuspended });
                            setUsersList(await fetchAllPublicUsers());
                          },
                          u.isSuspended ? 'User unsuspended.' : 'User suspended.'
                        )
                      }
                      className="px-3 py-1.5 rounded-lg border border-red-300 text-red-600 text-xs cursor-pointer disabled:opacity-50"
                    >
                      {u.isSuspended ? 'Unsuspend' : 'Suspend'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

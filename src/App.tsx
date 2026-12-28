import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  CalendarClock,
  Compass,
  Home,
  Moon,
  PlusSquare,
  Sun,
  User,
} from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthProvider, useAuth } from './context/AuthContext';
import { HomeView } from './components/HomeView';
import { ExploreView, type ExploreSortOption } from './components/ExploreView';
import { RentalsView } from './components/RentalsView';
import { SellView } from './components/SellView';
import { ProfileDashboardView } from './components/ProfileDashboardView';
import { ProductDetailModal } from './components/ProductDetailModal';
import { LocationSelectorModal } from './components/LocationSelectorModal';
import { AuthModal } from './components/AuthModal';
import { ReportModal } from './components/ReportModal';
import { DEMO_LISTINGS } from './data/demoListings';
import {
  fetchActiveListings,
  fetchMyListings,
  fetchUserBookings,
  fetchUserFavorites,
  fetchUserOrders,
  getOrCreateConversation,
  subscribeConversations,
  subscribeNotifications,
  toggleFavorite,
} from './services/marketplaceService';
import type {
  AppNotification,
  AppTab,
  CategoryId,
  Conversation,
  Listing,
  ListingType,
  Order,
  ProfileSubView,
  RentalBooking,
} from './types/marketplace';

interface NavSnapshot {
  tab: AppTab;
  profileSubView: ProfileSubView;
  selectedConversationId: string | null;
  openListingId: string | null;
}

function snapshotsEqual(a: NavSnapshot, b: NavSnapshot): boolean {
  return (
    a.tab === b.tab &&
    a.profileSubView === b.profileSubView &&
    a.selectedConversationId === b.selectedConversationId &&
    a.openListingId === b.openListingId
  );
}

const ROOT_SNAPSHOT: NavSnapshot = {
  tab: 'home',
  profileSubView: 'overview',
  selectedConversationId: null,
  openListingId: null,
};

function MarketplaceApp() {
  const { user, profile, authReady, authError } = useAuth();

  const [activeTab, setActiveTab] = useState<AppTab>('home');
  const [profileSubView, setProfileSubView] = useState<ProfileSubView>('overview');
  const [navStack, setNavStack] = useState<NavSnapshot[]>([ROOT_SNAPSHOT]);
  const navStackRef = useRef<NavSnapshot[]>([ROOT_SNAPSHOT]);
  navStackRef.current = navStack;

  const [darkMode, setDarkMode] = useState(() => {
    try {
      return localStorage.getItem('vessel-theme') === 'dark';
    } catch {
      return false;
    }
  });

  // Lifted Explore & Search filters so state persists cleanly across navigations & back presses
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<CategoryId | 'all'>('all');
  const [selectedState, setSelectedState] = useState('');
  const [selectedCity, setSelectedCity] = useState('');
  const [exploreTypeFilter, setExploreTypeFilter] = useState<'all' | ListingType>('all');
  const [exploreSortBy, setExploreSortBy] = useState<ExploreSortOption>('newest');
  const [exploreMinPrice, setExploreMinPrice] = useState('');
  const [exploreMaxPrice, setExploreMaxPrice] = useState('');
  const [showDemo, setShowDemo] = useState(true);
  const [locationModalOpen, setLocationModalOpen] = useState(false);

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authReason, setAuthReason] = useState<string | undefined>(undefined);

  const [liveListings, setLiveListings] = useState<Listing[]>([]);
  const [myListings, setMyListings] = useState<Listing[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [bookings, setBookings] = useState<RentalBooking[]>([]);
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(new Set());
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selectedConversationId, setSelectedConversationId] = useState<string | null>(null);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);

  const [openListingId, setOpenListingId] = useState<string | null>(null);
  const [sellDefaultType, setSellDefaultType] = useState<ListingType>('sale');
  const [editingListing, setEditingListing] = useState<Listing | null>(null);
  const [reportTarget, setReportTarget] = useState<Listing | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const allListings = useMemo(() => {
    return showDemo ? [...liveListings, ...DEMO_LISTINGS] : liveListings;
  }, [liveListings, showDemo]);

  const openListing = useMemo(() => {
    if (!openListingId) return null;
    return (
      allListings.find((l) => l.id === openListingId) ??
      myListings.find((l) => l.id === openListingId) ??
      DEMO_LISTINGS.find((l) => l.id === openListingId) ??
      null
    );
  }, [openListingId, allListings, myListings]);

  const applySnapshot = useCallback((snap: NavSnapshot) => {
    setActiveTab(snap.tab);
    setProfileSubView(snap.profileSubView);
    setSelectedConversationId(snap.selectedConversationId);
    setOpenListingId(snap.openListingId);
  }, []);

  // Push a route onto the navigation stack and sync browser/Android History API
  const navigateTo = useCallback(
    (patch: Partial<NavSnapshot>, options?: { replace?: boolean }) => {
      const stack = navStackRef.current;
      const current = stack[stack.length - 1] ?? ROOT_SNAPSHOT;
      const next: NavSnapshot = { ...current, ...patch };
      if (snapshotsEqual(current, next)) return;

      let updated: NavSnapshot[];
      if (options?.replace) {
        updated = [...stack.slice(0, -1), next];
        try {
          window.history.replaceState({ vesselIdx: updated.length - 1, snap: next }, '');
        } catch {
          // ignore history errors inside restricted iframes
        }
      } else {
        updated = [...stack, next].slice(-30);
        try {
          window.history.pushState({ vesselIdx: updated.length - 1, snap: next }, '');
        } catch {
          // ignore history errors inside restricted iframes
        }
      }
      setNavStack(updated);
      navStackRef.current = updated;
      applySnapshot(next);

      // Scroll main viewport to top only when changing top-level screen (not closing/opening modal)
      if (current.tab !== next.tab && !next.openListingId) {
        window.scrollTo({ top: 0, behavior: 'auto' });
      }
    },
    [applySnapshot]
  );

  // Pop back to the real previous screen (or close active overlay first)
  const goBack = useCallback(() => {
    if (reportTarget) {
      setReportTarget(null);
      return;
    }
    if (authModalOpen) {
      setAuthModalOpen(false);
      return;
    }
    if (locationModalOpen) {
      setLocationModalOpen(false);
      return;
    }

    const stack = navStackRef.current;
    if (stack.length > 1) {
      const updated = stack.slice(0, -1);
      const prev = updated[updated.length - 1];
      setNavStack(updated);
      navStackRef.current = updated;
      applySnapshot(prev);
      if (prev.tab !== 'sell') {
        setEditingListing(null);
      }
      return;
    }

    // Fallback: return to Home if somehow on a non-home root
    if (activeTab !== 'home' || openListingId) {
      setEditingListing(null);
      setNavStack([ROOT_SNAPSHOT]);
      navStackRef.current = [ROOT_SNAPSHOT];
      applySnapshot(ROOT_SNAPSHOT);
    }
  }, [reportTarget, authModalOpen, locationModalOpen, activeTab, openListingId, applySnapshot]);

  // Seed initial History entry and listen to Android/browser back button & swipe gesture
  useEffect(() => {
    try {
      window.history.replaceState({ vesselIdx: 0, snap: ROOT_SNAPSHOT }, '');
    } catch {
      // ignore
    }

    const onPopState = (event: PopStateEvent) => {
      if (reportTarget) {
        setReportTarget(null);
        return;
      }
      if (authModalOpen) {
        setAuthModalOpen(false);
        return;
      }
      if (locationModalOpen) {
        setLocationModalOpen(false);
        return;
      }

      const stateSnap = event.state?.snap as NavSnapshot | undefined;
      const stack = navStackRef.current;
      if (stack.length > 1) {
        const updated = stack.slice(0, -1);
        const target = stateSnap ?? updated[updated.length - 1];
        setNavStack(updated);
        navStackRef.current = updated;
        applySnapshot(target);
        if (target.tab !== 'sell') {
          setEditingListing(null);
        }
      } else if (stateSnap) {
        setNavStack([stateSnap]);
        navStackRef.current = [stateSnap];
        applySnapshot(stateSnap);
      }
    };

    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [applySnapshot, reportTarget, authModalOpen, locationModalOpen]);

  // Also close modals/back on Escape key on desktop
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (reportTarget || authModalOpen || locationModalOpen || openListingId) {
          goBack();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [reportTarget, authModalOpen, locationModalOpen, openListingId, goBack]);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('vessel-theme', darkMode ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
  }, [darkMode]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3200);
  }, []);

  useEffect(() => {
    if (authError) {
      showToast(authError);
    }
  }, [authError, showToast]);

  const requireAuth = useCallback((reason: string) => {
    setAuthReason(reason);
    setAuthModalOpen(true);
  }, []);

  const loadMarketplace = useCallback(async () => {
    try {
      const items = await fetchActiveListings();
      setLiveListings(items);
    } catch (err) {
      console.error('Could not fetch live listings:', err);
    }
  }, []);

  const loadUserData = useCallback(async (uid: string) => {
    try {
      const [mine, favs, ords, bks] = await Promise.all([
        fetchMyListings(uid),
        fetchUserFavorites(uid),
        fetchUserOrders(uid),
        fetchUserBookings(uid),
      ]);
      setMyListings(mine);
      setFavoriteIds(new Set(favs));
      setOrders(ords);
      setBookings(bks);
    } catch (err) {
      console.error('Could not load user marketplace records:', err);
    }
  }, []);

  useEffect(() => {
    loadMarketplace();
  }, [loadMarketplace]);

  useEffect(() => {
    if (!authReady || !user?.uid) {
      setMyListings([]);
      setOrders([]);
      setBookings([]);
      setFavoriteIds(new Set());
      setConversations([]);
      setNotifications([]);
      return;
    }
    loadUserData(user.uid);
    const unsubConv = subscribeConversations(user.uid, setConversations);
    const unsubNotif = subscribeNotifications(user.uid, setNotifications);
    return () => {
      unsubConv();
      unsubNotif();
    };
  }, [authReady, user?.uid, loadUserData]);

  const favoriteListings = useMemo(() => {
    return allListings.filter((l) => favoriteIds.has(l.id));
  }, [allListings, favoriteIds]);

  const handleToggleFavorite = useCallback(
    async (listing: Listing) => {
      if (!user) {
        requireAuth('Sign in to save items to your favourites.');
        return;
      }
      if (!user.emailVerified) {
        showToast('Verify your email to save favourites.');
        return;
      }
      const currently = favoriteIds.has(listing.id);
      setFavoriteIds((prev) => {
        const next = new Set(prev);
        if (currently) next.delete(listing.id);
        else next.add(listing.id);
        return next;
      });
      try {
        await toggleFavorite(user.uid, listing.id, currently);
        showToast(currently ? 'Removed from favourites.' : 'Saved to favourites.');
      } catch (err) {
        // Roll back optimistic toggle if Firestore write fails
        setFavoriteIds((prev) => {
          const rollback = new Set(prev);
          if (currently) rollback.add(listing.id);
          else rollback.delete(listing.id);
          return rollback;
        });
        showToast('Could not update favourites.');
        console.error(err);
      }
    },
    [user, favoriteIds, requireAuth, showToast]
  );

  const handleMessageSeller = useCallback(
    async (listing: Listing) => {
      if (!user) {
        requireAuth('Sign in to message sellers directly.');
        return;
      }
      if (!user.emailVerified) {
        showToast('Verify your email to start a conversation.');
        return;
      }
      try {
        const convId = await getOrCreateConversation({
          buyerId: user.uid,
          buyerName: profile?.displayName || user.displayName || 'Buyer',
          sellerId: listing.ownerId,
          sellerName: listing.sellerName,
          listingId: listing.id,
          listingTitle: listing.title,
          listingImage: listing.images[0] ?? '',
        });
        navigateTo({
          openListingId: null,
          tab: 'profile',
          profileSubView: 'messages',
          selectedConversationId: convId,
        });
      } catch (err) {
        showToast('Could not open conversation.');
        console.error(err);
      }
    },
    [user, profile, requireAuth, showToast, navigateTo]
  );

  const handleRefreshAll = useCallback(async () => {
    await loadMarketplace();
    if (user?.uid) {
      await loadUserData(user.uid);
    }
  }, [loadMarketplace, loadUserData, user?.uid]);

  const unreadCount = useMemo(() => {
    if (!user) return 0;
    const notifCount = notifications.filter((n) => !n.read).length;
    const msgCount = conversations.filter((c) =>
      user.uid === c.buyerId ? c.unreadByBuyer : c.unreadBySeller
    ).length;
    return notifCount + msgCount;
  }, [user, notifications, conversations]);

  const canGoBackInHeader = navStack.length > 1 || activeTab !== 'home';

  const mobileTabs: { id: AppTab; label: string; icon: typeof Home }[] = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'explore', label: 'Explore', icon: Compass },
    { id: 'sell', label: 'Sell', icon: PlusSquare },
    { id: 'rentals', label: 'Rentals', icon: CalendarClock },
    { id: 'profile', label: 'Profile', icon: User },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F7F5] dark:bg-[#0C0D0F] text-[#111315] dark:text-[#F2F3F5]">
      {/* Sticky Top Bar (with Back arrow when returning to a previous screen is available) */}
      <header className="sticky top-0 z-30 h-14 md:h-16 bg-[#F7F7F5]/90 dark:bg-[#0C0D0F]/90 backdrop-blur-md border-b border-zinc-200/80 dark:border-zinc-800/80">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4 md:gap-8">
          {/* Zone 1: Back button (when navigated) + Brand Wordmark */}
          <div className="flex items-center gap-1.5 shrink-0">
            {canGoBackInHeader && (
              <button
                type="button"
                onClick={goBack}
                aria-label="Go back to previous screen"
                className="min-w-[40px] min-h-[40px] -ml-1.5 flex items-center justify-center rounded-xl text-zinc-700 dark:text-zinc-200 hover:bg-zinc-200/60 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => navigateTo({ tab: 'home', openListingId: null })}
              className="font-display text-xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Vessel
            </button>
          </div>

          {/* Zone 2: Desktop single-line nav links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
            {(['home', 'explore', 'rentals', 'profile'] as const).map((tab) => {
              const label =
                tab === 'profile'
                  ? user
                    ? unreadCount > 0
                      ? `Account (${unreadCount})`
                      : 'Account'
                    : 'Account'
                  : tab.charAt(0).toUpperCase() + tab.slice(1);
              const active = activeTab === tab;
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() =>
                    navigateTo({
                      tab,
                      openListingId: null,
                      ...(tab === 'profile' ? { profileSubView: 'overview' as ProfileSubView, selectedConversationId: null } : {}),
                    })
                  }
                  className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer py-1 ${
                    active
                      ? 'text-[#0F5C4D] dark:text-[#2BA088] font-semibold'
                      : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Primary action (+ compact mobile theme trigger) */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              aria-label="Toggle light and dark theme"
              className="md:hidden min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-zinc-700 dark:text-zinc-300 cursor-pointer"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => {
                setEditingListing(null);
                setSellDefaultType('sale');
                navigateTo({ tab: 'sell', openListingId: null });
              }}
              className="px-4 min-h-[40px] rounded-xl bg-[#0F5C4D] hover:bg-[#0B4A3E] dark:bg-[#2BA088] dark:hover:bg-[#238974] text-white text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              Sell item
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 pt-6 pb-24 md:pb-12">
        {activeTab === 'home' && (
          <HomeView
            listings={allListings}
            liveCount={liveListings.length}
            selectedState={selectedState}
            selectedCity={selectedCity}
            favoriteIds={favoriteIds}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            onSearchSubmit={() => navigateTo({ tab: 'explore' })}
            onOpenLocation={() => setLocationModalOpen(true)}
            onOpenCategory={(cat) => {
              setSelectedCategory(cat);
              navigateTo({ tab: 'explore' });
            }}
            onNavigateTab={(tab) => {
              if (tab === 'sell') {
                setEditingListing(null);
                setSellDefaultType('sale');
              }
              navigateTo({ tab });
            }}
            onToggleFavorite={handleToggleFavorite}
            onOpenListing={(item) => navigateTo({ openListingId: item.id })}
          />
        )}

        {activeTab === 'explore' && (
          <ExploreView
            listings={allListings}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            selectedCategory={selectedCategory}
            onCategoryChange={setSelectedCategory}
            selectedState={selectedState}
            selectedCity={selectedCity}
            onClearLocation={() => {
              setSelectedState('');
              setSelectedCity('');
            }}
            onOpenLocation={() => setLocationModalOpen(true)}
            favoriteIds={favoriteIds}
            onToggleFavorite={handleToggleFavorite}
            onOpenListing={(item) => navigateTo({ openListingId: item.id })}
            showDemo={showDemo}
            onToggleDemo={() => setShowDemo((s) => !s)}
            typeFilter={exploreTypeFilter}
            onTypeFilterChange={setExploreTypeFilter}
            sortBy={exploreSortBy}
            onSortByChange={setExploreSortBy}
            minPrice={exploreMinPrice}
            onMinPriceChange={setExploreMinPrice}
            maxPrice={exploreMaxPrice}
            onMaxPriceChange={setExploreMaxPrice}
          />
        )}

        {activeTab === 'rentals' && (
          <RentalsView
            listings={allListings}
            favoriteIds={favoriteIds}
            onToggleFavorite={handleToggleFavorite}
            onOpenListing={(item) => navigateTo({ openListingId: item.id })}
            onListForRent={() => {
              setEditingListing(null);
              setSellDefaultType('rent');
              navigateTo({ tab: 'sell' });
            }}
          />
        )}

        {activeTab === 'sell' && (
          <SellView
            key={editingListing?.id ?? `new-${sellDefaultType}`}
            defaultType={sellDefaultType}
            editingListing={editingListing}
            onBack={goBack}
            onRequireAuth={requireAuth}
            onPublished={async () => {
              setEditingListing(null);
              await handleRefreshAll();
              navigateTo(
                { tab: 'profile', profileSubView: 'listings', openListingId: null },
                { replace: true }
              );
              showToast('Listing published successfully.');
            }}
          />
        )}

        {activeTab === 'profile' && (
          <ProfileDashboardView
            subView={profileSubView}
            onSubViewChange={(view) =>
              navigateTo({
                tab: 'profile',
                profileSubView: view,
                ...(view !== 'messages' ? { selectedConversationId: null } : {}),
              })
            }
            myListings={myListings}
            allLiveListings={liveListings}
            orders={orders}
            bookings={bookings}
            favorites={favoriteListings}
            favoriteIds={favoriteIds}
            conversations={conversations}
            selectedConversationId={selectedConversationId}
            onSelectConversation={(convId) =>
              navigateTo({
                tab: 'profile',
                profileSubView: 'messages',
                selectedConversationId: convId,
              })
            }
            notifications={notifications}
            darkMode={darkMode}
            onToggleDarkMode={() => setDarkMode((d) => !d)}
            onRequireAuth={requireAuth}
            onEditListing={(item) => {
              setEditingListing(item);
              setSellDefaultType(item.listingType);
              navigateTo({ tab: 'sell', openListingId: null });
            }}
            onToggleFavorite={handleToggleFavorite}
            onOpenListing={(item) => navigateTo({ openListingId: item.id })}
            onRefreshData={handleRefreshAll}
            onToast={showToast}
          />
        )}
      </main>

      {/* Quiet Desktop Footer */}
      <footer className="hidden md:block border-t border-zinc-200/80 dark:border-zinc-800/80 py-8 px-6">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4 text-xs text-zinc-500 dark:text-zinc-400">
          <span>Vessel Marketplace · Nigeria (NGN ₦)</span>
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              className="hover:text-zinc-900 dark:hover:text-zinc-100 cursor-pointer"
            >
              {darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
            </button>
            <span>Payments disabled in demo preview (Paystack / Flutterwave ready)</span>
          </div>
        </div>
      </footer>

      {/* Mobile Bottom Navigation Bar (5 tabs, compact 60px height) */}
      <nav
        aria-label="Primary navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-[#101215]/95 backdrop-blur-md border-t border-zinc-200 dark:border-zinc-800 pb-safe"
      >
        <div className="grid grid-cols-5 h-[60px] items-center">
          {mobileTabs.map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  if (id === 'sell') {
                    setEditingListing(null);
                    setSellDefaultType('sale');
                  }
                  navigateTo({
                    tab: id,
                    openListingId: null,
                    ...(id === 'profile' && activeTab !== 'profile'
                      ? { profileSubView: 'overview' as ProfileSubView }
                      : {}),
                  });
                }}
                className={`flex flex-col items-center justify-center min-h-[48px] transition-colors cursor-pointer ${
                  active
                    ? 'text-[#0F5C4D] dark:text-[#2BA088]'
                    : 'text-zinc-500 dark:text-zinc-400'
                }`}
              >
                <Icon className="w-[21px] h-[21px]" strokeWidth={active ? 2.2 : 1.7} />
                <span className="text-[10px] font-medium mt-1 tracking-tight">{label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Modals & Sheets */}
      <ProductDetailModal
        listing={openListing}
        isFavorite={openListing ? favoriteIds.has(openListing.id) : false}
        onClose={goBack}
        onToggleFavorite={handleToggleFavorite}
        onMessageSeller={handleMessageSeller}
        onReportListing={(lst) => {
          setReportTarget(lst);
        }}
        onRequireAuth={requireAuth}
        onOrderCreated={async () => {
          await handleRefreshAll();
          showToast('Order request submitted.');
        }}
        onBookingCreated={async () => {
          await handleRefreshAll();
          showToast('Rental booking request sent.');
        }}
        onCreateOwnListing={() => {
          setEditingListing(null);
          navigateTo({ tab: 'sell', openListingId: null });
        }}
      />

      <LocationSelectorModal
        open={locationModalOpen}
        selectedState={selectedState}
        selectedCity={selectedCity}
        onSelect={(st, ct) => {
          setSelectedState(st);
          setSelectedCity(ct);
        }}
        onClose={() => setLocationModalOpen(false)}
      />

      <AuthModal
        open={authModalOpen}
        reason={authReason}
        onClose={() => setAuthModalOpen(false)}
      />

      {reportTarget && (
        <ReportModal
          open={Boolean(reportTarget)}
          targetType="listing"
          targetId={reportTarget.id}
          targetLabel={reportTarget.title}
          onClose={() => setReportTarget(null)}
          onRequireAuth={() => requireAuth('Sign in to report a listing.')}
          onSubmitted={() => showToast('Report submitted for review.')}
        />
      )}

      {toast && (
        <div
          role="status"
          className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-medium shadow-lg whitespace-nowrap max-w-[92vw] truncate"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <MarketplaceApp />
      </AuthProvider>
    </ErrorBoundary>
  );
}

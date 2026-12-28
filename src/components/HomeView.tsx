import { ArrowRight, MapPin, Search } from 'lucide-react';
import type { CategoryId, Listing } from '../types/marketplace';
import { CATEGORIES, formatStateLabel } from '../data/nigeria';
import { HERO_BANNER_IMAGE } from '../data/demoListings';
import { ProductCard } from './ProductCard';

interface HomeViewProps {
  listings: Listing[];
  liveCount: number;
  selectedState: string;
  selectedCity: string;
  favoriteIds: Set<string>;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onSearchSubmit: () => void;
  onOpenLocation: () => void;
  onOpenCategory: (category: CategoryId) => void;
  onNavigateTab: (tab: 'explore' | 'sell' | 'rentals') => void;
  onToggleFavorite: (listing: Listing) => void;
  onOpenListing: (listing: Listing) => void;
}

export function HomeView({
  listings,
  liveCount,
  selectedState,
  selectedCity,
  favoriteIds,
  searchQuery,
  onSearchChange,
  onSearchSubmit,
  onOpenLocation,
  onOpenCategory,
  onNavigateTab,
  onToggleFavorite,
  onOpenListing,
}: HomeViewProps) {
  const featured = listings.filter((l) => l.featured).slice(0, 4);
  const rentals = listings.filter((l) => l.listingType === 'rent').slice(0, 4);
  const offers = listings.filter((l) => l.originalPrice && l.originalPrice > l.price).slice(0, 3);
  const locationLabel = selectedState
    ? selectedCity
      ? `${selectedCity}, ${formatStateLabel(selectedState)}`
      : formatStateLabel(selectedState)
    : 'All Nigeria';

  return (
    <div className="space-y-12 pb-10">
      {/* Small development workflow test notice */}
      <div className="rounded-xl border border-[#0F5C4D]/20 bg-[#0F5C4D]/5 dark:border-[#2BA088]/25 dark:bg-[#2BA088]/10 px-4 py-3 text-sm text-[#0F5C4D] dark:text-[#7AD9C2]">
        Vessel is evolving — this update was made through the GitHub development workflow.
      </div>
      {/* Search + Location Row */}
      <section className="flex flex-col sm:flex-row gap-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSearchSubmit();
          }}
          className="flex-1 flex items-center gap-2.5 bg-white dark:bg-[#141619] border border-zinc-200 dark:border-zinc-800 rounded-2xl px-4 min-h-[48px] focus-within:ring-2 focus-within:ring-[#0F5C4D]/25 dark:focus-within:ring-[#2BA088]/30 transition-shadow"
        >
          <Search className="w-4 h-4 text-zinc-400 shrink-0" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search glass bottles, HDPE drums, cameras, chairs..."
            className="flex-1 bg-transparent text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none min-w-0"
          />
          <button
            type="submit"
            className="text-xs font-medium text-[#0F5C4D] dark:text-[#2BA088] hover:underline whitespace-nowrap shrink-0 cursor-pointer px-1"
          >
            Search
          </button>
        </form>

        <button
          type="button"
          onClick={onOpenLocation}
          className="inline-flex items-center justify-center sm:justify-start gap-2 px-4 min-h-[48px] rounded-2xl bg-white dark:bg-[#141619] border border-zinc-200 dark:border-zinc-800 text-sm font-medium text-zinc-800 dark:text-zinc-200 hover:border-zinc-300 dark:hover:border-zinc-700 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
        >
          <MapPin className="w-4 h-4 text-[#0F5C4D] dark:text-[#2BA088] shrink-0" />
          <span className="truncate max-w-[180px]">{locationLabel}</span>
        </button>
      </section>

      {/* Editorial Hero Showcase */}
      <section className="relative overflow-hidden rounded-3xl bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
        <div className="grid lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-5 p-7 sm:p-10 lg:p-12 flex flex-col justify-center bg-white dark:bg-[#141619]">
            <p className="text-xs font-medium text-[#0F5C4D] dark:text-[#2BA088]">
              Bottles, containers & beyond
            </p>
            <h1 className="mt-3 font-display text-3xl sm:text-4xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50 leading-[1.12] [text-wrap:balance]">
              Buy, sell & rent goods built for Nigeria.
            </h1>
            <p className="mt-4 text-[15px] text-zinc-600 dark:text-zinc-400 leading-relaxed max-w-[42ch]">
              Source glass bottles, food-grade containers, production gear, furniture, and event equipment from independent sellers in Naira (₦).
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigateTab('explore')}
                className="inline-flex items-center gap-2 px-5 min-h-[46px] rounded-xl bg-[#0F5C4D] hover:bg-[#0B4A3E] dark:bg-[#2BA088] dark:hover:bg-[#238974] text-white text-sm font-medium transition-colors cursor-pointer whitespace-nowrap"
              >
                Explore marketplace
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab('sell')}
                className="inline-flex items-center gap-2 px-5 min-h-[46px] rounded-xl border border-zinc-300 dark:border-zinc-700 text-sm font-medium text-zinc-800 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800/70 transition-colors cursor-pointer whitespace-nowrap"
              >
                List an item
              </button>
            </div>
            <p className="mt-6 text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
              {liveCount > 0
                ? `${liveCount} live listing${liveCount === 1 ? '' : 's'} · sample demonstration items clearly labeled`
                : 'Showing sample demonstration catalog · sign in to publish live listings'}
            </p>
          </div>
          <div className="lg:col-span-7 relative min-h-[240px] sm:min-h-[320px] lg:min-h-[420px]">
            <img
              src={HERO_BANNER_IMAGE}
              alt="Curated matte amber glass bottles, borosilicate jars, and brushed aluminum containers"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      </section>

      {/* Categories Horizontal Strip */}
      <section>
        <div className="flex items-end justify-between gap-4 mb-5">
          <div>
            <h2 className="font-display text-xl font-semibold text-zinc-900 dark:text-zinc-100">
              Shop by category
            </h2>
            <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
              Starting with bottles and industrial packaging across Nigeria
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('explore')}
            className="text-sm font-medium text-[#0F5C4D] dark:text-[#2BA088] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            View all
          </button>
        </div>

        <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1 -mx-4 px-4 sm:mx-0 sm:px-0 sm:grid sm:grid-cols-4 lg:grid-cols-8">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => onOpenCategory(cat.id)}
              className="shrink-0 w-[136px] sm:w-auto text-left p-4 rounded-2xl bg-white dark:bg-[#141619] border border-zinc-200/85 dark:border-zinc-800 hover:border-[#0F5C4D]/50 dark:hover:border-[#2BA088]/50 transition-colors cursor-pointer"
            >
              <p className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                {cat.shortLabel}
              </p>
              <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400 line-clamp-2 leading-snug">
                {cat.description}
              </p>
            </button>
          ))}
        </div>
      </section>

      {/* Featured & Recently Listed */}
      <section>
        <div className="flex items-end justify-between gap-4 mb-5">
          <div>
            <h2 className="font-display text-xl font-semibold text-zinc-900 dark:text-zinc-100">
              Featured & recent
            </h2>
            <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
              Curated packaging, equipment, and everyday goods
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('explore')}
            className="inline-flex items-center gap-1 text-sm font-medium text-[#0F5C4D] dark:text-[#2BA088] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            Browse all
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {(featured.length > 0 ? featured : listings.slice(0, 4)).map((item) => (
            <ProductCard
              key={item.id}
              listing={item}
              isFavorite={favoriteIds.has(item.id)}
              onToggleFavorite={onToggleFavorite}
              onOpen={onOpenListing}
            />
          ))}
        </div>
      </section>

      {/* Popular Rentals */}
      <section>
        <div className="flex items-end justify-between gap-4 mb-5">
          <div>
            <h2 className="font-display text-xl font-semibold text-zinc-900 dark:text-zinc-100">
              Popular rentals
            </h2>
            <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
              Book production kits, event seating, and crate pools by day or week
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('rentals')}
            className="inline-flex items-center gap-1 text-sm font-medium text-[#0F5C4D] dark:text-[#2BA088] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            All rentals
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {rentals.map((item) => (
            <ProductCard
              key={item.id}
              listing={item}
              isFavorite={favoriteIds.has(item.id)}
              onToggleFavorite={onToggleFavorite}
              onOpen={onOpenListing}
            />
          ))}
        </div>
      </section>

      {/* Special Offers (only if present) */}
      {offers.length > 0 && (
        <section>
          <div className="flex items-end justify-between gap-4 mb-5">
            <div>
              <h2 className="font-display text-xl font-semibold text-zinc-900 dark:text-zinc-100">
                Special offers
              </h2>
              <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
                Reduced bulk pricing from sellers in your selected catalog
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {offers.map((item) => (
              <ProductCard
                key={item.id}
                listing={item}
                isFavorite={favoriteIds.has(item.id)}
                onToggleFavorite={onToggleFavorite}
                onOpen={onOpenListing}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

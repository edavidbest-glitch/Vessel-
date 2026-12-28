import { useMemo, useState } from 'react';
import { MapPin, Search, SlidersHorizontal, X } from 'lucide-react';
import type { CategoryId, Listing, ListingType } from '../types/marketplace';
import { CATEGORIES, formatStateLabel } from '../data/nigeria';
import { ProductCard } from './ProductCard';

export type ExploreSortOption = 'newest' | 'cheapest' | 'expensive';

interface ExploreViewProps {
  listings: Listing[];
  searchQuery: string;
  onSearchChange: (q: string) => void;
  selectedCategory: CategoryId | 'all';
  onCategoryChange: (c: CategoryId | 'all') => void;
  selectedState: string;
  selectedCity: string;
  onOpenLocation: () => void;
  favoriteIds: Set<string>;
  onToggleFavorite: (listing: Listing) => void;
  onOpenListing: (listing: Listing) => void;
  showDemo: boolean;
  onToggleDemo: () => void;
  typeFilter: 'all' | ListingType;
  onTypeFilterChange: (t: 'all' | ListingType) => void;
  sortBy: ExploreSortOption;
  onSortByChange: (s: ExploreSortOption) => void;
  minPrice: string;
  onMinPriceChange: (p: string) => void;
  maxPrice: string;
  onMaxPriceChange: (p: string) => void;
  onClearLocation: () => void;
}

export function ExploreView({
  listings,
  searchQuery,
  onSearchChange,
  selectedCategory,
  onCategoryChange,
  selectedState,
  selectedCity,
  onOpenLocation,
  favoriteIds,
  onToggleFavorite,
  onOpenListing,
  showDemo,
  onToggleDemo,
  typeFilter,
  onTypeFilterChange,
  sortBy,
  onSortByChange,
  minPrice,
  onMinPriceChange,
  maxPrice,
  onMaxPriceChange,
  onClearLocation,
}: ExploreViewProps) {
  const [filtersOpen, setFiltersOpen] = useState(Boolean(minPrice || maxPrice));

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const min = minPrice ? Number(minPrice) : 0;
    const max = maxPrice ? Number(maxPrice) : Infinity;

    const list = listings.filter((item) => {
      if (!showDemo && item.isDemo) return false;
      if (typeFilter !== 'all' && item.listingType !== typeFilter) return false;
      if (selectedCategory !== 'all' && item.category !== selectedCategory) return false;
      if (selectedState && item.state !== selectedState) return false;
      if (selectedCity && item.city !== selectedCity) return false;
      if (item.price < min || item.price > max) return false;
      if (q) {
        const hay = `${item.title} ${item.description} ${item.city} ${item.state} ${item.sellerName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sortBy === 'cheapest') {
      return [...list].sort((a, b) => a.price - b.price);
    }
    if (sortBy === 'expensive') {
      return [...list].sort((a, b) => b.price - a.price);
    }
    return [...list].sort(
      (a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0)
    );
  }, [listings, searchQuery, typeFilter, selectedCategory, selectedState, selectedCity, minPrice, maxPrice, sortBy, showDemo]);

  const resetFilters = () => {
    onSearchChange('');
    onCategoryChange('all');
    onTypeFilterChange('all');
    onMinPriceChange('');
    onMaxPriceChange('');
    onSortByChange('newest');
    onClearLocation();
  };

  return (
    <div className="space-y-6 pb-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
            Explore marketplace
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1 tabular-nums">
            {filtered.length} listing{filtered.length === 1 ? '' : 's'}
            {selectedState ? ` in ${selectedCity ? `${selectedCity}, ` : ''}${formatStateLabel(selectedState)}` : ' across Nigeria'}
          </p>
        </div>

        {/* Sale / Rent segmented control */}
        <div className="inline-flex items-center p-1 rounded-xl bg-zinc-200/70 dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 self-start sm:self-auto">
          {(['all', 'sale', 'rent'] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => onTypeFilterChange(mode)}
              className={`px-3.5 py-2 min-h-[38px] rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                typeFilter === mode
                  ? 'bg-white dark:bg-[#1C1F24] text-zinc-900 dark:text-zinc-100 shadow-xs'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
              }`}
            >
              {mode === 'all' ? 'All items' : mode === 'sale' ? 'For sale' : 'For rent'}
            </button>
          ))}
        </div>
      </div>

      {/* Search & Controls */}
      <div className="flex flex-col md:flex-row gap-3">
        <div className="flex-1 flex items-center gap-2.5 bg-white dark:bg-[#141619] border border-zinc-200 dark:border-zinc-800 rounded-2xl px-4 min-h-[46px]">
          <Search className="w-4 h-4 text-zinc-400 shrink-0" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search by product name, seller, or city..."
            className="flex-1 bg-transparent text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none min-w-0"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Clear search"
              className="text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer p-1"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={onOpenLocation}
            className="inline-flex items-center gap-2 px-3.5 min-h-[46px] rounded-2xl bg-white dark:bg-[#141619] border border-zinc-200 dark:border-zinc-800 text-xs font-medium text-zinc-800 dark:text-zinc-200 cursor-pointer whitespace-nowrap"
          >
            <MapPin className="w-3.5 h-3.5 text-[#0F5C4D] dark:text-[#2BA088]" />
            {selectedState ? formatStateLabel(selectedState) : 'Location'}
          </button>

          <select
            value={sortBy}
            onChange={(e) => onSortByChange(e.target.value as ExploreSortOption)}
            aria-label="Sort listings"
            className="min-h-[46px] px-3.5 rounded-2xl bg-white dark:bg-[#141619] border border-zinc-200 dark:border-zinc-800 text-xs font-medium text-zinc-800 dark:text-zinc-200 cursor-pointer"
          >
            <option value="newest">Sort: Newest</option>
            <option value="cheapest">Price: Low to high</option>
            <option value="expensive">Price: High to low</option>
          </select>

          <button
            type="button"
            onClick={() => setFiltersOpen((v) => !v)}
            className={`inline-flex items-center gap-2 px-3.5 min-h-[46px] rounded-2xl border text-xs font-medium cursor-pointer whitespace-nowrap transition-colors ${
              filtersOpen || minPrice || maxPrice
                ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 border-transparent'
                : 'bg-white dark:bg-[#141619] text-zinc-800 dark:text-zinc-200 border-zinc-200 dark:border-zinc-800'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Price
          </button>
        </div>
      </div>

      {/* Expandable Price + Demo Filter Bar */}
      {filtersOpen && (
        <div className="p-4 rounded-2xl bg-white dark:bg-[#141619] border border-zinc-200 dark:border-zinc-800 flex flex-wrap items-end gap-4">
          <div className="w-36">
            <label className="block text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1">
              Min price (₦)
            </label>
            <input
              type="number"
              min="0"
              value={minPrice}
              onChange={(e) => onMinPriceChange(e.target.value)}
              placeholder="0"
              className="w-full min-h-[42px] px-3 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-sm font-mono-num text-zinc-900 dark:text-zinc-100"
            />
          </div>
          <div className="w-36">
            <label className="block text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1">
              Max price (₦)
            </label>
            <input
              type="number"
              min="0"
              value={maxPrice}
              onChange={(e) => onMaxPriceChange(e.target.value)}
              placeholder="Any"
              className="w-full min-h-[42px] px-3 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-sm font-mono-num text-zinc-900 dark:text-zinc-100"
            />
          </div>

          <label className="flex items-center gap-2 min-h-[42px] text-xs font-medium text-zinc-700 dark:text-zinc-300 cursor-pointer">
            <input
              type="checkbox"
              checked={showDemo}
              onChange={onToggleDemo}
              className="w-4 h-4 accent-[#0F5C4D]"
            />
            Include sample demonstration listings
          </label>

          <button
            type="button"
            onClick={resetFilters}
            className="ml-auto text-xs font-medium text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 cursor-pointer min-h-[42px] px-2"
          >
            Reset all
          </button>
        </div>
      )}

      {/* Category tabs */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        <button
          type="button"
          onClick={() => onCategoryChange('all')}
          className={`px-3.5 py-2 min-h-[40px] rounded-xl text-xs font-medium border whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
            selectedCategory === 'all'
              ? 'bg-[#0F5C4D] dark:bg-[#2BA088] text-white border-transparent'
              : 'bg-white dark:bg-[#141619] text-zinc-700 dark:text-zinc-300 border-zinc-200 dark:border-zinc-800 hover:border-zinc-400'
          }`}
        >
          All categories
        </button>
        {CATEGORIES.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => onCategoryChange(c.id)}
            className={`px-3.5 py-2 min-h-[40px] rounded-xl text-xs font-medium border whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              selectedCategory === c.id
                ? 'bg-[#0F5C4D] dark:bg-[#2BA088] text-white border-transparent'
                : 'bg-white dark:bg-[#141619] text-zinc-700 dark:text-zinc-300 border-zinc-200 dark:border-zinc-800 hover:border-zinc-400'
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      {/* Results Grid */}
      {filtered.length === 0 ? (
        <div className="py-16 px-6 text-center rounded-3xl bg-white dark:bg-[#141619] border border-zinc-200 dark:border-zinc-800">
          <h3 className="font-display text-lg font-semibold text-zinc-900 dark:text-zinc-100">
            No matching listings
          </h3>
          <p className="mt-1.5 text-sm text-zinc-500 dark:text-zinc-400 max-w-sm mx-auto">
            Try clearing your price range, switching categories, or expanding your location to all Nigeria.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-5 px-5 min-h-[44px] rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-sm font-medium cursor-pointer"
          >
            Reset filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {filtered.map((item) => (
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
  );
}

import { useMemo, useState } from 'react';
import { CalendarClock, Plus } from 'lucide-react';
import type { Listing, RentalRateUnit } from '../types/marketplace';
import { RENTAL_UNIT_FULL } from '../data/nigeria';
import { ProductCard } from './ProductCard';

interface RentalsViewProps {
  listings: Listing[];
  favoriteIds: Set<string>;
  onToggleFavorite: (listing: Listing) => void;
  onOpenListing: (listing: Listing) => void;
  onListForRent: () => void;
}

export function RentalsView({
  listings,
  favoriteIds,
  onToggleFavorite,
  onOpenListing,
  onListForRent,
}: RentalsViewProps) {
  const [unitFilter, setUnitFilter] = useState<'all' | Exclude<RentalRateUnit, 'none'>>('all');

  const rentalItems = useMemo(() => {
    return listings.filter((l) => {
      if (l.listingType !== 'rent') return false;
      if (unitFilter !== 'all' && l.rentalRateUnit !== unitFilter) return false;
      return true;
    });
  }, [listings, unitFilter]);

  return (
    <div className="space-y-8 pb-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
            Rentals
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1 max-w-xl">
            Rent crates, cameras, furniture, event chairs, and machinery with transparent deposits and availability calendars.
          </p>
        </div>

        <button
          type="button"
          onClick={onListForRent}
          className="inline-flex items-center justify-center gap-2 px-5 min-h-[46px] rounded-xl bg-[#0F5C4D] hover:bg-[#0B4A3E] dark:bg-[#2BA088] dark:hover:bg-[#238974] text-white text-sm font-medium transition-colors cursor-pointer whitespace-nowrap self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          List item for rent
        </button>
      </div>

      {/* Rate Unit Filters */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        <button
          type="button"
          onClick={() => setUnitFilter('all')}
          className={`px-3.5 py-2 min-h-[40px] rounded-xl text-xs font-medium border whitespace-nowrap cursor-pointer ${
            unitFilter === 'all'
              ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 border-transparent'
              : 'bg-white dark:bg-[#141619] text-zinc-700 dark:text-zinc-300 border-zinc-200 dark:border-zinc-800'
          }`}
        >
          All durations
        </button>
        {(['hourly', 'daily', 'weekly', 'monthly'] as const).map((unit) => (
          <button
            key={unit}
            type="button"
            onClick={() => setUnitFilter(unit)}
            className={`px-3.5 py-2 min-h-[40px] rounded-xl text-xs font-medium border whitespace-nowrap cursor-pointer ${
              unitFilter === unit
                ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 border-transparent'
                : 'bg-white dark:bg-[#141619] text-zinc-700 dark:text-zinc-300 border-zinc-200 dark:border-zinc-800'
            }`}
          >
            {RENTAL_UNIT_FULL[unit]}
          </button>
        ))}
      </div>

      {rentalItems.length === 0 ? (
        <div className="py-16 px-6 text-center rounded-3xl bg-white dark:bg-[#141619] border border-zinc-200 dark:border-zinc-800">
          <CalendarClock className="w-8 h-8 text-zinc-400 mx-auto" strokeWidth={1.6} />
          <h3 className="mt-3 font-display text-lg font-semibold text-zinc-900 dark:text-zinc-100">
            No {unitFilter !== 'all' ? `${unitFilter} ` : ''}rentals found
          </h3>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            Try viewing all rental durations or post the first rental in this category.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {rentalItems.map((item) => (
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

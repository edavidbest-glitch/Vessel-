import { useState } from 'react';
import {
  Armchair,
  Box,
  CalendarClock,
  Cog,
  Heart,
  Home,
  Package,
  Shirt,
  Smartphone,
} from 'lucide-react';
import type { CategoryId, Listing } from '../types/marketplace';
import {
  formatCurrency,
  formatStateLabel,
  getCategoryLabel,
  RENTAL_UNIT_LABELS,
} from '../data/nigeria';

const CATEGORY_ICON: Record<CategoryId, typeof Package> = {
  bottles_containers: Box,
  electronics: Smartphone,
  furniture: Armchair,
  fashion: Shirt,
  household: Home,
  machinery: Cog,
  event_equipment: CalendarClock,
  general: Package,
};

export function ListingMediaFallback({
  category,
  title,
  compact = false,
}: {
  category: CategoryId;
  title: string;
  compact?: boolean;
}) {
  const Icon = CATEGORY_ICON[category] ?? Package;
  return (
    <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-zinc-100 via-stone-100 to-zinc-200 dark:from-zinc-900 dark:via-[#181B20] dark:to-zinc-800 px-5 text-center select-none">
      <div className="w-11 h-11 rounded-2xl bg-white/80 dark:bg-zinc-950/60 border border-zinc-200/80 dark:border-zinc-700/60 flex items-center justify-center text-zinc-600 dark:text-zinc-300">
        <Icon className="w-5 h-5" strokeWidth={1.6} />
      </div>
      {!compact && (
        <span className="mt-3 text-xs font-medium text-zinc-600 dark:text-zinc-400 line-clamp-2 max-w-[180px]">
          {title}
        </span>
      )}
    </div>
  );
}

interface ProductCardProps {
  listing: Listing;
  isFavorite: boolean;
  onToggleFavorite: (listing: Listing) => void;
  onOpen: (listing: Listing) => void;
}

export function ProductCard({
  listing,
  isFavorite,
  onToggleFavorite,
  onOpen,
}: ProductCardProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const coverUrl = listing.images[0];
  const hasImage = Boolean(coverUrl) && !imgFailed;
  const isRental = listing.listingType === 'rent';

  return (
    <article
      className="group flex flex-col h-full bg-white dark:bg-[#141619] border border-zinc-200/85 dark:border-zinc-800 rounded-2xl overflow-hidden transition-transform duration-200 ease-out hover:-translate-y-0.5 cursor-pointer"
      onClick={() => onOpen(listing)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpen(listing);
        }
      }}
    >
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-zinc-100 dark:bg-zinc-900">
        {hasImage ? (
          <img
            src={coverUrl}
            alt={listing.title}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            loading="lazy"
            className="w-full h-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
          />
        ) : (
          <ListingMediaFallback category={listing.category} title={listing.title} />
        )}

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavorite(listing);
          }}
          aria-label={isFavorite ? 'Remove from favourites' : 'Save to favourites'}
          className="absolute top-3 right-3 min-w-[40px] min-h-[40px] rounded-full bg-white/90 dark:bg-zinc-950/80 backdrop-blur-sm border border-zinc-200/70 dark:border-zinc-700/70 flex items-center justify-center text-zinc-700 dark:text-zinc-200 hover:text-[#0F5C4D] dark:hover:text-[#2BA088] transition-colors cursor-pointer"
        >
          <Heart
            className={`w-4 h-4 ${
              isFavorite ? 'fill-[#0F5C4D] text-[#0F5C4D] dark:fill-[#2BA088] dark:text-[#2BA088]' : ''
            }`}
            strokeWidth={1.8}
          />
        </button>
      </div>

      <div className="flex flex-col flex-1 p-4">
        <div className="flex items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400 truncate">
          <span className="truncate">{getCategoryLabel(listing.category)}</span>
          <span aria-hidden="true">·</span>
          <span className="shrink-0">{isRental ? 'For rent' : 'For sale'}</span>
          {listing.isDemo && (
            <>
              <span aria-hidden="true">·</span>
              <span className="shrink-0 text-zinc-500 dark:text-zinc-400">Sample</span>
            </>
          )}
        </div>

        <h3 className="mt-1.5 font-display text-[15px] leading-snug font-semibold text-zinc-900 dark:text-zinc-100 line-clamp-2">
          {listing.title}
        </h3>

        <div className="mt-auto pt-3 flex items-baseline justify-between gap-2">
          <div className="flex items-baseline gap-1.5 min-w-0">
            <span className="font-mono-num text-[15px] font-semibold text-zinc-900 dark:text-zinc-50">
              {formatCurrency(listing.price, listing.currency)}
            </span>
            {isRental && listing.rentalRateUnit !== 'none' && (
              <span className="text-xs text-zinc-500 dark:text-zinc-400">
                / {RENTAL_UNIT_LABELS[listing.rentalRateUnit]}
              </span>
            )}
            {listing.originalPrice && listing.originalPrice > listing.price && (
              <span className="font-mono-num text-xs text-zinc-400 line-through">
                {formatCurrency(listing.originalPrice, listing.currency)}
              </span>
            )}
          </div>
          <span className="text-xs text-zinc-500 dark:text-zinc-400 truncate shrink-0">
            {listing.city}, {formatStateLabel(listing.state)}
          </span>
        </div>
      </div>
    </article>
  );
}

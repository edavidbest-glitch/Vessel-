import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { ArrowLeft, Eye, ImagePlus, Loader2, Trash2 } from 'lucide-react';
import {
  FIELD_LIMITS,
  type CategoryId,
  type ItemCondition,
  type Listing,
  type ListingType,
  type RentalRateUnit,
} from '../types/marketplace';
import {
  CATEGORIES,
  CONDITION_LABELS,
  formatCurrency,
  formatStateLabel,
  getCategoryLabel,
  getCitiesForState,
  NIGERIA_STATES,
  RENTAL_UNIT_FULL,
  RENTAL_UNIT_LABELS,
} from '../data/nigeria';
import { useAuth } from '../context/AuthContext';
import {
  createListing,
  updateListing,
  uploadImageToStorage,
} from '../services/marketplaceService';
import { ListingMediaFallback } from './ProductCard';

const SELL_DRAFT_KEY = 'vessel-sell-draft-v1';

interface SellDraftState {
  listingType: ListingType;
  title: string;
  description: string;
  category: CategoryId;
  price: string;
  condition: ItemCondition;
  quantity: string;
  stateKey: string;
  city: string;
  images: string[];
  rentalRateUnit: Exclude<RentalRateUnit, 'none'>;
  securityDeposit: string;
  minDuration: string;
  rentalTerms: string;
  unavailableDates: string[];
}

function readSellDraft(): Partial<SellDraftState> | null {
  try {
    const raw = localStorage.getItem(SELL_DRAFT_KEY);
    return raw ? (JSON.parse(raw) as Partial<SellDraftState>) : null;
  } catch {
    return null;
  }
}

interface SellViewProps {
  defaultType?: ListingType;
  editingListing?: Listing | null;
  onBack: () => void;
  onRequireAuth: (reason: string) => void;
  onPublished: (listingId: string) => void;
}

export function SellView({
  defaultType = 'sale',
  editingListing,
  onBack,
  onRequireAuth,
  onPublished,
}: SellViewProps) {
  const { user, profile } = useAuth();
  const savedDraft = editingListing ? null : readSellDraft();

  const [listingType, setListingType] = useState<ListingType>(
    editingListing?.listingType ?? savedDraft?.listingType ?? defaultType
  );
  const [title, setTitle] = useState(editingListing?.title ?? savedDraft?.title ?? '');
  const [description, setDescription] = useState(
    editingListing?.description ?? savedDraft?.description ?? ''
  );
  const [category, setCategory] = useState<CategoryId>(
    editingListing?.category ?? savedDraft?.category ?? 'bottles_containers'
  );
  const [price, setPrice] = useState(
    editingListing ? String(editingListing.price) : (savedDraft?.price ?? '')
  );
  const [condition, setCondition] = useState<ItemCondition>(
    editingListing?.condition ?? savedDraft?.condition ?? 'new'
  );
  const [quantity, setQuantity] = useState(
    editingListing ? String(editingListing.quantity) : (savedDraft?.quantity ?? '1')
  );
  const [stateKey, setStateKey] = useState(
    editingListing?.state ?? savedDraft?.stateKey ?? profile?.state ?? 'Lagos'
  );
  const [city, setCity] = useState(
    editingListing?.city ?? savedDraft?.city ?? profile?.city ?? 'Ikeja'
  );
  const [images, setImages] = useState<string[]>(
    editingListing?.images ?? savedDraft?.images ?? []
  );
  const [rentalRateUnit, setRentalRateUnit] = useState<Exclude<RentalRateUnit, 'none'>>(
    editingListing?.rentalRateUnit && editingListing.rentalRateUnit !== 'none'
      ? editingListing.rentalRateUnit
      : (savedDraft?.rentalRateUnit ?? 'daily')
  );
  const [securityDeposit, setSecurityDeposit] = useState(
    editingListing?.securityDeposit
      ? String(editingListing.securityDeposit)
      : (savedDraft?.securityDeposit ?? '0')
  );
  const [minDuration, setMinDuration] = useState(
    editingListing?.minDuration
      ? String(editingListing.minDuration)
      : (savedDraft?.minDuration ?? '1')
  );
  const [rentalTerms, setRentalTerms] = useState(
    editingListing?.rentalTerms ?? savedDraft?.rentalTerms ?? ''
  );
  const [unavailableDates, setUnavailableDates] = useState<string[]>(
    editingListing?.unavailableDates ?? savedDraft?.unavailableDates ?? []
  );
  const [newBlockedDate, setNewBlockedDate] = useState('');

  const [previewMode, setPreviewMode] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [uploadNotice, setUploadNotice] = useState('');

  // Persist new listing draft so navigating away or pressing back preserves typed data
  useEffect(() => {
    if (editingListing) return;
    try {
      const payload: SellDraftState = {
        listingType,
        title,
        description,
        category,
        price,
        condition,
        quantity,
        stateKey,
        city,
        images,
        rentalRateUnit,
        securityDeposit,
        minDuration,
        rentalTerms,
        unavailableDates,
      };
      localStorage.setItem(SELL_DRAFT_KEY, JSON.stringify(payload));
    } catch {
      // ignore storage quota errors
    }
  }, [
    editingListing,
    listingType,
    title,
    description,
    category,
    price,
    condition,
    quantity,
    stateKey,
    city,
    images,
    rentalRateUnit,
    securityDeposit,
    minDuration,
    rentalTerms,
    unavailableDates,
  ]);

  const cities = getCitiesForState(stateKey);

  const handleStateChange = (next: string) => {
    setStateKey(next);
    const nextCities = getCitiesForState(next);
    setCity(nextCities[0] || next);
  };

  const handleImageFiles = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (!files.length) return;
    setUploadNotice('');
    setError('');

    if (!user) {
      onRequireAuth('Sign in to upload product photos to Firebase Storage.');
      return;
    }

    const remaining = FIELD_LIMITS.MAX_IMAGES - images.length;
    if (remaining <= 0) {
      setUploadNotice(`Maximum ${FIELD_LIMITS.MAX_IMAGES} images allowed per listing.`);
      return;
    }

    setUploading(true);
    try {
      const uploaded: string[] = [];
      for (const file of files.slice(0, remaining)) {
        const url = await uploadImageToStorage(file, 'listings', user.uid);
        uploaded.push(url);
      }
      setImages((prev) => [...prev, ...uploaded].slice(0, FIELD_LIMITS.MAX_IMAGES));
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setUploadNotice(
        `Photo upload could not complete (${msg}). Verify Firebase Storage rules are deployed, or publish now without photos and add them later.`
      );
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const addBlockedDate = () => {
    if (!newBlockedDate) return;
    if (unavailableDates.includes(newBlockedDate)) return;
    if (unavailableDates.length >= FIELD_LIMITS.MAX_UNAVAILABLE_DATES) return;
    setUnavailableDates((prev) => [...prev, newBlockedDate].sort());
    setNewBlockedDate('');
  };

  const validate = (): string | null => {
    if (title.trim().length < FIELD_LIMITS.TITLE_MIN) {
      return `Title must be at least ${FIELD_LIMITS.TITLE_MIN} characters.`;
    }
    if (description.trim().length < FIELD_LIMITS.DESCRIPTION_MIN) {
      return `Description must be at least ${FIELD_LIMITS.DESCRIPTION_MIN} characters.`;
    }
    const priceNum = Number(price);
    if (!price || Number.isNaN(priceNum) || priceNum < 0) {
      return 'Enter a valid price in Naira (₦).';
    }
    const qtyNum = Number(quantity);
    if (!qtyNum || qtyNum < 1) {
      return 'Quantity must be at least 1.';
    }
    return null;
  };

  const handlePublish = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!user) {
      onRequireAuth('Sign in to publish your listing on Vessel.');
      return;
    }
    if (!user.emailVerified) {
      setError('Please verify your email address in your Profile before publishing listings.');
      return;
    }
    const validationError = validate();
    if (validationError) {
      setError(validationError);
      return;
    }

    setBusy(true);
    try {
      const sellerName =
        profile?.displayName || user.displayName || user.email?.split('@')[0] || 'Seller';
      if (editingListing) {
        await updateListing(editingListing.id, {
          title,
          description,
          category,
          price: Number(price),
          condition,
          quantity: Number(quantity),
          state: stateKey,
          city: city || stateKey,
          images,
          rentalRateUnit: listingType === 'rent' ? rentalRateUnit : 'none',
          securityDeposit: listingType === 'rent' ? Number(securityDeposit) || 0 : 0,
          rentalTerms: listingType === 'rent' ? rentalTerms : '',
          minDuration: listingType === 'rent' ? Number(minDuration) || 1 : 0,
          unavailableDates: listingType === 'rent' ? unavailableDates : [],
        });
        onPublished(editingListing.id);
      } else {
        const id = await createListing({
          ownerId: user.uid,
          sellerName,
          title,
          description,
          category,
          listingType,
          price: Number(price),
          currency: 'NGN',
          condition,
          quantity: Number(quantity),
          state: stateKey,
          city: city || stateKey,
          images,
          rentalRateUnit: listingType === 'rent' ? rentalRateUnit : 'none',
          securityDeposit: listingType === 'rent' ? Number(securityDeposit) || 0 : 0,
          rentalTerms: listingType === 'rent' ? rentalTerms : '',
          minDuration: listingType === 'rent' ? Number(minDuration) || 1 : 0,
          unavailableDates: listingType === 'rent' ? unavailableDates : [],
        });
        onPublished(id);
        try {
          localStorage.removeItem(SELL_DRAFT_KEY);
        } catch {
          // ignore
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not publish listing.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto pb-12 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onBack}
            aria-label="Go back"
            className="min-w-[42px] min-h-[42px] mt-0.5 flex items-center justify-center rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#141619] text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800 cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
              {editingListing ? 'Edit listing' : 'Create listing'}
            </h1>
            <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
              Publish products for sale or list equipment and containers for rent across Nigeria.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setPreviewMode((p) => !p)}
          className="inline-flex items-center gap-2 px-4 min-h-[42px] rounded-xl border border-zinc-300 dark:border-zinc-700 text-xs font-medium text-zinc-800 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800 cursor-pointer"
        >
          <Eye className="w-4 h-4" />
          {previewMode ? 'Back to form' : 'Preview'}
        </button>
      </div>

      {!user && (
        <div className="p-4 rounded-2xl bg-white dark:bg-[#141619] border border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Sign in with your account to upload photos and publish live listings.
          </p>
          <button
            type="button"
            onClick={() => onRequireAuth('Sign in to publish listings.')}
            className="px-4 min-h-[42px] rounded-xl bg-[#0F5C4D] dark:bg-[#2BA088] text-white text-xs font-medium cursor-pointer"
          >
            Sign in
          </button>
        </div>
      )}

      {previewMode ? (
        <div className="bg-white dark:bg-[#141619] border border-zinc-200 dark:border-zinc-800 rounded-3xl overflow-hidden">
          <div className="aspect-[16/10] bg-zinc-100 dark:bg-zinc-900">
            {images[0] ? (
              <img src={images[0]} alt={title} className="w-full h-full object-cover" />
            ) : (
              <ListingMediaFallback category={category} title={title || 'Your listing preview'} />
            )}
          </div>
          <div className="p-6 space-y-3">
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              {getCategoryLabel(category)} · {listingType === 'rent' ? 'For rent' : 'For sale'} ·{' '}
              {CONDITION_LABELS[condition]}
            </p>
            <h2 className="font-display text-xl font-bold text-zinc-900 dark:text-zinc-50">
              {title || 'Untitled product'}
            </h2>
            <p className="font-mono-num text-xl font-semibold text-zinc-900 dark:text-zinc-100">
              {formatCurrency(Number(price) || 0, 'NGN')}
              {listingType === 'rent' && (
                <span className="text-sm font-normal text-zinc-500">
                  {' '}
                  / {RENTAL_UNIT_LABELS[rentalRateUnit]}
                </span>
              )}
            </p>
            <p className="text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed whitespace-pre-line">
              {description || 'Your description will appear here.'}
            </p>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 pt-2 border-t border-zinc-200 dark:border-zinc-800">
              Location: {city}, {formatStateLabel(stateKey)} · Qty: {quantity}
              {listingType === 'rent' && Number(securityDeposit) > 0
                ? ` · Deposit: ${formatCurrency(Number(securityDeposit), 'NGN')}`
                : ''}
            </p>
          </div>
        </div>
      ) : (
        <form
          onSubmit={handlePublish}
          className="bg-white dark:bg-[#141619] border border-zinc-200 dark:border-zinc-800 rounded-3xl p-5 sm:p-8 space-y-6"
        >
          {/* Listing Type Toggle */}
          {!editingListing && (
            <div>
              <p className="text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-2">
                Listing type
              </p>
              <div className="inline-flex p-1 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
                {(['sale', 'rent'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setListingType(t)}
                    className={`px-5 py-2 min-h-[40px] rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                      listingType === t
                        ? 'bg-white dark:bg-[#1C1F24] text-zinc-900 dark:text-zinc-100 shadow-xs'
                        : 'text-zinc-500 dark:text-zinc-400'
                    }`}
                  >
                    {t === 'sale' ? 'Sell item' : 'Rent out item'}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Photos */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                Photos ({images.length}/{FIELD_LIMITS.MAX_IMAGES})
              </label>
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
              {images.map((url, idx) => (
                <div
                  key={`${url}-${idx}`}
                  className="relative aspect-square rounded-xl overflow-hidden bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800"
                >
                  <img src={url} alt="" className="w-full h-full object-cover" />
                  <button
                    type="button"
                    onClick={() => setImages((prev) => prev.filter((_, i) => i !== idx))}
                    aria-label="Remove photo"
                    className="absolute top-1 right-1 w-7 h-7 rounded-full bg-black/65 text-white flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
              {images.length < FIELD_LIMITS.MAX_IMAGES && (
                <label className="aspect-square rounded-xl border border-dashed border-zinc-300 dark:border-zinc-700 hover:border-[#0F5C4D] flex flex-col items-center justify-center gap-1 text-zinc-500 hover:text-[#0F5C4D] cursor-pointer transition-colors">
                  {uploading ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    <>
                      <ImagePlus className="w-5 h-5" />
                      <span className="text-[11px] font-medium">Upload</span>
                    </>
                  )}
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handleImageFiles}
                    className="sr-only"
                  />
                </label>
              )}
            </div>
            {uploadNotice && (
              <p className="mt-2 text-xs text-amber-700 dark:text-amber-400">{uploadNotice}</p>
            )}
          </div>

          {/* Core Fields */}
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                Product title
              </label>
              <input
                type="text"
                required
                minLength={FIELD_LIMITS.TITLE_MIN}
                maxLength={FIELD_LIMITS.TITLE_MAX}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. 500ml Clear Glass Juice Bottles (Pack of 50)"
                className="w-full min-h-[46px] px-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#0F5C4D]/25"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                Description
              </label>
              <textarea
                rows={4}
                required
                minLength={FIELD_LIMITS.DESCRIPTION_MIN}
                maxLength={FIELD_LIMITS.DESCRIPTION_MAX}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Include dimensions, material grade, cap type, pickup options, or specifications..."
                className="w-full p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#0F5C4D]/25"
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                  Category
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as CategoryId)}
                  className="w-full min-h-[46px] px-3 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-sm text-zinc-900 dark:text-zinc-100"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                  Condition
                </label>
                <select
                  value={condition}
                  onChange={(e) => setCondition(e.target.value as ItemCondition)}
                  className="w-full min-h-[46px] px-3 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-sm text-zinc-900 dark:text-zinc-100"
                >
                  {(['new', 'like_new', 'refurbished', 'used'] as const).map((c) => (
                    <option key={c} value={c}>
                      {CONDITION_LABELS[c]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                  {listingType === 'rent' ? 'Rental price (₦)' : 'Selling price (₦)'}
                </label>
                <input
                  type="number"
                  required
                  min="0"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  placeholder="25000"
                  className="w-full min-h-[46px] px-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-sm font-mono-num text-zinc-900 dark:text-zinc-100"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                  Quantity available
                </label>
                <input
                  type="number"
                  required
                  min="1"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  className="w-full min-h-[46px] px-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-sm font-mono-num text-zinc-900 dark:text-zinc-100"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                  State (Nigeria)
                </label>
                <select
                  value={stateKey}
                  onChange={(e) => handleStateChange(e.target.value)}
                  className="w-full min-h-[46px] px-3 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-sm text-zinc-900 dark:text-zinc-100"
                >
                  {NIGERIA_STATES.map((st) => (
                    <option key={st} value={st}>
                      {formatStateLabel(st)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                  City
                </label>
                <select
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full min-h-[46px] px-3 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-sm text-zinc-900 dark:text-zinc-100"
                >
                  {cities.map((ct) => (
                    <option key={ct} value={ct}>
                      {ct}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Rental Options */}
          {listingType === 'rent' && (
            <div className="pt-5 border-t border-zinc-200 dark:border-zinc-800 space-y-4">
              <h3 className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100">
                Rental settings
              </h3>
              <div className="grid sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                    Billing interval
                  </label>
                  <select
                    value={rentalRateUnit}
                    onChange={(e) =>
                      setRentalRateUnit(e.target.value as Exclude<RentalRateUnit, 'none'>)
                    }
                    className="w-full min-h-[46px] px-3 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-sm text-zinc-900 dark:text-zinc-100"
                  >
                    {(['hourly', 'daily', 'weekly', 'monthly'] as const).map((u) => (
                      <option key={u} value={u}>
                        {RENTAL_UNIT_FULL[u]}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                    Security deposit (₦)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={securityDeposit}
                    onChange={(e) => setSecurityDeposit(e.target.value)}
                    className="w-full min-h-[46px] px-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-sm font-mono-num text-zinc-900 dark:text-zinc-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                    Minimum duration
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="365"
                    value={minDuration}
                    onChange={(e) => setMinDuration(e.target.value)}
                    className="w-full min-h-[46px] px-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-sm font-mono-num text-zinc-900 dark:text-zinc-100"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                  Rental terms & conditions
                </label>
                <textarea
                  rows={3}
                  maxLength={FIELD_LIMITS.RENTAL_TERMS_MAX}
                  value={rentalTerms}
                  onChange={(e) => setRentalTerms(e.target.value)}
                  placeholder="ID requirements, deposit refund timing, delivery fees, damage policy..."
                  className="w-full p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-sm text-zinc-900 dark:text-zinc-100"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                  Blocked / unavailable dates
                </label>
                <div className="flex gap-2">
                  <input
                    type="date"
                    value={newBlockedDate}
                    onChange={(e) => setNewBlockedDate(e.target.value)}
                    className="min-h-[42px] px-3 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-900 dark:text-zinc-100"
                  />
                  <button
                    type="button"
                    onClick={addBlockedDate}
                    className="px-4 min-h-[42px] rounded-xl border border-zinc-300 dark:border-zinc-700 text-xs font-medium text-zinc-800 dark:text-zinc-200 cursor-pointer"
                  >
                    Block date
                  </button>
                </div>
                {unavailableDates.length > 0 && (
                  <div className="flex flex-wrap gap-2 mt-2.5 text-xs text-zinc-600 dark:text-zinc-400">
                    {unavailableDates.map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() =>
                          setUnavailableDates((prev) => prev.filter((item) => item !== d))
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 font-mono-num cursor-pointer hover:text-red-600"
                      >
                        {d} ×
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {error && (
            <p className="text-xs text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 rounded-xl px-4 py-3">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onBack}
              className="px-5 min-h-[46px] rounded-xl text-sm font-medium text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
            >
              {editingListing ? 'Cancel' : 'Back'}
            </button>
            <button
              type="submit"
              disabled={busy || uploading}
              className="inline-flex items-center justify-center gap-2 px-6 min-h-[48px] rounded-xl bg-[#0F5C4D] hover:bg-[#0B4A3E] dark:bg-[#2BA088] dark:hover:bg-[#238974] text-white text-sm font-medium transition-colors cursor-pointer disabled:opacity-60"
            >
              {busy && <Loader2 className="w-4 h-4 animate-spin" />}
              {editingListing ? 'Save changes' : 'Publish listing'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

import type { CategoryId, CurrencyCode, ItemCondition, RentalRateUnit } from '../types/marketplace';

export interface CountryConfig {
  code: string;
  name: string;
  defaultCurrency: CurrencyCode;
  states: Record<string, string[]>;
}

// Structured for multi-country / multi-currency expansion starting with Nigeria
export const COUNTRIES: Record<string, CountryConfig> = {
  NG: {
    code: 'NG',
    name: 'Nigeria',
    defaultCurrency: 'NGN',
    states: {
      Lagos: ['Ikeja', 'Lekki', 'Victoria Island', 'Yaba', 'Surulere', 'Ikoyi', 'Apapa', 'Ajah', 'Ikorodu'],
      'Abuja (FCT)': ['Garki', 'Wuse II', 'Maitama', 'Gwarinpa', 'Asokoro', 'Kubwa', 'Lugbe'],
      Rivers: ['Port Harcourt', 'Obio-Akpor', 'Eleme', 'Bonny'],
      Oyo: ['Ibadan', 'Ogbomosho', 'Oyo Town'],
      Kano: ['Kano Municipal', 'Nassarawa', 'Tarauni', 'Fagge'],
      Ogun: ['Abeokuta', 'Sagamu', 'Ota', 'Ijebu Ode'],
      Enugu: ['Enugu North', 'Enugu South', 'Nsukka'],
      Kaduna: ['Kaduna North', 'Kaduna South', 'Zaria'],
      Edo: ['Benin City', 'Ekpoma', 'Auchi'],
      Delta: ['Warri', 'Asaba', 'Sapele', 'Ughelli'],
      Anambra: ['Awka', 'Onitsha', 'Nnewi'],
      Akwa_Ibom: ['Uyo', 'Eket', 'Ikot Ekpene'],
      Kwara: ['Ilorin', 'Offa'],
      Cross_River: ['Calabar', 'Ikom'],
      Imo: ['Owerri', 'Orlu'],
      Plateau: ['Jos', 'Bukuru'],
    },
  },
};

export const NIGERIA_STATES = Object.keys(COUNTRIES.NG.states);

export function formatStateLabel(stateKey: string): string {
  return stateKey.replace(/_/g, ' ');
}

export function getCitiesForState(stateKey: string, countryCode = 'NG'): string[] {
  return COUNTRIES[countryCode]?.states[stateKey] ?? [];
}

export const CURRENCY_META: Record<CurrencyCode, { symbol: string; label: string; locale: string }> = {
  NGN: { symbol: '₦', label: 'Nigerian Naira (₦)', locale: 'en-NG' },
  GHS: { symbol: '₵', label: 'Ghanaian Cedi (₵)', locale: 'en-GH' },
  KES: { symbol: 'KSh', label: 'Kenyan Shilling (KSh)', locale: 'en-KE' },
  USD: { symbol: '$', label: 'US Dollar ($)', locale: 'en-US' },
  GBP: { symbol: '£', label: 'British Pound (£)', locale: 'en-GB' },
};

export function formatCurrency(amount: number, currency: CurrencyCode = 'NGN'): string {
  const meta = CURRENCY_META[currency] ?? CURRENCY_META.NGN;
  const formatted = new Intl.NumberFormat(meta.locale, {
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
  return `${meta.symbol}${formatted}`;
}

export interface CategoryMeta {
  id: CategoryId;
  label: string;
  shortLabel: string;
  description: string;
  accentBg: string;
}

export const CATEGORIES: CategoryMeta[] = [
  {
    id: 'bottles_containers',
    label: 'Bottles & Containers',
    shortLabel: 'Bottles',
    description: 'Glass bottles, jars, HDPE drums, crates & packaging',
    accentBg: 'from-amber-100 to-stone-200 dark:from-amber-950/50 dark:to-stone-900',
  },
  {
    id: 'event_equipment',
    label: 'Event Equipment',
    shortLabel: 'Events',
    description: 'Chairs, banquet tables, canopies, lighting & audio',
    accentBg: 'from-stone-200 to-slate-200 dark:from-stone-800 dark:to-slate-900',
  },
  {
    id: 'electronics',
    label: 'Electronics',
    shortLabel: 'Electronics',
    description: 'Cameras, studio rigs, laptops, inverters & gadgets',
    accentBg: 'from-slate-200 to-zinc-200 dark:from-slate-800 dark:to-zinc-900',
  },
  {
    id: 'furniture',
    label: 'Furniture',
    shortLabel: 'Furniture',
    description: 'Chairs, tables, shelving, office & lounge pieces',
    accentBg: 'from-stone-100 to-neutral-200 dark:from-stone-900 dark:to-neutral-800',
  },
  {
    id: 'machinery',
    label: 'Machinery',
    shortLabel: 'Machinery',
    description: 'Generators, bottling lines, sealing & industrial tools',
    accentBg: 'from-zinc-200 to-stone-300 dark:from-zinc-900 dark:to-stone-800',
  },
  {
    id: 'household',
    label: 'Household',
    shortLabel: 'Household',
    description: 'Kitchen storage, cookware, appliances & essentials',
    accentBg: 'from-emerald-50 to-stone-200 dark:from-emerald-950/40 dark:to-stone-900',
  },
  {
    id: 'fashion',
    label: 'Fashion',
    shortLabel: 'Fashion',
    description: 'Apparel, footwear, accessories & bulk textiles',
    accentBg: 'from-neutral-200 to-stone-200 dark:from-neutral-800 dark:to-stone-900',
  },
  {
    id: 'general',
    label: 'General Merchandise',
    shortLabel: 'General',
    description: 'Commercial supplies, pallets & everyday goods',
    accentBg: 'from-slate-100 to-stone-200 dark:from-slate-900 dark:to-stone-800',
  },
];

export function getCategoryLabel(id: CategoryId): string {
  return CATEGORIES.find((c) => c.id === id)?.label ?? 'General Merchandise';
}

export const CONDITION_LABELS: Record<ItemCondition, string> = {
  new: 'New',
  like_new: 'Like new',
  refurbished: 'Refurbished',
  used: 'Pre-owned',
};

export const RENTAL_UNIT_LABELS: Record<RentalRateUnit, string> = {
  none: '',
  hourly: 'hr',
  daily: 'day',
  weekly: 'wk',
  monthly: 'mo',
};

export const RENTAL_UNIT_FULL: Record<Exclude<RentalRateUnit, 'none'>, string> = {
  hourly: 'Hourly',
  daily: 'Daily',
  weekly: 'Weekly',
  monthly: 'Monthly',
};

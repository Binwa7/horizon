import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Deal, StopsFilter, TripLength, TripType, When } from '../flights/types';
import { today } from '../lib/dates';

export interface Filters {
  tripType: TripType;
  stops: StopsFilter;
  when: When;
  tripLength: TripLength;
  maxPrice: number | null;
}

export interface PricePoint {
  d: string; // YYYY-MM-DD the price was seen
  p: number;
}

export type Theme = 'system' | 'light' | 'dark';
export type MapStyle = 'minimal' | 'detailed';
export type Projection = 'globe' | 'mercator';

interface SettingsState {
  origin: string;
  currency: string;
  theme: Theme;
  mapStyle: MapStyle;
  projection: Projection;
  apiUrl: string;
  filters: Filters;
  /** Destination codes you're watching. */
  favorites: string[];
  /** Price seen per day, keyed by route + search settings (see historyKey). */
  priceHistory: Record<string, PricePoint[]>;

  update: (patch: Partial<Omit<SettingsState, 'update' | 'setFilters' | 'toggleFavorite' | 'recordPrices'>>) => void;
  setFilters: (patch: Partial<Filters>) => void;
  toggleFavorite: (destCode: string) => void;
  recordPrices: (origin: string, filters: Filters, currency: string, deals: Deal[]) => void;
}

export const DEFAULT_FILTERS: Filters = {
  tripType: 'return',
  stops: 'any',
  when: { mode: 'anytime' },
  tripLength: 'any',
  maxPrice: null,
};

export function historyKey(origin: string, dest: string, f: Filters, currency: string): string {
  const when = f.when.mode === 'month' ? f.when.month : f.when.mode === 'dates' ? `${f.when.depart}~${f.when.ret ?? ''}` : 'any';
  return `${origin}>${dest}|${f.tripType}|${f.stops}|${f.tripLength}|${when}|${currency}`;
}

const MAX_HISTORY = 180;

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      origin: 'NCE',
      currency: 'EUR',
      theme: 'system',
      mapStyle: 'minimal',
      projection: 'globe',
      apiUrl: '',
      filters: DEFAULT_FILTERS,
      favorites: [],
      priceHistory: {},

      update: (patch) => set(patch),
      setFilters: (patch) => set((s) => ({ filters: { ...s.filters, ...patch } })),
      toggleFavorite: (code) =>
        set((s) => ({
          favorites: s.favorites.includes(code) ? s.favorites.filter((c) => c !== code) : [...s.favorites, code],
        })),
      recordPrices: (origin, filters, currency, deals) =>
        set((s) => {
          if (!s.favorites.length) return s;
          const d = today();
          const next = { ...s.priceHistory };
          let changed = false;
          for (const deal of deals) {
            if (!s.favorites.includes(deal.destCode)) continue;
            const key = historyKey(origin, deal.destCode, filters, currency);
            const list = (next[key] ?? []).filter((pt) => pt.d !== d);
            list.push({ d, p: deal.price });
            next[key] = list.slice(-MAX_HISTORY);
            changed = true;
          }
          return changed ? { priceHistory: next } : s;
        }),
    }),
    {
      name: 'horizon-settings',
      version: 1,
      partialize: ({ update, setFilters, toggleFavorite, recordPrices, ...rest }) => rest,
    },
  ),
);

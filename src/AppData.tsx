import { createContext, useContext } from 'react';
import type { AirportData } from './data/airports';
import type { CountriesGeoJSON, CountryMeta } from './data/countries';

export interface AppDataValue {
  airports: AirportData;
  countries: CountriesGeoJSON;
  countryMeta: Map<string, CountryMeta>;
}

export const AppDataContext = createContext<AppDataValue | null>(null);

export function useAppData(): AppDataValue {
  const v = useContext(AppDataContext);
  if (!v) throw new Error('useAppData outside provider');
  return v;
}

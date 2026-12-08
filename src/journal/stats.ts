import type { CountryMeta } from '../data/countries';
import { distanceKm } from '../lib/geo';
import type { CountryMark, Place } from './types';

export const WORLD_COUNTRIES = 195;
export const CONTINENTS = ['Africa', 'Antarctica', 'Asia', 'Europe', 'North America', 'Oceania', 'South America'];

export interface JournalStats {
  visitedPlaces: Place[];
  bucketPlaces: Place[];
  countries: string[];
  continents: string[];
  worldPct: number;
  totalVisits: number;
  photos: number;
  /** Round trips from home, one per logged visit. */
  totalKm: number;
  farthest: { place: Place; km: number } | null;
  mostVisited: { place: Place; visits: number } | null;
  dreamsComeTrue: number;
  southernmost: number | null;
  northernmost: number | null;
}

export function computeStats(input: {
  places: Place[];
  countryMarks: CountryMark[];
  photoCount: number;
  home: { lat: number; lon: number } | undefined;
  meta: Map<string, CountryMeta>;
}): JournalStats {
  const { places, countryMarks, photoCount, home, meta } = input;
  const visitedPlaces = places.filter((p) => p.status === 'visited');
  const bucketPlaces = places.filter((p) => p.status === 'bucket');

  const countrySet = new Set<string>(countryMarks.map((c) => c.code));
  for (const p of visitedPlaces) if (p.countryCode) countrySet.add(p.countryCode);
  const countries = [...countrySet].sort();

  const continentSet = new Set<string>();
  for (const c of countries) {
    const cont = meta.get(c)?.continent;
    if (cont && CONTINENTS.includes(cont)) continentSet.add(cont);
  }

  let totalVisits = 0;
  let totalKm = 0;
  let farthest: JournalStats['farthest'] = null;
  let mostVisited: JournalStats['mostVisited'] = null;
  let southernmost: number | null = null;
  let northernmost: number | null = null;
  for (const p of visitedPlaces) {
    const visits = Math.max(1, p.visits.length);
    totalVisits += visits;
    if (home) {
      const km = distanceKm(home, p);
      totalKm += 2 * km * visits;
      if (!farthest || km > farthest.km) farthest = { place: p, km };
    }
    if (!mostVisited || visits > mostVisited.visits) mostVisited = { place: p, visits };
    southernmost = southernmost === null ? p.lat : Math.min(southernmost, p.lat);
    northernmost = northernmost === null ? p.lat : Math.max(northernmost, p.lat);
  }

  return {
    visitedPlaces,
    bucketPlaces,
    countries,
    continents: [...continentSet].sort(),
    worldPct: Math.min(100, (countries.length / WORLD_COUNTRIES) * 100),
    totalVisits,
    photos: photoCount,
    totalKm,
    farthest,
    mostVisited,
    dreamsComeTrue: visitedPlaces.filter((p) => p.fromBucket).length,
    southernmost,
    northernmost,
  };
}

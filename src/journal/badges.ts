import type { CountryMeta } from '../data/countries';
import type { JournalStats } from './stats';

export interface Badge {
  id: string;
  icon: string;
  title: string;
  description: string;
  /** [current, target] — unlocked when current >= target. */
  progress: (s: JournalStats, meta: Map<string, CountryMeta>) => [number, number];
}

export interface BadgeResult {
  badge: Badge;
  current: number;
  target: number;
  unlocked: boolean;
}

const MAGHREB = ['MA', 'DZ', 'TN', 'LY', 'MR'];
const MEDITERRANEAN = [
  'ES', 'FR', 'MC', 'IT', 'MT', 'SI', 'HR', 'BA', 'ME', 'AL', 'GR', 'TR', 'CY', 'SY', 'LB', 'IL', 'PS', 'EG', 'LY', 'TN', 'DZ', 'MA',
];
const ISLAND_NATIONS = [
  'IS', 'IE', 'GB', 'MT', 'CY', 'JP', 'PH', 'ID', 'LK', 'MV', 'MU', 'SC', 'MG', 'CV', 'ST', 'KM', 'CU', 'JM', 'HT', 'DO', 'BS',
  'BB', 'TT', 'LC', 'GD', 'VC', 'AG', 'KN', 'DM', 'NZ', 'FJ', 'PG', 'SB', 'VU', 'WS', 'TO', 'KI', 'TV', 'NR', 'PW', 'FM', 'MH',
  'TW', 'SG', 'BH', 'TL', 'BN',
];

const count = (s: JournalStats, list: string[]) => s.countries.filter((c) => list.includes(c)).length;
const continentCount = (s: JournalStats, meta: Map<string, CountryMeta>, continent: string) =>
  s.countries.filter((c) => meta.get(c)?.continent === continent).length;

export const BADGES: Badge[] = [
  { id: 'first-steps', icon: '👣', title: 'First steps', description: 'Log your first place', progress: (s) => [s.visitedPlaces.length, 1] },
  { id: 'explorer-5', icon: '🧭', title: 'Explorer', description: 'Visit 5 countries', progress: (s) => [s.countries.length, 5] },
  { id: 'globetrotter-10', icon: '🌍', title: 'Globetrotter', description: 'Visit 10 countries', progress: (s) => [s.countries.length, 10] },
  { id: 'world-citizen-25', icon: '🌐', title: 'World citizen', description: 'Visit 25 countries', progress: (s) => [s.countries.length, 25] },
  { id: 'legend-50', icon: '🏆', title: 'Legend', description: 'Visit 50 countries', progress: (s) => [s.countries.length, 50] },
  { id: 'three-continents', icon: '🗺️', title: 'Continental', description: 'Set foot on 3 continents', progress: (s) => [s.continents.length, 3] },
  { id: 'five-continents', icon: '🌏', title: 'Five rings', description: 'Set foot on 5 continents', progress: (s) => [s.continents.length, 5] },
  {
    id: 'euro-tour',
    icon: '🚆',
    title: 'Euro tour',
    description: 'Visit 10 European countries',
    progress: (s, m) => [continentCount(s, m, 'Europe'), 10],
  },
  { id: 'maghreb', icon: '🕌', title: 'Maghreb explorer', description: 'Visit 3 Maghreb countries', progress: (s) => [count(s, MAGHREB), 3] },
  { id: 'mediterranean', icon: '⛵', title: 'Mare Nostrum', description: 'Visit 5 Mediterranean countries', progress: (s) => [count(s, MEDITERRANEAN), 5] },
  { id: 'island-hopper', icon: '🏝️', title: 'Island hopper', description: 'Visit 3 island nations', progress: (s) => [count(s, ISLAND_NATIONS), 3] },
  {
    id: 'long-haul',
    icon: '✈️',
    title: 'Long hauler',
    description: 'Visit a place 5,000 km from home',
    progress: (s) => [Math.round(s.farthest?.km ?? 0), 5000],
  },
  {
    id: 'antipodes',
    icon: '🥝',
    title: 'Other side of the world',
    description: 'Visit a place 15,000 km from home',
    progress: (s) => [Math.round(s.farthest?.km ?? 0), 15000],
  },
  {
    id: 'southern',
    icon: '🧭',
    title: 'Down under',
    description: 'Cross into the southern hemisphere',
    progress: (s) => [s.southernmost !== null && s.southernmost < 0 ? 1 : 0, 1],
  },
  {
    id: 'arctic',
    icon: '🐻‍❄️',
    title: 'Arctic circle',
    description: 'Visit a place north of 66.5°N',
    progress: (s) => [s.northernmost !== null && s.northernmost > 66.5 ? 1 : 0, 1],
  },
  {
    id: 'homecoming',
    icon: '🏡',
    title: 'Home away from home',
    description: 'Visit the same place 5 times',
    progress: (s) => [s.mostVisited?.visits ?? 0, 5],
  },
  {
    id: 'frequent-flyer',
    icon: '🎫',
    title: 'Frequent flyer',
    description: 'Fly 100,000 km (round trips from home)',
    progress: (s) => [Math.round(s.totalKm), 100000],
  },
  { id: 'dream', icon: '⭐', title: 'Dream come true', description: 'Visit a place from your bucket list', progress: (s) => [s.dreamsComeTrue, 1] },
  { id: 'dreamer', icon: '💭', title: 'Dreamer', description: 'Add 10 places to your bucket list', progress: (s) => [s.bucketPlaces.length, 10] },
  { id: 'shutterbug', icon: '📷', title: 'Shutterbug', description: 'Add 10 photos', progress: (s) => [s.photos, 10] },
  { id: 'photographer', icon: '🎞️', title: 'Photographer', description: 'Add 100 photos', progress: (s) => [s.photos, 100] },
];

export function evaluateBadges(stats: JournalStats, meta: Map<string, CountryMeta>): BadgeResult[] {
  return BADGES.map((badge) => {
    const [current, target] = badge.progress(stats, meta);
    return { badge, current: Math.min(current, target), target, unlocked: current >= target };
  });
}

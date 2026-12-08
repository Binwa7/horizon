import { describe, expect, it } from 'vitest';
import { evaluateBadges } from '../journal/badges';
import { computeStats } from '../journal/stats';
import type { Place } from '../journal/types';

const meta = new Map(
  [
    ['FR', 'France', 'Europe'],
    ['MA', 'Morocco', 'Africa'],
    ['TN', 'Tunisia', 'Africa'],
    ['DZ', 'Algeria', 'Africa'],
    ['JP', 'Japan', 'Asia'],
    ['AU', 'Australia', 'Oceania'],
  ].map(([code, name, continent]) => [code, { code, name, continent }]),
);
const home = { lat: 43.66, lon: 7.22 }; // Nice

const place = (p: Partial<Place> & Pick<Place, 'name' | 'countryCode' | 'lat' | 'lon'>): Place => ({
  id: p.name,
  status: 'visited',
  visits: ['2025-07-01'],
  note: '',
  createdAt: 0,
  ...p,
});

describe('journal stats & badges', () => {
  it('counts countries from places and manual marks, once each', () => {
    const s = computeStats({
      places: [
        place({ name: 'Rabat', countryCode: 'MA', lat: 34.02, lon: -6.84, visits: ['2024-07-01', '2025-07-01', '2025-12-20'] }),
        place({ name: 'Fes', countryCode: 'MA', lat: 34.03, lon: -5.0 }),
        place({ name: 'Tokyo', countryCode: 'JP', lat: 35.68, lon: 139.69, status: 'bucket', visits: [] }),
      ],
      countryMarks: [{ code: 'FR', addedAt: 0 }, { code: 'MA', addedAt: 0 }],
      photoCount: 3,
      home,
      meta,
    });
    expect(s.countries).toEqual(['FR', 'MA']);
    expect(s.continents).toEqual(['Africa', 'Europe']);
    expect(s.totalVisits).toBe(4);
    expect(s.mostVisited?.place.name).toBe('Rabat');
    expect(s.bucketPlaces).toHaveLength(1);
    expect(s.farthest!.km).toBeGreaterThan(1500);
    expect(s.totalKm).toBeGreaterThan(4 * 2 * 1500);
  });

  it('unlocks badges', () => {
    const s = computeStats({
      places: [
        place({ name: 'Rabat', countryCode: 'MA', lat: 34.02, lon: -6.84, visits: ['1', '2', '3', '4', '5'] }),
        place({ name: 'Tunis', countryCode: 'TN', lat: 36.8, lon: 10.18 }),
        place({ name: 'Algiers', countryCode: 'DZ', lat: 36.75, lon: 3.06 }),
        place({ name: 'Sydney', countryCode: 'AU', lat: -33.87, lon: 151.21, fromBucket: true }),
      ],
      countryMarks: [],
      photoCount: 0,
      home,
      meta,
    });
    const on = new Set(evaluateBadges(s, meta).filter((b) => b.unlocked).map((b) => b.badge.id));
    for (const id of ['first-steps', 'maghreb', 'homecoming', 'long-haul', 'antipodes', 'southern', 'dream'])
      expect(on.has(id), id).toBe(true);
    for (const id of ['explorer-5', 'arctic', 'shutterbug']) expect(on.has(id), id).toBe(false);
  });

  it('handles an empty journal', () => {
    const s = computeStats({ places: [], countryMarks: [], photoCount: 0, home, meta });
    expect(s.countries).toEqual([]);
    expect(s.farthest).toBeNull();
    expect(evaluateBadges(s, meta).every((b) => !b.unlocked)).toBe(true);
  });
});

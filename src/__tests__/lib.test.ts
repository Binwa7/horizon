import { describe, expect, it } from 'vitest';
import { aviasalesUrl, googleFlightsUrl, skyscannerUrl } from '../flights/links';
import { addDays, addMonths, daysInMonth, weekdayMon } from '../lib/dates';
import { distanceKm, greatCircle } from '../lib/geo';
import { priceBreaks, tierOf } from '../map/pills';

describe('geo', () => {
  it('measures Nice → Rabat ≈ 1,630 km', () => {
    const km = distanceKm({ lat: 43.66, lon: 7.22 }, { lat: 34.05, lon: -6.75 });
    expect(km).toBeGreaterThan(1550);
    expect(km).toBeLessThan(1700);
  });
  it('unwraps great circles across the antimeridian', () => {
    const pts = greatCircle([170, 0], [-170, 0], 10);
    for (let i = 1; i < pts.length; i++) expect(Math.abs(pts[i][0] - pts[i - 1][0])).toBeLessThan(180);
  });
});

describe('dates', () => {
  it('does calendar arithmetic', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(addMonths('2026-11', 3)).toBe('2027-02');
    expect(daysInMonth('2028-02')).toBe(29);
    expect(weekdayMon('2026-12-11')).toBe(4); // Friday
  });
});

describe('booking links', () => {
  const p = { origin: 'NCE', destination: 'RBA', depart: '2027-03-05', ret: '2027-03-12', direct: true };
  it('builds search URLs with the dates', () => {
    expect(skyscannerUrl(p)).toContain('/nce/rba/270305/270312/');
    expect(skyscannerUrl(p)).toContain('stops=');
    expect(aviasalesUrl(p)).toBe('https://www.aviasales.com/search/NCE0503RBA12031');
    expect(decodeURIComponent(googleFlightsUrl(p))).toContain('Flights from NCE to RBA on 2027-03-05 through 2027-03-12 nonstop');
    expect(decodeURIComponent(googleFlightsUrl({ ...p, ret: undefined }))).toContain('one way');
  });
});

describe('price tiers', () => {
  it('splits prices into five groups, cheapest = 0', () => {
    const prices = Array.from({ length: 100 }, (_, i) => i + 1);
    const b = priceBreaks(prices);
    expect(b).toHaveLength(4);
    expect(tierOf(1, b)).toBe(0);
    expect(tierOf(100, b)).toBe(4);
  });
});

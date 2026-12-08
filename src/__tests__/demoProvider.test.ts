import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseAirports } from '../data/airports';
import { DemoProvider } from '../flights/demoProvider';
import type { SearchParams } from '../flights/types';
import { addDays, daysBetween, weekdayMon } from '../lib/dates';

const data = parseAirports(JSON.parse(readFileSync('public/data/airports.json', 'utf8')).rows);
const NOW = '2026-12-08';
const provider = new DemoProvider(data, () => NOW);
const base: SearchParams = { origin: 'NCE', tripType: 'return', stops: 'any', when: { mode: 'anytime' }, tripLength: 'any', currency: 'EUR' };

describe('DemoProvider', () => {
  it('finds hundreds of destinations from Nice, cheapest first, including Rabat', async () => {
    const deals = await provider.search(base);
    expect(deals.length).toBeGreaterThan(300);
    for (let i = 1; i < deals.length; i++) expect(deals[i].price).toBeGreaterThanOrEqual(deals[i - 1].price);
    expect(deals.find((d) => d.destCode === 'RBA')).toBeDefined();
    expect(deals.some((d) => d.countryCode === 'FR' && d.cityName === 'Nice')).toBe(false);
  });

  it('is deterministic for the same day', async () => {
    const a = await provider.search(base);
    const b = await provider.search(base);
    expect(a).toEqual(b);
  });

  it('prices are plausible: short-haul cheaper than long-haul on average', async () => {
    const deals = await provider.search(base);
    const paris = deals.find((d) => d.destCode === 'CDG' || d.cityName === 'Paris')!;
    const sydney = deals.find((d) => d.cityName === 'Sydney')!;
    expect(paris.price).toBeLessThan(400);
    expect(sydney.price).toBeGreaterThan(600);
  });

  it('respects the direct-only filter', async () => {
    const all = await provider.search(base);
    const direct = await provider.search({ ...base, stops: 'direct' });
    expect(direct.length).toBeGreaterThan(20);
    expect(direct.length).toBeLessThan(all.length);
    expect(direct.every((d) => d.stops === 0)).toBe(true);
    const max1 = await provider.search({ ...base, stops: 'max1' });
    expect(max1.every((d) => d.stops <= 1)).toBe(true);
  });

  it('one-way has no return date and is cheaper than return', async () => {
    const ow = await provider.search({ ...base, tripType: 'oneway' });
    expect(ow.every((d) => d.returnDate === undefined)).toBe(true);
    const rt = await provider.search(base);
    const median = (xs: number[]) => xs.sort((a, b) => a - b)[Math.floor(xs.length / 2)];
    expect(median(ow.map((d) => d.price))).toBeLessThan(median(rt.map((d) => d.price)));
  });

  it('weekend trips leave on Friday and come back Sunday', async () => {
    const deals = await provider.search({ ...base, tripLength: 'weekend' });
    for (const d of deals.slice(0, 50)) {
      expect(weekdayMon(d.departDate)).toBe(4);
      expect(daysBetween(d.departDate, d.returnDate!)).toBe(2);
    }
  });

  it('month and specific dates are honoured', async () => {
    const march = await provider.search({ ...base, when: { mode: 'month', month: '2027-03' } });
    expect(march.every((d) => d.departDate.startsWith('2027-03'))).toBe(true);
    const depart = addDays(NOW, 30);
    const ret = addDays(depart, 5);
    const exact = await provider.search({ ...base, when: { mode: 'dates', depart, ret } });
    expect(exact.every((d) => d.departDate === depart && d.returnDate === ret)).toBe(true);
  });

  it('never returns dates in the past', async () => {
    const deals = await provider.search({ ...base, when: { mode: 'month', month: '2026-12' } });
    expect(deals.every((d) => d.departDate > NOW)).toBe(true);
  });

  it('calendar gives one price per future day', async () => {
    const days = await provider.calendar({ ...base, destination: 'RBA', month: '2027-02' });
    expect(days).toHaveLength(28);
    expect(new Set(days.map((d) => d.date)).size).toBe(28);
    expect(days.every((d) => d.price > 0 && d.returnDate)).toBe(true);
  });

  it('converts currency', async () => {
    const eur = await provider.search(base);
    const mad = await provider.search({ ...base, currency: 'MAD' });
    const e = eur.find((d) => d.destCode === 'RBA')!;
    const m = mad.find((d) => d.destCode === 'RBA')!;
    expect(m.price / e.price).toBeGreaterThan(10);
    expect(m.currency).toBe('MAD');
  });
});

import type { AirportData, City } from '../data/airports';
import { addDays, daysBetween, daysInMonth, fromISO, today, weekdayMon } from '../lib/dates';
import { distanceKm } from '../lib/geo';
import { rand, rng } from '../lib/random';
import { bookingLinks } from './links';
import {
  TRIP_NIGHTS,
  stopsAllowed,
  type CalendarDay,
  type CalendarParams,
  type Deal,
  type FlightProvider,
  type SearchParams,
} from './types';

/**
 * Demo prices: a deterministic model that *looks* like real fares (distance, season,
 * weekday, lead time, low-cost routes, daily drift) so the whole app can be used
 * without an API key. Not real data — the UI labels it as demo.
 */

/** Rough conversion so demo prices make sense in other currencies. */
export const DEMO_RATES: Record<string, number> = { EUR: 1, USD: 1.08, GBP: 0.85, CHF: 0.94, MAD: 10.8, CAD: 1.5 };

const SEASON = [0.85, 0.82, 0.92, 1.0, 1.0, 1.12, 1.35, 1.4, 1.0, 0.94, 0.88, 1.15];

interface Route {
  key: string;
  origin: City;
  dest: City;
  km: number;
  hasDirect: boolean;
  lowCost: boolean;
  baseFactor: number;
}

export function makeRoute(origin: City, dest: City): Route | null {
  const km = distanceKm(origin, dest);
  if (km < 150) return null; // too close to fly
  const key = `${origin.code}-${dest.code}`;
  let pExist = dest.large ? 0.95 : km < 1500 ? 0.55 : km < 4000 ? 0.3 : 0.08;
  if (!origin.large) pExist *= 0.6;
  // Big airports within medium-haul range are always connected (at least via a stop).
  const alwaysLinked = origin.large && dest.large && km < 5000;
  if (!alwaysLinked && rand(`${key}:exists`) >= pExist) return null;
  let pDirect = km < 1200 ? 0.75 : km < 3000 ? 0.55 : km < 6000 ? 0.3 : km < 9500 ? 0.14 : 0.02;
  if (!dest.large) pDirect *= 0.6;
  return {
    key,
    origin,
    dest,
    km,
    hasDirect: rand(`${key}:direct`) < pDirect,
    lowCost: km < 3200 && rand(`${key}:lcc`) < 0.4,
    baseFactor: 0.8 + rand(`${key}:base`) * 0.5,
  };
}

function stopOptions(route: Route): number[] {
  const opts = route.hasDirect ? [0, 1] : [1];
  if (route.km > 5000) opts.push(2);
  return opts;
}

/** Price of one itinerary, in EUR. */
export function quote(route: Route, depart: string, nights: number | undefined, stops: number, now: string): number {
  const { km, key } = route;
  let p = km < 800 ? 30 + km * 0.07 : km < 3000 ? 35 + km * 0.065 : 110 + km * 0.052;
  p *= route.baseFactor;
  if (stops === 0 && route.lowCost) p *= 0.5;
  if (km < 3000) p *= stops === 0 ? 1 : 1.3 + stops * 0.1;
  else p *= stops === 0 ? 1.15 : stops === 1 ? 0.95 : 0.85;

  p *= SEASON[fromISO(depart).getMonth()];
  const wd = weekdayMon(depart);
  if (wd === 4 || wd === 6) p *= 1.12;
  if (wd === 1 || wd === 2) p *= 0.92;

  const lead = daysBetween(now, depart);
  if (lead < 7) p *= 1.5;
  else if (lead < 21) p *= 1.2;
  else if (lead > 150) p *= 1.05;

  p *= 0.75 + rand(`${key}:${depart}:${stops}:n`) * 0.55;
  p *= 0.92 + rand(`${key}:${now}:drift`) * 0.16; // prices move a little every day

  if (nights !== undefined) p *= 1.7 + rand(`${key}:${depart}:${nights}:r`) * 0.25;
  return Math.max(9, p);
}

function durationMin(route: Route, stops: number, seed: string): number {
  return Math.round(route.km / 13 + 40 + stops * (80 + rand(seed) * 140));
}

/** Candidate departure dates for a search. */
function candidateDates(params: SearchParams, route: Route, now: string): string[] {
  const r = rng(`${route.key}:${params.when.mode}:${now}`);
  const first = addDays(now, 1);
  const { when } = params;
  let dates: string[] = [];
  if (when.mode === 'dates') dates = [when.depart];
  else if (when.mode === 'month') {
    const n = daysInMonth(when.month);
    for (let i = 0; i < 8; i++) dates.push(`${when.month}-${String(1 + Math.floor(r() * n)).padStart(2, '0')}`);
  } else {
    for (let i = 0; i < 12; i++) dates.push(addDays(now, 7 + Math.floor(r() * 173)));
  }
  if (params.tripType === 'return' && params.tripLength === 'weekend' && when.mode !== 'dates') {
    // snap to the Friday of that week (or the next one)
    dates = dates.map((d) => addDays(d, (4 - weekdayMon(d) + 7) % 7));
  }
  return [...new Set(dates)].filter((d) => d >= first);
}

function nightsFor(params: SearchParams, depart: string, seed: string): number | undefined {
  if (params.tripType === 'oneway') return undefined;
  if (params.when.mode === 'dates' && params.when.ret) return Math.max(1, daysBetween(depart, params.when.ret));
  if (params.tripLength === 'weekend') return 2;
  const [min, max] = TRIP_NIGHTS[params.tripLength];
  return min + Math.floor(rand(seed) * (max - min + 1));
}

export class DemoProvider implements FlightProvider {
  readonly kind = 'demo' as const;

  constructor(
    private readonly data: AirportData,
    private readonly now: () => string = today,
  ) {}

  private originCity(code: string): City {
    const c = this.data.cityByAirport.get(code);
    if (!c) throw new Error(`Unknown airport ${code}`);
    return c;
  }

  async search(params: SearchParams): Promise<Deal[]> {
    const now = this.now();
    const origin = this.originCity(params.origin);
    const rate = DEMO_RATES[params.currency] ?? 1;
    const deals: Deal[] = [];
    for (const dest of this.data.cities) {
      if (dest === origin) continue;
      const route = makeRoute(origin, dest);
      if (!route) continue;
      let best: { price: number; depart: string; nights?: number; stops: number } | undefined;
      for (const depart of candidateDates(params, route, now)) {
        const nights = nightsFor(params, depart, `${route.key}:${depart}:nights`);
        for (const stops of stopOptions(route)) {
          if (!stopsAllowed(params.stops, stops)) continue;
          const price = quote(route, depart, nights, stops, now);
          if (!best || price < best.price) best = { price, depart, nights, stops };
        }
      }
      if (!best) continue;
      const returnDate = best.nights !== undefined ? addDays(best.depart, best.nights) : undefined;
      deals.push({
        destCode: dest.code,
        cityName: dest.name,
        countryCode: dest.country,
        lat: dest.lat,
        lon: dest.lon,
        price: Math.round(best.price * rate),
        currency: params.currency,
        departDate: best.depart,
        returnDate,
        stops: best.stops,
        durationMin: durationMin(route, best.stops, `${route.key}:${best.depart}:dur`),
        link: bookingLinks({
          origin: params.origin,
          destination: dest.code,
          depart: best.depart,
          ret: returnDate,
          direct: best.stops === 0,
          currency: params.currency,
        })[0].url,
      });
    }
    return deals.sort((a, b) => a.price - b.price);
  }

  async calendar(params: CalendarParams): Promise<CalendarDay[]> {
    const now = this.now();
    const origin = this.originCity(params.origin);
    const dest = this.data.cityByAirport.get(params.destination);
    if (!dest) return [];
    const route = makeRoute(origin, dest);
    if (!route) return [];
    const rate = DEMO_RATES[params.currency] ?? 1;
    const days: CalendarDay[] = [];
    const n = daysInMonth(params.month);
    for (let i = 1; i <= n; i++) {
      const date = `${params.month}-${String(i).padStart(2, '0')}`;
      if (date <= now) continue;
      const nights = nightsFor({ ...params, when: { mode: 'anytime' } }, date, `${route.key}:${date}:nights`);
      let best: CalendarDay | undefined;
      for (const stops of stopOptions(route)) {
        if (!stopsAllowed(params.stops, stops)) continue;
        const price = Math.round(quote(route, date, nights, stops, now) * rate);
        if (!best || price < best.price)
          best = { date, price, stops, returnDate: nights !== undefined ? addDays(date, nights) : undefined };
      }
      if (best) days.push(best);
    }
    return days;
  }
}

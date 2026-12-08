/**
 * Turns Travelpayouts "prices_for_dates" rows into the app's Deal / CalendarDay shapes.
 * Pure functions: no network, so they are unit-tested in the app's test suite.
 */

export type StopsFilter = 'direct' | 'max1' | 'any';
export type TripLength = 'any' | 'weekend' | 'short' | 'week' | 'long';

export interface TpTicket {
  origin: string;
  destination: string;
  origin_airport?: string;
  destination_airport?: string;
  price: number;
  airline?: string;
  flight_number?: string | number;
  departure_at: string; // ISO datetime
  return_at?: string;
  transfers: number;
  return_transfers?: number;
  duration?: number;
  duration_to?: number;
  link?: string;
}

export interface TpCity {
  code: string;
  name: string | null;
  country_code: string;
  coordinates: { lat: number; lon: number } | null;
}

export interface Deal {
  destCode: string;
  cityName: string;
  countryCode: string;
  lat: number;
  lon: number;
  price: number;
  currency: string;
  departDate: string;
  returnDate?: string;
  stops: number;
  airline?: string;
  durationMin?: number;
  link?: string;
}

export interface CalendarDay {
  date: string;
  price: number;
  stops: number;
  returnDate?: string;
}

const TRIP_NIGHTS: Record<TripLength, [number, number]> = {
  any: [0, 365],
  weekend: [1, 3],
  short: [3, 5],
  week: [6, 9],
  long: [10, 60],
};

const day = (iso: string) => iso.slice(0, 10);
const nights = (a: string, b: string) => Math.round((Date.parse(day(b)) - Date.parse(day(a))) / 86400000);

export function ticketMatches(t: TpTicket, stops: StopsFilter, tripLength: TripLength, isReturn: boolean): boolean {
  const worst = Math.max(t.transfers ?? 0, t.return_transfers ?? 0);
  if (stops === 'direct' && worst > 0) return false;
  if (stops === 'max1' && worst > 1) return false;
  if (isReturn && tripLength !== 'any') {
    if (!t.return_at) return false;
    const n = nights(t.departure_at, t.return_at);
    const [min, max] = TRIP_NIGHTS[tripLength];
    if (n < min || n > max) return false;
    if (tripLength === 'weekend') {
      const wd = new Date(`${day(t.departure_at)}T12:00:00Z`).getUTCDay();
      if (wd !== 5 && wd !== 6) return false; // leave Friday or Saturday
    }
  }
  return true;
}

export function bookingLink(t: TpTicket, marker?: string): string | undefined {
  if (!t.link) return undefined;
  const url = new URL(t.link, 'https://www.aviasales.com');
  if (marker) url.searchParams.set('marker', marker);
  return url.toString();
}

export function toDeals(
  tickets: TpTicket[],
  cities: Map<string, TpCity>,
  opts: { stops: StopsFilter; tripLength: TripLength; isReturn: boolean; currency: string; marker?: string },
): Deal[] {
  const best = new Map<string, TpTicket>();
  for (const t of tickets) {
    if (!ticketMatches(t, opts.stops, opts.tripLength, opts.isReturn)) continue;
    const cur = best.get(t.destination);
    if (!cur || t.price < cur.price) best.set(t.destination, t);
  }
  const deals: Deal[] = [];
  for (const [code, t] of best) {
    const city = cities.get(code);
    if (!city?.coordinates) continue; // can't place it on the map
    deals.push({
      destCode: code,
      cityName: city.name ?? code,
      countryCode: city.country_code,
      lat: city.coordinates.lat,
      lon: city.coordinates.lon,
      price: Math.round(t.price),
      currency: opts.currency.toUpperCase(),
      departDate: day(t.departure_at),
      returnDate: t.return_at ? day(t.return_at) : undefined,
      stops: Math.max(t.transfers ?? 0, t.return_transfers ?? 0),
      airline: t.airline,
      durationMin: t.duration_to ?? t.duration,
      link: bookingLink(t, opts.marker),
    });
  }
  return deals.sort((a, b) => a.price - b.price);
}

export function toCalendar(
  tickets: TpTicket[],
  opts: { stops: StopsFilter; tripLength: TripLength; isReturn: boolean; month: string },
): CalendarDay[] {
  const best = new Map<string, TpTicket>();
  for (const t of tickets) {
    const d = day(t.departure_at);
    if (!d.startsWith(opts.month)) continue;
    if (!ticketMatches(t, opts.stops, opts.tripLength, opts.isReturn)) continue;
    const cur = best.get(d);
    if (!cur || t.price < cur.price) best.set(d, t);
  }
  return [...best.entries()]
    .map(([date, t]) => ({
      date,
      price: Math.round(t.price),
      stops: Math.max(t.transfers ?? 0, t.return_transfers ?? 0),
      returnDate: t.return_at ? day(t.return_at) : undefined,
    }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

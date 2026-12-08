export type StopsFilter = 'direct' | 'max1' | 'any';
export type TripType = 'return' | 'oneway';
export type TripLength = 'any' | 'weekend' | 'short' | 'week' | 'long';

export type When =
  | { mode: 'anytime' }
  | { mode: 'month'; month: string } // YYYY-MM
  | { mode: 'dates'; depart: string; ret?: string }; // YYYY-MM-DD

export interface SearchParams {
  origin: string; // IATA airport or city code
  tripType: TripType;
  stops: StopsFilter;
  when: When;
  tripLength: TripLength;
  currency: string;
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
  /** Direct booking link for this exact fare, when the data source provides one. */
  link?: string;
}

export interface CalendarDay {
  date: string;
  price: number;
  stops: number;
  returnDate?: string;
}

export interface CalendarParams extends SearchParams {
  destination: string;
  month: string;
}

export interface FlightProvider {
  readonly kind: 'demo' | 'live';
  search(params: SearchParams, signal?: AbortSignal): Promise<Deal[]>;
  calendar(params: CalendarParams, signal?: AbortSignal): Promise<CalendarDay[]>;
}

/** Nights allowed for each trip-length preset. */
export const TRIP_NIGHTS: Record<TripLength, [number, number]> = {
  any: [2, 14],
  weekend: [1, 3],
  short: [3, 5],
  week: [6, 9],
  long: [10, 21],
};

export function stopsAllowed(filter: StopsFilter, stops: number): boolean {
  return filter === 'any' || (filter === 'direct' ? stops === 0 : stops <= 1);
}

import { distanceKm } from '../lib/geo';

export interface Airport {
  iata: string;
  name: string;
  city: string;
  country: string;
  lat: number;
  lon: number;
  large: boolean;
}

/** A city reachable by air: one representative airport per city name + country. */
export interface City {
  code: string; // IATA of its main airport
  name: string;
  country: string;
  lat: number;
  lon: number;
  large: boolean;
  airports: string[];
}

export interface AirportData {
  airports: Airport[];
  byIata: Map<string, Airport>;
  cities: City[];
  cityByAirport: Map<string, City>;
}

type Row = [string, string, string, string, number, number, number];

export function parseAirports(rows: Row[]): AirportData {
  const airports: Airport[] = rows.map(([iata, name, city, country, lat, lon, large]) => ({
    iata,
    name,
    city,
    country,
    lat,
    lon,
    large: large === 1,
  }));
  const byIata = new Map(airports.map((a) => [a.iata, a]));
  const cityMap = new Map<string, City>();
  // rows are sorted large-first, so the first airport seen becomes the city's main one
  for (const a of airports) {
    const key = `${a.city.toLowerCase()}|${a.country}`;
    const c = cityMap.get(key);
    if (c && distanceKm(c, a) < 80) {
      c.airports.push(a.iata);
    } else if (!c) {
      cityMap.set(key, { code: a.iata, name: a.city, country: a.country, lat: a.lat, lon: a.lon, large: a.large, airports: [a.iata] });
    } else {
      // same name, far away (e.g. two "San Jose"): keep as its own city
      cityMap.set(`${key}|${a.iata}`, { code: a.iata, name: a.city, country: a.country, lat: a.lat, lon: a.lon, large: a.large, airports: [a.iata] });
    }
  }
  const cities = [...cityMap.values()];
  const cityByAirport = new Map<string, City>();
  for (const c of cities) for (const i of c.airports) cityByAirport.set(i, c);
  return { airports, byIata, cities, cityByAirport };
}

let loading: Promise<AirportData> | undefined;

export function loadAirports(): Promise<AirportData> {
  loading ??= fetch(new URL('data/airports.json', document.baseURI))
    .then((r) => {
      if (!r.ok) throw new Error(`airports.json: HTTP ${r.status}`);
      return r.json();
    })
    .then((j: { rows: Row[] }) => parseAirports(j.rows));
  return loading;
}

const norm = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();

/** Search airports by IATA code, city or airport name. Large airports rank first. */
export function searchAirports(data: AirportData, query: string, limit = 8): Airport[] {
  const q = norm(query.trim());
  if (!q) return [];
  const scored: { a: Airport; s: number }[] = [];
  for (const a of data.airports) {
    let s = 0;
    if (a.iata.toLowerCase() === q) s = 100;
    else if (norm(a.city).startsWith(q)) s = 60;
    else if (norm(a.name).includes(q)) s = 30;
    else if (norm(a.city).includes(q)) s = 25;
    if (s) scored.push({ a, s: s + (a.large ? 10 : 0) });
  }
  return scored.sort((x, y) => y.s - x.s).slice(0, limit).map((x) => x.a);
}

/** Search cities (for the journal). */
export function searchCities(data: AirportData, query: string, limit = 8): City[] {
  const q = norm(query.trim());
  if (!q) return [];
  const scored: { c: City; s: number }[] = [];
  for (const c of data.cities) {
    const n = norm(c.name);
    let s = 0;
    if (n === q) s = 100;
    else if (n.startsWith(q)) s = 60;
    else if (n.includes(q)) s = 25;
    else if (c.airports.some((i) => i.toLowerCase() === q)) s = 50;
    if (s) scored.push({ c, s: s + (c.large ? 10 : 0) });
  }
  return scored.sort((x, y) => y.s - x.s).slice(0, limit).map((x) => x.c);
}

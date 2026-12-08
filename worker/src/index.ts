/**
 * Horizon price proxy: a Cloudflare Worker that keeps your Travelpayouts API key
 * secret and turns the Aviasales Data API into the shape the app expects.
 *
 *   GET /search?origin=NCE&tripType=return&stops=any&tripLength=any&currency=EUR[&month=2027-03][&depart=…&ret=…]
 *   GET /calendar?origin=NCE&destination=RBA&month=2027-03&tripType=return&stops=any&tripLength=any&currency=EUR
 *
 * Secrets / vars (see worker/README.md):
 *   TRAVELPAYOUTS_TOKEN  (secret, required)
 *   ALLOWED_ORIGINS      comma-separated origins allowed by CORS, e.g. "https://you.github.io,http://localhost:5173"
 *   TRAVELPAYOUTS_MARKER (optional) your affiliate marker, added to booking links
 */
import { toCalendar, toDeals, type StopsFilter, type TpCity, type TpTicket, type TripLength } from './normalize';

interface Env {
  TRAVELPAYOUTS_TOKEN: string;
  ALLOWED_ORIGINS?: string;
  TRAVELPAYOUTS_MARKER?: string;
}

declare const caches: CacheStorage & { default: Cache };

const API = 'https://api.travelpayouts.com';
const CACHE_SECONDS = 60 * 60; // prices are cached data anyway; refresh hourly

let citiesPromise: Promise<Map<string, TpCity>> | undefined;

function loadCities(): Promise<Map<string, TpCity>> {
  citiesPromise ??= fetch(`${API}/data/en/cities.json`, { cf: { cacheTtl: 86400, cacheEverything: true } } as RequestInit)
    .then((r) => {
      if (!r.ok) throw new Error(`cities.json HTTP ${r.status}`);
      return r.json() as Promise<TpCity[]>;
    })
    .then((list) => new Map(list.map((c) => [c.code, c])))
    .catch((e) => {
      citiesPromise = undefined;
      throw e;
    });
  return citiesPromise;
}

async function pricesForDates(env: Env, q: Record<string, string | undefined>): Promise<TpTicket[]> {
  const url = new URL(`${API}/aviasales/v3/prices_for_dates`);
  for (const [k, v] of Object.entries(q)) if (v !== undefined && v !== '') url.searchParams.set(k, v);
  url.searchParams.set('token', env.TRAVELPAYOUTS_TOKEN);
  const res = await fetch(url, { headers: { 'Accept-Encoding': 'gzip' } });
  if (!res.ok) throw new HttpError(502, `Travelpayouts HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const body = (await res.json()) as { success: boolean; data?: TpTicket[]; error?: string };
  if (!body.success) throw new HttpError(502, `Travelpayouts error: ${body.error ?? 'unknown'}`);
  return body.data ?? [];
}

class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

const IATA = /^[A-Z]{3}$/;
const MONTH = /^\d{4}-\d{2}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

function readParams(url: URL) {
  const g = (k: string) => url.searchParams.get(k) ?? undefined;
  const origin = g('origin')?.toUpperCase();
  if (!origin || !IATA.test(origin)) throw new HttpError(400, 'origin must be an IATA code');
  const stops = (g('stops') ?? 'any') as StopsFilter;
  if (!['direct', 'max1', 'any'].includes(stops)) throw new HttpError(400, 'bad stops');
  const tripLength = (g('tripLength') ?? 'any') as TripLength;
  if (!['any', 'weekend', 'short', 'week', 'long'].includes(tripLength)) throw new HttpError(400, 'bad tripLength');
  const isReturn = g('tripType') !== 'oneway';
  const currency = (g('currency') ?? 'EUR').toLowerCase();
  if (!/^[a-z]{3}$/.test(currency)) throw new HttpError(400, 'bad currency');
  const month = g('month');
  const depart = g('depart');
  const ret = g('ret');
  if (month && !MONTH.test(month)) throw new HttpError(400, 'bad month');
  if (depart && !DATE.test(depart)) throw new HttpError(400, 'bad depart');
  if (ret && !DATE.test(ret)) throw new HttpError(400, 'bad ret');
  return { origin, stops, tripLength, isReturn, currency, month, depart, ret, destination: g('destination')?.toUpperCase() };
}

async function handle(url: URL, env: Env): Promise<unknown> {
  if (url.pathname === '/health') return { ok: true };
  if (!env.TRAVELPAYOUTS_TOKEN) throw new HttpError(500, 'TRAVELPAYOUTS_TOKEN is not set');
  const p = readParams(url);
  // The API filters direct flights itself; other stop/length rules are applied here,
  // so ask for every ticket (not just one per destination) when we need to filter.
  const needAll = p.stops === 'max1' || (p.isReturn && p.tripLength !== 'any');
  const common = {
    origin: p.origin,
    currency: p.currency,
    one_way: String(!p.isReturn),
    direct: String(p.stops === 'direct'),
    sorting: 'price',
    limit: '1000',
  };

  if (url.pathname === '/search') {
    const [tickets, cities] = await Promise.all([
      pricesForDates(env, {
        ...common,
        unique: String(!needAll),
        departure_at: p.depart ?? p.month,
        return_at: p.isReturn ? (p.ret ?? (p.depart ? undefined : p.month)) : undefined,
      }),
      loadCities(),
    ]);
    return { deals: toDeals(tickets, cities, { ...p, marker: env.TRAVELPAYOUTS_MARKER }) };
  }

  if (url.pathname === '/calendar') {
    if (!p.destination || !IATA.test(p.destination)) throw new HttpError(400, 'destination must be an IATA code');
    if (!p.month) throw new HttpError(400, 'month is required');
    const tickets = await pricesForDates(env, { ...common, destination: p.destination, departure_at: p.month });
    return { days: toCalendar(tickets, { ...p, month: p.month }) };
  }

  throw new HttpError(404, 'Not found');
}

function corsHeaders(req: Request, env: Env): Record<string, string> {
  const origin = req.headers.get('Origin');
  const allowed = (env.ALLOWED_ORIGINS ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  const ok = origin && (allowed.includes('*') || allowed.includes(origin));
  return ok ? { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'GET, OPTIONS', Vary: 'Origin' } : { Vary: 'Origin' };
}

export default {
  async fetch(req: Request, env: Env, ctx: { waitUntil(p: Promise<unknown>): void }): Promise<Response> {
    const cors = corsHeaders(req, env);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (req.method !== 'GET') return new Response('Method not allowed', { status: 405, headers: cors });

    const url = new URL(req.url);
    const cacheKey = new Request(url.toString(), { method: 'GET' });
    const cached = await caches.default.match(cacheKey);
    if (cached) {
      const res = new Response(cached.body, cached);
      for (const [k, v] of Object.entries(cors)) res.headers.set(k, v);
      return res;
    }

    try {
      const body = await handle(url, env);
      const res = new Response(JSON.stringify(body), {
        headers: { 'Content-Type': 'application/json', 'Cache-Control': `public, max-age=${CACHE_SECONDS}` },
      });
      if (url.pathname !== '/health') ctx.waitUntil(caches.default.put(cacheKey, res.clone()));
      for (const [k, v] of Object.entries(cors)) res.headers.set(k, v);
      return res;
    } catch (e) {
      const status = e instanceof HttpError ? e.status : 500;
      return new Response(JSON.stringify({ error: (e as Error).message }), {
        status,
        headers: { 'Content-Type': 'application/json', ...cors },
      });
    }
  },
};

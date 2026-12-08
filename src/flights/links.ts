import { fromISO } from '../lib/dates';

export interface BookingLink {
  id: 'google' | 'skyscanner' | 'aviasales';
  label: string;
  url: string;
}

interface LinkParams {
  origin: string;
  destination: string;
  depart: string;
  ret?: string;
  direct?: boolean;
  currency?: string;
}

const yymmdd = (s: string) => s.slice(2).replaceAll('-', '');
const ddmm = (s: string) => {
  const d = fromISO(s);
  return `${String(d.getDate()).padStart(2, '0')}${String(d.getMonth() + 1).padStart(2, '0')}`;
};

export function googleFlightsUrl(p: LinkParams): string {
  const q = [
    `Flights from ${p.origin} to ${p.destination} on ${p.depart}`,
    p.ret ? `through ${p.ret}` : 'one way',
    p.direct ? 'nonstop' : '',
  ]
    .filter(Boolean)
    .join(' ');
  return `https://www.google.com/travel/flights?q=${encodeURIComponent(q)}&curr=${p.currency ?? 'EUR'}&hl=en`;
}

export function skyscannerUrl(p: LinkParams): string {
  const path = [p.origin, p.destination, yymmdd(p.depart), p.ret ? yymmdd(p.ret) : '']
    .filter(Boolean)
    .join('/')
    .toLowerCase();
  const qs = new URLSearchParams({ adultsv2: '1', currency: p.currency ?? 'EUR' });
  if (p.direct) qs.set('stops', '!oneStop,!twoPlusStops');
  return `https://www.skyscanner.net/transport/flights/${path}/?${qs}`;
}

export function aviasalesUrl(p: LinkParams): string {
  return `https://www.aviasales.com/search/${p.origin}${ddmm(p.depart)}${p.destination}${p.ret ? ddmm(p.ret) : ''}1`;
}

export function bookingLinks(p: LinkParams): BookingLink[] {
  return [
    { id: 'google', label: 'Google Flights', url: googleFlightsUrl(p) },
    { id: 'skyscanner', label: 'Skyscanner', url: skyscannerUrl(p) },
    { id: 'aviasales', label: 'Aviasales', url: aviasalesUrl(p) },
  ];
}

import { describe, expect, it } from 'vitest';
import { toCalendar, toDeals, type TpCity, type TpTicket } from '../../worker/src/normalize';

const cities = new Map<string, TpCity>([
  ['RBA', { code: 'RBA', name: 'Rabat', country_code: 'MA', coordinates: { lat: 34.05, lon: -6.75 } }],
  ['PAR', { code: 'PAR', name: 'Paris', country_code: 'FR', coordinates: { lat: 48.85, lon: 2.35 } }],
  ['XXX', { code: 'XXX', name: null, country_code: 'ZZ', coordinates: null }],
]);
const t = (p: Partial<TpTicket>): TpTicket => ({
  origin: 'NCE',
  destination: 'RBA',
  price: 100,
  departure_at: '2027-03-05T08:00:00+01:00',
  return_at: '2027-03-07T18:00:00+00:00',
  transfers: 0,
  return_transfers: 0,
  link: '/search/NCE0503RBA07031?t=abc',
  ...p,
});

describe('worker normalisation', () => {
  it('keeps the cheapest ticket per destination and places it on the map', () => {
    const deals = toDeals(
      [t({ price: 120 }), t({ price: 90, transfers: 1 }), t({ destination: 'PAR', price: 60 }), t({ destination: 'XXX', price: 10 })],
      cities,
      { stops: 'any', tripLength: 'any', isReturn: true, currency: 'eur', marker: '123' },
    );
    expect(deals.map((d) => [d.destCode, d.price])).toEqual([
      ['PAR', 60],
      ['RBA', 90],
    ]);
    expect(deals[1]).toMatchObject({ cityName: 'Rabat', countryCode: 'MA', stops: 1, departDate: '2027-03-05', returnDate: '2027-03-07', currency: 'EUR' });
    expect(deals[1].link).toBe('https://www.aviasales.com/search/NCE0503RBA07031?t=abc&marker=123');
  });

  it('applies stop and trip-length filters', () => {
    const tickets = [
      t({ price: 50, transfers: 2 }),
      t({ price: 70, return_transfers: 1 }),
      t({ price: 80, departure_at: '2027-03-02T08:00:00Z', return_at: '2027-03-12T08:00:00Z' }), // Tue, 10 nights
    ];
    expect(toDeals(tickets, cities, { stops: 'max1', tripLength: 'any', isReturn: true, currency: 'EUR' })[0].price).toBe(70);
    expect(toDeals(tickets, cities, { stops: 'direct', tripLength: 'any', isReturn: true, currency: 'EUR' })[0].price).toBe(80);
    expect(toDeals(tickets, cities, { stops: 'any', tripLength: 'weekend', isReturn: true, currency: 'EUR' })[0].price).toBe(50);
    expect(toDeals(tickets, cities, { stops: 'any', tripLength: 'long', isReturn: true, currency: 'EUR' })[0].price).toBe(80);
  });

  it('builds a calendar for one month', () => {
    const days = toCalendar(
      [t({ price: 100 }), t({ price: 80 }), t({ departure_at: '2027-03-09T08:00:00Z', price: 60 }), t({ departure_at: '2027-04-01T08:00:00Z' })],
      { stops: 'any', tripLength: 'any', isReturn: true, month: '2027-03' },
    );
    expect(days).toEqual([
      { date: '2027-03-05', price: 80, stops: 0, returnDate: '2027-03-07' },
      { date: '2027-03-09', price: 60, stops: 0, returnDate: '2027-03-07' },
    ]);
  });
});

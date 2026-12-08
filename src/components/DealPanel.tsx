import { useEffect, useState } from 'react';
import { useAppData } from '../AppData';
import type { Airport } from '../data/airports';
import { bookingLinks } from '../flights/links';
import type { CalendarDay, Deal, FlightProvider, SearchParams } from '../flights/types';
import { useJournal } from '../journal/store';
import { daysBetween, formatDay, monthOf, today } from '../lib/dates';
import { countryName, flag, formatDuration, formatKm, formatPrice, stopsLabel, uid } from '../lib/format';
import { distanceKm } from '../lib/geo';
import { historyKey, useSettings } from '../store/settings';
import { Icon } from './Icon';
import { PriceCalendar } from './PriceCalendar';
import { Sparkline } from './Sparkline';

export function DealPanel({
  deal,
  destCode,
  home,
  params,
  provider,
  onClose,
}: {
  deal: Deal | undefined;
  destCode: string;
  home: Airport;
  params: SearchParams;
  provider: FlightProvider;
  onClose: () => void;
}) {
  const { airports } = useAppData();
  const city = airports.cityByAirport.get(destCode);
  const favorites = useSettings((s) => s.favorites);
  const toggleFavorite = useSettings((s) => s.toggleFavorite);
  const filters = useSettings((s) => s.filters);
  const history = useSettings((s) => s.priceHistory[historyKey(home.iata, destCode, filters, params.currency)]);
  const places = useJournal((s) => s.places);
  const savePlace = useJournal((s) => s.savePlace);
  const [picked, setPicked] = useState<CalendarDay | null>(null);

  useEffect(() => setPicked(null), [destCode, params]);

  const name = deal?.cityName ?? city?.name ?? destCode;
  const country = deal?.countryCode ?? city?.country ?? '';
  const lat = deal?.lat ?? city?.lat ?? 0;
  const lon = deal?.lon ?? city?.lon ?? 0;
  const km = distanceKm(home, { lat, lon });
  const watching = favorites.includes(destCode);
  const place = places.find((p) => p.cityCode === destCode || (p.name === name && p.countryCode === country));

  const depart = picked?.date ?? deal?.departDate;
  const ret = picked ? picked.returnDate : deal?.returnDate;
  const price = picked?.price ?? deal?.price;
  const stops = picked?.stops ?? deal?.stops;
  const links = depart
    ? bookingLinks({ origin: home.iata, destination: destCode, depart, ret, direct: stops === 0, currency: params.currency })
    : [];
  // Live data comes with a link to the exact fare; use it unless another day was picked.
  const primaryUrl = !picked && deal?.link ? deal.link : links[0]?.url;

  const addToJournal = async (status: 'bucket' | 'visited') => {
    if (place) {
      if (place.status === status) return;
      await savePlace({
        ...place,
        status,
        fromBucket: place.fromBucket || (place.status === 'bucket' && status === 'visited'),
        visits: status === 'visited' && !place.visits.length ? [today()] : place.visits,
      });
      return;
    }
    await savePlace({
      id: uid(),
      name,
      countryCode: country,
      cityCode: destCode,
      lat,
      lon,
      status,
      visits: status === 'visited' ? [today()] : [],
      note: '',
      createdAt: Date.now(),
    });
  };

  return (
    <div className="deal-panel">
      <div className="side-head">
        <button className="btn ghost back" onClick={onClose}>
          <Icon name="back" /> All destinations
        </button>
        <div className="deal-title">
          <span className="flag big" aria-hidden>
            {flag(country)}
          </span>
          <div>
            <h2>{name}</h2>
            <p className="muted">
              {countryName(country)} · {formatKm(km)} from {home.city}
            </p>
          </div>
          <button
            className={`btn icon-only star ${watching ? 'on' : ''}`}
            onClick={() => toggleFavorite(destCode)}
            aria-pressed={watching}
            title={watching ? 'Stop watching this price' : 'Watch this price'}
            aria-label={watching ? 'Stop watching this price' : 'Watch this price'}
          >
            <Icon name="star" filled={watching} />
          </button>
        </div>
      </div>

      <div className="side-scroll">
        {price !== undefined && depart ? (
          <div className="fare">
            <div className="fare-price">
              <span className="hero">{formatPrice(price, params.currency)}</span>
              <span className="muted">{params.tripType === 'return' ? 'return, per person' : 'one-way, per person'}</span>
            </div>
            <dl className="fare-facts">
              <div>
                <dt>Depart</dt>
                <dd>{formatDay(depart, { weekday: 'short', day: 'numeric', month: 'short' })}</dd>
              </div>
              {ret && (
                <div>
                  <dt>Return</dt>
                  <dd>
                    {formatDay(ret, { weekday: 'short', day: 'numeric', month: 'short' })}{' '}
                    <span className="muted">({daysBetween(depart, ret)} nights)</span>
                  </dd>
                </div>
              )}
              <div>
                <dt>Stops</dt>
                <dd>{stopsLabel(stops ?? 0)}</dd>
              </div>
              {!picked && deal?.durationMin && (
                <div>
                  <dt>Flight time</dt>
                  <dd>~{formatDuration(deal.durationMin)}</dd>
                </div>
              )}
              {!picked && deal?.airline && (
                <div>
                  <dt>Airline</dt>
                  <dd>{deal.airline}</dd>
                </div>
              )}
            </dl>
            <a className="btn primary full" href={primaryUrl} target="_blank" rel="noopener noreferrer">
              Book this flight <Icon name="external" size={16} />
            </a>
            <div className="also">
              <span className="muted small">Compare on</span>
              {links.map((l) => (
                <a key={l.id} href={l.url} target="_blank" rel="noopener noreferrer" className="link">
                  {l.label}
                </a>
              ))}
            </div>
            {provider.kind === 'demo' && (
              <p className="note">
                Demo price, not a real fare. The links open a real search for these dates, where you'll see the actual price.
              </p>
            )}
          </div>
        ) : (
          <p className="empty">No fare to {name} matches your filters. Pick a day in the calendar below or loosen the filters.</p>
        )}

        <div className="journal-actions">
          <button className="btn" onClick={() => addToJournal('bucket')} disabled={place?.status === 'bucket'}>
            <Icon name="flag" /> {place?.status === 'bucket' ? 'On your bucket list' : 'Add to bucket list'}
          </button>
          <button className="btn" onClick={() => addToJournal('visited')} disabled={place?.status === 'visited'}>
            <Icon name="check" /> {place?.status === 'visited' ? 'Visited' : 'Been there'}
          </button>
        </div>

        {watching && history && history.length > 1 && (
          <section>
            <h3 className="list-title">Price history</h3>
            <Sparkline points={history} currency={params.currency} />
          </section>
        )}
        {watching && (!history || history.length < 2) && (
          <p className="muted small">Watching ★. Horizon saves this price each day you open the app, so you can see the trend.</p>
        )}

        <h3 className="list-title">Price calendar</h3>
        <PriceCalendar
          provider={provider}
          params={params}
          destination={destCode}
          initialMonth={monthOf(deal?.departDate ?? today())}
          selectedDate={depart}
          onPick={setPicked}
        />
      </div>
    </div>
  );
}

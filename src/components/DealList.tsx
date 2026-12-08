import { useMemo, useState } from 'react';
import type { Airport } from '../data/airports';
import type { Deal } from '../flights/types';
import { formatDay } from '../lib/dates';
import { countryName, flag, formatPrice, stopsLabel } from '../lib/format';
import { tierOf } from '../map/pills';
import { PRICE_TIERS, type ResolvedTheme } from '../map/theme';
import { historyKey, useSettings } from '../store/settings';
import { Icon } from './Icon';

const PAGE = 100;

export function DealList({
  deals,
  total,
  loading,
  error,
  origin,
  breaks,
  theme,
  onSelect,
}: {
  deals: Deal[];
  total: number;
  loading: boolean;
  error: string | null;
  origin: Airport;
  breaks: number[];
  theme: ResolvedTheme;
  onSelect: (code: string) => void;
}) {
  const [q, setQ] = useState('');
  const [limit, setLimit] = useState(PAGE);
  const favorites = useSettings((s) => s.favorites);
  const history = useSettings((s) => s.priceHistory);
  const filters = useSettings((s) => s.filters);
  const currency = useSettings((s) => s.currency);

  const shown = useMemo(() => {
    const n = q.trim().toLowerCase();
    return n
      ? deals.filter((d) => d.cityName.toLowerCase().includes(n) || countryName(d.countryCode).toLowerCase().includes(n) || d.destCode.toLowerCase() === n)
      : deals;
  }, [deals, q]);

  const watched = deals.filter((d) => favorites.includes(d.destCode));

  const trend = (d: Deal) => {
    const h = history[historyKey(origin.iata, d.destCode, filters, currency)];
    if (!h || h.length < 2) return null;
    const diff = h[h.length - 1].p - h[h.length - 2].p;
    return diff === 0 ? null : diff;
  };

  const row = (d: Deal, showTrend = false) => {
    const t = PRICE_TIERS[theme][tierOf(d.price, breaks)];
    const delta = showTrend ? trend(d) : null;
    return (
      <li key={d.destCode}>
        <button className="deal-row" onClick={() => onSelect(d.destCode)}>
          <span className="flag" aria-hidden>
            {flag(d.countryCode)}
          </span>
          <span className="deal-main">
            <strong>{d.cityName}</strong>
            <small>
              {countryName(d.countryCode)} · {formatDay(d.departDate)}
              {d.returnDate ? `–${formatDay(d.returnDate)}` : ''} · {stopsLabel(d.stops)}
            </small>
          </span>
          {delta !== null && (
            <span className={`trend ${delta < 0 ? 'down' : 'up'}`} title="Change since last check">
              {delta < 0 ? '▼' : '▲'} {formatPrice(Math.abs(delta), d.currency)}
            </span>
          )}
          <span className="price-pill" style={{ background: t.fill, color: t.text }}>
            {formatPrice(d.price, d.currency)}
          </span>
        </button>
      </li>
    );
  };

  return (
    <div className="deal-list">
      <div className="side-head">
        <h2>
          {loading ? 'Searching fares…' : `${deals.length} destinations`}
          {!loading && total !== deals.length && <small> of {total}</small>}
        </h2>
        <p className="muted">
          From {origin.city} · cheapest first{filters.tripType === 'return' ? ' · return' : ' · one-way'}
        </p>
        <label className="search-box">
          <Icon name="search" size={16} />
          <input type="search" placeholder="Filter by city or country" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
      </div>

      {error && <p className="error">{error}</p>}

      <div className="side-scroll">
        {watched.length > 0 && !q && (
          <>
            <h3 className="list-title">
              <Icon name="star" size={14} filled /> Watching
            </h3>
            <ul className="rows">{watched.map((d) => row(d, true))}</ul>
            <h3 className="list-title">All destinations</h3>
          </>
        )}
        {!loading && !shown.length && !error && (
          <p className="empty">No fares match these filters. Try allowing stops or raising the max price.</p>
        )}
        <ul className="rows">{shown.slice(0, limit).map((d) => row(d))}</ul>
        {shown.length > limit && (
          <button className="btn ghost full" onClick={() => setLimit((l) => l + PAGE)}>
            Show more ({shown.length - limit})
          </button>
        )}
      </div>
    </div>
  );
}

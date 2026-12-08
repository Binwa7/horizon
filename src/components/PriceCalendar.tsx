import { useEffect, useMemo, useState } from 'react';
import type { CalendarDay, FlightProvider, SearchParams } from '../flights/types';
import { addMonths, daysInMonth, formatDay, formatMonth, monthOf, today, weekdayMon } from '../lib/dates';
import { formatPrice, formatPriceShort, stopsLabel } from '../lib/format';
import { useResolvedTheme } from '../lib/useTheme';
import { priceBreaks, tierOf } from '../map/pills';
import { PRICE_TIERS } from '../map/theme';
import { Icon } from './Icon';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** Cheapest fare for each day of a month, as a heatmap. */
export function PriceCalendar({
  provider,
  params,
  destination,
  initialMonth,
  selectedDate,
  onPick,
}: {
  provider: FlightProvider;
  params: SearchParams;
  destination: string;
  initialMonth: string;
  selectedDate?: string;
  onPick: (day: CalendarDay) => void;
}) {
  const theme = useResolvedTheme();
  const [month, setMonth] = useState(initialMonth);
  const [days, setDays] = useState<CalendarDay[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const firstMonth = monthOf(today());

  useEffect(() => setMonth(initialMonth), [initialMonth, destination]);

  useEffect(() => {
    const ctrl = new AbortController();
    setDays(null);
    setError(null);
    provider
      .calendar({ ...params, destination, month }, ctrl.signal)
      .then((d) => !ctrl.signal.aborted && setDays(d))
      .catch((e: Error) => !ctrl.signal.aborted && setError(e.message));
    return () => ctrl.abort();
  }, [provider, params, destination, month]);

  const byDate = useMemo(() => new Map((days ?? []).map((d) => [d.date, d])), [days]);
  const breaks = useMemo(() => priceBreaks((days ?? []).map((d) => d.price)), [days]);
  const cheapest = useMemo(() => (days ?? []).reduce<CalendarDay | null>((m, d) => (!m || d.price < m.price ? d : m), null), [days]);

  const n = daysInMonth(month);
  const lead = weekdayMon(`${month}-01`);
  const cells: (string | null)[] = [...Array(lead).fill(null), ...Array.from({ length: n }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`)];
  const currency = params.currency;

  return (
    <section className="calendar" aria-label="Price calendar">
      <header>
        <button className="btn ghost icon-only" onClick={() => setMonth(addMonths(month, -1))} disabled={month <= firstMonth} aria-label="Previous month">
          <Icon name="back" />
        </button>
        <h4>{formatMonth(month)}</h4>
        <button className="btn ghost icon-only" onClick={() => setMonth(addMonths(month, 1))} disabled={month >= addMonths(firstMonth, 11)} aria-label="Next month">
          <Icon name="next" />
        </button>
      </header>
      {error ? (
        <p className="error">{error}</p>
      ) : (
        <div className={`cal-grid ${days ? '' : 'loading'}`} role="grid">
          {WEEKDAYS.map((w) => (
            <span key={w} className="cal-wd" role="columnheader">
              {w}
            </span>
          ))}
          {cells.map((date, i) => {
            if (!date) return <span key={`e${i}`} />;
            const d = byDate.get(date);
            const t = d ? PRICE_TIERS[theme][tierOf(d.price, breaks)] : null;
            const label = d
              ? `${formatDay(date, { weekday: 'short', day: 'numeric', month: 'short' })}: ${formatPrice(d.price, currency)}, ${stopsLabel(d.stops)}${d.returnDate ? `, back ${formatDay(d.returnDate)}` : ''}`
              : `${formatDay(date)}: no fare`;
            return (
              <button
                key={date}
                className={`cal-day ${date === selectedDate ? 'selected' : ''} ${d && d === cheapest ? 'best' : ''}`}
                style={t ? { background: t.fill, color: t.text } : undefined}
                disabled={!d}
                onClick={() => d && onPick(d)}
                title={label}
                aria-label={label}
              >
                <span className="cal-date">{Number(date.slice(8))}</span>
                {d && <span className="cal-price">{formatPriceShort(d.price, currency).replace(/\s/g, '')}</span>}
              </button>
            );
          })}
        </div>
      )}
      {cheapest && (
        <p className="muted small">
          Cheapest this month: <strong>{formatPrice(cheapest.price, currency)}</strong> on {formatDay(cheapest.date, { weekday: 'long', day: 'numeric', month: 'long' })}. {theme === 'dark' ? 'Brighter' : 'Darker'} = cheaper.
        </p>
      )}
    </section>
  );
}

import { useMemo } from 'react';
import type { Deal, StopsFilter, TripLength, TripType, When } from '../flights/types';
import { addDays, addMonths, formatMonth, monthOf, today } from '../lib/dates';
import { formatPrice } from '../lib/format';
import { DEFAULT_FILTERS, useSettings } from '../store/settings';
import { Segmented } from './Segmented';

const LENGTHS: { value: TripLength; label: string }[] = [
  { value: 'any', label: 'Any length' },
  { value: 'weekend', label: 'Weekend' },
  { value: 'short', label: '3–5 nights' },
  { value: 'week', label: '~1 week' },
  { value: 'long', label: '10+ nights' },
];

export function FiltersBar({
  deals,
  bucketOnly,
  onBucketOnly,
  bucketCount,
}: {
  deals: Deal[];
  bucketOnly: boolean;
  onBucketOnly: (v: boolean) => void;
  bucketCount: number;
}) {
  const filters = useSettings((s) => s.filters);
  const setFilters = useSettings((s) => s.setFilters);
  const currency = useSettings((s) => s.currency);

  const months = useMemo(() => {
    const first = monthOf(today());
    return Array.from({ length: 12 }, (_, i) => addMonths(first, i));
  }, []);

  const maxSeen = useMemo(() => {
    const max = deals.reduce((m, d) => Math.max(m, d.price), 0);
    const step = max > 2000 ? 100 : max > 500 ? 50 : 10;
    return Math.max(step, Math.ceil(max / step) * step);
  }, [deals]);
  const sliderStep = maxSeen > 2000 ? 25 : maxSeen > 500 ? 10 : 5;

  const whenValue = filters.when.mode === 'month' ? filters.when.month : filters.when.mode;
  const setWhen = (v: string) => {
    let when: When;
    if (v === 'anytime') when = { mode: 'anytime' };
    else if (v === 'dates') {
      const depart = addDays(today(), 14);
      when = { mode: 'dates', depart, ret: filters.tripType === 'return' ? addDays(depart, 4) : undefined };
    } else when = { mode: 'month', month: v };
    setFilters({ when });
  };

  const isWeekend = filters.tripType === 'return' && filters.tripLength === 'weekend' && filters.when.mode !== 'dates';
  const changed = JSON.stringify(filters) !== JSON.stringify(DEFAULT_FILTERS) || bucketOnly;

  return (
    <div className="filters">
      <div className="filter-row">
        <Segmented<TripType>
          label="Trip type"
          value={filters.tripType}
          onChange={(tripType) =>
            setFilters({
              tripType,
              when:
                filters.when.mode === 'dates'
                  ? { ...filters.when, ret: tripType === 'return' ? addDays(filters.when.depart, 4) : undefined }
                  : filters.when,
            })
          }
          options={[
            { value: 'return', label: 'Return' },
            { value: 'oneway', label: 'One-way' },
          ]}
        />
        <Segmented<StopsFilter>
          label="Stops"
          value={filters.stops}
          onChange={(stops) => setFilters({ stops })}
          options={[
            { value: 'direct', label: 'Direct' },
            { value: 'max1', label: '≤1 stop' },
            { value: 'any', label: 'Any' },
          ]}
        />
      </div>

      <div className="filter-row">
        <label className="field">
          <span>When</span>
          <select value={whenValue} onChange={(e) => setWhen(e.target.value)}>
            <option value="anytime">Anytime</option>
            {months.map((m) => (
              <option key={m} value={m}>
                {formatMonth(m)}
              </option>
            ))}
            <option value="dates">Specific dates…</option>
          </select>
        </label>
        {filters.tripType === 'return' && filters.when.mode !== 'dates' && (
          <label className="field">
            <span>Trip length</span>
            <select value={filters.tripLength} onChange={(e) => setFilters({ tripLength: e.target.value as TripLength })}>
              {LENGTHS.map((l) => (
                <option key={l.value} value={l.value}>
                  {l.label}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      {filters.when.mode === 'dates' && (
        <div className="filter-row">
          <label className="field">
            <span>Depart</span>
            <input
              type="date"
              min={addDays(today(), 1)}
              value={filters.when.depart}
              onChange={(e) =>
                e.target.value &&
                setFilters({
                  when: {
                    mode: 'dates',
                    depart: e.target.value,
                    ret:
                      filters.when.mode === 'dates' && filters.when.ret && filters.when.ret > e.target.value
                        ? filters.when.ret
                        : filters.tripType === 'return'
                          ? addDays(e.target.value, 4)
                          : undefined,
                  },
                })
              }
            />
          </label>
          {filters.tripType === 'return' && (
            <label className="field">
              <span>Return</span>
              <input
                type="date"
                min={addDays(filters.when.depart, 1)}
                value={filters.when.ret ?? ''}
                onChange={(e) =>
                  filters.when.mode === 'dates' && e.target.value && setFilters({ when: { ...filters.when, ret: e.target.value } })
                }
              />
            </label>
          )}
        </div>
      )}

      <label className="field range">
        <span>
          Max price <strong>{filters.maxPrice === null ? 'No limit' : formatPrice(filters.maxPrice, currency)}</strong>
        </span>
        <input
          type="range"
          min={sliderStep}
          max={maxSeen}
          step={sliderStep}
          value={filters.maxPrice ?? maxSeen}
          onChange={(e) => {
            const v = Number(e.target.value);
            setFilters({ maxPrice: v >= maxSeen ? null : v });
          }}
          aria-valuetext={filters.maxPrice === null ? 'No limit' : formatPrice(filters.maxPrice, currency)}
        />
      </label>

      <div className="chips">
        <button
          className="chip"
          aria-pressed={isWeekend}
          onClick={() =>
            setFilters(
              isWeekend
                ? { tripLength: 'any' }
                : { tripType: 'return', tripLength: 'weekend', when: filters.when.mode === 'dates' ? { mode: 'anytime' } : filters.when },
            )
          }
          title="Friday to Sunday trips"
        >
          🧳 Weekend getaway
        </button>
        <button
          className="chip"
          aria-pressed={bucketOnly}
          onClick={() => onBucketOnly(!bucketOnly)}
          disabled={!bucketCount && !bucketOnly}
          title={bucketCount ? 'Only show places on your bucket list' : 'Add places to your bucket list first'}
        >
          ⭐ Bucket list{bucketCount ? ` (${bucketCount})` : ''}
        </button>
        {changed && (
          <button
            className="chip ghost"
            onClick={() => {
              setFilters(DEFAULT_FILTERS);
              onBucketOnly(false);
            }}
          >
            Reset
          </button>
        )}
      </div>
    </div>
  );
}

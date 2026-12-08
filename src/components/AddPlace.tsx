import { useMemo, useState } from 'react';
import { useAppData } from '../AppData';
import { searchCities, type City } from '../data/airports';
import { useJournal } from '../journal/store';
import type { PlaceStatus } from '../journal/types';
import { today } from '../lib/dates';
import { countryName, flag, uid } from '../lib/format';
import { Icon } from './Icon';
import { Segmented } from './Segmented';

export function AddPlace({
  pin,
  defaultStatus,
  onDone,
  onDropPin,
}: {
  pin: { lat: number; lon: number; country?: string } | null;
  defaultStatus: PlaceStatus;
  onDone: (placeId?: string) => void;
  onDropPin: () => void;
}) {
  const { airports, countryMeta } = useAppData();
  const savePlace = useJournal((s) => s.savePlace);
  const places = useJournal((s) => s.places);
  const [status, setStatus] = useState<PlaceStatus>(defaultStatus);
  const [q, setQ] = useState('');
  const [date, setDate] = useState(today());
  const [pinName, setPinName] = useState('');
  const [pinCountry, setPinCountry] = useState(pin?.country ?? '');
  const results = useMemo(() => searchCities(airports, q), [airports, q]);
  const countryOptions = useMemo(
    () => [...countryMeta.values()].filter((c) => /^[A-Z]{2}$/.test(c.code)).sort((a, b) => a.name.localeCompare(b.name)),
    [countryMeta],
  );

  const save = async (p: { name: string; countryCode: string; lat: number; lon: number; cityCode?: string }) => {
    const existing = places.find((x) => (p.cityCode && x.cityCode === p.cityCode) || (x.name === p.name && x.countryCode === p.countryCode));
    if (existing) {
      const visits = status === 'visited' && date && !existing.visits.includes(date) ? [...existing.visits, date].sort() : existing.visits;
      await savePlace({ ...existing, status: status === 'visited' ? 'visited' : existing.status, visits, fromBucket: existing.fromBucket || (existing.status === 'bucket' && status === 'visited') });
      onDone(existing.id);
      return;
    }
    const id = uid();
    await savePlace({
      id,
      ...p,
      status,
      visits: status === 'visited' && date ? [date] : [],
      note: '',
      createdAt: Date.now(),
    });
    onDone(id);
  };

  const pickCity = (c: City) => save({ name: c.name, countryCode: c.country, lat: c.lat, lon: c.lon, cityCode: c.code });

  return (
    <div className="add-place">
      <div className="side-head">
        <button className="btn ghost back" onClick={() => onDone()}>
          <Icon name="back" /> Back
        </button>
        <h2>Add a place</h2>
        <Segmented<PlaceStatus>
          label="Status"
          value={status}
          onChange={setStatus}
          options={[
            { value: 'visited', label: "I've been there" },
            { value: 'bucket', label: 'I want to go' },
          ]}
        />
        {status === 'visited' && (
          <label className="field">
            <span>When (you can add more visits later)</span>
            <input type="date" value={date} max={today()} onChange={(e) => setDate(e.target.value)} />
          </label>
        )}
      </div>

      <div className="side-scroll">
        {pin ? (
          <form
            className="pin-form"
            onSubmit={(e) => {
              e.preventDefault();
              if (pinName.trim()) void save({ name: pinName.trim(), countryCode: pinCountry, lat: pin.lat, lon: pin.lon });
            }}
          >
            <p className="muted small">
              Pin at {pin.lat.toFixed(3)}, {pin.lon.toFixed(3)}
            </p>
            <label className="field">
              <span>Name</span>
              <input autoFocus value={pinName} onChange={(e) => setPinName(e.target.value)} placeholder="e.g. Chefchaouen, Mont Blanc…" required />
            </label>
            <label className="field">
              <span>Country</span>
              <select value={pinCountry} onChange={(e) => setPinCountry(e.target.value)}>
                <option value="">—</option>
                {countryOptions.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            <button className="btn primary full" type="submit">
              Save place
            </button>
          </form>
        ) : (
          <>
            <label className="search-box">
              <Icon name="search" size={16} />
              <input type="search" autoFocus placeholder="Search a city" value={q} onChange={(e) => setQ(e.target.value)} />
            </label>
            <ul className="rows">
              {results.map((c) => (
                <li key={c.code}>
                  <button className="place-row" onClick={() => void pickCity(c)}>
                    <span className="thumb placeholder">{flag(c.country)}</span>
                    <span className="deal-main">
                      <strong>{c.name}</strong>
                      <small>{countryName(c.country)}</small>
                    </span>
                    <Icon name="plus" size={16} />
                  </button>
                </li>
              ))}
            </ul>
            <p className="muted small">Not in the list? Small towns, beaches, mountains…</p>
            <button className="btn full" onClick={onDropPin}>
              <Icon name="pin" /> Drop a pin on the map
            </button>
          </>
        )}
      </div>
    </div>
  );
}

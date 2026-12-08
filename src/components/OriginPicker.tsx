import { useState } from 'react';
import { useAppData } from '../AppData';
import { flag } from '../lib/format';
import { useSettings } from '../store/settings';
import { AirportSearch } from './AirportSearch';
import { Icon } from './Icon';

export function OriginPicker() {
  const { airports } = useAppData();
  const origin = useSettings((s) => s.origin);
  const update = useSettings((s) => s.update);
  const [editing, setEditing] = useState(false);
  const a = airports.byIata.get(origin);

  if (editing)
    return (
      <div className="origin editing">
        <AirportSearch
          autoFocus
          placeholder="Fly from… (city or code)"
          onPick={(x) => {
            update({ origin: x.iata });
            setEditing(false);
          }}
        />
        <button className="btn ghost icon-only" onClick={() => setEditing(false)} aria-label="Cancel">
          <Icon name="close" />
        </button>
      </div>
    );

  return (
    <button className="origin" onClick={() => setEditing(true)} title="Change home airport">
      <span className="origin-label">From</span>
      <span className="origin-value">
        {a ? `${flag(a.country)} ${a.city}` : origin} <code>{origin}</code>
      </span>
      <Icon name="home" size={16} />
    </button>
  );
}

import { useId, useMemo, useState } from 'react';
import { useAppData } from '../AppData';
import { searchAirports, type Airport } from '../data/airports';
import { flag } from '../lib/format';

/** Combobox for picking an airport by city, name or IATA code. */
export function AirportSearch({
  onPick,
  placeholder = 'City or airport',
  autoFocus,
}: {
  onPick: (a: Airport) => void;
  placeholder?: string;
  autoFocus?: boolean;
}) {
  const { airports } = useAppData();
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const results = useMemo(() => searchAirports(airports, q), [airports, q]);
  const listId = useId();

  const pick = (a: Airport) => {
    onPick(a);
    setQ('');
  };

  return (
    <div className="combo">
      <input
        type="search"
        value={q}
        autoFocus={autoFocus}
        placeholder={placeholder}
        role="combobox"
        aria-expanded={results.length > 0}
        aria-controls={listId}
        aria-autocomplete="list"
        onChange={(e) => {
          setQ(e.target.value);
          setActive(0);
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') setActive((i) => Math.min(results.length - 1, i + 1));
          else if (e.key === 'ArrowUp') setActive((i) => Math.max(0, i - 1));
          else if (e.key === 'Enter' && results[active]) pick(results[active]);
          else if (e.key === 'Escape') setQ('');
          else return;
          e.preventDefault();
        }}
      />
      {results.length > 0 && (
        <ul className="combo-list" id={listId} role="listbox">
          {results.map((a, i) => (
            <li
              key={a.iata}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => {
                e.preventDefault();
                pick(a);
              }}
              onMouseEnter={() => setActive(i)}
            >
              <span className="flag">{flag(a.country)}</span>
              <span className="combo-main">
                <strong>{a.city}</strong>
                <small>{a.name}</small>
              </span>
              <code>{a.iata}</code>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

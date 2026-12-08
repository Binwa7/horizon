import { useMemo, useState } from 'react';
import { useAppData } from '../AppData';
import { Icon } from '../components/Icon';
import { ShareDialog } from '../components/ShareDialog';
import { evaluateBadges } from '../journal/badges';
import { CONTINENTS, WORLD_COUNTRIES, computeStats } from '../journal/stats';
import { useJournal } from '../journal/store';
import { countryName, flag, formatKm } from '../lib/format';
import type { Route } from '../lib/useHashRoute';
import { useSettings } from '../store/settings';

export function AchievementsView({ onNavigate }: { onNavigate: (r: Route) => void }) {
  const { airports, countryMeta } = useAppData();
  const { places, countries: marks, photos } = useJournal();
  const origin = useSettings((s) => s.origin);
  const home = airports.byIata.get(origin);
  const [sharing, setSharing] = useState(false);

  const stats = useMemo(
    () => computeStats({ places, countryMarks: marks, photoCount: photos.length, home, meta: countryMeta }),
    [places, marks, photos.length, home, countryMeta],
  );
  const badges = useMemo(() => evaluateBadges(stats, countryMeta), [stats, countryMeta]);
  const unlocked = badges.filter((b) => b.unlocked).length;

  const byContinent = useMemo(() => {
    const m = new Map<string, string[]>();
    for (const c of stats.countries) {
      const cont = countryMeta.get(c)?.continent ?? 'Other';
      m.set(cont, [...(m.get(cont) ?? []), c]);
    }
    return [...m.entries()].sort((a, b) => b[1].length - a[1].length);
  }, [stats.countries, countryMeta]);

  const tiles: { value: string; label: string; sub?: string }[] = [
    { value: String(stats.countries.length), label: 'Countries', sub: `of ${WORLD_COUNTRIES}` },
    { value: `${stats.continents.length}`, label: 'Continents', sub: `of ${CONTINENTS.length}` },
    { value: String(stats.visitedPlaces.length), label: 'Places' },
    { value: String(stats.totalVisits), label: 'Trips logged' },
    { value: formatKm(stats.totalKm), label: 'Travelled', sub: home ? `round trips from ${home.city}` : undefined },
    { value: String(stats.photos), label: 'Photos' },
  ];

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>Achievements</h1>
          <p className="muted">
            {unlocked} of {badges.length} badges unlocked
          </p>
        </div>
        <button className="btn primary" onClick={() => setSharing(true)}>
          <Icon name="share" /> Share my map
        </button>
      </header>

      <section className="world-meter" aria-label="Share of the world visited">
        <div className="meter-label">
          <strong>{stats.worldPct.toFixed(stats.worldPct < 10 ? 1 : 0)}%</strong> of the world explored
        </div>
        <div className="meter" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(stats.worldPct)}>
          <span style={{ width: `${Math.max(stats.worldPct, 0.5)}%` }} />
        </div>
      </section>

      <section className="tiles">
        {tiles.map((t) => (
          <div key={t.label} className="tile">
            <span className="tile-value">{t.value}</span>
            <span className="tile-label">{t.label}</span>
            {t.sub && <span className="tile-sub">{t.sub}</span>}
          </div>
        ))}
      </section>

      {stats.farthest && (
        <p className="muted">
          Farthest from home: <strong>{stats.farthest.place.name}</strong> ({formatKm(stats.farthest.km)})
          {stats.mostVisited && stats.mostVisited.visits > 1 && (
            <>
              {' '}
              · Most visited: <strong>{stats.mostVisited.place.name}</strong> ({stats.mostVisited.visits} times)
            </>
          )}
        </p>
      )}

      <h2>Badges</h2>
      <ul className="badges">
        {badges.map(({ badge, current, target, unlocked: on }) => (
          <li key={badge.id} className={`badge ${on ? 'on' : ''}`}>
            <span className="badge-icon" aria-hidden>
              {badge.icon}
            </span>
            <div>
              <strong>{badge.title}</strong>
              <small>{badge.description}</small>
              {!on && (
                <div className="badge-progress" aria-label={`${current} of ${target}`}>
                  <span style={{ width: `${(current / target) * 100}%` }} />
                </div>
              )}
            </div>
            {on ? <Icon name="check" title="Unlocked" /> : <small className="badge-count">{target >= 1000 ? `${Math.round((current / target) * 100)}%` : `${current}/${target}`}</small>}
          </li>
        ))}
      </ul>

      <h2>Countries</h2>
      {stats.countries.length === 0 ? (
        <div className="empty">
          <p>No countries yet.</p>
          <button className="btn" onClick={() => onNavigate('journal')}>
            <Icon name="map" /> Open my travel map
          </button>
        </div>
      ) : (
        <div className="continents">
          {byContinent.map(([cont, codes]) => (
            <section key={cont}>
              <h3>
                {cont} <span className="muted">{codes.length}</span>
              </h3>
              <ul className="country-chips">
                {codes.map((c) => (
                  <li key={c}>
                    {flag(c)} {countryName(c)}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}

      {sharing && <ShareDialog stats={stats} badges={badges} onClose={() => setSharing(false)} />}
    </div>
  );
}

import { useEffect, useState } from 'react';
import { AppDataContext, type AppDataValue } from './AppData';
import { DialogHost } from './components/Dialogs';
import { Icon } from './components/Icon';
import { loadAirports } from './data/airports';
import { countryMeta, loadCountries } from './data/countries';
import { useJournal } from './journal/store';
import { useHashRoute, type Route } from './lib/useHashRoute';
import { useResolvedTheme } from './lib/useTheme';
import { useSettings } from './store/settings';
import { AchievementsView } from './views/AchievementsView';
import { ExploreView } from './views/ExploreView';
import { JournalView } from './views/JournalView';
import { SettingsView } from './views/SettingsView';

const NAV: { route: Route; label: string; icon: Parameters<typeof Icon>[0]['name'] }[] = [
  { route: 'explore', label: 'Explore', icon: 'plane' },
  { route: 'journal', label: 'Journal', icon: 'map' },
  { route: 'achievements', label: 'Achievements', icon: 'trophy' },
  { route: 'settings', label: 'Settings', icon: 'settings' },
];

export function App() {
  const [data, setData] = useState<AppDataValue | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [route, go] = useHashRoute();
  const theme = useResolvedTheme();
  const explicitTheme = useSettings((s) => s.theme);
  const loadJournal = useJournal((s) => s.load);

  useEffect(() => {
    if (explicitTheme === 'system') delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = explicitTheme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#191919' : '#ffffff');
  }, [explicitTheme, theme]);

  useEffect(() => {
    Promise.all([loadAirports(), loadCountries()])
      .then(([airports, countries]) => setData({ airports, countries, countryMeta: countryMeta(countries) }))
      .catch((e: Error) => setError(e.message));
    void loadJournal();
  }, [loadJournal]);

  return (
    <div className="app">
      <header className="topbar">
        <a className="brand" href="#explore" aria-label="Horizon home">
          <img src="./icons/icon.svg" alt="" width={28} height={28} />
          <span>Horizon</span>
        </a>
        <nav className="tabs" aria-label="Main">
          {NAV.map((n) => (
            <a key={n.route} href={`#${n.route}`} className="tab" aria-current={route === n.route ? 'page' : undefined}>
              <Icon name={n.icon} />
              <span>{n.label}</span>
            </a>
          ))}
        </nav>
      </header>
      <main className="view">
        {error ? (
          <div className="splash">
            <p>Couldn't load map data.</p>
            <p className="muted">{error}</p>
          </div>
        ) : !data ? (
          <div className="splash">
            <div className="spinner" aria-label="Loading" />
          </div>
        ) : (
          <AppDataContext.Provider value={data}>
            {route === 'explore' && <ExploreView />}
            {route === 'journal' && <JournalView />}
            {route === 'achievements' && <AchievementsView onNavigate={go} />}
            {route === 'settings' && <SettingsView />}
          </AppDataContext.Provider>
        )}
      </main>
      <DialogHost />
    </div>
  );
}

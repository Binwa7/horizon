import { useEffect, useRef, useState } from 'react';
import { useAppData } from '../AppData';
import { AirportSearch } from '../components/AirportSearch';
import { ask, confirmDanger } from '../components/Dialogs';
import { Icon } from '../components/Icon';
import { Segmented } from '../components/Segmented';
import { LiveProvider } from '../flights/liveProvider';
import { download, exportJournal, parseBackup } from '../journal/backup';
import { useJournal } from '../journal/store';
import { today } from '../lib/dates';
import { EMBEDDED } from '../lib/env';
import { flag } from '../lib/format';
import { useSettings, type MapStyle, type Projection, type Theme } from '../store/settings';

const CURRENCIES = ['EUR', 'USD', 'GBP', 'CHF', 'MAD', 'CAD'];

export function SettingsView() {
  const { airports } = useAppData();
  const s = useSettings();
  const journal = useJournal();
  const home = airports.byIata.get(s.origin);
  const [apiUrl, setApiUrl] = useState(s.apiUrl);
  const [apiStatus, setApiStatus] = useState<string | null>(null);
  const [storage, setStorage] = useState<{ used: number; quota: number; persisted: boolean } | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const importRef = useRef<HTMLInputElement>(null);
  const envApi = (import.meta.env.VITE_API_URL as string | undefined)?.trim();

  const refreshStorage = async () => {
    if (!navigator.storage?.estimate) return;
    const [est, persisted] = await Promise.all([navigator.storage.estimate(), navigator.storage.persisted?.() ?? false]);
    setStorage({ used: est.usage ?? 0, quota: est.quota ?? 0, persisted });
  };
  useEffect(() => {
    void refreshStorage();
  }, [journal.photos.length]);

  const testApi = async () => {
    const url = apiUrl.trim();
    if (!url) return;
    setApiStatus('Testing…');
    try {
      const deals = await new LiveProvider(url).search({
        origin: s.origin,
        currency: s.currency,
        tripType: 'return',
        stops: 'any',
        when: { mode: 'anytime' },
        tripLength: 'any',
      });
      setApiStatus(`✓ Connected: ${deals.length} destinations from ${s.origin}`);
    } catch (e) {
      setApiStatus(`✗ ${(e as Error).message}`);
    }
  };

  const doExport = async () => {
    setMessage('Preparing backup…');
    const blob = await exportJournal(journal);
    const ok = await download(blob, `horizon-journal-${today()}.json`);
    setMessage(ok ? `Backup saved: ${journal.places.length} places, ${journal.photos.length} photos.` : 'Backup not saved.');
  };

  const doImport = async (file: File | undefined) => {
    if (!file) return;
    try {
      const data = await parseBackup(file);
      let merge = false;
      if (journal.places.length > 0) {
        const choice = await ask('Import backup', `The backup has ${data.places.length} places. Add them to your current journal, or replace it?`, [
          { value: 'replace', label: 'Replace', kind: 'danger' },
          { value: 'merge', label: 'Merge', kind: 'primary' },
        ]);
        if (!choice) return;
        merge = choice === 'merge';
      }
      await journal.replaceAll(data, merge);
      setMessage(`Imported ${data.places.length} places and ${data.photos.length} photos.`);
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      if (importRef.current) importRef.current.value = '';
    }
  };

  const mb = (n: number) => `${(n / 1024 / 1024).toFixed(n < 10 * 1024 * 1024 ? 1 : 0)} MB`;

  return (
    <div className="page settings">
      <header className="page-head">
        <h1>Settings</h1>
      </header>

      <section className="settings-group">
        <h2>Home</h2>
        <div className="setting">
          <div>
            <strong>Home airport</strong>
            <p className="muted">
              Currently {home ? `${flag(home.country)} ${home.city} (${home.iata})` : s.origin}
            </p>
          </div>
          <AirportSearch placeholder="Change home airport…" onPick={(a) => s.update({ origin: a.iata })} />
        </div>
        <div className="setting">
          <strong>Currency</strong>
          <select value={s.currency} onChange={(e) => s.update({ currency: e.target.value })}>
            {CURRENCIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </div>
      </section>

      <section className="settings-group">
        <h2>Appearance</h2>
        <div className="setting">
          <strong>Theme</strong>
          <Segmented<Theme>
            label="Theme"
            value={s.theme}
            onChange={(theme) => s.update({ theme })}
            options={[
              { value: 'system', label: 'System' },
              { value: 'light', label: 'Light' },
              { value: 'dark', label: 'Dark' },
            ]}
          />
        </div>
        {!EMBEDDED && (
        <div className="setting">
          <div>
            <strong>Map style</strong>
            <p className="muted">Minimal works offline. Detailed shows cities, roads and terrain (OpenFreeMap).</p>
          </div>
          <Segmented<MapStyle>
            label="Map style"
            value={s.mapStyle}
            onChange={(mapStyle) => s.update({ mapStyle })}
            options={[
              { value: 'minimal', label: 'Minimal' },
              { value: 'detailed', label: 'Detailed' },
            ]}
          />
        </div>
        )}
        <div className="setting">
          <strong>Map view</strong>
          <Segmented<Projection>
            label="Map view"
            value={s.projection}
            onChange={(projection) => s.update({ projection })}
            options={[
              { value: 'globe', label: 'Globe' },
              { value: 'mercator', label: 'Flat' },
            ]}
          />
        </div>
      </section>

      <section className="settings-group">
        <h2>Flight prices</h2>
        {EMBEDDED ? (
          <p className="muted">
            This copy runs inside Claude, which can't reach outside price services, so it shows <strong>demo prices</strong>. They're
            realistic-looking but made up; the booking links still open real searches. For live prices, use the version hosted on GitHub
            Pages with the proxy from <code>worker/</code>.
          </p>
        ) : (
          <>
        <p className="muted">
          {s.apiUrl || envApi ? (
            <>Using live prices from your price proxy.</>
          ) : (
            <>
              You're seeing <strong>demo prices</strong>: realistic-looking but made up. Booking links still open real searches. To get real
              prices, deploy the small proxy in <code>worker/</code> with a free Travelpayouts key and paste its URL here.
            </>
          )}
        </p>
        <div className="setting column">
          <label className="field">
            <span>Price proxy URL</span>
            <input
              type="url"
              placeholder={envApi || 'https://horizon-prices.<you>.workers.dev'}
              value={apiUrl}
              onChange={(e) => setApiUrl(e.target.value)}
            />
          </label>
          <div className="toolbar">
            <button className="btn primary" onClick={() => s.update({ apiUrl: apiUrl.trim() })} disabled={apiUrl.trim() === s.apiUrl}>
              Save
            </button>
            <button className="btn" onClick={() => void testApi()} disabled={!apiUrl.trim()}>
              Test connection
            </button>
            {s.apiUrl && (
              <button
                className="btn ghost"
                onClick={() => {
                  setApiUrl('');
                  s.update({ apiUrl: '' });
                  setApiStatus(null);
                }}
              >
                Back to demo prices
              </button>
            )}
          </div>
          {apiStatus && <p className="small">{apiStatus}</p>}
        </div>
          </>
        )}
      </section>

      <section className="settings-group">
        <h2>Journal data</h2>
        <p className="muted">
          Your places and photos are stored only in this browser. Export a backup now and then, and use it to move your journal to another device.
        </p>
        {storage && (
          <p className="small">
            Using {mb(storage.used)} of storage{storage.quota ? ` (≈${mb(storage.quota)} available)` : ''}.{' '}
            {storage.persisted ? (
              '✓ Protected from automatic cleanup.'
            ) : (
              <button
                className="link"
                onClick={async () => {
                  await navigator.storage?.persist?.();
                  void refreshStorage();
                }}
              >
                Protect from automatic cleanup
              </button>
            )}
          </p>
        )}
        <div className="toolbar">
          <button className="btn" onClick={() => void doExport()}>
            <Icon name="download" /> Export backup
          </button>
          <button className="btn" onClick={() => importRef.current?.click()}>
            <Icon name="upload" /> Import backup
          </button>
          <input ref={importRef} type="file" accept="application/json,.json" hidden onChange={(e) => void doImport(e.target.files?.[0])} />
          <button
            className="btn danger"
            onClick={async () => {
              if (await confirmDanger('Delete your journal?', 'All places, photos and countries will be removed from this device. This cannot be undone.', 'Delete everything')) {
                await journal.replaceAll({ places: [], photos: [], countries: [] }, false);
                setMessage('Journal cleared.');
              }
            }}
          >
            <Icon name="trash" /> Delete journal
          </button>
        </div>
        {message && <p className="small">{message}</p>}
      </section>

      <section className="settings-group about">
        <h2>About</h2>
        <p className="muted small">
          Horizon is open source (MIT). Map data © <a href="https://www.naturalearthdata.com/">Natural Earth</a>, airports ©{' '}
          <a href="https://ourairports.com/">OurAirports</a> (public domain), detailed map ©{' '}
          <a href="https://openfreemap.org/">OpenFreeMap</a> & <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors. Live prices
          by <a href="https://www.travelpayouts.com/">Travelpayouts / Aviasales</a>.
        </p>
      </section>
    </div>
  );
}

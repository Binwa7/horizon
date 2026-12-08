import * as maplibregl from 'maplibre-gl';
import { type Map as MlMap, type MapLayerMouseEvent, type MapMouseEvent } from 'maplibre-gl';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useAppData } from '../AppData';
import { AddPlace } from '../components/AddPlace';
import { Icon } from '../components/Icon';
import { PlacePanel } from '../components/PlacePanel';
import { Segmented } from '../components/Segmented';
import { countriesUrl, countryAt } from '../data/countries';
import { blobUrl, useJournal } from '../journal/store';
import type { Place, PlaceStatus } from '../journal/types';
import { countryName, flag } from '../lib/format';
import { useMediaQuery } from '../lib/useMediaQuery';
import { LABEL_FONT } from '../map/style';
import { MAP_COLORS, type ResolvedTheme } from '../map/theme';
import { setData, useMap } from '../map/useMap';
import { useSettings } from '../store/settings';

type Mode = 'browse' | 'paint' | 'pin';

function addJournalLayers(map: MlMap, theme: ResolvedTheme) {
  const c = MAP_COLORS[theme];
  map.addSource('jcountries', { type: 'geojson', data: countriesUrl() });
  map.addSource('places', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  map.addLayer({
    id: 'visited-fill',
    type: 'fill',
    source: 'jcountries',
    filter: ['in', ['get', 'code'], ['literal', []]],
    paint: { 'fill-color': c.visited, 'fill-opacity': 0.55 },
  });
  map.addLayer({
    id: 'visited-line',
    type: 'line',
    source: 'jcountries',
    filter: ['in', ['get', 'code'], ['literal', []]],
    paint: { 'line-color': c.visitedLine, 'line-width': 1 },
  });
  map.addLayer({
    id: 'hover-line',
    type: 'line',
    source: 'jcountries',
    filter: ['==', ['get', 'code'], ''],
    paint: { 'line-color': c.ink, 'line-width': 2 },
  });
  map.addLayer({
    id: 'place-dots',
    type: 'circle',
    source: 'places',
    paint: {
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 1, 4, 6, 7],
      'circle-color': ['match', ['get', 'status'], 'bucket', c.bucket, c.visited],
      'circle-stroke-color': c.surface,
      'circle-stroke-width': 2,
    },
  });
  map.addLayer({
    id: 'place-labels',
    type: 'symbol',
    source: 'places',
    minzoom: 3,
    layout: {
      'text-field': ['get', 'name'],
      'text-font': LABEL_FONT,
      'text-size': 12,
      'text-offset': ['case', ['get', 'photo'], ['literal', [0, 1.9]], ['literal', [0, 1.1]]],
      'text-anchor': 'top',
      'text-optional': true,
    },
    paint: { 'text-color': c.ink, 'text-halo-color': c.surface, 'text-halo-width': 2 },
  });
}

export function JournalView() {
  const { airports, countries } = useAppData();
  const { places, photos, countries: marks, ready, error } = useJournal();
  const toggleCountry = useJournal((s) => s.toggleCountry);
  const origin = useSettings((s) => s.origin);
  const home = airports.byIata.get(origin);
  const isMobile = useMediaQuery('(max-width: 760px)');

  const [mode, setMode] = useState<Mode>('browse');
  const [tab, setTab] = useState<PlaceStatus>('visited');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [pin, setPin] = useState<{ lat: number; lon: number; country?: string } | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);

  const visitedCountries = useMemo(() => {
    const s = new Set(marks.map((m) => m.code));
    for (const p of places) if (p.status === 'visited' && p.countryCode) s.add(p.countryCode);
    return [...s];
  }, [marks, places]);
  const placeCountries = useMemo(() => new Set(places.filter((p) => p.status === 'visited').map((p) => p.countryCode)), [places]);

  const containerRef = useRef<HTMLDivElement>(null);
  const { map, styleVersion } = useMap(containerRef, addJournalLayers, {
    center: home ? [home.lon, home.lat] : [7, 43],
    zoom: isMobile ? 1.2 : 1.8,
  });

  useEffect(() => {
    if (!map || !styleVersion) return;
    const f: maplibregl.FilterSpecification = ['in', ['get', 'code'], ['literal', visitedCountries]];
    map.setFilter('visited-fill', f);
    map.setFilter('visited-line', f);
  }, [map, styleVersion, visitedCountries]);

  useEffect(() => {
    if (!map || !styleVersion) return;
    setData(map, 'places', {
      type: 'FeatureCollection',
      features: places.map((p) => ({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [p.lon, p.lat] },
        properties: { id: p.id, name: p.name, status: p.status, photo: !!p.coverPhotoId },
      })),
    });
  }, [map, styleVersion, places]);

  // Photo markers for places that have a cover photo
  useEffect(() => {
    if (!map) return;
    const markers: maplibregl.Marker[] = [];
    for (const p of places) {
      const cover = p.coverPhotoId && photos.find((ph) => ph.id === p.coverPhotoId);
      if (!cover) continue;
      const el = document.createElement('button');
      el.className = `photo-marker ${p.status}`;
      el.style.backgroundImage = `url(${blobUrl(cover.thumb)})`;
      el.setAttribute('aria-label', p.name);
      el.title = p.name;
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        setSelectedId(p.id);
        setSheetOpen(true);
      });
      markers.push(new maplibregl.Marker({ element: el }).setLngLat([p.lon, p.lat]).addTo(map));
    }
    return () => markers.forEach((m) => m.remove());
  }, [map, places, photos]);

  // Map interactions depend on the current mode
  const modeRef = useRef(mode);
  modeRef.current = mode;
  const placeCountriesRef = useRef(placeCountries);
  placeCountriesRef.current = placeCountries;
  useEffect(() => {
    if (!map) return;
    const tip = new maplibregl.Popup({ closeButton: false, closeOnClick: false, offset: 10, className: 'map-tip' });
    const onPlace = (e: MapLayerMouseEvent) => {
      if (modeRef.current !== 'browse') return;
      const id = e.features?.[0]?.properties?.id as string | undefined;
      if (id) {
        setSelectedId(id);
        setSheetOpen(true);
      }
    };
    const onMapClick = (e: MapMouseEvent) => {
      const m = modeRef.current;
      if (m === 'paint') {
        const ll = e.lngLat.wrap();
        const code = countryAt(countries, ll.lng, ll.lat)?.code;
        if (!code) return;
        if (placeCountriesRef.current.has(code)) {
          tip.setLngLat(e.lngLat).setText('Visited through a place in your journal').addTo(map);
          setTimeout(() => tip.remove(), 1600);
          return;
        }
        void toggleCountry(code);
      } else if (m === 'pin') {
        const ll = e.lngLat.wrap();
        const c = countryAt(countries, ll.lng, ll.lat);
        setPin({ lat: ll.lat, lon: ll.lng, country: c?.code });
        setMode('browse');
        setAdding(true);
        setSheetOpen(true);
      }
    };
    const onMove = (e: MapMouseEvent) => {
      if (modeRef.current !== 'paint') return;
      const ll = e.lngLat.wrap();
      const c = countryAt(countries, ll.lng, ll.lat);
      map.setFilter('hover-line', ['==', ['get', 'code'], c?.code ?? '']);
      map.getCanvas().style.cursor = c ? 'pointer' : '';
    };
    const enter = () => modeRef.current === 'browse' && (map.getCanvas().style.cursor = 'pointer');
    const leave = () => modeRef.current === 'browse' && (map.getCanvas().style.cursor = '');
    map.on('click', 'place-dots', onPlace);
    map.on('mouseenter', 'place-dots', enter);
    map.on('mouseleave', 'place-dots', leave);
    map.on('click', onMapClick);
    map.on('mousemove', onMove);
    return () => {
      tip.remove();
      map.off('click', 'place-dots', onPlace);
      map.off('mouseenter', 'place-dots', enter);
      map.off('mouseleave', 'place-dots', leave);
      map.off('click', onMapClick);
      map.off('mousemove', onMove);
    };
  }, [map, countries, toggleCountry]);

  useEffect(() => {
    if (!map || !styleVersion) return;
    if (mode !== 'paint') map.setFilter('hover-line', ['==', ['get', 'code'], '']);
    map.getCanvas().style.cursor = mode === 'pin' ? 'crosshair' : '';
  }, [map, styleVersion, mode]);

  const selected = places.find((p) => p.id === selectedId);
  useEffect(() => {
    if (selected && map) map.easeTo({ center: [selected.lon, selected.lat], zoom: Math.max(map.getZoom(), 4), duration: 900 });
    // only when selection changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId]);

  useEffect(() => {
    map?.setPadding(isMobile ? { top: 0, bottom: 160, left: 0, right: 0 } : { top: 0, bottom: 0, left: 400, right: 0 });
  }, [map, isMobile]);

  const list = places.filter((p) => p.status === tab).sort((a, b) => (b.visits.at(-1) ?? '').localeCompare(a.visits.at(-1) ?? '') || b.createdAt - a.createdAt);

  const thumbOf = (p: Place) => {
    const ph = photos.find((x) => x.id === p.coverPhotoId);
    return ph ? blobUrl(ph.thumb) : null;
  };

  let body;
  if (selected) body = <PlacePanel place={selected} onClose={() => setSelectedId(null)} />;
  else if (adding)
    body = (
      <AddPlace
        pin={pin}
        defaultStatus={tab}
        onDone={(id) => {
          setAdding(false);
          setPin(null);
          if (id) setSelectedId(id);
        }}
        onDropPin={() => {
          setAdding(false);
          setMode('pin');
          setSheetOpen(false);
        }}
      />
    );
  else
    body = (
      <div className="journal-list">
        <div className="side-head">
          <h2>My travel map</h2>
          <p className="muted">
            {visitedCountries.length} {visitedCountries.length === 1 ? 'country' : 'countries'} · {places.filter((p) => p.status === 'visited').length} places visited ·{' '}
            {places.filter((p) => p.status === 'bucket').length} on the bucket list
          </p>
          {error && <p className="error">{error}</p>}
          <div className="toolbar">
            <button className="btn primary" onClick={() => setAdding(true)}>
              <Icon name="plus" /> Add place
            </button>
            <button className="btn" aria-pressed={mode === 'paint'} onClick={() => setMode(mode === 'paint' ? 'browse' : 'paint')}>
              <Icon name="brush" /> {mode === 'paint' ? 'Done' : 'Mark countries'}
            </button>
          </div>
          <Segmented<PlaceStatus>
            label="Show"
            value={tab}
            onChange={setTab}
            options={[
              { value: 'visited', label: 'Visited' },
              { value: 'bucket', label: 'Bucket list' },
            ]}
          />
        </div>
        <div className="side-scroll">
          {ready && !list.length && (
            <div className="empty">
              {tab === 'visited' ? (
                <>
                  <p>
                    <strong>Start your map.</strong> Add places you've been to, with dates, notes and photos.
                  </p>
                  <p>Or tap <em>Mark countries</em> and click countries on the map to colour them in.</p>
                </>
              ) : (
                <p>
                  <strong>Dream big.</strong> Add places you want to visit. In Explore, the <em>Bucket list</em> filter shows only flights to them.
                </p>
              )}
            </div>
          )}
          <ul className="rows">
            {list.map((p) => {
              const t = thumbOf(p);
              return (
                <li key={p.id}>
                  <button className="place-row" onClick={() => setSelectedId(p.id)}>
                    {t ? <img src={t} alt="" className="thumb" /> : <span className="thumb placeholder">{flag(p.countryCode)}</span>}
                    <span className="deal-main">
                      <strong>{p.name}</strong>
                      <small>
                        {countryName(p.countryCode)}
                        {p.status === 'visited' && p.visits.length > 0 && ` · ${p.visits.length} ${p.visits.length === 1 ? 'visit' : 'visits'}`}
                        {photos.some((ph) => ph.placeId === p.id) && ` · ${photos.filter((ph) => ph.placeId === p.id).length} 📷`}
                      </small>
                    </span>
                    <Icon name="next" size={16} />
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    );

  return (
    <div className="journal">
      <div ref={containerRef} className="map" />
      {mode !== 'browse' && (
        <div className="mode-banner card" role="status">
          {mode === 'paint' ? 'Click countries to mark them as visited' : 'Click on the map to drop a pin'}
          <button className="btn" onClick={() => setMode('browse')}>
            Done
          </button>
        </div>
      )}
      <aside className={`card side left ${sheetOpen ? 'sheet-open' : ''}`} aria-label="Journal">
        {isMobile && (
          <button className="sheet-handle" onClick={() => setSheetOpen((o) => !o)} aria-label={sheetOpen ? 'Collapse' : 'Expand'}>
            <span />
          </button>
        )}
        {body}
      </aside>
    </div>
  );
}

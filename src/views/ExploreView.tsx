import * as maplibregl from 'maplibre-gl';
import { type Map as MlMap, type MapLayerMouseEvent } from 'maplibre-gl';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAppData } from '../AppData';
import { DealList } from '../components/DealList';
import { DealPanel } from '../components/DealPanel';
import { FiltersBar } from '../components/FiltersBar';
import { Icon } from '../components/Icon';
import { OriginPicker } from '../components/OriginPicker';
import { PriceLegend } from '../components/PriceLegend';
import { createProvider, type Deal, type SearchParams } from '../flights';
import { useJournal } from '../journal/store';
import { formatPriceShort, stopsLabel } from '../lib/format';
import { greatCircle, type LngLat } from '../lib/geo';
import { useMediaQuery } from '../lib/useMediaQuery';
import { priceBreaks, tierOf } from '../map/pills';
import { LABEL_FONT } from '../map/style';
import { MAP_COLORS, PRICE_TIERS, type ResolvedTheme } from '../map/theme';
import { setData, useMap } from '../map/useMap';
import { useSettings } from '../store/settings';

const EMPTY: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: [] };

function addExploreLayers(map: MlMap, theme: ResolvedTheme) {
  const c = MAP_COLORS[theme];
  const tiers = PRICE_TIERS[theme];
  map.addSource('route', { type: 'geojson', data: EMPTY });
  map.addSource('deals', { type: 'geojson', data: EMPTY });
  map.addSource('selected', { type: 'geojson', data: EMPTY });
  map.addSource('home', { type: 'geojson', data: EMPTY });

  map.addLayer({
    id: 'route-line',
    type: 'line',
    source: 'route',
    layout: { 'line-cap': 'round' },
    paint: { 'line-color': c.route, 'line-width': 2, 'line-dasharray': [2, 2], 'line-opacity': 0.8 },
  });
  map.addLayer({
    id: 'deal-dots',
    type: 'circle',
    source: 'deals',
    paint: {
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 1, 2.5, 6, 5],
      'circle-color': ['match', ['get', 'tier'], 0, tiers[0].fill, 1, tiers[1].fill, 2, tiers[2].fill, 3, tiers[3].fill, tiers[4].fill],
      'circle-stroke-color': c.surface,
      'circle-stroke-width': 1,
    },
  });
  map.addLayer({
    id: 'deal-pills',
    type: 'symbol',
    source: 'deals',
    layout: {
      'symbol-sort-key': ['get', 'price'],
      'text-field': ['get', 'label'],
      'text-font': LABEL_FONT,
      'text-size': 12,
      'text-padding': 1,
      'icon-image': ['concat', 'pill-', ['to-string', ['get', 'tier']]],
      'icon-text-fit': 'both',
      'icon-text-fit-padding': [3, 7, 3, 7],
      'icon-padding': 1,
    },
    paint: {
      'text-color': ['match', ['get', 'tier'], 0, tiers[0].text, 1, tiers[1].text, 2, tiers[2].text, 3, tiers[3].text, tiers[4].text],
    },
  });
  // Home is a badge the price pills keep clear of (placed first because it's above them).
  map.addLayer({
    id: 'home-label',
    type: 'symbol',
    source: 'home',
    layout: {
      'text-field': ['get', 'label'],
      'text-font': LABEL_FONT,
      'text-size': 13,
      'icon-image': 'pill-home',
      'icon-text-fit': 'both',
      'icon-text-fit-padding': [4, 9, 4, 9],
      'text-allow-overlap': true,
      'icon-allow-overlap': true,
    },
    paint: { 'text-color': c.ink },
  });
  map.addLayer({
    id: 'deal-selected',
    type: 'symbol',
    source: 'selected',
    layout: {
      'text-field': ['get', 'label'],
      'text-font': LABEL_FONT,
      'text-size': 13,
      'icon-image': 'pill-selected',
      'icon-text-fit': 'both',
      'icon-text-fit-padding': [4, 9, 4, 9],
      'icon-allow-overlap': true,
      'text-allow-overlap': true,
    },
    paint: { 'text-color': c.surface },
  });
}

export function ExploreView() {
  const { airports } = useAppData();
  const origin = useSettings((s) => s.origin);
  const currency = useSettings((s) => s.currency);
  const filters = useSettings((s) => s.filters);
  const apiUrl = useSettings((s) => s.apiUrl);
  const recordPrices = useSettings((s) => s.recordPrices);
  const places = useJournal((s) => s.places);
  const isMobile = useMediaQuery('(max-width: 760px)');

  const [deals, setDeals] = useState<Deal[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [bucketOnly, setBucketOnly] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const provider = useMemo(() => createProvider(airports, apiUrl), [airports, apiUrl]);
  const home = airports.byIata.get(origin) ?? airports.byIata.get('NCE')!;

  const params: SearchParams = useMemo(
    () => ({ origin: home.iata, currency, tripType: filters.tripType, stops: filters.stops, when: filters.when, tripLength: filters.tripLength }),
    [home.iata, currency, filters.tripType, filters.stops, filters.when, filters.tripLength],
  );

  useEffect(() => {
    const ctrl = new AbortController();
    setLoading(true);
    setError(null);
    const t = setTimeout(() => {
      provider
        .search(params, ctrl.signal)
        .then((d) => {
          if (ctrl.signal.aborted) return;
          setDeals(d);
          recordPrices(params.origin, useSettings.getState().filters, params.currency, d);
        })
        .catch((e: Error) => {
          if (!ctrl.signal.aborted) setError(e.message);
        })
        .finally(() => {
          if (!ctrl.signal.aborted) setLoading(false);
        });
    }, 120);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [provider, params, recordPrices]);

  const bucketCodes = useMemo(() => {
    const set = new Set<string>();
    for (const p of places) {
      if (p.status !== 'bucket') continue;
      const code = p.cityCode ?? airports.cities.find((c) => c.name === p.name && c.country === p.countryCode)?.code;
      if (code) set.add(code);
    }
    return set;
  }, [places, airports]);

  const visible = useMemo(
    () =>
      deals.filter(
        (d) => (filters.maxPrice === null || d.price <= filters.maxPrice) && (!bucketOnly || bucketCodes.has(d.destCode)),
      ),
    [deals, filters.maxPrice, bucketOnly, bucketCodes],
  );
  const breaks = useMemo(() => priceBreaks(visible.map((d) => d.price)), [visible]);
  const selectedDeal = selected ? deals.find((d) => d.destCode === selected) : undefined;
  const selectedCity = selected ? airports.cityByAirport.get(selected) : undefined;

  // ---- map ----
  const containerRef = useRef<HTMLDivElement>(null);
  const { map, styleVersion, theme } = useMap(containerRef, addExploreLayers, {
    center: [home.lon, home.lat],
    zoom: isMobile ? 1.4 : 2.3,
  });

  useEffect(() => {
    if (!map || !styleVersion) return;
    setData(map, 'deals', {
      type: 'FeatureCollection',
      features: visible.map((d) => ({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [d.lon, d.lat] },
        properties: { code: d.destCode, price: d.price, tier: tierOf(d.price, breaks), label: formatPriceShort(d.price, d.currency) },
      })),
    });
  }, [map, styleVersion, visible, breaks]);

  useEffect(() => {
    if (!map || !styleVersion) return;
    setData(map, 'home', {
      type: 'FeatureCollection',
      features: [{ type: 'Feature', geometry: { type: 'Point', coordinates: [home.lon, home.lat] }, properties: { label: home.city } }],
    });
  }, [map, styleVersion, home]);

  // Recenter when home changes
  const lastHome = useRef(home.iata);
  useEffect(() => {
    if (!map || lastHome.current === home.iata) return;
    lastHome.current = home.iata;
    map.flyTo({ center: [home.lon, home.lat], zoom: Math.max(map.getZoom(), 2) });
  }, [map, home]);

  useEffect(() => {
    if (!map || !styleVersion) return;
    const target = selectedDeal ?? selectedCity;
    if (!target) {
      setData(map, 'route', EMPTY);
      setData(map, 'selected', EMPTY);
      return;
    }
    const to: LngLat = [target.lon, target.lat];
    setData(map, 'route', {
      type: 'Feature',
      geometry: { type: 'LineString', coordinates: greatCircle([home.lon, home.lat], to) },
      properties: {},
    });
    const name = selectedDeal?.cityName ?? selectedCity?.name ?? '';
    setData(map, 'selected', {
      type: 'Feature',
      geometry: { type: 'Point', coordinates: to },
      properties: { label: selectedDeal ? `${name} · ${formatPriceShort(selectedDeal.price, selectedDeal.currency)}` : name },
    });
  }, [map, styleVersion, selectedDeal, selectedCity, home]);

  const focus = useCallback(
    (d: { lat: number; lon: number }) => {
      if (!map) return;
      const p = map.project([d.lon, d.lat]);
      const { clientWidth: w, clientHeight: h } = map.getContainer();
      const sideW = isMobile ? 0 : 400;
      const inView = p.x > 40 && p.x < w - sideW - 40 && p.y > 80 && p.y < h - (isMobile ? h * 0.5 : 40);
      if (!inView) map.easeTo({ center: [d.lon, d.lat], duration: 900 });
    },
    [map, isMobile],
  );

  useEffect(() => {
    map?.setPadding(isMobile ? { top: 60, bottom: 160, left: 0, right: 0 } : { top: 0, bottom: 0, left: 340, right: 400 });
  }, [map, isMobile]);

  // Interactions (handlers read the latest state through refs)
  const dealsRef = useRef(deals);
  dealsRef.current = deals;
  useEffect(() => {
    if (!map) return;
    const popup = new maplibregl.Popup({ closeButton: false, closeOnClick: false, offset: 14, className: 'map-tip' });
    const onClick = (e: MapLayerMouseEvent) => {
      const code = e.features?.[0]?.properties?.code as string | undefined;
      if (code) {
        setSelected(code);
        setSheetOpen(true);
      }
    };
    const onMove = (e: MapLayerMouseEvent) => {
      map.getCanvas().style.cursor = 'pointer';
      const code = e.features?.[0]?.properties?.code as string | undefined;
      const d = dealsRef.current.find((x) => x.destCode === code);
      if (!d || window.matchMedia('(hover: none)').matches) return;
      const el = document.createElement('div');
      const strong = document.createElement('strong');
      strong.textContent = d.cityName;
      el.append(strong, document.createElement('br'), `${formatPriceShort(d.price, d.currency)} · ${stopsLabel(d.stops)}`);
      popup.setLngLat([d.lon, d.lat]).setDOMContent(el).addTo(map);
    };
    const onLeave = () => {
      map.getCanvas().style.cursor = '';
      popup.remove();
    };
    for (const layer of ['deal-pills', 'deal-dots']) {
      map.on('click', layer, onClick);
      map.on('mousemove', layer, onMove);
      map.on('mouseleave', layer, onLeave);
    }
    return () => {
      popup.remove();
      for (const layer of ['deal-pills', 'deal-dots']) {
        map.off('click', layer, onClick);
        map.off('mousemove', layer, onMove);
        map.off('mouseleave', layer, onLeave);
      }
    };
  }, [map]);

  const select = (code: string | null) => {
    setSelected(code);
    const d = code ? deals.find((x) => x.destCode === code) : undefined;
    if (d) focus(d);
  };

  const surprise = () => {
    const pool = visible.length ? visible.slice(0, Math.max(5, Math.ceil(visible.length * 0.3))) : [];
    if (!pool.length) return;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    setSelected(pick.destCode);
    setSheetOpen(true);
    map?.flyTo({ center: [pick.lon, pick.lat], zoom: Math.max(map.getZoom(), 3), duration: 1600 });
  };

  const projection = useSettings((s) => s.projection);
  const update = useSettings((s) => s.update);

  const side = selected ? (
    <DealPanel
      deal={selectedDeal}
      destCode={selected}
      home={home}
      params={params}
      provider={provider}
      onClose={() => setSelected(null)}
    />
  ) : (
    <DealList
      deals={visible}
      total={deals.length}
      loading={loading}
      error={error}
      origin={home}
      breaks={breaks}
      theme={theme}
      onSelect={(code) => {
        select(code);
        setSheetOpen(true);
      }}
    />
  );

  return (
    <div className="explore">
      <div ref={containerRef} className="map" />

      <section className={`card controls ${filtersOpen ? 'open' : ''}`} aria-label="Search">
        <div className="controls-head">
          <OriginPicker />
          {isMobile && (
            <button className="btn ghost" onClick={() => setFiltersOpen((o) => !o)} aria-expanded={filtersOpen}>
              <Icon name="filter" /> Filters
            </button>
          )}
        </div>
        {(!isMobile || filtersOpen) && (
          <FiltersBar
            deals={deals}
            bucketOnly={bucketOnly}
            onBucketOnly={setBucketOnly}
            bucketCount={bucketCodes.size}
          />
        )}
      </section>

      <div className="map-tools">
        <button className="btn fab" onClick={surprise} disabled={!visible.length} title="Pick a random cheap destination">
          <Icon name="shuffle" /> Surprise me
        </button>
        <button
          className="btn fab icon-only"
          onClick={() => update({ projection: projection === 'globe' ? 'mercator' : 'globe' })}
          title={projection === 'globe' ? 'Switch to flat map' : 'Switch to globe'}
          aria-label={projection === 'globe' ? 'Switch to flat map' : 'Switch to globe'}
        >
          <Icon name={projection === 'globe' ? 'flat' : 'globe'} />
        </button>
      </div>

      {!isMobile && <PriceLegend breaks={breaks} theme={theme} currency={currency} demo={provider.kind === 'demo'} />}

      <aside className={`card side ${sheetOpen ? 'sheet-open' : ''}`} aria-label="Destinations">
        {isMobile && (
          <button className="sheet-handle" onClick={() => setSheetOpen((o) => !o)} aria-label={sheetOpen ? 'Collapse' : 'Expand'}>
            <span />
          </button>
        )}
        {side}
      </aside>
    </div>
  );
}

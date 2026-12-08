import * as maplibregl from 'maplibre-gl';
import { type Map as MlMap } from 'maplibre-gl';
import { useEffect, useRef, useState, type RefObject } from 'react';
import { useResolvedTheme } from '../lib/useTheme';
import { useSettings } from '../store/settings';
import { addPillImages } from './pills';
import { styleFor } from './style';
import { MAP_COLORS, type ResolvedTheme } from './theme';

export interface MapHandle {
  map: MlMap | null;
  /** Increments every time a style finishes loading; custom layers must be (re)added then. */
  styleVersion: number;
  theme: ResolvedTheme;
}

/**
 * Creates a MapLibre map in `container` and keeps its style, theme and projection in
 * sync with the settings. `addLayers` runs after every style load.
 */
export function useMap(
  container: RefObject<HTMLDivElement | null>,
  addLayers: (map: MlMap, theme: ResolvedTheme) => void,
  initial: { center: [number, number]; zoom: number },
): MapHandle {
  const theme = useResolvedTheme();
  const mapStyle = useSettings((s) => s.mapStyle);
  const projection = useSettings((s) => s.projection);
  const [map, setMap] = useState<MlMap | null>(null);
  const [styleVersion, setStyleVersion] = useState(0);
  const addLayersRef = useRef(addLayers);
  addLayersRef.current = addLayers;
  const stateRef = useRef({ theme, projection });
  stateRef.current = { theme, projection };

  useEffect(() => {
    if (!container.current) return;
    const m = new maplibregl.Map({
      container: container.current,
      style: styleFor(mapStyle, theme),
      center: initial.center,
      zoom: initial.zoom,
      attributionControl: { compact: true },
      canvasContextAttributes: { preserveDrawingBuffer: false },
      renderWorldCopies: true,
    });
    m.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'bottom-right');
    m.on('style.load', () => {
      const { theme: t, projection: p } = stateRef.current;
      applyProjection(m, p, t);
      addPillImages(m, t);
      addLayersRef.current(m, t);
      setStyleVersion((v) => v + 1);
    });
    setMap(m);
    return () => {
      m.remove();
      setMap(null);
    };
    // The map is created once; style changes are applied below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Theme or base style changed: reload the style (custom layers are re-added on style.load).
  const first = useRef(true);
  useEffect(() => {
    if (!map) return;
    if (first.current) {
      first.current = false;
      return;
    }
    map.setStyle(styleFor(mapStyle, theme), { diff: false });
  }, [map, mapStyle, theme]);

  useEffect(() => {
    if (!map || !map.isStyleLoaded()) return;
    applyProjection(map, projection, stateRef.current.theme);
  }, [map, projection]);

  return { map, styleVersion, theme };
}

function applyProjection(m: MlMap, p: 'globe' | 'mercator', t: ResolvedTheme) {
  m.setProjection({ type: p });
  m.setSky(
    p === 'globe'
      ? {
          'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 0.8, 5, 0.3, 7, 0],
          'sky-color': MAP_COLORS[t].space,
          'horizon-color': MAP_COLORS[t].ocean,
          'fog-color': MAP_COLORS[t].ocean,
        }
      : {},
  );
}

/** Set GeoJSON data on a source if it exists. */
export function setData(map: MlMap, source: string, data: GeoJSON.GeoJSON) {
  const src = map.getSource(source) as maplibregl.GeoJSONSource | undefined;
  src?.setData(data);
}

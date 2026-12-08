import type { StyleSpecification } from 'maplibre-gl';
import { countriesUrl } from '../data/countries';
import type { MapStyle } from '../store/settings';
import { MAP_COLORS, type ResolvedTheme } from './theme';

/** The font stack our labels use; served locally for the minimal style, by OpenFreeMap for the detailed one. */
export const LABEL_FONT = ['Noto Sans Bold'];

export const DETAILED_STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty';

/** Self-contained style: works offline and needs no tile server. */
export function minimalStyle(theme: ResolvedTheme): StyleSpecification {
  const c = MAP_COLORS[theme];
  return {
    version: 8,
    glyphs: new URL('fonts/{fontstack}/{range}.pbf', document.baseURI).toString().replace('%7Bfontstack%7D', '{fontstack}').replace('%7Brange%7D', '{range}'),
    sources: {
      countries: { type: 'geojson', data: countriesUrl(), attribution: 'Natural Earth' },
    },
    layers: [
      { id: 'ocean', type: 'background', paint: { 'background-color': c.ocean } },
      { id: 'land', type: 'fill', source: 'countries', paint: { 'fill-color': c.land } },
      { id: 'borders', type: 'line', source: 'countries', paint: { 'line-color': c.border, 'line-width': 0.6 } },
    ],
  };
}

export function styleFor(mapStyle: MapStyle, theme: ResolvedTheme): StyleSpecification | string {
  return mapStyle === 'detailed' ? DETAILED_STYLE_URL : minimalStyle(theme);
}

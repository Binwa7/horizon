import type { FeatureCollection, MultiPolygon, Polygon } from 'geojson';

export interface CountryProps {
  code: string;
  name: string;
  continent: string;
  lx: number;
  ly: number;
}

export type CountriesGeoJSON = FeatureCollection<Polygon | MultiPolygon, CountryProps>;

export interface CountryMeta {
  code: string;
  name: string;
  continent: string;
}

/** Natural Earth files some islands under "Seven seas"; fold them into a real continent. */
const CONTINENT_FIX: Record<string, string> = {
  MV: 'Asia',
  IO: 'Asia',
  MU: 'Africa',
  SC: 'Africa',
  SH: 'Africa',
  TF: 'Africa',
  HM: 'Oceania',
};

export const countriesUrl = () => new URL('data/countries.geojson', document.baseURI).toString();

let loading: Promise<CountriesGeoJSON> | undefined;
export function loadCountries(): Promise<CountriesGeoJSON> {
  loading ??= fetch(countriesUrl()).then((r) => {
    if (!r.ok) throw new Error(`countries.geojson: HTTP ${r.status}`);
    return r.json();
  });
  return loading;
}

export function countryMeta(geo: CountriesGeoJSON): Map<string, CountryMeta> {
  const m = new Map<string, CountryMeta>();
  for (const f of geo.features) {
    const { code, name } = f.properties;
    const continent = CONTINENT_FIX[code] ?? f.properties.continent;
    m.set(code, { code, name, continent });
  }
  return m;
}

/** Point-in-polygon lookup, used to find the country of a pin dropped on the map. */
export function countryAt(geo: CountriesGeoJSON, lon: number, lat: number): CountryProps | undefined {
  const inRing = (ring: number[][]) => {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i];
      const [xj, yj] = ring[j];
      if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  };
  const inPoly = (poly: number[][][]) => inRing(poly[0]) && !poly.slice(1).some(inRing);
  for (const f of geo.features) {
    const g = f.geometry;
    const polys = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
    if (polys.some(inPoly)) return f.properties;
  }
  return undefined;
}

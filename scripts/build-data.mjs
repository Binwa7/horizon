#!/usr/bin/env node
// Downloads open datasets and writes the compact files the app ships with.
//
//   npm run data
//
// Sources (all openly licensed):
//   - Airports: OurAirports (public domain) https://ourairports.com/data/
//   - City names served by each airport: OpenFlights (ODbL) https://openflights.org/data
//   - Countries: Natural Earth 1:50m admin-0 (public domain) https://www.naturalearthdata.com/
//   - Map glyphs: Open Sans Bold from openmaptiles/fonts (Apache 2.0)
//
// The generated files are committed, so this only needs to run to refresh data.

import { mkdir, writeFile, readFile, rm } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = (...p) => join(root, 'public', ...p);

const AIRPORTS_URL = 'https://raw.githubusercontent.com/davidmegginson/ourairports-data/main/airports.csv';
const OPENFLIGHTS_URL = 'https://raw.githubusercontent.com/jpatokal/openflights/master/data/airports.dat';
// When a city has several airports, the main one represents it on the map.
const PRIMARY = new Set(
  'LHR DXB FCO MXP SVO GRU EZE ORD IAD KIX ICN IAH HND JFK CDG IST PEK PVG BKK YYZ YUL MEX LAX SFO BOS CGK TPE DME MAD BCN'.split(' '),
);
const COUNTRIES_URL =
  'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_admin_0_countries.geojson';
const FONT_BASE = 'https://raw.githubusercontent.com/openmaptiles/fonts/gh-pages/Open%20Sans%20Bold';
// The map style asks for "Noto Sans Bold" so the same layer works with OpenFreeMap's
// detailed styles (which serve Noto). The minimal style loads these Open Sans glyphs instead.
// Stored as one JSON file of base64 ranges (see src/map/setup.ts), so any static host can serve it.
const FONT_RANGES = ['0-255', '256-511', '8192-8447'];

async function fetchText(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url} -> HTTP ${res.status}`);
  return res.text();
}

/** Minimal RFC 4180 CSV parser (handles quoted fields with commas/quotes). */
function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else inQuotes = false;
      } else field += c;
    } else if (c === '"') inQuotes = true;
    else if (c === ',') {
      row.push(field);
      field = '';
    } else if (c === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else if (c !== '\r') field += c;
  }
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

/** "Paris (Roissy-en-France, Val-d'Oise)" -> "Paris", "Nice, Alpes-Maritimes" -> "Nice" */
function cleanCity(name) {
  return name.split(/[,(/]/)[0].trim() || name;
}

const norm = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** IATA -> city served, from OpenFlights (e.g. NRT -> Tokyo, where OurAirports says Narita). */
async function openFlightsCities() {
  const rows = parseCsv(await fetchText(OPENFLIGHTS_URL));
  const map = new Map();
  for (const r of rows) {
    const [, , city, , iata] = r;
    if (/^[A-Z]{3}$/.test(iata) && city && city !== '\\N') map.set(iata, city.trim());
  }
  return map;
}

function bestCity(ourMunicipality, ofCity) {
  const ours = cleanCity(ourMunicipality);
  if (!ofCity) return ours;
  // Same name: keep OurAirports' spelling (it keeps accents, e.g. Nîmes)
  return norm(ofCity) === norm(ours) ? ours : ofCity;
}

async function buildAirports() {
  console.log('Airports: downloading OurAirports + OpenFlights…');
  const ofCities = await openFlightsCities();
  const [header, ...rows] = parseCsv(await fetchText(AIRPORTS_URL));
  const col = Object.fromEntries(header.map((h, i) => [h, i]));
  const seen = new Set();
  const airports = [];
  for (const r of rows) {
    const type = r[col.type];
    const iata = (r[col.iata_code] || '').trim().toUpperCase();
    if (!/^[A-Z]{3}$/.test(iata) || seen.has(iata)) continue;
    if (r[col.scheduled_service] !== 'yes') continue;
    if (type !== 'large_airport' && type !== 'medium_airport') continue;
    seen.add(iata);
    airports.push([
      iata,
      r[col.name],
      bestCity(r[col.municipality] || r[col.name], ofCities.get(iata)),
      r[col.iso_country],
      Math.round(Number(r[col.latitude_deg]) * 1e4) / 1e4,
      Math.round(Number(r[col.longitude_deg]) * 1e4) / 1e4,
      type === 'large_airport' ? 1 : 0,
    ]);
  }
  const rank = (a) => (PRIMARY.has(a[0]) ? 2 : a[6]);
  airports.sort((a, b) => rank(b) - rank(a) || a[0].localeCompare(b[0]));
  const payload = {
    source: 'OurAirports (public domain); city names from OpenFlights (ODbL)',
    fields: ['iata', 'name', 'city', 'country', 'lat', 'lon', 'large'],
    rows: airports,
  };
  await writeFile(out('data', 'airports.json'), JSON.stringify(payload));
  console.log(`Airports: ${airports.length} written`);
}

async function buildCountries() {
  console.log('Countries: downloading Natural Earth 1:50m…');
  const raw = JSON.parse(await fetchText(COUNTRIES_URL));
  // Keep only what we need, with a reliable ISO alpha-2 code (ISO_A2 is -99 for e.g. France).
  raw.features = raw.features
    .map((f) => {
      const p = f.properties;
      let code = p.ISO_A2_EH && p.ISO_A2_EH !== '-99' ? p.ISO_A2_EH : p.ISO_A2;
      if (!code || code === '-99') code = p.ADM0_A3; // e.g. disputed areas keep a 3-letter id
      return {
        type: 'Feature',
        properties: {
          code,
          name: p.NAME,
          continent: p.CONTINENT,
          lx: Math.round(p.LABEL_X * 100) / 100,
          ly: Math.round(p.LABEL_Y * 100) / 100,
        },
        geometry: f.geometry,
      };
    })
    .filter((f) => f.properties.continent !== 'Antarctica' || f.properties.code === 'AQ');

  const dir = join(tmpdir(), `horizon-data-${process.pid}`);
  await mkdir(dir, { recursive: true });
  const src = join(dir, 'in.geojson');
  const dst = join(dir, 'out.geojson');
  await writeFile(src, JSON.stringify(raw));
  const mapshaper = join(root, 'node_modules', '.bin', 'mapshaper');
  execFileSync(
    mapshaper,
    [src, '-simplify', '18%', 'keep-shapes', 'weighted', '-o', dst, 'precision=0.01', 'format=geojson'],
    { stdio: 'inherit' },
  );
  const simplified = await readFile(dst, 'utf8');
  await writeFile(out('data', 'countries.geojson'), simplified);
  await rm(dir, { recursive: true, force: true });
  console.log(`Countries: ${raw.features.length} written (${Math.round(simplified.length / 1024)} KB)`);
}

async function buildFonts() {
  await mkdir(out('fonts'), { recursive: true });
  const glyphs = {};
  for (const range of FONT_RANGES) {
    const res = await fetch(`${FONT_BASE}/${range}.pbf`);
    if (!res.ok) throw new Error(`font ${range} -> HTTP ${res.status}`);
    glyphs[range] = Buffer.from(await res.arrayBuffer()).toString('base64');
  }
  await writeFile(out('fonts', 'glyphs.json'), JSON.stringify(glyphs));
  console.log(`Fonts: ${FONT_RANGES.length} glyph ranges written`);
}

await mkdir(out('data'), { recursive: true });
await buildAirports();
await buildCountries();
await buildFonts();

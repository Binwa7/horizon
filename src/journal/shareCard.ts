import type { CountriesGeoJSON } from '../data/countries';
import { formatKm } from '../lib/format';
import type { BadgeResult } from './badges';
import type { JournalStats } from './stats';

const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

/** Draws a square 1080×1080 image of your travel map and stats (for Instagram / WhatsApp). */
export function drawShareCard(
  canvas: HTMLCanvasElement,
  opts: { stats: JournalStats; badges: BadgeResult[]; countries: CountriesGeoJSON; dark: boolean },
) {
  const { stats, badges, countries, dark } = opts;
  const W = 1080;
  const H = 1080;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  const c = dark
    ? { bg: '#111418', ocean: '#1a2230', land: '#30353c', border: '#111418', visited: '#e76624', ink: '#efefef', ink2: '#9c9c9c' }
    : { bg: '#ffffff', ocean: '#e6eef6', land: '#d9dcdf', border: '#ffffff', visited: '#f47230', ink: '#191919', ink2: '#666666' };

  ctx.fillStyle = c.bg;
  ctx.fillRect(0, 0, W, H);

  // Title
  ctx.fillStyle = c.ink;
  ctx.font = `700 64px ${FONT}`;
  ctx.fillText('My travel map', 60, 130);
  ctx.fillStyle = c.ink2;
  ctx.font = `400 32px ${FONT}`;
  const nC = stats.countries.length;
  const nK = stats.continents.length;
  ctx.fillText(`${nC} ${nC === 1 ? 'country' : 'countries'} · ${nK} ${nK === 1 ? 'continent' : 'continents'}`, 60, 182);

  // Map (equirectangular, Antarctica cropped)
  const mx = 40;
  const my = 230;
  const mw = W - 80;
  const mh = mw * (140 / 360);
  ctx.fillStyle = c.ocean;
  ctx.beginPath();
  ctx.roundRect(mx, my, mw, mh, 24);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(mx, my, mw, mh, 24);
  ctx.clip();
  const px = (lon: number) => mx + ((lon + 180) / 360) * mw;
  const py = (lat: number) => my + ((84 - lat) / 140) * mh;
  const visited = new Set(stats.countries);
  for (const f of countries.features) {
    const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
    ctx.beginPath();
    for (const poly of polys)
      for (const ring of poly) {
        ring.forEach(([lon, lat], i) => (i ? ctx.lineTo(px(lon), py(lat)) : ctx.moveTo(px(lon), py(lat))));
        ctx.closePath();
      }
    ctx.fillStyle = visited.has(f.properties.code) ? c.visited : c.land;
    ctx.fill('evenodd');
    ctx.strokeStyle = c.border;
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }
  ctx.fillStyle = c.ink;
  for (const p of stats.visitedPlaces) {
    ctx.beginPath();
    ctx.arc(px(p.lon), py(p.lat), 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Stats
  const tiles: [string, string][] = [
    [String(stats.countries.length), stats.countries.length === 1 ? 'country' : 'countries'],
    [`${stats.worldPct.toFixed(stats.worldPct < 10 ? 1 : 0)}%`, 'of the world'],
    [String(stats.visitedPlaces.length), stats.visitedPlaces.length === 1 ? 'place' : 'places'],
    [stats.totalKm ? formatKm(stats.totalKm).replace(' km', '') : '0', 'km travelled'],
  ];
  const ty = my + mh + 110;
  tiles.forEach(([v, l], i) => {
    const x = 60 + i * 250;
    ctx.fillStyle = c.ink;
    ctx.font = `700 60px ${FONT}`;
    ctx.fillText(v, x, ty);
    ctx.fillStyle = c.ink2;
    ctx.font = `400 28px ${FONT}`;
    ctx.fillText(l, x, ty + 42);
  });

  // Badges
  const unlocked = badges.filter((b) => b.unlocked);
  ctx.fillStyle = c.ink;
  ctx.font = `600 34px ${FONT}`;
  ctx.fillText(unlocked.length === 1 ? '1 badge' : `${unlocked.length} badges`, 60, ty + 120);
  ctx.font = `64px ${FONT}`;
  unlocked.slice(0, 12).forEach((b, i) => ctx.fillText(b.badge.icon, 60 + (i % 12) * 82, ty + 200));

  ctx.fillStyle = c.ink2;
  ctx.font = `400 26px ${FONT}`;
  ctx.fillText('Made with Horizon', 60, H - 40);
}

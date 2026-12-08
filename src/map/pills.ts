import type { Map as MlMap } from 'maplibre-gl';
import { MAP_COLORS, PRICE_TIERS, type ResolvedTheme } from './theme';

const PR = 2; // pixel ratio of generated images
const W = 40;
const H = 24;
const R = 12;
const RING = 2;

function pill(fill: string, ring: string): ImageData {
  const canvas = document.createElement('canvas');
  canvas.width = W * PR;
  canvas.height = H * PR;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(PR, PR);
  ctx.beginPath();
  ctx.roundRect(0, 0, W, H, R);
  ctx.fillStyle = ring;
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(RING, RING, W - 2 * RING, H - 2 * RING, R - RING);
  ctx.fillStyle = fill;
  ctx.fill();
  return ctx.getImageData(0, 0, W * PR, H * PR);
}

/** Registers stretchable "price pill" images: pill-0 (cheapest) … pill-4, plus pill-selected and pill-home. */
export function addPillImages(map: MlMap, theme: ResolvedTheme) {
  const opts = {
    pixelRatio: PR,
    stretchX: [[R * PR, (W - R) * PR]] as [number, number][],
    stretchY: [[(H / 2 - 1) * PR, (H / 2 + 1) * PR]] as [number, number][],
    content: [8 * PR, 4 * PR, (W - 8) * PR, (H - 4) * PR] as [number, number, number, number],
  };
  const ring = MAP_COLORS[theme].surface;
  PRICE_TIERS[theme].forEach((t, i) => {
    const id = `pill-${i}`;
    if (map.hasImage(id)) map.removeImage(id);
    map.addImage(id, pill(t.fill, ring), opts);
  });
  for (const [id, fill, edge] of [
    ['pill-selected', MAP_COLORS[theme].ink, ring],
    ['pill-home', ring, MAP_COLORS[theme].ink],
  ] as const) {
    if (map.hasImage(id)) map.removeImage(id);
    map.addImage(id, pill(fill, edge), opts);
  }
}

/** Quantile breaks so each tier holds ~1/5 of the visible fares. */
export function priceBreaks(prices: number[]): number[] {
  if (!prices.length) return [];
  const s = [...prices].sort((a, b) => a - b);
  const q = (p: number) => s[Math.min(s.length - 1, Math.floor(p * s.length))];
  return [q(0.2), q(0.4), q(0.6), q(0.8)];
}

export function tierOf(price: number, breaks: number[]): number {
  let t = 0;
  while (t < breaks.length && price >= breaks[t]) t++;
  return t;
}

import { useState } from 'react';
import { formatDay } from '../lib/dates';
import { formatPrice } from '../lib/format';
import type { PricePoint } from '../store/settings';

/** Price-over-time line for a watched destination, with a hover readout. */
export function Sparkline({ points, currency }: { points: PricePoint[]; currency: string }) {
  const [hover, setHover] = useState<number | null>(null);
  if (points.length < 2) return null;
  const W = 300;
  const H = 64;
  const PAD = 6;
  const prices = points.map((p) => p.p);
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  const x = (i: number) => PAD + (i / (points.length - 1)) * (W - 2 * PAD);
  const y = (p: number) => (max === min ? H / 2 : PAD + (1 - (p - min) / (max - min)) * (H - 2 * PAD));
  const d = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.p).toFixed(1)}`).join('');
  const minIdx = prices.indexOf(min);
  const shown = hover ?? points.length - 1;

  return (
    <figure className="sparkline">
      <figcaption>
        <span>{formatDay(points[shown].d, { day: 'numeric', month: 'short', year: 'numeric' })}</span>
        <strong>{formatPrice(points[shown].p, currency)}</strong>
        <span className="muted">
          low {formatPrice(min, currency)} · high {formatPrice(max, currency)}
        </span>
      </figcaption>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none"
        role="img"
        aria-label={`Price history: ${points.length} checks, lowest ${formatPrice(min, currency)}, latest ${formatPrice(prices[prices.length - 1], currency)}`}
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          const i = Math.round(((e.clientX - r.left) / r.width) * (points.length - 1));
          setHover(Math.max(0, Math.min(points.length - 1, i)));
        }}
        onPointerLeave={() => setHover(null)}
      >
        <line className="spark-base" x1={PAD} x2={W - PAD} y1={y(min)} y2={y(min)} />
        <path className="spark-line" d={d} vectorEffect="non-scaling-stroke" />
        <circle className="spark-min" cx={x(minIdx)} cy={y(min)} r={3.5} vectorEffect="non-scaling-stroke" />
        <circle className="spark-dot" cx={x(shown)} cy={y(points[shown].p)} r={4} vectorEffect="non-scaling-stroke" />
      </svg>
    </figure>
  );
}

import { formatPriceShort } from '../lib/format';
import { PRICE_TIERS, type ResolvedTheme } from '../map/theme';

export function PriceLegend({
  breaks,
  theme,
  currency,
  demo,
}: {
  breaks: number[];
  theme: ResolvedTheme;
  currency: string;
  demo: boolean;
}) {
  if (breaks.length < 4) return null;
  const f = (n: number) => formatPriceShort(n, currency);
  const labels = [`< ${f(breaks[0])}`, `${f(breaks[0])}–${f(breaks[1])}`, `${f(breaks[1])}–${f(breaks[2])}`, `${f(breaks[2])}–${f(breaks[3])}`, `${f(breaks[3])}+`];
  return (
    <div className="card legend" aria-label="Price colours">
      <div className="legend-title">Price {demo && <span className="badge-demo">Demo prices</span>}</div>
      <ul>
        {PRICE_TIERS[theme].map((t, i) => (
          <li key={i}>
            <span className="swatch" style={{ background: t.fill }} />
            {labels[i]}
          </li>
        ))}
      </ul>
    </div>
  );
}

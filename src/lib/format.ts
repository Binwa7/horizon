const priceFormatters = new Map<string, Intl.NumberFormat>();

export function formatPrice(value: number, currency = 'EUR'): string {
  let f = priceFormatters.get(currency);
  if (!f) {
    f = new Intl.NumberFormat('en-GB', { style: 'currency', currency, maximumFractionDigits: 0 });
    priceFormatters.set(currency, f);
  }
  return f.format(Math.round(value));
}

/** Short price for map labels: "€30", "€1.2k" */
export function formatPriceShort(value: number, currency = 'EUR'): string {
  if (value >= 10000) return formatPrice(value, currency).replace(/[\d,.\s]+/, `${Math.round(value / 1000)}k`);
  return formatPrice(value, currency);
}

export function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  return h ? `${h}h${m ? ` ${String(m).padStart(2, '0')}m` : ''}` : `${m}m`;
}

export function formatKm(km: number): string {
  return `${new Intl.NumberFormat('en-GB').format(Math.round(km))} km`;
}

export function stopsLabel(stops: number): string {
  return stops === 0 ? 'Direct' : stops === 1 ? '1 stop' : `${stops} stops`;
}

let regionNames: Intl.DisplayNames | undefined;
export function countryName(code: string): string {
  try {
    regionNames ??= new Intl.DisplayNames(['en'], { type: 'region' });
    return regionNames.of(code) ?? code;
  } catch {
    return code;
  }
}

/** Emoji flag from ISO alpha-2 code. */
export function flag(code: string): string {
  if (!/^[A-Z]{2}$/.test(code)) return '🏳️';
  return String.fromCodePoint(...[...code].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));
}

export function uid(): string {
  return crypto.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

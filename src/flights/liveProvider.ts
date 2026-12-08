import type { CalendarDay, CalendarParams, Deal, FlightProvider, SearchParams } from './types';

/**
 * Talks to the price proxy in /worker (a Cloudflare Worker that holds the
 * Travelpayouts API key, so the key never ships to the browser or the repo).
 */
export class LiveProvider implements FlightProvider {
  readonly kind = 'live' as const;

  constructor(private readonly baseUrl: string) {}

  private url(path: string, params: Record<string, string | undefined>): string {
    const u = new URL(path, this.baseUrl.endsWith('/') ? this.baseUrl : `${this.baseUrl}/`);
    for (const [k, v] of Object.entries(params)) if (v) u.searchParams.set(k, v);
    return u.toString();
  }

  private async get<T>(url: string, signal?: AbortSignal): Promise<T> {
    const res = await fetch(url, { signal });
    if (!res.ok) {
      const body = await res.text().catch(() => '');
      throw new Error(`Price service error ${res.status}${body ? `: ${body.slice(0, 200)}` : ''}`);
    }
    return res.json() as Promise<T>;
  }

  private common(p: SearchParams): Record<string, string | undefined> {
    return {
      origin: p.origin,
      tripType: p.tripType,
      stops: p.stops,
      tripLength: p.tripLength,
      currency: p.currency,
      month: p.when.mode === 'month' ? p.when.month : undefined,
      depart: p.when.mode === 'dates' ? p.when.depart : undefined,
      ret: p.when.mode === 'dates' ? p.when.ret : undefined,
    };
  }

  async search(p: SearchParams, signal?: AbortSignal): Promise<Deal[]> {
    const { deals } = await this.get<{ deals: Deal[] }>(this.url('search', this.common(p)), signal);
    return deals.sort((a, b) => a.price - b.price);
  }

  async calendar(p: CalendarParams, signal?: AbortSignal): Promise<CalendarDay[]> {
    const { days } = await this.get<{ days: CalendarDay[] }>(
      this.url('calendar', { ...this.common(p), destination: p.destination, month: p.month }),
      signal,
    );
    return days;
  }
}

import type { AirportData } from '../data/airports';
import { DemoProvider } from './demoProvider';
import { LiveProvider } from './liveProvider';
import type { FlightProvider } from './types';

export function createProvider(data: AirportData, apiUrl: string): FlightProvider {
  const url = apiUrl.trim() || (import.meta.env.VITE_API_URL as string | undefined)?.trim();
  return url ? new LiveProvider(url) : new DemoProvider(data);
}

export * from './types';

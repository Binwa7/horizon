import { setWorkerUrl } from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';

/** MapLibre finds its worker next to its own module, which bundlers move; point to it explicitly. */
export function setupMapWorker() {
  setWorkerUrl(maplibreWorkerUrl);
}

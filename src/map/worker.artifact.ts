import { setWorkerUrl } from 'maplibre-gl';

/**
 * Artifact build: MapLibre is loaded from the CDN (see vite.config.ts). Browsers
 * only start workers from the page's own origin, so wrap the CDN worker in a blob.
 */
export function setupMapWorker() {
  const src = `import 'https://cdn.jsdelivr.net/npm/maplibre-gl@${__MAPLIBRE_VERSION__}/dist/maplibre-gl-worker.mjs';`;
  setWorkerUrl(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })));
}

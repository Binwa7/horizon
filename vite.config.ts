/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { VitePWA } from 'vite-plugin-pwa';

const MAPLIBRE_VERSION: string = JSON.parse(readFileSync(new URL('./node_modules/maplibre-gl/package.json', import.meta.url), 'utf8')).version;
const MAPLIBRE_CDN = `https://cdn.jsdelivr.net/npm/maplibre-gl@${MAPLIBRE_VERSION}/dist/maplibre-gl.mjs`;

// Relative base + hash routing: the build works on GitHub Pages (/horizon/) or any host.
// `--mode artifact` builds a copy to embed in a Claude artifact: no service worker there,
// and MapLibre (the one big library) comes from its CDN so every file stays small.
export default defineConfig(({ mode }) => ({
  base: './',
  define: { __MAPLIBRE_VERSION__: JSON.stringify(MAPLIBRE_VERSION) },
  resolve:
    mode === 'artifact'
      ? { alias: [{ find: /^\.\/map\/worker$/, replacement: fileURLToPath(new URL('./src/map/worker.artifact.ts', import.meta.url)) }] }
      : undefined,
  plugins: [
    react(),
    mode === 'artifact' && {
      name: 'maplibre-from-cdn',
      transformIndexHtml: () => [
        { tag: 'script', attrs: { type: 'importmap' }, children: JSON.stringify({ imports: { 'maplibre-gl': MAPLIBRE_CDN } }), injectTo: 'head-prepend' as const },
      ],
    },
    mode !== 'artifact' &&
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icons/*.svg', 'icons/*.png'],
      manifest: {
        name: 'Horizon: flights & travel journal',
        short_name: 'Horizon',
        description: 'Cheap flights from your home airport on a world map, plus your own travel journal.',
        theme_color: '#0e3d7e',
        background_color: '#f6f7f9',
        display: 'standalone',
        start_url: './',
        scope: './',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-512-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,mjs,css,html,svg,png,json,geojson,webmanifest}'],
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/tiles\.openfreemap\.org\//,
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'map-tiles', expiration: { maxEntries: 2000, maxAgeSeconds: 30 * 24 * 3600 } },
          },
        ],
      },
    }),
  ],
  build: {
    chunkSizeWarningLimit: 1600,
    rolldownOptions: mode === 'artifact' ? { external: ['maplibre-gl'] } : undefined,
  },
  test: {
    environment: 'node',
  },
}));

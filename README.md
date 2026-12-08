# Horizon ✈️🌍

**See every place you can fly to from home on a world map, with prices, and keep a map of where you've been.**

Open the app and you'll see a globe covered in price tags, from €25 to Pisa to €1,100 to Sydney. Click a city for dates and a
price calendar, then book. A second map keeps your travel journal: countries coloured in, photos, notes, and badges to unlock.

![Explore: flight prices from Nice on a globe](docs/explore.png)

## Features

### ✈️ Explore: flights from home
- **Price map.** Every destination from your home airport shows its cheapest fare as a tag. Darker tags are cheaper. Hover for details.
- **Filters:**
  - **direct only**, up to 1 stop, or any number of stops
  - return or one-way
  - **when**: anytime, a month, or exact dates
  - **trip length**: weekend, 3–5 nights, about a week, 10+ nights
  - **max price** slider
- **Destination panel:** price, dates, stops, flight time, distance from home, and a **Book** button. You can also compare the same
  dates on Google Flights, Skyscanner and Aviasales.
- **Price calendar:** the cheapest fare for every day of the month as a heatmap. Pick a day and the booking links update.
- **Watch prices ★:** star a destination and Horizon records its price each day you open the app. The list shows trend arrows and
  the panel shows a price-history chart.
- **🎲 Surprise me:** jumps to a random cheap destination.
- **🧳 Weekend getaway:** Friday-to-Sunday trips in one tap.
- **⭐ Bucket-list filter:** show only flights to places on your bucket list.
- **Any home airport:** works from any of 3,000+ airports, in EUR, USD, GBP, CHF, MAD or CAD.

### 🗺️ Journal: your travel map
- **Add places** you've been to (search any city, or drop a pin anywhere) with visit dates, notes and **photos**.
- **Mark countries** by clicking them on the map. Visited countries are coloured in.
- **Photo markers:** places with photos show the photo on the map.
- **Bucket list:** places you want to visit. When you go, mark them visited and unlock "Dream come true".

![Journal map](docs/journal.png)

### 🏆 Achievements
- **Stats:** countries (and % of the world), continents, places, trips, kilometres travelled, photos.
- **21 badges**, e.g. *Globetrotter* (10 countries), *Maghreb explorer*, *Mare Nostrum*, *Island hopper*, *Long hauler*,
  *Home away from home* (5 visits to one place), *Shutterbug*…
- **Share my map:** a square image of your map and stats, ready for Instagram or WhatsApp.

![Achievements](docs/achievements.png)

### Also
- **Installable** on your phone's home screen (PWA), and works offline for your journal.
- **Phone layout** with a bottom sheet, plus **dark mode** and a **3D globe or flat map**.
- **Private by design:** your journal and photos stay in your browser (IndexedDB). Export/import a backup file from Settings.

<p align="center"><img src="docs/mobile.png" width="320" alt="Horizon on a phone"></p>

## Flight prices: demo vs live

Out of the box Horizon runs with **demo prices**. They come from a model built on distance, season, weekday, how far ahead
you book and low-cost routes, so the whole app can be tried without any account. They are **not real fares**, and the app says
so. The booking links always open a **real** search for those dates.

For **real prices**, deploy the small proxy in [`worker/`](worker/README.md). It's a free Cloudflare Worker that calls the
Travelpayouts / Aviasales Data API with your free API key, which stays secret. Then paste its URL in **Settings → Flight prices**.

## Run it locally

```bash
npm install
npm run dev
```

Open http://localhost:5173.

```bash
npm test              # unit tests (price model, filters, stats, badges, proxy logic)
npm run build         # production build in dist/
npm run build:artifact  # copy for embedding in a Claude artifact (dist-artifact/)
```

The artifact build has no service worker, and it loads MapLibre from jsDelivr so every file stays small. It uses demo prices only,
because that sandbox can't reach outside services.

## Deploy (GitHub Pages)

Every push to `main` is type-checked, tested, built and deployed by [`.github/workflows/ci.yml`](.github/workflows/ci.yml).
Turn it on once: **Settings → Pages → Build and deployment → Source: GitHub Actions**.

## How it's built

- **React + TypeScript + Vite.** No backend needed for the app itself.
- **[MapLibre GL](https://maplibre.org/)**, with a self-contained minimal map style: country shapes plus bundled fonts, so it
  works offline. An optional detailed style uses [OpenFreeMap](https://openfreemap.org/).
- **zustand** for settings, **IndexedDB** (`idb`) for the journal and photos. Photos are resized in the browser.
- **vite-plugin-pwa** for install and offline support.

```
src/
  flights/   price providers (demo model + live proxy client), booking links
  journal/   IndexedDB storage, stats, badges, backup, share image
  map/       map hook, base style, price-tier colours, label images
  views/     Explore, Journal, Achievements, Settings
worker/      Cloudflare Worker price proxy (Travelpayouts)
scripts/     build-data.mjs: regenerates public/data from open datasets
```

## Data & credits

- Airports: [OurAirports](https://ourairports.com/data/) (public domain). City names: [OpenFlights](https://openflights.org/data)
  ([ODbL](https://opendatacommons.org/licenses/odbl/)).
- Country shapes: [Natural Earth](https://www.naturalearthdata.com/) (public domain).
- Map glyphs: Open Sans ([Apache 2.0](https://www.apache.org/licenses/LICENSE-2.0)) via [openmaptiles/fonts](https://github.com/openmaptiles/fonts).
- Detailed map: © [OpenFreeMap](https://openfreemap.org/), © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors.
- Live fares: [Travelpayouts / Aviasales Data API](https://www.travelpayouts.com/).

Regenerate the bundled data with `npm run data`.

## License

[MIT](LICENSE)

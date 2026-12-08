/**
 * True in the build embedded as a Claude artifact (`npm run build:artifact`).
 * That sandbox blocks requests to other hosts, so the detailed map tiles and the
 * live price proxy are unavailable there.
 */
export const EMBEDDED = import.meta.env.MODE === 'artifact';

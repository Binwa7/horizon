import { blobToDataUrl, dataUrlToBlob } from './image';
import type { CountryMark, Photo, Place } from './types';

const FORMAT = 'horizon-journal';
const VERSION = 1;

interface BackupPhoto extends Omit<Photo, 'image' | 'thumb'> {
  image: string; // data URL
  thumb: string;
}

interface Backup {
  format: typeof FORMAT;
  version: number;
  exportedAt: string;
  places: Place[];
  countries: CountryMark[];
  photos: BackupPhoto[];
}

/** One self-contained JSON file (photos embedded) you can keep anywhere. */
export async function exportJournal(data: { places: Place[]; countries: CountryMark[]; photos: Photo[] }): Promise<Blob> {
  const photos: BackupPhoto[] = [];
  for (const p of data.photos) {
    photos.push({ ...p, image: await blobToDataUrl(p.image), thumb: await blobToDataUrl(p.thumb) });
  }
  const backup: Backup = {
    format: FORMAT,
    version: VERSION,
    exportedAt: new Date().toISOString(),
    places: data.places,
    countries: data.countries,
    photos,
  };
  return new Blob([JSON.stringify(backup)], { type: 'application/json' });
}

export async function parseBackup(file: Blob): Promise<{ places: Place[]; countries: CountryMark[]; photos: Photo[] }> {
  let backup: Backup;
  try {
    backup = JSON.parse(await file.text());
  } catch {
    throw new Error('This file is not a Horizon backup (invalid JSON).');
  }
  if (backup?.format !== FORMAT || !Array.isArray(backup.places)) throw new Error('This file is not a Horizon backup.');
  if (backup.version > VERSION) throw new Error('This backup was made by a newer version of Horizon.');
  const photos: Photo[] = [];
  for (const p of backup.photos ?? []) {
    photos.push({ ...p, image: await dataUrlToBlob(p.image), thumb: await dataUrlToBlob(p.thumb) });
  }
  return { places: backup.places, countries: backup.countries ?? [], photos };
}

export function download(blob: Blob, filename: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

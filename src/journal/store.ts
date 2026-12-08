import { create } from 'zustand';
import { uid } from '../lib/format';
import * as idb from './db';
import { resizeImage } from './image';
import type { CountryMark, Photo, Place } from './types';

interface JournalState {
  ready: boolean;
  error?: string;
  places: Place[];
  countries: CountryMark[];
  /** Photo metadata (blobs stay in IndexedDB; URLs are created on demand). */
  photos: Photo[];
  load: () => Promise<void>;
  savePlace: (p: Place) => Promise<void>;
  removePlace: (id: string) => Promise<void>;
  addPhotos: (placeId: string, files: File[]) => Promise<void>;
  updatePhoto: (p: Photo) => Promise<void>;
  removePhoto: (id: string) => Promise<void>;
  toggleCountry: (code: string) => Promise<void>;
  replaceAll: (data: { places: Place[]; photos: Photo[]; countries: CountryMark[] }, merge: boolean) => Promise<void>;
}

export const useJournal = create<JournalState>()((set, get) => ({
  ready: false,
  places: [],
  countries: [],
  photos: [],

  load: async () => {
    try {
      const data = await idb.loadAll();
      set({ ...data, ready: true, error: undefined });
    } catch (e) {
      set({ ready: true, error: `Could not open local storage: ${(e as Error).message}` });
    }
  },

  savePlace: async (p) => {
    await idb.putPlace(p);
    set((s) => ({ places: s.places.some((x) => x.id === p.id) ? s.places.map((x) => (x.id === p.id ? p : x)) : [...s.places, p] }));
  },

  removePlace: async (id) => {
    await idb.deletePlace(id);
    set((s) => ({ places: s.places.filter((p) => p.id !== id), photos: s.photos.filter((p) => p.placeId !== id) }));
  },

  addPhotos: async (placeId, files) => {
    const added: Photo[] = [];
    for (const file of files) {
      if (!file.type.startsWith('image/')) continue;
      const [image, thumb] = await Promise.all([resizeImage(file, 1600), resizeImage(file, 360, 0.8)]);
      const photo: Photo = { id: uid(), placeId, image, thumb, caption: '', createdAt: Date.now() };
      await idb.putPhoto(photo);
      added.push(photo);
    }
    set((s) => ({ photos: [...s.photos, ...added] }));
    const place = get().places.find((p) => p.id === placeId);
    if (place && !place.coverPhotoId && added[0]) await get().savePlace({ ...place, coverPhotoId: added[0].id });
  },

  updatePhoto: async (p) => {
    await idb.putPhoto(p);
    set((s) => ({ photos: s.photos.map((x) => (x.id === p.id ? p : x)) }));
  },

  removePhoto: async (id) => {
    await idb.deletePhoto(id);
    const photo = get().photos.find((p) => p.id === id);
    set((s) => ({ photos: s.photos.filter((p) => p.id !== id) }));
    const place = photo && get().places.find((p) => p.id === photo.placeId);
    if (place?.coverPhotoId === id) {
      const next = get().photos.find((p) => p.placeId === place.id);
      await get().savePlace({ ...place, coverPhotoId: next?.id });
    }
  },

  toggleCountry: async (code) => {
    if (get().countries.some((c) => c.code === code)) {
      await idb.deleteCountry(code);
      set((s) => ({ countries: s.countries.filter((c) => c.code !== code) }));
    } else {
      const mark = { code, addedAt: Date.now() };
      await idb.putCountry(mark);
      set((s) => ({ countries: [...s.countries, mark] }));
    }
  },

  replaceAll: async (data, merge) => {
    if (!merge) await idb.clearAll();
    await idb.bulkImport(data);
    await get().load();
  },
}));

// Object URLs for photo blobs, created lazily and reused.
const urlCache = new Map<Blob, string>();
export function blobUrl(blob: Blob): string {
  let u = urlCache.get(blob);
  if (!u) {
    u = URL.createObjectURL(blob);
    urlCache.set(blob, u);
  }
  return u;
}

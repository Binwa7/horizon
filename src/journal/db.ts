import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { CountryMark, Photo, Place } from './types';

interface JournalDB extends DBSchema {
  places: { key: string; value: Place };
  photos: { key: string; value: Photo; indexes: { byPlace: string } };
  countries: { key: string; value: CountryMark };
}

let dbPromise: Promise<IDBPDatabase<JournalDB>> | undefined;

export function db(): Promise<IDBPDatabase<JournalDB>> {
  dbPromise ??= openDB<JournalDB>('horizon-journal', 1, {
    upgrade(d) {
      d.createObjectStore('places', { keyPath: 'id' });
      d.createObjectStore('photos', { keyPath: 'id' }).createIndex('byPlace', 'placeId');
      d.createObjectStore('countries', { keyPath: 'code' });
    },
  });
  return dbPromise;
}

export async function loadAll() {
  const d = await db();
  const [places, countries, photos] = await Promise.all([
    d.getAll('places'),
    d.getAll('countries'),
    d.getAll('photos'),
  ]);
  return { places, countries, photos };
}

export async function putPlace(p: Place) {
  await (await db()).put('places', p);
}

export async function deletePlace(id: string) {
  const d = await db();
  const tx = d.transaction(['places', 'photos'], 'readwrite');
  const photoKeys = await tx.objectStore('photos').index('byPlace').getAllKeys(id);
  await Promise.all([...photoKeys.map((k) => tx.objectStore('photos').delete(k)), tx.objectStore('places').delete(id)]);
  await tx.done;
}

export async function putPhoto(p: Photo) {
  await (await db()).put('photos', p);
}

export async function deletePhoto(id: string) {
  await (await db()).delete('photos', id);
}

export async function putCountry(c: CountryMark) {
  await (await db()).put('countries', c);
}

export async function deleteCountry(code: string) {
  await (await db()).delete('countries', code);
}

export async function clearAll() {
  const d = await db();
  const tx = d.transaction(['places', 'photos', 'countries'], 'readwrite');
  await Promise.all([tx.objectStore('places').clear(), tx.objectStore('photos').clear(), tx.objectStore('countries').clear()]);
  await tx.done;
}

export async function bulkImport(data: { places: Place[]; photos: Photo[]; countries: CountryMark[] }) {
  const d = await db();
  const tx = d.transaction(['places', 'photos', 'countries'], 'readwrite');
  await Promise.all([
    ...data.places.map((p) => tx.objectStore('places').put(p)),
    ...data.photos.map((p) => tx.objectStore('photos').put(p)),
    ...data.countries.map((c) => tx.objectStore('countries').put(c)),
  ]);
  await tx.done;
}

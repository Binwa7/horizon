import { useEffect, useRef, useState } from 'react';
import { useAppData } from '../AppData';
import { blobUrl, useJournal } from '../journal/store';
import type { Photo, Place, PlaceStatus } from '../journal/types';
import { formatDay, today } from '../lib/dates';
import { countryName, flag, formatKm } from '../lib/format';
import { distanceKm } from '../lib/geo';
import { useSettings } from '../store/settings';
import { confirmDanger } from './Dialogs';
import { Icon } from './Icon';
import { Segmented } from './Segmented';

export function PlacePanel({ place, onClose }: { place: Place; onClose: () => void }) {
  const { airports } = useAppData();
  const { photos, savePlace, removePlace, addPhotos, removePhoto, updatePhoto } = useJournal();
  const origin = useSettings((s) => s.origin);
  const home = airports.byIata.get(origin);
  const [note, setNote] = useState(place.note);
  const [newDate, setNewDate] = useState(today());
  const [busy, setBusy] = useState(false);
  const [lightbox, setLightbox] = useState<Photo | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const placePhotos = photos.filter((p) => p.placeId === place.id).sort((a, b) => a.createdAt - b.createdAt);

  useEffect(() => setNote(place.note), [place.id, place.note]);

  const setStatus = (status: PlaceStatus) =>
    savePlace({
      ...place,
      status,
      fromBucket: place.fromBucket || (place.status === 'bucket' && status === 'visited'),
      visits: status === 'visited' && !place.visits.length ? [today()] : place.visits,
    });

  const onFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    try {
      await addPhotos(place.id, [...files]);
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  return (
    <div className="place-panel">
      <div className="side-head">
        <button className="btn ghost back" onClick={onClose}>
          <Icon name="back" /> My places
        </button>
        <div className="deal-title">
          <span className="flag big" aria-hidden>
            {flag(place.countryCode)}
          </span>
          <div>
            <input
              className="title-input"
              value={place.name}
              aria-label="Place name"
              onChange={(e) => void savePlace({ ...place, name: e.target.value })}
            />
            <p className="muted">
              {place.countryCode ? countryName(place.countryCode) : 'Unknown country'}
              {home && ` · ${formatKm(distanceKm(home, place))} from home`}
            </p>
          </div>
        </div>
        <Segmented<PlaceStatus>
          label="Status"
          value={place.status}
          onChange={(s) => void setStatus(s)}
          options={[
            { value: 'visited', label: 'Visited' },
            { value: 'bucket', label: 'Bucket list' },
          ]}
        />
      </div>

      <div className="side-scroll">
        <section>
          <h3 className="list-title">
            <Icon name="camera" size={14} /> Photos
          </h3>
          <div className="photo-grid">
            {placePhotos.map((p) => (
              <button key={p.id} className={`photo ${place.coverPhotoId === p.id ? 'cover' : ''}`} onClick={() => setLightbox(p)}>
                <img src={blobUrl(p.thumb)} alt={p.caption || place.name} loading="lazy" />
              </button>
            ))}
            <button className="photo add" onClick={() => fileRef.current?.click()} disabled={busy}>
              {busy ? <span className="spinner small" /> : <Icon name="plus" size={22} />}
              <span>{busy ? 'Adding…' : 'Add photos'}</span>
            </button>
          </div>
          <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => void onFiles(e.target.files)} />
          <p className="muted small">Photos are resized and stay on this device. Back them up from Settings.</p>
        </section>

        {place.status === 'visited' && (
          <section>
            <h3 className="list-title">
              <Icon name="calendar" size={14} /> Visits
            </h3>
            <ul className="visits">
              {place.visits.map((d) => (
                <li key={d}>
                  {formatDay(d, { day: 'numeric', month: 'long', year: 'numeric' })}
                  <button
                    className="btn ghost icon-only"
                    aria-label={`Remove visit on ${d}`}
                    onClick={() => void savePlace({ ...place, visits: place.visits.filter((v) => v !== d) })}
                  >
                    <Icon name="close" size={14} />
                  </button>
                </li>
              ))}
            </ul>
            <form
              className="inline-form"
              onSubmit={(e) => {
                e.preventDefault();
                if (newDate && !place.visits.includes(newDate)) void savePlace({ ...place, visits: [...place.visits, newDate].sort() });
              }}
            >
              <input type="date" value={newDate} max={today()} onChange={(e) => setNewDate(e.target.value)} aria-label="Visit date" />
              <button className="btn" type="submit">
                <Icon name="plus" /> Add visit
              </button>
            </form>
          </section>
        )}

        <section>
          <h3 className="list-title">Notes</h3>
          <textarea
            value={note}
            rows={4}
            placeholder="Favourite food, people, the best view…"
            onChange={(e) => setNote(e.target.value)}
            onBlur={() => note !== place.note && void savePlace({ ...place, note })}
          />
        </section>

        <button
          className="btn danger full"
          onClick={async () => {
            const n = placePhotos.length;
            if (await confirmDanger(`Delete ${place.name}?`, `The place, its visits, notes and ${n} ${n === 1 ? 'photo' : 'photos'} will be removed from this device.`, 'Delete')) {
              void removePlace(place.id);
              onClose();
            }
          }}
        >
          <Icon name="trash" /> Delete place
        </button>
      </div>

      {lightbox && (
        <div className="lightbox" role="dialog" aria-modal="true" aria-label="Photo" onClick={() => setLightbox(null)}>
          <figure onClick={(e) => e.stopPropagation()}>
            <img src={blobUrl(lightbox.image)} alt={lightbox.caption || place.name} />
            <figcaption>
              <input
                value={lightbox.caption}
                placeholder="Add a caption"
                onChange={(e) => {
                  const p = { ...lightbox, caption: e.target.value };
                  setLightbox(p);
                  void updatePhoto(p);
                }}
              />
              <div className="lightbox-actions">
                <button className="btn" onClick={() => void savePlace({ ...place, coverPhotoId: lightbox.id })} disabled={place.coverPhotoId === lightbox.id}>
                  <Icon name="pin" /> {place.coverPhotoId === lightbox.id ? 'Map photo' : 'Show on map'}
                </button>
                <button
                  className="btn danger"
                  onClick={() => {
                    void removePhoto(lightbox.id);
                    setLightbox(null);
                  }}
                >
                  <Icon name="trash" /> Delete
                </button>
                <button className="btn" onClick={() => setLightbox(null)}>
                  Close
                </button>
              </div>
            </figcaption>
          </figure>
        </div>
      )}
    </div>
  );
}

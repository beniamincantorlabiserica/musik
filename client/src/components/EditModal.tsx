import { useState } from 'react';
import { Track } from '../types';
import { useStore } from '../store';

interface Props { track: Track; onClose: () => void; }

export default function EditModal({ track, onClose }: Props) {
  const { updateTrack } = useStore();
  const [form, setForm] = useState({
    title: track.title,
    artist: track.artist,
    album: track.album,
    album_artist: track.album_artist,
    year: track.year ? String(track.year) : '',
    track_number: track.track_number ? String(track.track_number) : '',
    genre: track.genre ?? '',
  });
  const [saving, setSaving] = useState(false);

  function set(k: string, v: string) { setForm(f => ({ ...f, [k]: v })); }

  async function save() {
    setSaving(true);
    await updateTrack(track.id, {
      title: form.title || undefined,
      artist: form.artist || undefined,
      album: form.album || undefined,
      album_artist: form.album_artist || undefined,
      year: form.year ? parseInt(form.year) : undefined,
      track_number: form.track_number ? parseInt(form.track_number) : undefined,
      genre: form.genre || undefined,
    });
    setSaving(false);
    onClose();
  }

  function onOverlay(e: React.MouseEvent) {
    if (e.target === e.currentTarget) onClose();
  }

  return (
    <div className="modal-overlay" onClick={onOverlay}>
      <div className="modal">
        <div className="modal-title">Edit Track Info</div>
        <div className="modal-grid">
          <div className="form-group modal-full">
            <label>Title</label>
            <input value={form.title} onChange={e => set('title', e.target.value)} />
          </div>
          <div className="form-group">
            <label>Artist</label>
            <input value={form.artist} onChange={e => set('artist', e.target.value)} />
          </div>
          <div className="form-group">
            <label>Album Artist</label>
            <input value={form.album_artist} onChange={e => set('album_artist', e.target.value)} />
          </div>
          <div className="form-group modal-full">
            <label>Album</label>
            <input value={form.album} onChange={e => set('album', e.target.value)} />
          </div>
          <div className="form-group">
            <label>Year</label>
            <input type="number" value={form.year} onChange={e => set('year', e.target.value)} />
          </div>
          <div className="form-group">
            <label>Track #</label>
            <input type="number" value={form.track_number} onChange={e => set('track_number', e.target.value)} />
          </div>
          <div className="form-group modal-full">
            <label>Genre</label>
            <input value={form.genre} onChange={e => set('genre', e.target.value)} />
          </div>
        </div>
        <div className="modal-actions">
          <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn btn-accent" onClick={save} disabled={saving}>
            {saving ? 'Saving…' : 'Save'}
          </button>
        </div>
      </div>
    </div>
  );
}

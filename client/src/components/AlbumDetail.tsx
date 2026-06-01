import { useEffect, useState } from 'react';
import { useStore } from '../store';
import { Track } from '../types';
import EditModal from './EditModal';

function fmt(s: number) {
  if (!s) return '–';
  return `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
}

function fmtDuration(s: number) {
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h > 0) return `${h} hr ${m} min`;
  return `${m} min`;
}

function MusicIcon() {
  return <svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 3v10.55A4 4 0 1 0 14 17V7h4V3h-6Z"/></svg>;
}

function PlayFill() {
  return <svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>;
}

function ChevronLeft() {
  return <svg viewBox="0 0 24 24" fill="currentColor"><path d="M15.41 7.41 14 6l-6 6 6 6 1.41-1.41L10.83 12z"/></svg>;
}

function PencilIcon() {
  return <svg viewBox="0 0 24 24" fill="currentColor"><path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"/></svg>;
}

export default function AlbumDetail() {
  const { selectedAlbum, setView, playTrack, currentTrack, isPlaying } = useStore();
  const [tracks, setTracks] = useState<Track[]>([]);
  const [editing, setEditing] = useState<Track | null>(null);

  useEffect(() => {
    if (!selectedAlbum) return;
    const params = new URLSearchParams({ artist: selectedAlbum.album_artist });
    fetch(`/api/albums/${encodeURIComponent(selectedAlbum.album)}/tracks?${params}`)
      .then(r => r.json())
      .then(setTracks)
      .catch(console.error);
  }, [selectedAlbum]);

  if (!selectedAlbum) return null;

  const coverUrl = selectedAlbum.has_artwork && selectedAlbum.cover_track_id
    ? `/api/artwork/${selectedAlbum.cover_track_id}`
    : null;

  function playAll() { if (tracks.length) playTrack(tracks[0], tracks); }

  function goBack() {
    setView('albums');
  }

  return (
    <>
      <div className="alb-detail">
        {/* Blurred background */}
        <div className="alb-detail-bg">
          {coverUrl
            ? <img src={coverUrl} alt="" />
            : <div style={{ width: '100%', height: '100%', background: 'linear-gradient(135deg, #2c2c2e, #1a1a1c)' }} />
          }
          <div className="alb-detail-bg-grad" />
        </div>

        {/* Header */}
        <div className="alb-detail-header">
          <button className="alb-back" onClick={goBack}>
            <ChevronLeft /> Albums
          </button>

          {coverUrl
            ? <img className="alb-cover" src={coverUrl} alt={selectedAlbum.album} />
            : <div className="alb-cover-ph"><MusicIcon /></div>
          }

          <div className="alb-meta">
            <div className="alb-detail-name">{selectedAlbum.album}</div>
            <div className="alb-detail-artist">{selectedAlbum.album_artist}</div>
            <div className="alb-detail-info">
              {selectedAlbum.year && `${selectedAlbum.year} · `}
              {selectedAlbum.track_count} songs · {fmtDuration(selectedAlbum.total_duration)}
            </div>
            <button className="alb-play-btn" onClick={playAll}>
              <PlayFill /> Play
            </button>
          </div>
        </div>

        {/* Track list */}
        <div className="alb-tracks">
          <table className="songs-table" style={{ marginTop: 8 }}>
            <thead>
              <tr>
                <th className="col-num">#</th>
                <th>Title</th>
                <th>Artist</th>
                <th className="col-time">Time</th>
              </tr>
            </thead>
            <tbody>
              {tracks.map((t, i) => {
                const playing = currentTrack?.id === t.id;
                return (
                  <tr
                    key={t.id}
                    className={playing ? 'is-playing' : ''}
                    onClick={() => playTrack(t, tracks)}
                  >
                    <td className="col-num">
                      {playing
                        ? <div className="bars"><span/><span/><span/></div>
                        : (t.track_number ?? i + 1)
                      }
                    </td>
                    <td>
                      <div className="track-cell">
                        <div className="track-names">
                          <span className="track-name">{t.title}</span>
                        </div>
                        <button className="edit-btn" onClick={e => { e.stopPropagation(); setEditing(t); }}>
                          <PencilIcon />
                        </button>
                      </div>
                    </td>
                    <td style={{ color: 'var(--text-3)' }}>{t.artist}</td>
                    <td className="col-time">{fmt(t.duration)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {editing && <EditModal track={editing} onClose={() => { setEditing(null); }} />}
    </>
  );
}

import { useState } from 'react';
import { useStore } from '../store';
import { Track } from '../types';
import EditModal from './EditModal';

function fmt(s: number) {
  if (!s) return '–';
  return `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
}

function MusicNote() {
  return <svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 3v10.55A4 4 0 1 0 14 17V7h4V3h-6Z"/></svg>;
}

function PencilIcon() {
  return <svg viewBox="0 0 24 24" fill="currentColor"><path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"/></svg>;
}

export default function Library() {
  const { tracks, currentTrack, isPlaying, playTrack, setView } = useStore();
  const [editing, setEditing] = useState<Track | null>(null);

  if (!tracks.length) {
    return (
      <div className="empty">
        <MusicNote />
        <p>No songs yet</p>
        <small>Drop audio files into the <strong>files/</strong> folder and click Scan Library</small>
      </div>
    );
  }

  function handleRowClick(track: Track) {
    playTrack(track, tracks);
    setView('song-detail', undefined, undefined, track);
  }

  return (
    <>
      <div className="page-header">
        <div className="page-title">Songs</div>
        <div className="page-meta">{tracks.length} songs</div>
      </div>

      <div className="songs-wrap">
        <table className="songs-table">
          <thead>
            <tr>
              <th className="col-num">#</th>
              <th>Title</th>
              <th>Artist</th>
              <th>Album</th>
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
                  onDoubleClick={() => handleRowClick(t)}
                  onClick={() => handleRowClick(t)}
                >
                  <td className="col-num">
                    {playing
                      ? <div className="bars"><span/><span/><span/></div>
                      : i + 1
                    }
                  </td>
                  <td>
                    <div className="track-cell">
                      {t.has_artwork
                        ? <img className="track-art" src={`/api/artwork/${t.id}`} alt="" loading="lazy" />
                        : <div className="track-art-ph"><MusicNote /></div>
                      }
                      <div className="track-names">
                        <span className="track-name">{t.title}</span>
                      </div>
                      <button className="edit-btn" onClick={e => { e.stopPropagation(); setEditing(t); }}>
                        <PencilIcon />
                      </button>
                    </div>
                  </td>
                  <td style={{ color: 'var(--text-2)' }}>{t.artist}</td>
                  <td style={{ color: 'var(--text-3)' }}>{t.album}</td>
                  <td className="col-time">{fmt(t.duration)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {editing && <EditModal track={editing} onClose={() => setEditing(null)} />}
    </>
  );
}

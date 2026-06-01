import { useState, useEffect } from 'react';
import { useStore } from '../store';
import { Track } from '../types';

function fmt(s: number) {
  if (!s) return '–';
  return `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
}

function FireIcon() {
  return <svg viewBox="0 0 24 24" fill="currentColor"><path d="M13.5.67s.74 2.65.74 4.8c0 2.06-1.35 3.73-3.41 3.73-2.07 0-3.63-1.67-3.63-3.73l.03-.36C5.21 7.51 4 10.62 4 14c0 4.42 3.58 8 8 8s8-3.58 8-8C20 8.61 17.41 2.35 13.5.67zM12 19c-3.31 0-6-2.69-6-6 0-1.53.64-2.94 1.64-3.94l.24-.24c.13-1.13.80-3.31 2.04-5.29.4 1.02.64 2.12.64 3.27 0 2.67 2.25 3.97 3.56 3.97 1.07 0 2.27-.67 2.27-2.3 0-1.3-.40-2.53-.80-3.47.81 1.86 1.48 3.82 1.48 5.77 0 3.31-2.69 6-6 6z"/></svg>;
}

function StarIcon() {
  return <svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2l-2.81 6.63L2 9.24l5.46 4.73L5.82 21z"/></svg>;
}

function MusicIcon() {
  return <svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 3v10.55A4 4 0 1 0 14 17V7h4V3h-6Z"/></svg>;
}

export default function TopSongs() {
  const { currentTrack, playTrack } = useStore();
  const [topSongs, setTopSongs] = useState<Track[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchTopSongs();
  }, []);

  async function fetchTopSongs() {
    try {
      setLoading(true);
      const res = await fetch('/api/top-songs');
      const data = await res.json();
      setTopSongs(data);
    } catch (e) {
      console.error('Failed to load top songs:', e);
    } finally {
      setLoading(false);
    }
  }

  const topTen = topSongs.slice(0, 10);
  const rest = topSongs.slice(10);

  if (loading) {
    return (
      <div className="empty">
        <MusicIcon />
        <p>Loading your top songs...</p>
      </div>
    );
  }

  if (topSongs.length === 0) {
    return (
      <div className="empty">
        <MusicIcon />
        <p>No songs listened yet</p>
        <small>Start playing songs to see your top songs here!</small>
      </div>
    );
  }

  return (
    <>
      <div className="page-header">
        <div className="page-title">
          🔥 Top Songs
        </div>
        <div className="page-meta">{topSongs.length} songs • {topSongs.reduce((sum, t) => sum + t.play_count, 0)} total listens</div>
      </div>

      {topTen.length > 0 && (
        <div className="top-songs-section">
          <div className="section-title">
            ⭐ Top 10
          </div>
          
          <div className="top-10-grid">
            {topTen.map((track, idx) => {
              const isPlaying = currentTrack?.id === track.id;
              const medalEmoji = ['🥇', '🥈', '🥉'][idx] || `#${idx + 1}`;
              
              return (
                <div
                  key={track.id}
                  className={`top-song-card ${isPlaying ? 'is-playing' : ''}`}
                  onClick={() => playTrack(track)}
                >
                  <div className="card-header">
                    <div className="card-medal">{medalEmoji}</div>
                    <div className="card-rank">#{idx + 1}</div>
                  </div>
                  
                  <div className="card-body">
                    <div className="card-title">{track.title}</div>
                    <div className="card-artist">{track.artist}</div>
                    <div className="card-album">{track.album}</div>
                  </div>
                  
                  <div className="card-footer">
                    <div className="play-count">
                      <span className="play-count-number">{track.play_count}</span>
                      <span className="play-count-label">listens</span>
                    </div>
                    <div className="card-duration">{fmt(track.duration)}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {rest.length > 0 && (
        <div className="top-songs-section">
          <div className="section-title">More Hits</div>
          
          <div className="songs-wrap">
            <table className="songs-table">
              <thead>
                <tr>
                  <th className="col-rank">#</th>
                  <th>Title</th>
                  <th>Artist</th>
                  <th>Album</th>
                  <th className="col-plays">Listens</th>
                  <th className="col-time">Time</th>
                </tr>
              </thead>
              <tbody>
                {rest.map((track, idx) => {
                  const isPlaying = currentTrack?.id === track.id;
                  const rank = idx + 11;
                  
                  return (
                    <tr
                      key={track.id}
                      className={isPlaying ? 'is-playing' : ''}
                      onClick={() => playTrack(track)}
                    >
                      <td className="col-rank">{rank}</td>
                      <td className="col-title">
                        <div className="song-title-cell">{track.title}</div>
                      </td>
                      <td>{track.artist}</td>
                      <td>{track.album}</td>
                      <td className="col-plays">
                        <span className="play-badge">{track.play_count}</span>
                      </td>
                      <td className="col-time">{fmt(track.duration)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </>
  );
}

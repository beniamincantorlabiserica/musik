import { useStore } from '../store';
import { Album } from '../types';

function MusicIcon() {
  return <svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 3v10.55A4 4 0 1 0 14 17V7h4V3h-6Z"/></svg>;
}

export default function Albums() {
  const { albums, setView, selectedArtist } = useStore();

  const list = selectedArtist
    ? albums.filter(a => a.album_artist.toLowerCase() === selectedArtist.toLowerCase())
    : albums;

  if (!list.length) {
    return (
      <div className="empty">
        <MusicIcon />
        <p>No albums yet</p>
        <small>Add music to the files/ folder and scan</small>
      </div>
    );
  }

  function open(album: Album) { setView('album-detail', album); }

  return (
    <>
      <div className="page-header">
        <div className="page-title">{selectedArtist ? selectedArtist : 'Albums'}</div>
        <div className="page-meta">{list.length} albums</div>
      </div>

      <div className="albums-grid">
        {list.map(a => (
          <div key={`${a.album}::${a.album_artist}`} className="album-card" onClick={() => open(a)}>
            {a.has_artwork && a.cover_track_id
              ? <img className="alb-art" src={`/api/artwork/${a.cover_track_id}`} alt={a.album} loading="lazy" />
              : <div className="alb-art-ph"><MusicIcon /></div>
            }
            <div className="alb-info">
              <div className="alb-name">{a.album}</div>
              <div className="alb-artist">{a.album_artist}{a.year ? ` · ${a.year}` : ''}</div>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

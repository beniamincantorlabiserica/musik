import { useStore } from '../store';

export default function Artists() {
  const { artists, setView } = useStore();

  if (!artists.length) {
    return (
      <div className="empty">
        <svg width="64" height="64" viewBox="0 0 24 24" fill="currentColor">
          <path d="M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5c-1.66 0-3 1.34-3 3s1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5C6.34 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z"/>
        </svg>
        <p>No artists yet</p>
        <small>Add music and scan</small>
      </div>
    );
  }

  return (
    <>
      <div className="page-header">
        <div className="page-title">Artists</div>
        <div className="page-meta">{artists.length} artists</div>
      </div>

      <div className="artists-grid">
        {artists.map(a => (
          <div
            key={a.name}
            className="artist-card"
            onClick={() => setView('albums', undefined, a.name)}
          >
            <div className="artist-avatar">
              {a.name.charAt(0).toUpperCase()}
            </div>
            <div className="artist-name">{a.name}</div>
            <div className="artist-meta">{a.album_count} album{a.album_count !== 1 ? 's' : ''}</div>
          </div>
        ))}
      </div>
    </>
  );
}

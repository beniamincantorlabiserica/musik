import { useStore } from '../store';
import { ViewType } from '../types';
import musikLogo from '../assets/musik_logo.svg';

function FireIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor">
      <path d="M13.5.67s.74 2.65.74 4.8c0 2.06-1.35 3.73-3.41 3.73-2.07 0-3.63-1.67-3.63-3.73l.03-.36C5.21 7.51 4 10.62 4 14c0 4.42 3.58 8 8 8s8-3.58 8-8C20 8.61 17.41 2.35 13.5.67zM12 19c-3.31 0-6-2.69-6-6 0-1.53.64-2.94 1.64-3.94l.24-.24c.13-1.13.80-3.31 2.04-5.29.4 1.02.64 2.12.64 3.27 0 2.67 2.25 3.97 3.56 3.97 1.07 0 2.27-.67 2.27-2.3 0-1.3-.40-2.53-.80-3.47.81 1.86 1.48 3.82 1.48 5.77 0 3.31-2.69 6-6 6z"/>
    </svg>
  );
}

function SongsIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor">
      <path d="M3 18h6v-2H3v2zm0-5h12v-2H3v2zm0-7v2h18V6H3zm16 9.41L17.59 14 16 15.59 17.41 17 14 20.41 15.41 22 20 17.41 21.59 19 23 17.59 19 13.41z"/>
    </svg>
  );
}

function AlbumsIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 14.5c-2.49 0-4.5-2.01-4.5-4.5S9.51 7.5 12 7.5s4.5 2.01 4.5 4.5-2.01 4.5-4.5 4.5zm0-5.5c-.55 0-1 .45-1 1s.45 1 1 1 1-.45 1-1-.45-1-1-1z"/>
    </svg>
  );
}

function ArtistsIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor">
      <path d="M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5c-1.66 0-3 1.34-3 3s1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5C6.34 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z"/>
    </svg>
  );
}

function ScanIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor">
      <path d="M15.5 14h-.79l-.28-.27A6.471 6.471 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z"/>
    </svg>
  );
}

function ImportIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor">
      <path d="M19 9h-4V3H9v6H5l7 7 7-7zM5 18v2h14v-2H5z"/>
    </svg>
  );
}

export default function Sidebar() {
  const { currentView, setView, tracks, albums, artists, loadLibrary, download } = useStore();

  async function handleScan() {
    await fetch('/api/scan');
    await loadLibrary();
  }

  function nav(v: ViewType) { setView(v); }

  return (
    <nav className="sidebar">
      <div className="sidebar-logo">
        <img src={musikLogo} alt="musik." className="sidebar-logo-img" />
      </div>

      <div className="sidebar-section">
        <div className="sidebar-label">Library</div>
        <div className={`sidebar-item ${currentView === 'songs' ? 'active' : ''}`} onClick={() => nav('songs')}>
          <SongsIcon /> Songs {tracks.length > 0 && <span className="sidebar-count">{tracks.length}</span>}
        </div>
        <div className={`sidebar-item ${currentView === 'albums' || currentView === 'album-detail' ? 'active' : ''}`} onClick={() => nav('albums')}>
          <AlbumsIcon /> Albums {albums.length > 0 && <span className="sidebar-count">{albums.length}</span>}
        </div>
        <div className={`sidebar-item ${currentView === 'artists' ? 'active' : ''}`} onClick={() => nav('artists')}>
          <ArtistsIcon /> Artists {artists.length > 0 && <span className="sidebar-count">{artists.length}</span>}
        </div>
        <div className={`sidebar-item ${currentView === 'top-songs' ? 'active' : ''}`} onClick={() => nav('top-songs')}>
          <FireIcon /> Top Songs
        </div>
      </div>

      <div className="sidebar-section">
        <div className="sidebar-label">Add Music</div>
        <div className={`sidebar-item ${currentView === 'import' ? 'active' : ''}`} onClick={() => nav('import')}>
          <ImportIcon /> YouTube Import
          {download?.stage === 'loading' && <span className="sidebar-dl-dot" title={download.msg} />}
          {download?.stage === 'done'    && <span className="sidebar-dl-done" title="Import complete" />}
        </div>
      </div>

      <div className="sidebar-spacer" />

      <button className="sidebar-scan" onClick={handleScan}>
        <ScanIcon /> Scan Library
      </button>
    </nav>
  );
}

import { useEffect } from 'react';
import { useStore } from './store';
import Sidebar from './components/Sidebar';
import Player from './components/Player';
import Library from './components/Library';
import Albums from './components/Albums';
import AlbumDetail from './components/AlbumDetail';
import Artists from './components/Artists';
import TopSongs from './components/TopSongs';
import Import from './components/Import';
import SongDetail from './components/SongDetail';

export default function App() {
  const { loadLibrary, currentView, selectedTrack } = useStore();

  useEffect(() => { loadLibrary(); }, []);

  return (
    <div className="app">
      <Sidebar />
      <main className="main">
        <div key={currentView} className="view-enter">
          {currentView === 'songs'       && <Library />}
          {currentView === 'albums'      && <Albums />}
          {currentView === 'album-detail'&& <AlbumDetail />}
          {currentView === 'artists'     && <Artists />}
          {currentView === 'top-songs'   && <TopSongs />}
          {currentView === 'import'      && <Import />}
          {currentView === 'song-detail' && selectedTrack && <SongDetail track={selectedTrack} />}
        </div>
      </main>
      <Player />
    </div>
  );
}

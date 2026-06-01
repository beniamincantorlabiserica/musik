import { create } from 'zustand';
import { Track, Album, Artist, ViewType, RepeatMode } from './types';
import * as Audio from './audio';
import * as Downloader from './downloader';

export interface DownloadJob {
  url: string;
  stage: 'loading' | 'done' | 'error';
  msg: string;
  pct: number;
  preview: { title: string; artist: string; album: string; thumbnail: string } | null;
  result: Track | null;
  lyrics: string | null;
  error: string;
}

interface Store {
  tracks: Track[];
  albums: Album[];
  artists: Artist[];
  download: DownloadJob | null;
  importHistory: Track[];

  currentTrack: Track | null;
  queue: Track[];
  queueIndex: number;
  isPlaying: boolean;
  volume: number;
  shuffle: boolean;
  repeatMode: RepeatMode;
  currentTime: number;
  duration: number;

  currentView: ViewType;
  selectedAlbum: Album | null;
  selectedArtist: string | null;
  selectedTrack: Track | null;

  loadLibrary: () => Promise<void>;
  startDownload: (url: string) => void;
  cancelDownload: () => void;
  clearDownload: () => void;
  playTrack: (track: Track, queue?: Track[]) => void;
  togglePlay: () => void;
  next: () => void;
  prev: () => void;
  seekTo: (t: number) => void;
  setVolume: (v: number) => void;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
  setView: (v: ViewType, album?: Album, artist?: string, track?: Track) => void;
  updateTrack: (id: string, data: Partial<Track>) => Promise<void>;
  saveState: () => void;
}

export const useStore = create<Store>((set, get) => {
  Audio.init({
    onTimeUpdate: (t) => set({ currentTime: t }),
    onDurationChange: (d) => set({ duration: d }),
    onEnded: () => {
      const { repeatMode, queue, queueIndex, shuffle } = get();
      if (repeatMode === 'one') {
        Audio.seek(0);
        Audio.resume();
        return;
      }
      if (shuffle) {
        const idx = Math.floor(Math.random() * queue.length);
        const t = queue[idx];
        set({ currentTrack: t, queueIndex: idx, currentTime: 0 });
        Audio.setCurrentTrackId(t.id);
        Audio.loadAndPlay(`/api/stream/${t.id}`);
        return;
      }
      const next = queueIndex + 1;
      if (next < queue.length) {
        const t = queue[next];
        set({ currentTrack: t, queueIndex: next, currentTime: 0 });
        Audio.setCurrentTrackId(t.id);
        Audio.loadAndPlay(`/api/stream/${t.id}`);
      } else if (repeatMode === 'all' && queue.length > 0) {
        const t = queue[0];
        set({ currentTrack: t, queueIndex: 0, currentTime: 0 });
        Audio.setCurrentTrackId(t.id);
        Audio.loadAndPlay(`/api/stream/${t.id}`);
      } else {
        set({ isPlaying: false, currentTime: 0 });
      }
    },
    onPlay: () => set({ isPlaying: true }),
    onPause: () => set({ isPlaying: false }),
    onListened: (trackId) => {
      fetch('/api/mark-listened', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ track_id: trackId }),
      }).catch(console.error);
    },
  });

  return {
    tracks: [],
    albums: [],
    artists: [],
    download: null,
    importHistory: [],
    currentTrack: null,
    queue: [],
    queueIndex: -1,
    isPlaying: false,
    volume: 1,
    shuffle: false,
    repeatMode: 'none',
    currentTime: 0,
    duration: 0,
    currentView: 'songs',
    selectedAlbum: null,
    selectedArtist: null,
    selectedTrack: null,

    loadLibrary: async () => {
      try {
        const [tr, al, ar] = await Promise.all([
          fetch('/api/tracks').then(r => r.json()),
          fetch('/api/albums').then(r => r.json()),
          fetch('/api/artists').then(r => r.json()),
        ]);
        set({ tracks: tr, albums: al, artists: ar });

        const state = await fetch('/api/state').then(r => r.json());
        if (state.volume != null) { Audio.setVolume(state.volume); set({ volume: state.volume }); }
        if (state.shuffle != null) set({ shuffle: state.shuffle });
        if (state.repeat_mode) set({ repeatMode: state.repeat_mode as RepeatMode });
      } catch (e) {
        console.error('loadLibrary', e);
      }
    },

    startDownload: (url) => {
      set({ download: { url, stage: 'loading', msg: 'Connecting…', pct: 0, preview: null, result: null, lyrics: null, error: '' } });
      Downloader.start(url, {
        onProgress: (msg, pct) => set(s => s.download ? { download: { ...s.download, msg, pct } } : {}),
        onInfo: (info) => set(s => s.download ? { download: { ...s.download, preview: info } } : {}),
        onDone: (raw, lyrics) => {
          const track = raw as Track;
          set(s => ({
            download: s.download ? { ...s.download, stage: 'done', result: track, lyrics, pct: 100, msg: 'Done!' } : null,
            importHistory: track
              ? [track, ...s.importHistory.filter(h => h.id !== track.id)].slice(0, 20)
              : s.importHistory,
          }));
          get().loadLibrary();
        },
        onFailed: (message) => set(s => s.download ? { download: { ...s.download, stage: 'error', error: message } } : {}),
      });
    },

    cancelDownload: () => {
      Downloader.stop();
      set({ download: null });
    },

    clearDownload: () => set({ download: null }),

    playTrack: (track, queue) => {
      const q = queue ?? get().tracks;
      const idx = q.findIndex(t => t.id === track.id);
      set({ currentTrack: track, queue: q, queueIndex: idx >= 0 ? idx : 0, currentTime: 0 });
      Audio.setCurrentTrackId(track.id);
      Audio.loadAndPlay(`/api/stream/${track.id}`);
      get().saveState();
    },

    togglePlay: () => {
      const { isPlaying, currentTrack } = get();
      if (!currentTrack) return;
      isPlaying ? Audio.pause() : Audio.resume();
    },

    next: () => {
      const { queue, queueIndex, shuffle, repeatMode } = get();
      if (!queue.length) return;
      let idx: number;
      if (shuffle) {
        idx = Math.floor(Math.random() * queue.length);
      } else if (queueIndex < queue.length - 1) {
        idx = queueIndex + 1;
      } else if (repeatMode === 'all') {
        idx = 0;
      } else return;
      const t = queue[idx];
      set({ currentTrack: t, queueIndex: idx, currentTime: 0 });
      Audio.setCurrentTrackId(t.id);
      Audio.loadAndPlay(`/api/stream/${t.id}`);
    },

    prev: () => {
      const { currentTime, queue, queueIndex } = get();
      if (currentTime > 3) { Audio.seek(0); return; }
      if (queueIndex > 0) {
        const idx = queueIndex - 1;
        const t = queue[idx];
        set({ currentTrack: t, queueIndex: idx, currentTime: 0 });
        Audio.setCurrentTrackId(t.id);
        Audio.loadAndPlay(`/api/stream/${t.id}`);
      }
    },

    seekTo: (t) => { Audio.seek(t); set({ currentTime: t }); },

    setVolume: (v) => { Audio.setVolume(v); set({ volume: v }); },

    toggleShuffle: () => set(s => ({ shuffle: !s.shuffle })),

    cycleRepeat: () => set(s => ({
      repeatMode: s.repeatMode === 'none' ? 'all' : s.repeatMode === 'all' ? 'one' : 'none',
    })),

    setView: (view, album, artist, track) => set({ currentView: view, selectedAlbum: album ?? null, selectedArtist: artist ?? null, selectedTrack: track ?? null }),

    updateTrack: async (id, data) => {
      await fetch(`/api/tracks/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      await get().loadLibrary();
    },

    saveState: () => {
      const { currentTrack, volume, shuffle, repeatMode, queue } = get();
      fetch('/api/state', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          current_track_id: currentTrack?.id ?? null,
          volume,
          shuffle,
          repeat_mode: repeatMode,
          queue_ids: queue.map(t => t.id),
        }),
      }).catch(console.error);
    },
  };
});

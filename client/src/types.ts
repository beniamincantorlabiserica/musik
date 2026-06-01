export interface Track {
  id: string;
  filename: string;
  title: string;
  artist: string;
  album: string;
  album_artist: string;
  year?: number;
  track_number?: number;
  disc_number?: number;
  duration: number;
  genre?: string;
  has_artwork: number;
  play_count: number;
  date_added?: string;
}

export interface Album {
  album: string;
  album_artist: string;
  track_count: number;
  has_artwork: number;
  cover_track_id: string | null;
  year?: number;
  total_duration: number;
}

export interface Artist {
  name: string;
  album_count: number;
  track_count: number;
}

export type ViewType = 'songs' | 'albums' | 'album-detail' | 'artists' | 'import' | 'top-songs' | 'song-detail';
export type RepeatMode = 'none' | 'one' | 'all';

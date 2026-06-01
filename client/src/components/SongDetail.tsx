import { useEffect, useRef, useMemo, useState } from 'react';
import { useStore } from '../store';
import { parseLyrics, getCurrentLyricIndex, formatTime } from '../utils/lyrics';
import { Track } from '../types';

function CloseIcon() {
  return <svg viewBox="0 0 24 24" fill="currentColor"><path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/></svg>;
}

function EditIcon() {
  return <svg viewBox="0 0 24 24" fill="currentColor"><path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"/></svg>;
}

function MusicNoteIcon() {
  return <svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 3v10.55A4 4 0 1 0 14 17V7h4V3h-6Z"/></svg>;
}

interface SongDetailProps {
  track: Track;
}

export default function SongDetail({ track }: SongDetailProps) {
  const { setView, currentTime, isPlaying } = useStore();
  const lyricsContainerRef = useRef<HTMLDivElement>(null);
  const currentLineRef = useRef<HTMLDivElement>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [lyricsText, setLyricsText] = useState<string>('');

  // Load lyrics from localStorage
  useEffect(() => {
    const stored = localStorage.getItem(`lyrics_${track.id}`);
    setLyricsText(stored || '');
  }, [track.id]);

  const parsedLyrics = useMemo(() => parseLyrics(lyricsText || null), [lyricsText]);
  const currentLyricIndex = useMemo(
    () => getCurrentLyricIndex(parsedLyrics, currentTime),
    [parsedLyrics, currentTime]
  );

  // Auto-scroll to current line
  useEffect(() => {
    if (currentLineRef.current && lyricsContainerRef.current) {
      const container = lyricsContainerRef.current;
      const currentLine = currentLineRef.current;
      const containerHeight = container.clientHeight;
      const lineTop = currentLine.offsetTop;
      const lineHeight = currentLine.clientHeight;

      const scrollTarget = lineTop - (containerHeight / 2) + (lineHeight / 2);
      container.scrollTo({ top: Math.max(0, scrollTarget), behavior: 'smooth' });
    }
  }, [currentLyricIndex]);

  function handleClose() {
    setView('songs');
  }

  function handleSaveLyrics() {
    localStorage.setItem(`lyrics_${track.id}`, lyricsText);
    setIsEditing(false);
  }

  function handleCancelEdit() {
    const stored = localStorage.getItem(`lyrics_${track.id}`);
    setLyricsText(stored || '');
    setIsEditing(false);
  }

  return (
    <div className="song-detail">
      {/* Header with close button */}
      <div className="sd-header">
        <button className="sd-close-btn" onClick={handleClose} title="Close">
          <CloseIcon />
        </button>
        <span className="sd-title">Now Playing</span>
        <div style={{ width: 24 }} />
      </div>

      {/* Main content */}
      <div className="sd-content">
        {/* Left: Cover & Info */}
        <div className="sd-left">
          {/* Cover Art */}
          <div className="sd-cover-wrap">
            {track.has_artwork
              ? <img className={`sd-cover${isPlaying ? ' playing' : ''}`} src={`/api/artwork/${track.id}`} alt="Album cover" />
              : <div className={`sd-cover-placeholder${isPlaying ? ' playing' : ''}`}><MusicNoteIcon /></div>
            }
          </div>

          {/* Track Info */}
          <div className="sd-info">
            <h2 className="sd-info-title">{track.title}</h2>
            <p className="sd-info-artist">{track.artist}</p>
            {track.album && <p className="sd-info-album">{track.album}</p>}
            
            <div className="sd-info-meta">
              {track.year && <span>{track.year}</span>}
              <span>{formatTime(track.duration)}</span>
              <span>{track.play_count} plays</span>
            </div>

            {track.genre && <p className="sd-info-genre">{track.genre}</p>}
          </div>
        </div>

        {/* Right: Lyrics */}
        <div className="sd-right">
          <div className="sd-lyrics-header">
            <span>Lyrics</span>
            <button 
              className="sd-edit-lyrics-btn"
              onClick={() => setIsEditing(!isEditing)}
              title={isEditing ? 'Cancel' : 'Add/Edit Lyrics'}
            >
              <EditIcon />
            </button>
          </div>
          
          {isEditing ? (
            <div className="sd-edit-mode">
              <textarea
                className="sd-lyrics-input"
                value={lyricsText}
                onChange={(e) => setLyricsText(e.target.value)}
                placeholder={`Paste lyrics in LRC format:\n[00:10.50] First line\n[00:15.20] Second line\n[00:20.00] Third line`}
              />
              <div className="sd-edit-buttons">
                <button className="sd-btn-save" onClick={handleSaveLyrics}>Save</button>
                <button className="sd-btn-cancel" onClick={handleCancelEdit}>Cancel</button>
              </div>
            </div>
          ) : parsedLyrics.length > 0 ? (
            <div className="sd-lyrics-container" ref={lyricsContainerRef}>
              {parsedLyrics.map((line, index) => (
                <div
                  key={index}
                  ref={index === currentLyricIndex ? currentLineRef : null}
                  className={`sd-lyric-line${index === currentLyricIndex ? ' active' : ''}`}
                >
                  {line.text}
                </div>
              ))}
            </div>
          ) : (
            <div className="sd-lyrics-container">
              <div className="sd-no-lyrics">
                <p>No lyrics yet</p>
                <small>Click the edit button to add lyrics</small>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

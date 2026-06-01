import { useEffect, useRef } from 'react';
import { useStore } from '../store';
import { getElement } from '../audio';

function fmt(s: number) {
  if (!s || !isFinite(s)) return '0:00';
  const m = Math.floor(s / 60);
  return `${m}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
}

function PlayIcon()  { return <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>; }
function PauseIcon() { return <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/></svg>; }
function NextIcon()  { return <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z"/></svg>; }
function PrevIcon()  { return <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M6 6h2v12H6zm3.5 6 8.5 6V6z"/></svg>; }
function ShuffleIcon() { return <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M10.59 9.17 5.41 4 4 5.41l5.17 5.17 1.42-1.41zM14.5 4l2.04 2.04L4 18.59 5.41 20 17.96 7.46 20 9.5V4h-5.5zm.33 9.41-1.41 1.41 3.13 3.13L14.5 20H20v-5.5l-2.04 2.04-3.13-3.13z"/></svg>; }
function RepeatIcon() { return <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M7 7h10v3l4-4-4-4v3H5v6h2V7zm10 10H7v-3l-4 4 4 4v-3h12v-6h-2v4z"/></svg>; }
function MusicNoteIcon() { return <svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 3v10.55A4 4 0 1 0 14 17V7h4V3h-6Z"/></svg>; }
function VolumeIcon() { return <svg viewBox="0 0 24 24" fill="currentColor"><path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/></svg>; }

export default function Player() {
  const {
    currentTrack, isPlaying, togglePlay, next, prev,
    duration, volume, shuffle, repeatMode,
    toggleShuffle, cycleRepeat, setVolume, seekTo,
  } = useStore();

  const progressRef = useRef<HTMLInputElement>(null);
  const curTimeRef  = useRef<HTMLSpanElement>(null);

  // Update progress bar directly from audio element for smooth 60fps updates
  useEffect(() => {
    const audio = getElement();
    function onTime() {
      if (!progressRef.current) return;
      const d = audio.duration || 0;
      const t = audio.currentTime || 0;
      progressRef.current.value = String(t);
      const pct = d > 0 ? (t / d) * 100 : 0;
      progressRef.current.style.background =
        `linear-gradient(to right, white ${pct}%, rgba(255,255,255,0.18) ${pct}%)`;
      if (curTimeRef.current) curTimeRef.current.textContent = fmt(t);
    }
    audio.addEventListener('timeupdate', onTime);
    return () => audio.removeEventListener('timeupdate', onTime);
  }, []);

  function onSeek(e: React.ChangeEvent<HTMLInputElement>) {
    seekTo(Number(e.target.value));
  }

  function onVolume(e: React.ChangeEvent<HTMLInputElement>) {
    setVolume(Number(e.target.value));
  }

  const repeatLabel = repeatMode === 'one' ? '1' : '';

  return (
    <div className="player">
      {/* Track info */}
      <div className="player-track">
        <div className="p-art-wrap">
          {currentTrack?.has_artwork
            ? <img className={`p-art${isPlaying ? ' playing' : ''}`} src={`/api/artwork/${currentTrack.id}`} alt="" />
            : <div className={`p-art-ph${isPlaying ? ' playing' : ''}`}><MusicNoteIcon /></div>
          }
        </div>
        <div className="p-info">
          <span className="p-title">{currentTrack?.title ?? 'Not Playing'}</span>
          {currentTrack && <span className="p-artist">{currentTrack.artist}</span>}
        </div>
      </div>

      {/* Center controls + progress */}
      <div className="player-center">
        <div className="p-buttons">
          <button className={`ctrl ${shuffle ? 'on' : ''}`} onClick={toggleShuffle} title="Shuffle">
            <ShuffleIcon />
          </button>
          <button className="ctrl" onClick={prev} title="Previous">
            <PrevIcon />
          </button>
          <button className="ctrl play" onClick={togglePlay} title={isPlaying ? 'Pause' : 'Play'}>
            {isPlaying ? <PauseIcon /> : <PlayIcon />}
          </button>
          <button className="ctrl" onClick={next} title="Next">
            <NextIcon />
          </button>
          <button
            className={`ctrl ${repeatMode !== 'none' ? 'on' : ''}`}
            onClick={cycleRepeat}
            title={`Repeat: ${repeatMode}`}
            style={{ position: 'relative' }}
          >
            <RepeatIcon />
            {repeatLabel && (
              <span style={{ position: 'absolute', fontSize: 8, fontWeight: 800, bottom: 2, right: 2 }}>
                {repeatLabel}
              </span>
            )}
          </button>
        </div>

        <div className="p-progress">
          <span className="p-time" ref={curTimeRef}>0:00</span>
          <input
            type="range" ref={progressRef}
            min="0" max={duration || 0} step="0.5"
            defaultValue="0"
            onChange={onSeek}
            style={{ flex: 1 }}
          />
          <span className="p-time right">{fmt(duration)}</span>
        </div>
      </div>

      {/* Volume */}
      <div className="player-right">
        <div className="vol-wrap">
          <VolumeIcon />
          <input
            type="range" className="vol-slider"
            min="0" max="1" step="0.01"
            value={volume}
            onChange={onVolume}
            style={{ background: `linear-gradient(to right, rgba(255,255,255,0.7) ${volume*100}%, rgba(255,255,255,0.18) ${volume*100}%)` }}
          />
        </div>
      </div>
    </div>
  );
}

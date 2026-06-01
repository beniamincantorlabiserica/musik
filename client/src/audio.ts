const audio = new Audio();
audio.preload = 'auto';

export type Callbacks = {
  onTimeUpdate: (t: number) => void;
  onDurationChange: (d: number) => void;
  onEnded: () => void;
  onPlay: () => void;
  onPause: () => void;
  onListened?: (trackId: string) => void;
};

let cbs: Callbacks | null = null;
let currentTrackId: string | null = null;
let hasReported80Percent = false;

export function init(c: Callbacks) { cbs = c; }
export function getElement() { return audio; }
export function setCurrentTrackId(id: string | null) { 
  currentTrackId = id;
  hasReported80Percent = false;
}

audio.addEventListener('timeupdate', () => {
  cbs?.onTimeUpdate(audio.currentTime);
  
  if (currentTrackId && !hasReported80Percent && audio.duration > 0) {
    const percent = audio.currentTime / audio.duration;
    if (percent >= 0.8) {
      hasReported80Percent = true;
      cbs?.onListened?.(currentTrackId);
    }
  }
});
audio.addEventListener('durationchange', () => cbs?.onDurationChange(isFinite(audio.duration) ? audio.duration : 0));
audio.addEventListener('ended', () => cbs?.onEnded());
audio.addEventListener('play', () => cbs?.onPlay());
audio.addEventListener('pause', () => cbs?.onPause());
audio.addEventListener('error', (e) => console.error('[audio]', e));

export function loadAndPlay(url: string) {
  audio.src = url;
  audio.load();
  return audio.play().catch(console.error);
}

export function pause() { audio.pause(); }
export function resume() { return audio.play().catch(console.error); }
export function seek(t: number) { audio.currentTime = t; }
export function setVolume(v: number) { audio.volume = Math.max(0, Math.min(1, v)); }
export function getVolume() { return audio.volume; }

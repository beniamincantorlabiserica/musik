export interface LyricLine {
  time: number; // in seconds
  text: string;
}

/**
 * Parse LRC format lyrics
 * Format: [mm:ss.xx] Lyrics text
 * Example: [00:10.50] This is the first line
 */
export function parseLyrics(lyricsText: string | null): LyricLine[] {
  if (!lyricsText || !lyricsText.trim()) {
    return [];
  }

  const lines: LyricLine[] = [];
  const regex = /\[(\d+):(\d+)(?:\.(\d+))?\]\s*(.*)/g;
  let match;

  while ((match = regex.exec(lyricsText)) !== null) {
    const minutes = parseInt(match[1], 10);
    const seconds = parseInt(match[2], 10);
    const centiseconds = match[3] ? parseInt(match[3], 10) : 0;
    const text = match[4];

    const time = minutes * 60 + seconds + centiseconds / 100;
    lines.push({ time, text });
  }

  return lines.sort((a, b) => a.time - b.time);
}

/**
 * Find the current lyric line based on playback time
 */
export function getCurrentLyricIndex(lyrics: LyricLine[], currentTime: number): number {
  if (!lyrics.length) return -1;

  for (let i = lyrics.length - 1; i >= 0; i--) {
    if (currentTime >= lyrics[i].time) {
      return i;
    }
  }

  return -1;
}

/**
 * Format time for display
 */
export function formatTime(seconds: number): string {
  if (!isFinite(seconds) || seconds < 0) return '0:00';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

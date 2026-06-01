import { useState, useRef, useEffect } from 'react';
import { useStore } from '../store';
import type { Track } from '../types';

const YT_RE = /^https?:\/\/(www\.|music\.)?(youtube\.com|youtu\.be)/;

interface Preview {
  title: string;
  thumbnail: string;
  channel: string;
}

export default function Import() {
  const { download, importHistory, startDownload, cancelDownload, clearDownload, playTrack, tracks } = useStore();

  const [url, setUrl]         = useState(download?.url ?? '');
  const [preview, setPreview] = useState<Preview | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const isYT    = YT_RE.test(url.trim());
  const loading = download?.stage === 'loading';
  const done    = download?.stage === 'done';
  const failed  = download?.stage === 'error';

  useEffect(() => {
    if (!loading) inputRef.current?.focus();
  }, [loading]);

  // Fetch oEmbed preview card when URL looks like YouTube
  async function fetchPreview(u: string) {
    if (!YT_RE.test(u.trim())) { setPreview(null); return; }
    try {
      const res = await fetch(`https://www.youtube.com/oembed?url=${encodeURIComponent(u.trim())}&format=json`);
      if (res.ok) {
        const d = await res.json();
        setPreview({ title: d.title, thumbnail: d.thumbnail_url, channel: d.author_name });
      }
    } catch {}
  }

  function handleDownload() {
    if (!isYT || loading) return;
    clearDownload();
    startDownload(url.trim());
  }

  function handleReset() {
    cancelDownload();
    setUrl('');
    setPreview(null);
    setTimeout(() => inputRef.current?.focus(), 50);
  }

  function handlePlay(track: Track) {
    const q = tracks.length ? tracks : [track];
    playTrack(track, q);
  }

  // The preview to show: use store's server-fetched info if available, else oEmbed
  const displayPreview = download?.preview
    ? { title: download.preview.title, thumbnail: download.preview.thumbnail, channel: download.preview.artist }
    : preview;

  return (
    <div className="import-wrap">
      <div className="page-header">
        <div className="page-title">Import</div>
        <div className="page-meta">Download music from YouTube</div>
      </div>

      <div className="import-body">

        {/* ── URL input ── */}
        <div className="import-input-section">
          <div className="import-url-row">
            <div className="import-url-field">
              <span className="import-yt-icon">
                <svg viewBox="0 0 24 24" fill="currentColor">
                  <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/>
                </svg>
              </span>
              <input
                ref={inputRef}
                className="import-url-input"
                type="url"
                placeholder="Paste a YouTube link…"
                value={url}
                onChange={e => {
                  setUrl(e.target.value);
                  setPreview(null);
                }}
                onBlur={() => fetchPreview(url)}
                onPaste={e => {
                  const pasted = e.clipboardData.getData('text');
                  setTimeout(() => fetchPreview(pasted), 0);
                }}
                onKeyDown={e => { if (e.key === 'Enter') handleDownload(); }}
                disabled={loading}
              />
              {url && !loading && (
                <button className="import-clear-btn" onClick={handleReset} title="Clear">
                  <svg viewBox="0 0 24 24" fill="currentColor"><path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/></svg>
                </button>
              )}
            </div>
            <button
              className={`import-dl-btn${!isYT || loading ? ' disabled' : ''}`}
              onClick={handleDownload}
              disabled={!isYT || loading}
            >
              {loading
                ? <><span className="import-spinner" />Downloading…</>
                : <><svg viewBox="0 0 24 24" fill="currentColor" style={{width:15,height:15}}><path d="M19 9h-4V3H9v6H5l7 7 7-7zM5 18v2h14v-2H5z"/></svg>Download</>
              }
            </button>
          </div>
          {!isYT && url.length > 8 && (
            <div className="import-hint">Paste a valid YouTube or YouTube Music link</div>
          )}
        </div>

        {/* ── Preview ── */}
        {displayPreview && !done && (
          <div className="import-preview-card">
            <img src={displayPreview.thumbnail} alt={displayPreview.title} className="import-preview-thumb" />
            <div className="import-preview-meta">
              <div className="import-preview-title">{displayPreview.title}</div>
              <div className="import-preview-channel">{displayPreview.channel}</div>
            </div>
          </div>
        )}

        {/* ── Progress ── */}
        {loading && download && (
          <div className="import-progress-wrap">
            <div className="import-progress-bar">
              <div className="import-progress-fill" style={{ width: `${download.pct}%` }} />
            </div>
            <div className="import-progress-msg">{download.msg}</div>
          </div>
        )}

        {/* ── Error ── */}
        {failed && download && (
          <div className="import-error-card">
            <svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z"/></svg>
            <div>
              <div className="import-error-title">Download failed</div>
              <div className="import-error-msg">{download.error}</div>
            </div>
            <button className="import-retry-btn" onClick={handleReset}>Try again</button>
          </div>
        )}

        {/* ── Success ── */}
        {done && download?.result && (
          <div className="import-success-wrap">
            <div className="import-success-card">
              <div className="import-success-check">
                <svg viewBox="0 0 24 24" fill="currentColor"><path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/></svg>
              </div>
              <div className="import-success-art-wrap">
                {download.result.has_artwork
                  ? <img src={`/api/artwork/${download.result.id}`} alt={download.result.title} className="import-success-art" />
                  : <div className="import-success-art-ph"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 3v10.55c-.59-.34-1.27-.55-2-.55-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4V7h4V3h-6z"/></svg></div>
                }
              </div>
              <div className="import-success-meta">
                <div className="import-success-title">{download.result.title}</div>
                <div className="import-success-artist">{download.result.artist}</div>
                <div className="import-success-album">{download.result.album}{download.result.year ? ` · ${download.result.year}` : ''}</div>
                <div className="import-success-actions">
                  <button className="import-play-btn" onClick={() => handlePlay(download.result!)}>
                    <svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>
                    Play now
                  </button>
                  <button className="import-another-btn" onClick={handleReset}>
                    Import another
                  </button>
                </div>
              </div>
            </div>

            {download.lyrics && (
              <div className="import-lyrics">
                <div className="import-lyrics-label">Lyrics</div>
                <pre className="import-lyrics-body">{download.lyrics}</pre>
              </div>
            )}
          </div>
        )}

        {/* ── Empty hint (no active download, no url) ── */}
        {!download && !url && importHistory.length === 0 && (
          <div className="import-empty">
            <svg viewBox="0 0 24 24" fill="currentColor">
              <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/>
            </svg>
            <p>Paste a YouTube link to import a song</p>
            <small>Downloads MP3 · embeds cover art · fetches lyrics</small>
          </div>
        )}

        {/* ── History ── */}
        {importHistory.length > 0 && (
          <div className="import-history">
            <div className="import-history-label">Recently imported</div>
            <div className="import-history-list">
              {importHistory.map(track => (
                <div key={track.id} className="import-history-item" onClick={() => handlePlay(track)}>
                  {track.has_artwork
                    ? <img src={`/api/artwork/${track.id}`} alt={track.title} className="import-history-art" />
                    : <div className="import-history-art-ph">
                        <svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 3v10.55c-.59-.34-1.27-.55-2-.55-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4V7h4V3h-6z"/></svg>
                      </div>
                  }
                  <div className="import-history-meta">
                    <div className="import-history-title">{track.title}</div>
                    <div className="import-history-artist">{track.artist}</div>
                  </div>
                  <button className="import-history-play" title="Play">
                    <svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

      </div>
    </div>
  );
}

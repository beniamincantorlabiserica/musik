// Module-level singleton — survives component unmounts so downloads run in background

export interface DownloadInfo {
  title: string;
  artist: string;
  album: string;
  thumbnail: string;
}

export interface DownloadCallbacks {
  onProgress(msg: string, pct: number): void;
  onInfo(info: DownloadInfo): void;
  onDone(track: unknown, lyrics: string | null): void;
  onFailed(message: string): void;
}

let es: EventSource | null = null;

export function start(url: string, cbs: DownloadCallbacks): void {
  stop();
  es = new EventSource(`/api/youtube/download?url=${encodeURIComponent(url)}`);

  es.addEventListener('progress', (e: MessageEvent) => {
    const d = JSON.parse(e.data);
    cbs.onProgress(d.msg, d.pct);
  });

  es.addEventListener('info', (e: MessageEvent) => {
    cbs.onInfo(JSON.parse(e.data));
  });

  es.addEventListener('done', (e: MessageEvent) => {
    const d = JSON.parse(e.data);
    cbs.onDone(d.track, d.lyrics ?? null);
    stop();
  });

  es.addEventListener('failed', (e: MessageEvent) => {
    try { cbs.onFailed(JSON.parse(e.data).message); } catch { cbs.onFailed('Download failed'); }
    stop();
  });

  es.onerror = () => {
    cbs.onFailed('Connection lost. Please try again.');
    stop();
  };
}

export function stop(): void {
  es?.close();
  es = null;
}

export function isActive(): boolean {
  return es !== null;
}

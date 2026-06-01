import express from 'express';
import Database from 'better-sqlite3';
import { parseFile } from 'music-metadata';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import crypto from 'crypto';
import cors from 'cors';
import { spawn } from 'child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FILES_DIR = process.env.FILES_DIR || '/app/files';
const DATA_DIR = process.env.DATA_DIR || '/app/data';
const DB_PATH = path.join(DATA_DIR, 'library.db');
const PORT = parseInt(process.env.PORT || '3001');

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(FILES_DIR, { recursive: true });

const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');

db.exec(`
  CREATE TABLE IF NOT EXISTS tracks (
    id TEXT PRIMARY KEY,
    filename TEXT NOT NULL,
    filepath TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL DEFAULT 'Unknown Title',
    artist TEXT NOT NULL DEFAULT 'Unknown Artist',
    album TEXT NOT NULL DEFAULT 'Unknown Album',
    album_artist TEXT NOT NULL DEFAULT 'Unknown Artist',
    year INTEGER,
    track_number INTEGER,
    disc_number INTEGER,
    duration REAL NOT NULL DEFAULT 0,
    genre TEXT,
    has_artwork INTEGER NOT NULL DEFAULT 0,
    artwork_data BLOB,
    artwork_mime TEXT DEFAULT 'image/jpeg',
    date_added TEXT NOT NULL DEFAULT (datetime('now')),
    play_count INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS player_state (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    current_track_id TEXT,
    position REAL NOT NULL DEFAULT 0,
    volume REAL NOT NULL DEFAULT 1.0,
    shuffle INTEGER NOT NULL DEFAULT 0,
    repeat_mode TEXT NOT NULL DEFAULT 'none',
    queue_ids TEXT NOT NULL DEFAULT '[]'
  );

  INSERT OR IGNORE INTO player_state (id) VALUES (1);
`);

try { db.exec(`ALTER TABLE tracks ADD COLUMN lyrics TEXT`); } catch {}

const AUDIO_EXT = new Set(['.mp3', '.flac', '.m4a', '.aac', '.wav', '.ogg', '.opus', '.wma']);

const MIME_MAP = {
  '.mp3': 'audio/mpeg',
  '.flac': 'audio/flac',
  '.m4a': 'audio/mp4',
  '.aac': 'audio/aac',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.opus': 'audio/ogg; codecs=opus',
  '.wma': 'audio/x-ms-wma',
};

function walkDir(dir) {
  const results = [];
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) results.push(...walkDir(full));
    else if (entry.isFile() && AUDIO_EXT.has(path.extname(entry.name).toLowerCase())) {
      results.push(full);
    }
  }
  return results;
}

const insertTrack = db.prepare(`
  INSERT OR IGNORE INTO tracks
    (id, filename, filepath, title, artist, album, album_artist, year,
     track_number, disc_number, duration, genre, has_artwork, artwork_data, artwork_mime)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`);

async function scanFiles() {
  const files = walkDir(FILES_DIR);
  console.log(`[scan] Found ${files.length} audio files`);

  const existing = new Set(db.prepare('SELECT filepath FROM tracks').all().map(r => r.filepath));
  let added = 0;

  for (const filepath of files) {
    if (existing.has(filepath)) continue;
    try {
      const { common, format } = await parseFile(filepath, { duration: true });
      const pic = common.picture?.[0];

      insertTrack.run(
        crypto.randomUUID(),
        path.basename(filepath),
        filepath,
        common.title || path.basename(filepath, path.extname(filepath)),
        common.artist || 'Unknown Artist',
        common.album || 'Unknown Album',
        common.albumartist || common.artist || 'Unknown Artist',
        common.year ?? null,
        common.track?.no ?? null,
        common.disk?.no ?? null,
        format.duration || 0,
        common.genre?.[0] ?? null,
        pic ? 1 : 0,
        pic ? Buffer.from(pic.data) : null,
        pic?.format ?? null
      );
      added++;
    } catch (err) {
      console.error(`[scan] ${path.basename(filepath)}:`, err.message);
      try {
        insertTrack.run(
          crypto.randomUUID(), path.basename(filepath), filepath,
          path.basename(filepath, path.extname(filepath)),
          'Unknown Artist', 'Unknown Album', 'Unknown Artist',
          null, null, null, 0, null, 0, null, null
        );
        added++;
      } catch {}
    }
  }

  console.log(`[scan] Added ${added} new tracks`);
  return { total: files.length, added };
}

const TRACK_COLS = 'id, filename, title, artist, album, album_artist, year, track_number, disc_number, duration, genre, has_artwork, play_count, date_added';

const app = express();
app.use(cors());
app.use(express.json());

app.get('/api/health', (_, res) => res.json({ ok: true }));

app.get('/api/scan', async (req, res) => {
  try { res.json(await scanFiles()); }
  catch (err) { res.status(500).json({ error: err.message }); }
});

app.get('/api/tracks', (req, res) => {
  const tracks = db.prepare(
    `SELECT ${TRACK_COLS} FROM tracks ORDER BY album_artist, album, disc_number, track_number, title`
  ).all();
  res.json(tracks);
});

app.get('/api/albums', (req, res) => {
  const albums = db.prepare(`
    SELECT album, album_artist,
           COUNT(*) as track_count,
           MAX(has_artwork) as has_artwork,
           MAX(year) as year,
           SUM(duration) as total_duration
    FROM tracks
    GROUP BY lower(album), lower(album_artist)
    ORDER BY album_artist, album
  `).all();

  for (const a of albums) {
    if (a.has_artwork) {
      const t = db.prepare(
        'SELECT id FROM tracks WHERE lower(album)=lower(?) AND lower(album_artist)=lower(?) AND has_artwork=1 LIMIT 1'
      ).get(a.album, a.album_artist);
      a.cover_track_id = t?.id ?? null;
    } else {
      a.cover_track_id = null;
    }
  }

  res.json(albums);
});

app.get('/api/albums/:album/tracks', (req, res) => {
  const album = decodeURIComponent(req.params.album);
  const artist = req.query.artist ? decodeURIComponent(req.query.artist) : null;

  const tracks = artist
    ? db.prepare(
        `SELECT ${TRACK_COLS} FROM tracks WHERE lower(album)=lower(?) AND lower(album_artist)=lower(?) ORDER BY disc_number, track_number, title`
      ).all(album, artist)
    : db.prepare(
        `SELECT ${TRACK_COLS} FROM tracks WHERE lower(album)=lower(?) ORDER BY disc_number, track_number, title`
      ).all(album);

  res.json(tracks);
});

app.get('/api/artists', (req, res) => {
  const artists = db.prepare(`
    SELECT album_artist as name,
           COUNT(DISTINCT lower(album)) as album_count,
           COUNT(*) as track_count
    FROM tracks
    GROUP BY lower(album_artist)
    ORDER BY album_artist
  `).all();
  res.json(artists);
});

app.get('/api/stream/:id', (req, res) => {
  const track = db.prepare('SELECT filepath FROM tracks WHERE id=?').get(req.params.id);
  if (!track || !fs.existsSync(track.filepath)) return res.status(404).json({ error: 'Not found' });

  const ext = path.extname(track.filepath).toLowerCase();
  const mime = MIME_MAP[ext] || 'audio/mpeg';
  const stat = fs.statSync(track.filepath);
  const size = stat.size;
  const range = req.headers.range;

  if (range) {
    const [startStr, endStr] = range.replace(/bytes=/, '').split('-');
    const start = parseInt(startStr, 10);
    const end = endStr ? parseInt(endStr, 10) : size - 1;
    res.writeHead(206, {
      'Content-Range': `bytes ${start}-${end}/${size}`,
      'Accept-Ranges': 'bytes',
      'Content-Length': end - start + 1,
      'Content-Type': mime,
    });
    fs.createReadStream(track.filepath, { start, end }).pipe(res);
  } else {
    res.writeHead(200, { 'Content-Length': size, 'Content-Type': mime, 'Accept-Ranges': 'bytes' });
    fs.createReadStream(track.filepath).pipe(res);
  }
});

app.get('/api/artwork/:id', (req, res) => {
  const row = db.prepare('SELECT artwork_data, artwork_mime FROM tracks WHERE id=? AND has_artwork=1').get(req.params.id);
  if (!row?.artwork_data) return res.status(404).json({ error: 'No artwork' });
  res.set('Content-Type', row.artwork_mime || 'image/jpeg');
  res.set('Cache-Control', 'public, max-age=86400');
  res.send(row.artwork_data);
});

app.put('/api/tracks/:id', (req, res) => {
  const { title, artist, album, album_artist, year, track_number, genre } = req.body;
  db.prepare(`
    UPDATE tracks SET
      title = COALESCE(?, title),
      artist = COALESCE(?, artist),
      album = COALESCE(?, album),
      album_artist = COALESCE(?, album_artist),
      year = ?,
      track_number = ?,
      genre = COALESCE(?, genre)
    WHERE id = ?
  `).run(title, artist, album, album_artist,
    year !== undefined ? year : db.prepare('SELECT year FROM tracks WHERE id=?').get(req.params.id)?.year,
    track_number !== undefined ? track_number : db.prepare('SELECT track_number FROM tracks WHERE id=?').get(req.params.id)?.track_number,
    genre, req.params.id);

  const updated = db.prepare(`SELECT ${TRACK_COLS} FROM tracks WHERE id=?`).get(req.params.id);
  res.json(updated);
});

app.get('/api/state', (req, res) => {
  const s = db.prepare('SELECT * FROM player_state WHERE id=1').get();
  res.json({ ...s, queue_ids: JSON.parse(s.queue_ids || '[]'), shuffle: !!s.shuffle });
});

app.put('/api/state', (req, res) => {
  const { current_track_id, position, volume, shuffle, repeat_mode, queue_ids } = req.body;
  db.prepare(`
    UPDATE player_state SET
      current_track_id = COALESCE(?, current_track_id),
      position = COALESCE(?, position),
      volume = COALESCE(?, volume),
      shuffle = COALESCE(?, shuffle),
      repeat_mode = COALESCE(?, repeat_mode),
      queue_ids = COALESCE(?, queue_ids)
    WHERE id = 1
  `).run(
    current_track_id ?? null,
    position ?? null,
    volume ?? null,
    shuffle !== undefined ? (shuffle ? 1 : 0) : null,
    repeat_mode ?? null,
    queue_ids ? JSON.stringify(queue_ids) : null
  );
  res.json({ ok: true });
});

// ─── process helpers ─────────────────────────────────────────────────────────

function runProc(bin, args) {
  return new Promise((resolve, reject) => {
    const p = spawn(bin, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    p.stdout.on('data', d => out += d);
    p.stderr.on('data', d => out += d);
    p.on('close', code => code === 0 ? resolve(out) : reject(new Error(out.slice(-800))));
  });
}

function runProcLines(bin, args, onLine) {
  return new Promise((resolve, reject) => {
    const p = spawn(bin, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let buf = '';
    function flush(chunk) {
      buf += chunk;
      const lines = buf.split(/\r?\n/);
      buf = lines.pop() ?? '';
      for (const l of lines) if (l.trim()) onLine(l);
    }
    p.stdout.on('data', d => flush(d.toString()));
    p.stderr.on('data', d => flush(d.toString()));
    p.on('close', code => {
      if (buf.trim()) onLine(buf);
      code === 0 ? resolve() : reject(new Error(`${bin} exited ${code}`));
    });
  });
}

// ─── YouTube download endpoint (SSE) ─────────────────────────────────────────

app.get('/api/youtube/download', async (req, res) => {
  const { url } = req.query;
  if (!url || typeof url !== 'string')
    return res.status(400).json({ error: 'url required' });
  if (!/^https?:\/\/(www\.|music\.)?(youtube\.com|youtu\.be)/.test(url))
    return res.status(400).json({ error: 'Not a YouTube URL' });

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  const sse = (event, data) => res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);

  // Unique prefix so we always find OUR file, even if the title already exists
  const tmpId = crypto.randomUUID().replace(/-/g, '').substring(0, 12);
  const tmpBase = path.join(FILES_DIR, `_yt_${tmpId}`);

  try {
    sse('progress', { msg: 'Fetching video info…', pct: 0 });

    let info;
    try {
      const raw = await runProc('yt-dlp', ['--dump-json', '--no-playlist', url]);
      info = JSON.parse(raw.trim().split('\n').pop());
    } catch (e) {
      throw new Error('Could not fetch video info: ' + e.message.slice(0, 300));
    }

    const ytTitle  = info.track  || info.title    || 'Unknown Title';
    const ytArtist = info.artist || info.uploader  || info.channel || 'Unknown Artist';
    const ytAlbum  = info.album  || 'Unknown Album';
    const ytYear   = info.release_year
      ? parseInt(info.release_year)
      : (info.upload_date ? parseInt(info.upload_date.substring(0, 4)) : null);

    sse('info', { title: ytTitle, artist: ytArtist, album: ytAlbum, thumbnail: info.thumbnail });
    sse('progress', { msg: `Downloading "${ytTitle}"…`, pct: 5 });

    // Download to unique temp path — avoids "already exists" skip and makes
    // file detection reliable regardless of title collisions
    await runProcLines('yt-dlp', [
      '-x', '--audio-format', 'mp3', '--audio-quality', '0',
      '--add-metadata', '--no-playlist',
      '-o', `${tmpBase}.%(ext)s`,
      url,
    ], line => {
      const m = line.match(/\[download\]\s+([\d.]+)%/);
      if (m) sse('progress', { msg: `Downloading… ${parseFloat(m[1]).toFixed(1)}%`, pct: Math.round(parseFloat(m[1]) * 0.72) });
      else if (line.includes('[ExtractAudio]') || line.includes('Destination:'))
        sse('progress', { msg: 'Converting to MP3…', pct: 75 });
    });

    const tmpMp3 = `${tmpBase}.mp3`;
    if (!fs.existsSync(tmpMp3)) {
      // Check if yt-dlp left a different audio format
      const otherExt = ['.m4a', '.webm', '.opus', '.ogg']
        .find(ext => fs.existsSync(`${tmpBase}${ext}`));
      if (otherExt) throw new Error(`MP3 conversion failed — got ${otherExt}. Check ffmpeg.`);
      throw new Error('Download failed: yt-dlp completed but no audio file was produced.');
    }

    // Embed thumbnail via ffmpeg (separate from yt-dlp so a failure won't delete the audio)
    sse('progress', { msg: 'Embedding cover art…', pct: 78 });
    const thumbPath = `${tmpBase}_thumb`;
    const artOutPath = `${tmpBase}_art.mp3`;
    let artEmbedded = false;
    if (info.thumbnail) {
      try {
        const thumbRes = await fetch(info.thumbnail, { signal: AbortSignal.timeout(12000) });
        if (thumbRes.ok) {
          fs.writeFileSync(thumbPath, Buffer.from(await thumbRes.arrayBuffer()));
          await runProc('ffmpeg', [
            '-i', tmpMp3, '-i', thumbPath,
            '-map', '0', '-map', '1',
            '-c', 'copy', '-id3v2_version', '3',
            '-metadata:s:v', 'title=Album cover',
            '-metadata:s:v', 'comment=Cover (Front)',
            '-y', artOutPath,
          ]);
          fs.renameSync(artOutPath, tmpMp3);
          artEmbedded = true;
        }
      } catch (e) {
        console.warn('[thumb embed]', e.message);
      } finally {
        if (fs.existsSync(thumbPath)) fs.unlinkSync(thumbPath);
        if (fs.existsSync(artOutPath)) try { fs.unlinkSync(artOutPath); } catch {}
      }
    }

    // Move to final filename
    const safeFilename = `${ytArtist} - ${ytTitle}`
      .replace(/[<>:"/\\|?*\x00-\x1f]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .substring(0, 180) + '.mp3';
    let finalPath = path.join(FILES_DIR, safeFilename);
    if (fs.existsSync(finalPath)) {
      finalPath = path.join(FILES_DIR, safeFilename.replace('.mp3', ` (${tmpId.substring(0,6)}).mp3`));
    }
    fs.renameSync(tmpMp3, finalPath);

    sse('progress', { msg: 'Fetching lyrics…', pct: 84 });

    let lyrics = null;
    try {
      const lyrRes = await fetch(
        `https://api.lyrics.ovh/v1/${encodeURIComponent(ytArtist)}/${encodeURIComponent(ytTitle)}`,
        { signal: AbortSignal.timeout(8000) }
      );
      if (lyrRes.ok) {
        const lyrData = await lyrRes.json();
        lyrics = lyrData.lyrics || null;
      }
    } catch {}

    sse('progress', { msg: 'Adding to library…', pct: 91 });

    let trackId = crypto.randomUUID();
    const filename = path.basename(finalPath);
    try {
      const { common, format } = await parseFile(finalPath, { duration: true });
      const pic = common.picture?.[0];
      const result = insertTrack.run(
        trackId, filename, finalPath,
        ytTitle, ytArtist, ytAlbum, ytArtist, ytYear,
        common.track?.no ?? null, common.disk?.no ?? null,
        format.duration || 0,
        common.genre?.[0] ?? null,
        pic ? 1 : 0,
        pic ? Buffer.from(pic.data) : null,
        pic?.format ?? null
      );
      if (result.changes === 0) {
        const ex = db.prepare('SELECT id FROM tracks WHERE filepath=?').get(finalPath);
        if (ex) trackId = ex.id;
      }
    } catch {
      const result = insertTrack.run(
        trackId, filename, finalPath,
        ytTitle, ytArtist, ytAlbum, ytArtist, ytYear,
        null, null, 0, null, 0, null, null
      );
      if (result.changes === 0) {
        const ex = db.prepare('SELECT id FROM tracks WHERE filepath=?').get(finalPath);
        if (ex) trackId = ex.id;
      }
    }

    if (lyrics) db.prepare('UPDATE tracks SET lyrics=? WHERE id=?').run(lyrics, trackId);

    const track = db.prepare(`SELECT ${TRACK_COLS} FROM tracks WHERE id=?`).get(trackId);
    sse('progress', { msg: 'Done!', pct: 100 });
    sse('done', { track, lyrics });
    res.end();
  } catch (err) {
    // Clean up any temp files left behind
    [tmpBase + '.mp3', tmpBase + '.m4a', tmpBase + '.webm',
     tmpBase + '_thumb', tmpBase + '_art.mp3'].forEach(f => {
      try { if (fs.existsSync(f)) fs.unlinkSync(f); } catch {}
    });
    console.error('[youtube]', err.message);
    sse('failed', { message: err.message });
    res.end();
  }
});

app.get('/api/lyrics/:id', (req, res) => {
  const row = db.prepare('SELECT lyrics FROM tracks WHERE id=?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Track not found' });
  res.json({ lyrics: row.lyrics || null });
});

app.post('/api/mark-listened', (req, res) => {
  const { track_id } = req.body;
  if (!track_id) return res.status(400).json({ error: 'track_id required' });
  
  db.prepare('UPDATE tracks SET play_count=play_count+1 WHERE id=?').run(track_id);
  res.json({ ok: true });
});

app.get('/api/top-songs', (req, res) => {
  const topSongs = db.prepare(`
    SELECT ${TRACK_COLS} FROM tracks 
    WHERE play_count > 0 
    ORDER BY play_count DESC 
    LIMIT 100
  `).all();
  res.json(topSongs);
});

app.listen(PORT, async () => {
  console.log(`[server] Running on port ${PORT}`);
  await scanFiles();
});

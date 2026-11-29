/**
 * Shared backend: playlist management + icon cache.
 *
 * Exposes `mountBackend(stack, dataDir)` which registers routes on any
 * connect-compatible middleware stack (works for both Vite's dev server
 * and the production Express server). No content-specific data lives here.
 */

import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import https from 'node:https';
import crypto from 'node:crypto';

/* ------------------------------------------------------------------ */
/* Playlist manager                                                    */
/* ------------------------------------------------------------------ */

function createPlaylistManager(dataDir) {
  const filePath = path.join(dataDir, 'playlist.m3u');
  const sourcePath = path.join(dataDir, 'playlist-source.json');

  const readSource = () => {
    try {
      return JSON.parse(fs.readFileSync(sourcePath, 'utf8'));
    } catch {
      return { source: 'none' };
    }
  };
  const writeSource = (s) => {
    try {
      fs.writeFileSync(sourcePath, JSON.stringify(s, null, 2));
    } catch {}
  };

  const follow = (loc, base) => {
    try {
      return new URL(loc, base).toString();
    } catch {
      return loc;
    }
  };

  function download(url, redirects = 0) {
    return new Promise((resolve, reject) => {
      const mod = url.startsWith('https') ? https : http;
      const req = mod.get(
        url,
        { headers: { 'User-Agent': 'Mozilla/5.0' }, timeout: 30000 },
        (res) => {
          if (
            res.statusCode >= 300 &&
            res.statusCode < 400 &&
            res.headers.location &&
            redirects < 5
          ) {
            res.resume();
            return download(follow(res.headers.location, url), redirects + 1).then(
              resolve,
              reject
            );
          }
          if (res.statusCode !== 200) {
            res.resume();
            return reject(new Error('HTTP ' + res.statusCode));
          }
          const tmp = filePath + '.tmp';
          const ws = fs.createWriteStream(tmp);
          res.pipe(ws);
          ws.on('finish', () => {
            try {
              const fd = fs.openSync(tmp, 'r');
              const buf = Buffer.alloc(4096);
              const n = fs.readSync(fd, buf, 0, 4096, 0);
              fs.closeSync(fd);
              const head = buf
                .toString('utf8', 0, n)
                .replace(/^\uFEFF/, '')
                .trim()
                .toLowerCase();
              if (!head) {
                fs.unlinkSync(tmp);
                reject(new Error('Downloaded playlist is empty'));
                return;
              }
              if (
                head.startsWith('<!doctype html') ||
                head.startsWith('<html') ||
                head.startsWith('<!doctype') ||
                head.includes('<head')
              ) {
                fs.unlinkSync(tmp);
                reject(
                  new Error(
                    'The URL returned a web page (likely behind a login) instead of an M3U playlist'
                  )
                );
                return;
              }
              fs.renameSync(tmp, filePath);
              resolve();
            } catch (e) {
              try {
                fs.unlinkSync(tmp);
              } catch {}
              reject(e);
            }
          });
          ws.on('error', reject);
          res.on('error', reject);
        }
      );
      req.on('timeout', () => {
        req.destroy();
        reject(new Error('Download timed out'));
      });
      req.on('error', reject);
    });
  }

  return {
    filePath,

    getStatus() {
      const src = readSource();
      let size = 0;
      try {
        size = fs.statSync(filePath).size;
      } catch {}
      return { ...src, size };
    },

    serve(req, res) {
      if (!fs.existsSync(filePath)) {
        res.statusCode = 404;
        res.setHeader('Content-Type', 'text/plain; charset=utf-8');
        res.end('No playlist uploaded yet');
        return;
      }
      res.setHeader('Content-Type', 'audio/x-mpegurl');
      res.setHeader('Cache-Control', 'no-store');
      fs.createReadStream(filePath).pipe(res);
    },

    saveContent(text) {
      const head = (text || '')
        .replace(/^\uFEFF/, '')
        .trim()
        .slice(0, 4096)
        .toLowerCase();
      if (
        head.startsWith('<!doctype html') ||
        head.startsWith('<html') ||
        head.startsWith('<!doctype') ||
        head.includes('<head')
      ) {
        throw new Error('Uploaded file looks like a web page, not an M3U playlist');
      }
      fs.writeFileSync(filePath, text, 'utf8');
      writeSource({ source: 'uploaded', updatedAt: Date.now() });
    },

    async setUrl(url) {
      if (!url) throw new Error('URL is required');
      await download(url);
      writeSource({ source: 'url', url, updatedAt: Date.now() });
    },

    async refresh() {
      const src = readSource();
      if (src.source !== 'url' || !src.url) throw new Error('No URL configured');
      await download(src.url);
      src.updatedAt = Date.now();
      writeSource(src);
    },

    removeUrl() {
      const src = readSource();
      delete src.url;
      src.source = fs.existsSync(filePath) ? 'uploaded' : 'none';
      src.updatedAt = Date.now();
      writeSource(src);
    },
  };
}

/* ------------------------------------------------------------------ */
/* Icon cache                                                          */
/* ------------------------------------------------------------------ */

function createIconCache(dataDir) {
  const iconsDir = path.join(dataDir, 'icons');
  const mapFile = path.join(iconsDir, 'map.json');
  let job = { running: false, done: 0, total: 0, current: null };

  fs.mkdirSync(iconsDir, { recursive: true });

  const loadMap = () => {
    try {
      return JSON.parse(fs.readFileSync(mapFile, 'utf8'));
    } catch {
      return {};
    }
  };

  const extFromUrl = (u) => {
    const m = (u || '').match(/\.(jpg|jpeg|png|webp|gif|svg|ico)(?:\?|$)/i);
    return m ? '.' + m[1].toLowerCase() : '.jpg';
  };
  const isRedirect = (c) => c === 301 || c === 302 || c === 303 || c === 307 || c === 308;
  const follow = (loc, base) => {
    try {
      return new URL(loc, base).toString();
    } catch {
      return loc;
    }
  };

  const downloadIcon = (url, dest, redirects = 0) =>
    new Promise((resolve) => {
      const mod = url.startsWith('https') ? https : http;
      const tmp = dest + '.tmp';
      const req = mod.get(
        url,
        { headers: { 'User-Agent': 'Mozilla/5.0' }, timeout: 5000 },
        (res) => {
          if (isRedirect(res.statusCode) && res.headers.location && redirects < 3) {
            res.resume();
            return downloadIcon(follow(res.headers.location, url), dest, redirects + 1).then(resolve);
          }
          if (res.statusCode !== 200) {
            res.resume();
            return resolve(false);
          }
          const ws = fs.createWriteStream(tmp);
          res.pipe(ws);
          ws.on('finish', () => {
            try {
              fs.renameSync(tmp, dest);
              resolve(true);
            } catch {
              resolve(false);
            }
          });
          ws.on('error', () => {
            try {
              fs.unlinkSync(tmp);
            } catch {}
            resolve(false);
          });
          res.on('error', () => {
            ws.destroy();
            try {
              fs.unlinkSync(tmp);
            } catch {}
            resolve(false);
          });
        }
      );
      req.on('timeout', () => {
        req.destroy();
        resolve(false);
      });
      req.on('error', () => resolve(false));
    });

  const startSync = async (urls) => {
    job = { running: true, done: 0, total: urls.length, current: null };
    const map = loadMap();
    const CONCURRENCY = 15;
    let i = 0;
    let lastSave = 0;

    const saveMap = () => {
      try {
        fs.writeFileSync(mapFile, JSON.stringify(map));
      } catch {}
    };

    const worker = async () => {
      while (i < urls.length) {
        const u = urls[i++];
        job.current = u;
        if (map[u]) {
          job.done++;
          continue;
        }
        const hash = crypto.createHash('md5').update(u).digest('hex');
        const dest = path.join(iconsDir, hash + extFromUrl(u));
        const ok = await downloadIcon(u, dest);
        if (ok) map[u] = '/icons/' + path.basename(dest);
        job.done++;
        if (job.done - lastSave >= 25) {
          lastSave = job.done;
          saveMap();
        }
      }
    };

    await Promise.all(Array.from({ length: CONCURRENCY }, worker));
    saveMap();
    job = { running: false, done: job.done, total: job.total, current: null };
  };

  return {
    getMap: loadMap,
    getStatus: () => job,
    sync(urls) {
      if (!job.running) startSync(urls);
    },
    clear() {
      try {
        for (const f of fs.readdirSync(iconsDir)) {
          if (f !== 'map.json') fs.unlinkSync(path.join(iconsDir, f));
        }
        fs.writeFileSync(mapFile, '{}');
      } catch {}
      job = { running: false, done: 0, total: 0, current: null };
    },
    serve(req, res) {
      const rel = decodeURIComponent((req.url || '').split('?')[0].replace(/^\/icons\//, ''));
      const file = path.join(iconsDir, path.basename(rel));
      if (!fs.existsSync(file)) {
        res.statusCode = 404;
        res.end('Not found');
        return;
      }
      fs.createReadStream(file).pipe(res);
    },
  };
}

/* ------------------------------------------------------------------ */
/* Mount on a middleware stack                                         */
/* ------------------------------------------------------------------ */

function mountBackend(stack, dataDir) {
  const playlist = createPlaylistManager(dataDir);
  const icons = createIconCache(dataDir);

  const json = (res, obj, code = 200) => {
    res.statusCode = code;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify(obj));
  };

  const readBody = (req, limit) =>
    new Promise((resolve, reject) => {
      const chunks = [];
      let size = 0;
      req.on('data', (c) => {
        size += c.length;
        if (size > limit) {
          reject(new Error('Body too large'));
          req.destroy();
        } else {
          chunks.push(c);
        }
      });
      req.on('end', () => resolve(Buffer.concat(chunks)));
      req.on('error', reject);
    });

  // Resolve the SaveTo address: explicit env override first, then the
  // Umbrel-injected dependency connection vars, then the local default.
  const getSavetoBase = () => {
    if (process.env.SAVETO_URL) return process.env.SAVETO_URL.replace(/\/+$/, '');
    const port = process.env.APP_GRZEGORZ_SAVETO_SERVER_PORT;
    const host =
      process.env.APP_GRZEGORZ_SAVETO_SERVER_HOST ||
      process.env.APP_GRZEGORZ_SAVETO_SERVER_IP ||
      process.env.APP_GRZEGORZ_SAVETO_SERVER_HOSTNAME;
    if (host && port) return `http://${host}:${port}`;
    return 'http://localhost:8787';
  };

  stack.use((req, res, next) => {
    const url = (req.url || '').split('?')[0];
    const m = req.method || 'GET';

    // --- Playlist ---
    if (url === '/playlist.m3u' && m === 'GET') return playlist.serve(req, res);
    if (url === '/api/playlist/status' && m === 'GET') return json(res, playlist.getStatus());

    if (url === '/api/playlist/upload' && m === 'POST') {
      return readBody(req, 100 * 1024 * 1024)
        .then((buf) => {
          const text = buf.toString('utf8').replace(/^\uFEFF/, '');
          playlist.saveContent(text);
          json(res, { ok: true, ...playlist.getStatus() });
        })
        .catch((e) => json(res, { error: e.message }, 400));
    }

    if (url === '/api/playlist/url' && m === 'POST') {
      return readBody(req, 1024 * 1024)
        .then((buf) => {
          let body = {};
          try {
            body = JSON.parse(buf.toString('utf8') || '{}');
          } catch {}
          return playlist
            .setUrl(body.url)
            .then(() => json(res, { ok: true, ...playlist.getStatus() }))
            .catch((e) => json(res, { error: e.message }, 400));
        })
        .catch((e) => json(res, { error: e.message }, 400));
    }

    if (url === '/api/playlist/refresh' && m === 'POST') {
      return playlist
        .refresh()
        .then(() => json(res, { ok: true, ...playlist.getStatus() }))
        .catch((e) => json(res, { error: e.message }, 400));
    }

    if (url === '/api/playlist/remove-url' && m === 'POST') {
      playlist.removeUrl();
      return json(res, { ok: true, ...playlist.getStatus() });
    }

    // --- Icons ---
    if (url === '/api/icons/map' && m === 'GET') return json(res, icons.getMap());
    if (url === '/api/icons/status' && m === 'GET') return json(res, icons.getStatus());

    if (url === '/api/icons/sync' && m === 'POST') {
      return readBody(req, 20 * 1024 * 1024)
        .then((buf) => {
          let urls = [];
          try {
            urls = JSON.parse(buf.toString('utf8') || '{}').urls || [];
          } catch {}
          urls = [...new Set(urls)].filter((u) => /^https?:/i.test(u));
          if (icons.getStatus().running) return json(res, { error: 'Sync already running' }, 400);
          icons.sync(urls);
          json(res, { started: true, total: urls.length });
        })
        .catch((e) => json(res, { error: e.message }, 400));
    }

    if (url === '/api/icons/clear' && m === 'POST') {
      icons.clear();
      return json(res, { ok: true });
    }

    if (url.startsWith('/icons/') && m === 'GET') return icons.serve(req, res);

    // --- SaveTo diagnostics ---
    if (url === '/api/saveto/status' && m === 'GET') {
      const env = {};
      for (const [k, v] of Object.entries(process.env)) {
        if (/GRZEGORZ|SAVETO|^APP_/i.test(k)) env[k] = v;
      }
      const base = getSavetoBase();
      fetch(`${base}/api/state`, { signal: AbortSignal.timeout(6000) })
        .then(async (r) => {
          let taskCount = null;
          try {
            const b = await r.json();
            taskCount = b.tasks ? b.tasks.length : null;
          } catch {}
          json(res, { resolvedUrl: base, reachable: r.ok, status: r.status, taskCount, env });
        })
        .catch((e) => json(res, { resolvedUrl: base, reachable: false, error: e.message, env }));
      return;
    }

    // --- SaveTo proxy (avoids browser CORS / cross-app networking issues) ---
    if (url === '/api/saveto/download' && m === 'POST') {
      const savetoBase = getSavetoBase();
      return readBody(req, 1024 * 1024)
        .then((buf) =>
          fetch(`${savetoBase}/api/download`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: buf,
          })
            .then(async (sr) => {
              const text = await sr.text();
              try {
                json(res, JSON.parse(text), sr.status);
              } catch {
                json(res, { error: 'Invalid response from SaveTo' }, 502);
              }
            })
            .catch((e) => json(res, { error: 'SaveTo unreachable: ' + e.message }, 502))
        )
        .catch((e) => json(res, { error: e.message }, 400));
    }

    next();
  });
}

export { mountBackend, createPlaylistManager, createIconCache };

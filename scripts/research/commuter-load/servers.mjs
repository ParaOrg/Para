// Two local servers for the commuter-load harness, both over HTTP/2 (TLS, self-signed: Chromium
// runs with --ignore-certificate-errors), as Cloudflare serves the site and the tiles:
//   site   the built dist/, with _headers' caching (assets immutable, the rest revalidated, ETag → 304),
//          gzip for text, the single-page fallback.
//   tiles  a mirror of the real tiles host (TILES_UPSTREAM): every file fetched once with curl and kept
//          on disk, its host rewritten to this server's, so runs are repeatable and use real tile bytes.
// Every response goes through one shared "phone link": a fixed wait per request (the round trip) and
// then its bytes, all responses sharing one download rate. offline: every request fails at once.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createSecureServer } from 'node:http2';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const HERE = dirname(fileURLToPath(import.meta.url));
// A self-signed certificate made once, kept out of the repo; Chromium trusts it by its key's
// SPKI hash (run.mjs), so its HTTP cache works as a phone's would.
if (!existsSync(join(HERE, 'key.pem')))
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', join(HERE, 'key.pem'), '-out', join(HERE, 'cert.pem'), '-days', '30', '-subj', '/CN=localhost', '-addext', 'subjectAltName=DNS:localhost,IP:127.0.0.1'], { stdio: 'ignore' });
const TLS = { key: readFileSync(join(HERE, 'key.pem')), cert: readFileSync(join(HERE, 'cert.pem')) };

export const TILES_UPSTREAM = 'https://tiles.para-commute.org';

// ------------------------------------------------------------------ the link
export const LINK = {
  rttMs: 0,
  bytesPerSecond: Infinity,
  offline: false,
};
const streams = new Set();
let ticking = null;
function tick() {
  if (!streams.size) {
    clearInterval(ticking);
    ticking = null;
    return;
  }
  let budget = (LINK.bytesPerSecond * 10) / 1000;
  // Round robin in small slices, so parallel responses share the rate.
  while (budget > 0 && streams.size) {
    const share = Math.max(512, Math.floor(budget / streams.size));
    for (const s of [...streams]) {
      if (budget <= 0) break;
      const n = Math.min(share, s.buf.length - s.off, budget);
      if (n > 0) {
        try {
          s.write(s.buf.subarray(s.off, s.off + n));
        } catch {
          /* stream closed by the browser */
        }
        s.off += n;
        budget -= n;
      }
      if (s.off >= s.buf.length) {
        streams.delete(s);
        s.end();
      }
    }
  }
}
function sendShaped(stream, headers, body, entry) {
  const go = () => {
    if (stream.closed || stream.destroyed) return;
    entry.firstByte = now();
    try {
      stream.respond(headers);
    } catch {
      return;
    }
    if (!body || !body.length) {
      stream.end();
      entry.end = now();
      return;
    }
    if (!Number.isFinite(LINK.bytesPerSecond)) {
      stream.end(body);
      entry.end = now();
      return;
    }
    const s = {
      buf: body,
      off: 0,
      write: (b) => stream.write(b),
      end: () => {
        stream.end();
        entry.end = now();
      },
    };
    streams.add(s);
    stream.on('close', () => streams.delete(s));
    if (!ticking) ticking = setInterval(tick, 10);
  };
  if (LINK.rttMs > 0) setTimeout(go, LINK.rttMs);
  else go();
}

// ------------------------------------------------------------------- the log
export const LOG = [];
// Epoch milliseconds, as the page's performance.timeOrigin + now(): the two clocks line up.
const now = () => performance.timeOrigin + performance.now();
export function clearLog() {
  LOG.length = 0;
}

// ------------------------------------------------------------------ the site
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.pbf': 'application/x-protobuf',
  '.txt': 'text/plain; charset=utf-8',
  '.map': 'application/json',
};
const COMPRESSIBLE = /^(text\/|application\/(json|manifest\+json|javascript|x-protobuf)|image\/svg\+xml)/;
const fileCache = new Map();
function fileAt(path) {
  let f = fileCache.get(path);
  if (!f) {
    const body = readFileSync(path);
    const type = TYPES[extname(path)] ?? 'application/octet-stream';
    f = {
      body,
      type,
      etag: `"${createHash('sha1').update(body).digest('hex').slice(0, 24)}"`,
      gz: COMPRESSIBLE.test(type) ? gzipSync(body, { level: 9 }) : null,
    };
    fileCache.set(path, f);
  }
  return f;
}

function headerRulesOf(siteDir) {
  const rules = [];
  const file = join(siteDir, '_headers');
  if (!existsSync(file)) return rules;
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    if (!line.trim() || line.trim().startsWith('#')) continue;
    if (!/^\s/.test(line)) {
      const pattern = line
        .trim()
        .replace(/[.+?^${}()|[\]\\]/g, '\\$&')
        .replace(/\*/g, '.*');
      rules.push({ test: new RegExp(`^${pattern}$`), headers: {} });
    } else if (rules.length) {
      const at = line.indexOf(':');
      if (at > 0) rules.at(-1).headers[line.slice(0, at).trim().toLowerCase()] = line.slice(at + 1).trim();
    }
  }
  return rules;
}

function serve(port, handler) {
  const server = createSecureServer({ ...TLS, allowHTTP1: true }, () => {});
  server.on('stream', (stream, headers) => {
    const entry = {
      server: port,
      path: headers[':path'],
      dest: headers['sec-fetch-dest'] ?? '',
      referer: headers.referer ?? '',
      start: now(),
      firstByte: null,
      end: null,
      status: 0,
      bytes: 0,
    };
    LOG.push(entry);
    stream.on('error', () => {});
    if (LINK.offline) {
      entry.status = -1;
      stream.close(0x8); // the request fails at once, as with no signal
      return;
    }
    try {
      handler(stream, headers, entry);
    } catch (e) {
      entry.status = 500;
      stream.respond({ ':status': 500 });
      stream.end(String(e));
    }
  });
  return new Promise((up) => server.listen(port, '127.0.0.1', () => up(server)));
}

function answer(stream, reqHeaders, entry, f, extra = {}) {
  const inm = reqHeaders['if-none-match'];
  const headers = { 'content-type': f.type, etag: f.etag, vary: 'accept-encoding', ...extra };
  if (inm && inm === f.etag) {
    entry.status = 304;
    entry.bytes = 120;
    sendShaped(stream, { ':status': 304, etag: f.etag, ...extra }, null, entry);
    return;
  }
  const gz = f.gz && /gzip/.test(reqHeaders['accept-encoding'] ?? '');
  const body = gz ? f.gz : f.body;
  if (gz) headers['content-encoding'] = 'gzip';
  headers['content-length'] = String(body.length);
  entry.status = 200;
  entry.bytes = body.length + 200;
  sendShaped(stream, { ':status': 200, ...headers }, body, entry);
}

export function startSite(siteDir, port) {
  const rules = headerRulesOf(siteDir);
  return serve(port, (stream, h, entry) => {
    const url = new URL(h[':path'], 'https://x');
    let path = decodeURIComponent(url.pathname);
    let file = join(siteDir, path);
    if (path.endsWith('/')) file = join(file, 'index.html');
    if (!existsSync(file) || !/\.[a-z0-9]+$/i.test(file)) {
      // The single-page fallback: the app's own page for an address with no file.
      const sub = path.split('/')[1];
      file = existsSync(join(siteDir, sub ?? '', 'index.html')) && sub ? join(siteDir, sub, 'index.html') : join(siteDir, 'index.html');
      path = '/index.html';
    }
    const extra = {};
    for (const r of rules) if (r.test.test(url.pathname)) Object.assign(extra, r.headers);
    if (!extra['cache-control']) extra['cache-control'] = 'public, max-age=0, must-revalidate';
    // Report-only policies would only add console noise naming this host.
    delete extra['content-security-policy-report-only'];
    answer(stream, h, entry, fileAt(file), extra);
  });
}

// ----------------------------------------------------------------- the tiles
export function startTiles(cacheDir, port, selfOrigin) {
  mkdirSync(cacheDir, { recursive: true });
  return serve(port, (stream, h, entry) => {
    const path = h[':path'];
    const key = createHash('sha1').update(path).digest('hex');
    const bodyFile = join(cacheDir, key);
    const metaFile = `${bodyFile}.json`;
    if (!existsSync(bodyFile)) {
      entry.fetchedUpstream = true;
      const meta = execFileSync(
        'curl',
        ['-s', '--compressed', '-o', bodyFile, '-w', '%{http_code} %{content_type} %{size_download}', `${TILES_UPSTREAM}${path}`],
        { encoding: 'utf8' },
      ).split(' ');
      writeFileSync(metaFile, JSON.stringify({ status: Number(meta[0]), type: meta[1], wire: Number(meta[2]) }));
    }
    const meta = JSON.parse(readFileSync(metaFile, 'utf8'));
    let body = readFileSync(bodyFile);
    // The style names the upstream host for its tiles, sprite and glyphs: this server instead.
    if (/json/.test(meta.type) || path.startsWith('/styles/'))
      body = Buffer.from(body.toString('utf8').replaceAll(TILES_UPSTREAM, selfOrigin));
    const type = meta.type || TYPES[extname(path.split('?')[0])] || 'application/octet-stream';
    const f = {
      body,
      type,
      etag: `"${key.slice(0, 24)}"`,
      gz: COMPRESSIBLE.test(type) && !/png/.test(type) ? gzipSync(body, { level: 6 }) : null,
    };
    const extra = {
      'access-control-allow-origin': '*',
      // As the real tiles host sends them (curl -I, 2026-12-04).
      'cache-control': path.startsWith('/styles/')
        ? 'public, max-age=14400, stale-while-revalidate=86400'
        : path.startsWith('/assets/')
          ? 'public, max-age=604800'
          : 'public, max-age=86400, stale-while-revalidate=604800',
    };
    if (meta.status !== 200) {
      entry.status = meta.status;
      sendShaped(stream, { ':status': meta.status, ...extra }, body, entry);
      return;
    }
    answer(stream, h, entry, f, extra);
  });
}

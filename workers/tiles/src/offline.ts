// The whole map as one file, for the native app's offline download (README.md, Offline download).
import { parseRange } from './byte-range';
import { isBuildFile } from './current';
import type { Current } from './current';
import { etagMatches, notModified, text } from './http';
import { TILES_PREFIX } from './keys';
import { isBody } from './types';
import type { R2Bucket } from './types';

export const OFFLINE_DESCRIPTION_PATH = '/offline/v1/metro-manila.json';
const OFFLINE_PREFIX = '/offline/v1/';
// no-transform: Cloudflare would compress the JSON, and turn its strong ETag into a weak one.
const DESCRIPTION_CACHE_CONTROL = 'public, max-age=300, no-transform';
const FILE_CACHE_CONTROL = 'public, max-age=31536000, immutable';

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

/** What to download and how to check it. 404 for a build whose pointer carries no SHA-256. */
export async function describeOffline({ file, builtAt, download }: Current): Promise<Response> {
  if (!download) return text(404, 'This build has no offline download.');
  const { bytes, sha256 } = download;
  const body = JSON.stringify({ schema: 1, file, bytes, sha256, built_at: builtAt });
  return new Response(body, {
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': DESCRIPTION_CACHE_CONTROL,
      ETag: `"${await sha256Hex(body)}"`,
    },
  });
}

/** The build file an `/offline/v1/` address names, or undefined when it names none. */
export function offlineFile(pathname: string): string | undefined {
  if (!pathname.startsWith(OFFLINE_PREFIX)) return undefined;
  const name = pathname.slice(OFFLINE_PREFIX.length);
  return isBuildFile(name) ? name : undefined;
}

/**
 * A build's PMTiles file, whole or from where a paused download stopped. It streams from R2 and
 * skips the edge cache: a copy there would have to fit in the Worker's 128 MB of memory first
 * (edge-cache.ts), and an R2 read costs next to nothing (README.md, Offline download).
 */
export async function serveOfflineFile(
  request: Request,
  bucket: R2Bucket,
  file: string,
): Promise<Response> {
  const key = `${TILES_PREFIX}${file}`;
  const stored = await bucket.head(key);
  if (!stored) return text(404, 'No such build.');
  const { etag, httpEtag, size } = stored;
  if (etagMatches(request.headers.get('If-None-Match'), httpEtag))
    return notModified(httpEtag, FILE_CACHE_CONTROL);

  const headers = new Headers({
    'Content-Type': 'application/vnd.pmtiles',
    'Content-Length': String(size),
    'Cache-Control': FILE_CACHE_CONTROL,
    'Accept-Ranges': 'bytes',
    ETag: httpEtag,
  });
  if (request.method === 'HEAD') return new Response(null, { headers });

  // If-Range compares strongly: another build's tag, a weak one or a date gets the whole file.
  const ifRange = request.headers.get('If-Range');
  const isSameFile = ifRange === null || ifRange.trim() === httpEtag;
  const range = isSameFile ? parseRange(request.headers.get('Range'), size) : null;
  if (range === 'unsatisfiable') {
    const refused = text(416, 'The range is past the end of the file.');
    refused.headers.set('Content-Range', `bytes */${size}`);
    return refused;
  }

  const object = await bucket.get(key, {
    onlyIf: { etagMatches: etag },
    ...(range ? { range } : {}),
  });
  if (!object) return text(404, 'No such build.');
  if (!isBody(object)) throw new Error(`${key} changed while it was being read`);
  if (!range) return new Response(object.body, { headers });
  headers.set('Content-Length', String(range.length));
  headers.set('Content-Range', `bytes ${range.offset}-${range.offset + range.length - 1}/${size}`);
  return new Response(object.body, { status: 206, headers });
}

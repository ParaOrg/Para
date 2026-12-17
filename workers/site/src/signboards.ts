/**
 * /data/signboards/*: the published signboards (ADR 0016). A board is read from the R2 bucket the
 * publish uploads it to, then from the site's own files, so a board still in dist/ keeps working
 * while the boards move out of the repo. A Preview has no binding, so it can't write to the bucket:
 * a board it lacks is read from production. Anything else here (LICENSE.md) is the site's file.
 *
 * Cloudflare applies `_headers` to the site's files only, never to a response this script makes, so
 * every answer here carries the folder's headers itself. tests/unit/site-signboards-test.mjs holds
 * them equal to public/_headers.
 */

interface StoredBoard {
  httpEtag: string;
  body: ReadableStream;
}

/** The slice of Cloudflare's R2 binding this file reads. */
export interface BoardBucket {
  get: (key: string) => Promise<StoredBoard | null>;
}

interface SiteFiles {
  fetch: (request: Request) => Promise<Response>;
}

export const SIGNBOARDS_PATH = '/data/signboards/';

/** Where a Preview reads a board it lacks. Production itself never does: it has the bucket. */
const PRODUCTION_ORIGIN = 'https://www.para-commute.org';

/** A board's name is the uuid the studio gave it; a changed board gets a new one. */
const BOARD_NAME = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.svg$/;

/** public/_headers' `/*` rule, which every file of the site gets. */
export const SITE_HEADERS: Readonly<Record<string, string>> = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'geolocation=(self), camera=(), microphone=(), payment=(), usb=()',
};

/**
 * public/_headers' `/data/signboards/*` rule. Shown as a picture a board runs nothing; opened on its
 * own it is a document on this domain, so nothing in it may run or fetch. Its name never changes
 * under the same content, so it is cached for good.
 */
export const BOARD_HEADERS: Readonly<Record<string, string>> = {
  'Content-Security-Policy':
    "default-src 'none'; style-src 'unsafe-inline'; img-src data:; sandbox",
  'Cache-Control': 'public, max-age=31536000, immutable',
};

const withFolderHeaders = (headers: Headers): Headers => {
  for (const [name, value] of Object.entries({ ...SITE_HEADERS, ...BOARD_HEADERS })) {
    headers.set(name, value);
  }
  return headers;
};

const notFound = (): Response =>
  new Response('Not found', {
    status: 404,
    headers: {
      ...SITE_HEADERS,
      'content-type': 'text/plain; charset=utf-8',
      'cache-control': 'no-store',
    },
  });

const contentType = (response: Response): string => response.headers.get('content-type') ?? '';
const isSvg = (response: Response): boolean => contentType(response).startsWith('image/svg+xml');

/** A board answered with the folder's headers; HEAD gets them without the body. */
const board = (request: Request, body: ReadableStream | null, etag: string | null): Response => {
  const headers = withFolderHeaders(new Headers({ 'content-type': 'image/svg+xml' }));
  if (etag) headers.set('etag', etag);
  return new Response(request.method === 'HEAD' ? null : body, { headers });
};

/**
 * The site's own file, or a 404 when there is none. A missing file would otherwise be the map's
 * page with a 200 (single-page-application), which the offline worker must never keep as a board.
 */
async function fromSiteFiles(
  request: Request,
  files: SiteFiles,
  isFileWanted: (response: Response) => boolean,
): Promise<Response> {
  const response = await files.fetch(request);
  const headers = withFolderHeaders(new Headers(response.headers));
  if (response.status === 304) return new Response(null, { status: 304, headers });
  if (!response.ok) {
    headers.set('cache-control', 'no-store');
    return new Response(response.body, { status: response.status, headers });
  }
  if (!isFileWanted(response)) return notFound();
  return new Response(response.body, { status: response.status, headers });
}

/** The board from R2, or null when the bucket hasn't got it or can't be read. */
async function fromBucket(
  request: Request,
  bucket: BoardBucket,
  key: string,
): Promise<Response | null> {
  let stored: StoredBoard | null;
  try {
    stored = await bucket.get(key);
  } catch (error) {
    // R2 down is not the commuter's problem: the board is looked for in the site's files instead.
    console.error(`signboards/${key}: R2 read failed`, error);
    return null;
  }
  if (stored === null) return null;
  const etag = stored.httpEtag;
  const sent = request.headers.get('if-none-match') ?? '';
  if (sent.split(',').some((tag) => tag.trim() === etag)) {
    return new Response(null, { status: 304, headers: withFolderHeaders(new Headers()) });
  }
  return board(request, stored.body, etag);
}

/** The same board from production, for a Preview: only a 200 SVG is passed on. No cookie is sent. */
async function fromProduction(request: Request, name: string): Promise<Response> {
  const response = await fetch(`${PRODUCTION_ORIGIN}${SIGNBOARDS_PATH}${name}`, { method: 'GET' });
  if (response.status !== 200 || !isSvg(response)) return notFound();
  return board(request, response.body, response.headers.get('etag'));
}

/** Answers a request under /data/signboards/. `bucket` is absent where nothing binds it. */
export async function handleSignboard(
  request: Request,
  files: SiteFiles,
  bucket: BoardBucket | undefined,
): Promise<Response> {
  const url = new URL(request.url);
  const name = url.pathname.slice(SIGNBOARDS_PATH.length);
  const isRead = request.method === 'GET' || request.method === 'HEAD';
  if (!BOARD_NAME.test(name)) {
    return fromSiteFiles(
      request,
      files,
      (response) => !contentType(response).startsWith('text/html'),
    );
  }
  const stored = isRead && bucket ? await fromBucket(request, bucket, name) : null;
  if (stored) return stored;
  const local = await fromSiteFiles(request, files, isSvg);
  const canAskProduction = isRead && !bucket && url.origin !== PRODUCTION_ORIGIN;
  return local.status === 404 && canAskProduction ? fromProduction(request, name) : local;
}

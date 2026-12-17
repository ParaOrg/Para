/**
 * /data/signboards/*: the published signboards (ADR 0010). A board is read from the R2 bucket the
 * publish uploads it to, and from the site's own files when the bucket hasn't got it, so a board
 * still in dist/ keeps working while the boards move out of the repo. Anything else in the folder
 * (its LICENSE.md) is the site's file.
 *
 * Cloudflare applies `_headers` to the site's files only, never to a response this script makes, so
 * every answer here carries the folder's headers itself. tests/unit/site-signboards-test.mjs holds
 * them equal to public/_headers.
 */

/** A stored board: with no body when the browser's copy is still current (If-None-Match). */
interface StoredBoard {
  httpEtag: string;
  body?: ReadableStream;
}

/** The slice of Cloudflare's R2 binding this file reads. */
export interface BoardBucket {
  get: (key: string, options: { onlyIf: Headers }) => Promise<StoredBoard | null>;
}

interface SiteFiles {
  fetch: (request: Request) => Promise<Response>;
}

export const SIGNBOARDS_PATH = '/data/signboards/';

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
  if (!response.ok) return response;
  if (!isFileWanted(response)) return notFound();
  return new Response(response.body, { status: response.status, headers });
}

async function fromBucket(
  request: Request,
  bucket: BoardBucket,
  key: string,
): Promise<Response | null> {
  const board = await bucket.get(key, { onlyIf: request.headers });
  if (board === null) return null;
  const headers = withFolderHeaders(new Headers({ 'content-type': 'image/svg+xml' }));
  headers.set('etag', board.httpEtag);
  if (board.body === undefined) return new Response(null, { status: 304, headers });
  return new Response(request.method === 'HEAD' ? null : board.body, { headers });
}

/** Answers a request under /data/signboards/. `bucket` is absent where nothing binds it. */
export async function handleSignboard(
  request: Request,
  files: SiteFiles,
  bucket: BoardBucket | undefined,
): Promise<Response> {
  const name = new URL(request.url).pathname.slice(SIGNBOARDS_PATH.length);
  const isRead = request.method === 'GET' || request.method === 'HEAD';
  if (!BOARD_NAME.test(name)) {
    return fromSiteFiles(
      request,
      files,
      (response) => !contentType(response).startsWith('text/html'),
    );
  }
  const stored = isRead && bucket ? await fromBucket(request, bucket, name) : null;
  return (
    stored ??
    fromSiteFiles(request, files, (response) => contentType(response).startsWith('image/svg+xml'))
  );
}

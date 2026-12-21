/**
 * The production site shows "Coming soon" in place of the map, so the map is not on show yet:
 * para.ph, www.para.ph, the Worker's own workers.dev address, and any other name that reaches the
 * Worker. The old address, www.para-commute.org, sends its pages to para.ph before they get here
 * (old-address.ts); only its files, /sw.js among them, still come through. Only the hosts that are
 * meant to show the map keep it: every branch's Preview and version preview
 * (<name>-para.para-ph-info.workers.dev), the staging site among them, and a local server. The list
 * is of the map's hosts, not production's, so a name no one thought of (para.ph. with its trailing
 * dot) shows Coming soon. The contributor page (/contribute/) works as before on every host; the
 * editor (/studio/, its page and its files) is served only where a Cloudflare Access login guards
 * it (below), and on every Preview.
 *
 * The map's installed copy (its offline worker, /sw.js) is retired there too: see
 * retiring-worker.ts.
 *
 * The switch is the request's host, read here at the edge, not a build flag: production and every
 * Preview are built and deployed from the same dist/, so what CI checks is what serves.
 */

import { retiringWorkerResponse } from './retiring-worker';

/** The public map's offline worker, as the page registers it (src/features/published-map/pwa.ts). */
const MAP_WORKER_PATH = '/sw.js';

/**
 * Files that describe the map, hidden where Coming soon shows: the release notes
 * (public/whats-new.json), which only the map's page reads (src/features/published-map). A Preview
 * keeps them.
 */
const HIDDEN_FILES = ['/whats-new.json'];

/** The answer to a hidden file: not found, and never stored, so it comes back with the map. */
const hiddenFileResponse = (): Response =>
  new Response('Not found', {
    status: 404,
    headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' },
  });

/** Where the Coming soon page itself is built, from public/coming-soon/index.html. */
export const COMING_SOON_PATH = '/coming-soon/';

/**
 * The pages that keep working on the production site, by their exact address: the editor, the
 * contributor page, and Coming soon. Both apps move between their views by the query alone, so any
 * other page under their folders is the map's page, answered for an address with no file.
 */
const STUDIO_PAGE = '/studio/';
const KEPT_PAGES = [STUDIO_PAGE, '/contribute/', COMING_SOON_PATH];

/**
 * The Coming soon hosts that serve the editor: Cloudflare Access asks for a login on /studio on
 * each of them. On every other Coming soon host (para.para-ph-info.workers.dev, www.para.ph, a
 * trailing-dot name) the Worker shows Coming soon itself, so the editor stays shut there even if
 * Access's switch for that address is off or changed. A host joins this list only once Access
 * guards its /studio. The bare para-commute.org never reaches the Worker: a zone rule redirects it.
 */
const STUDIO_HOSTS: readonly string[] = ['www.para-commute.org', 'para.ph'];

/** Whether a page is served as built on a Coming soon host, the editor on its own hosts only. */
const isKeptPage = (pathname: string, hostname: string): boolean =>
  KEPT_PAGES.includes(pathname) && (pathname !== STUDIO_PAGE || STUDIO_HOSTS.includes(hostname));

/** A Preview's or a version preview's address: `<name>-para`, never the Worker's own `para.`. */
const PREVIEW_HOST = /^[a-z0-9-]+-para\.para-ph-info\.workers\.dev$/;
const LOCAL_HOSTS = ['localhost', '127.0.0.1'];

/** Whether `hostname` shows Coming soon: every host but a Preview's and a local server's. */
export function isComingSoonHost(hostname: string): boolean {
  const name = hostname.toLowerCase().replace(/\.$/, '');
  return !PREVIEW_HOST.test(name) && !LOCAL_HOSTS.includes(name);
}

/**
 * Whether a page answered at `pathname` on `hostname` is swapped for Coming soon: any page (an HTML
 * answer) but the ones kept. So the map at /, and every other address the map's page answers for,
 * show Coming soon. Files (scripts, styles, fonts, pictures, the published map's data) are served
 * as they are.
 */
export function showsComingSoon(
  pathname: string,
  contentType: string | null,
  hostname: string,
): boolean {
  if (!contentType?.startsWith('text/html')) return false;
  return !isKeptPage(pathname, hostname);
}

/** The slice of the static-assets binding this needs. */
interface Assets {
  fetch: (request: Request) => Promise<Response>;
}

/** A page read from the files at `url` with the visitor's headers: a GET, or a HEAD for a HEAD. */
const pageRequest = (url: URL | string, request: Request, headers = request.headers): Request =>
  new Request(url, { method: request.method === 'HEAD' ? 'HEAD' : 'GET', headers });

/**
 * Whether an address names a file, by its extension: a script, a picture, the published map's
 * JSON. A 304 for one is passed on as it is. An address with no extension, or an .html one, may be
 * the map's page a browser kept, and is asked again.
 */
const isFileAddress = (pathname: string): boolean => /\.(?!html?$)[a-z0-9]+$/i.test(pathname);

/**
 * Whether a file under /studio/ is shut: the editor's own code is built there (studio/assets/,
 * scripts/node/vite-plugins/studio-files.ts), so a host that shuts the editor's page shuts its
 * files too, and only a host whose Access login guards /studio serves them.
 */
const isShutStudioFile = (pathname: string, hostname: string): boolean =>
  pathname.startsWith(STUDIO_PAGE) && isFileAddress(pathname) && !STUDIO_HOSTS.includes(hostname);

/** The request without its validators, so the files answer with the file and its type, not 304. */
function unconditional(request: Request): Request {
  const headers = new Headers(request.headers);
  headers.delete('if-none-match');
  headers.delete('if-modified-since');
  return pageRequest(request.url, request, headers);
}

/**
 * Any page address: the built file as usual. On the production site, /sw.js is the retiring
 * worker, the files that describe the map are not found, and so are the editor's where its page is
 * shut, and a page that is not kept is answered with Coming soon in its place, at the same address
 * (200, not a redirect), so a link to / still lands on it.
 */
export async function servePage(request: Request, assets: Assets): Promise<Response> {
  const url = new URL(request.url);
  if (!isComingSoonHost(url.hostname)) return assets.fetch(request);
  if (url.pathname === MAP_WORKER_PATH) return retiringWorkerResponse();
  if (HIDDEN_FILES.includes(url.pathname) || isShutStudioFile(url.pathname, url.hostname)) {
    return hiddenFileResponse();
  }
  let response = await assets.fetch(request);
  // A browser that kept the map's page asks with its validator: a 304 would show it that copy. A
  // file's 304, or any 200 that is not a page, is answered with this one fetch.
  if (
    response.status === 304 &&
    !isKeptPage(url.pathname, url.hostname) &&
    !isFileAddress(url.pathname)
  ) {
    response = await assets.fetch(unconditional(request));
  }
  const contentType = response.headers.get('content-type');
  if (!response.ok || !showsComingSoon(url.pathname, contentType, url.hostname)) return response;
  await response.body?.cancel();
  const comingSoon = await assets.fetch(pageRequest(new URL(COMING_SOON_PATH, url), request));
  const headers = new Headers(comingSoon.headers);
  headers.set('x-robots-tag', 'noindex');
  return new Response(comingSoon.body, { status: comingSoon.status, headers });
}

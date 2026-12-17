/**
 * The production site shows "Coming soon" in place of the map, so the map is not on show yet.
 * Only the production site does: www.para-commute.org, the bare domain, and the Worker's own
 * workers.dev address, para.<account>.workers.dev. Every branch's Preview
 * (<branch>-para.<account>.workers.dev), the staging site among them, keeps the map, so it can
 * still be built and checked there. The editor (/studio/) and the contributor page (/contribute/)
 * work as before on every host.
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

/** Where the Coming soon page itself is built, from public/coming-soon/index.html. */
export const COMING_SOON_PATH = '/coming-soon/';

/**
 * The pages that keep working on the production site, by their exact address: the editor, the
 * contributor page, and Coming soon. Both apps move between their views by the query alone, so any
 * other page under their folders is the map's page, answered for an address with no file.
 */
const KEPT_PAGES = ['/studio/', '/contribute/', COMING_SOON_PATH];

/** The production site's hosts: the custom domain, bare and www, and the Worker's workers.dev name. */
export function isComingSoonHost(hostname: string): boolean {
  return (
    hostname === 'www.para-commute.org' ||
    hostname === 'para-commute.org' ||
    /^para\.[a-z0-9-]+\.workers\.dev$/.test(hostname)
  );
}

/**
 * Whether a page answered at `pathname` is swapped for Coming soon: any page (an HTML answer) but
 * the ones kept. So the map at /, and every other address the map's page answers for, show Coming
 * soon. Files (scripts, styles, fonts, pictures, the published map's data) are served as they are.
 */
export function showsComingSoon(pathname: string, contentType: string | null): boolean {
  if (!contentType?.startsWith('text/html')) return false;
  return !KEPT_PAGES.includes(pathname);
}

/** The slice of the static-assets binding this needs. */
interface Assets {
  fetch: (request: Request) => Promise<Response>;
}

/** A page read from the files at `url` with the visitor's headers: a GET, or a HEAD for a HEAD. */
const pageRequest = (url: URL | string, request: Request, headers = request.headers): Request =>
  new Request(url, { method: request.method === 'HEAD' ? 'HEAD' : 'GET', headers });

/** The request without its validators, so the files answer with the file and its type, not 304. */
function unconditional(request: Request): Request {
  const headers = new Headers(request.headers);
  headers.delete('if-none-match');
  headers.delete('if-modified-since');
  return pageRequest(request.url, request, headers);
}

/**
 * Any page address: the built file as usual. On the production site, /sw.js is the retiring
 * worker, and a page that is not kept is answered with Coming soon in its place, at the same
 * address (200, not a redirect), so a link to / still lands on it.
 */
export async function servePage(request: Request, assets: Assets): Promise<Response> {
  const url = new URL(request.url);
  if (!isComingSoonHost(url.hostname)) return assets.fetch(request);
  if (url.pathname === MAP_WORKER_PATH) return retiringWorkerResponse();
  let response = await assets.fetch(request);
  // A browser that kept the map's page asks with its validator: a 304 would show it that copy.
  if (response.status === 304 && !KEPT_PAGES.includes(url.pathname)) {
    response = await assets.fetch(unconditional(request));
  }
  if (!response.ok || !showsComingSoon(url.pathname, response.headers.get('content-type'))) {
    return response;
  }
  await response.body?.cancel();
  const comingSoon = await assets.fetch(pageRequest(new URL(COMING_SOON_PATH, url), request));
  const headers = new Headers(comingSoon.headers);
  headers.set('x-robots-tag', 'noindex');
  return new Response(comingSoon.body, { status: comingSoon.status, headers });
}

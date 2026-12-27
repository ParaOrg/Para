/**
 * The old address, www.para-commute.org (and the bare domain, should it reach the Worker): Para is
 * at para.ph now. Its pages answer a 302 to para.ph with the same path and query. Its files keep
 * being served as before: Android apps already installed read the published map from
 * www.para-commute.org/data/, and a page still open there asks for its own scripts. /sw.js stays the
 * map's retiring worker (coming-soon.ts), and /contribute/sw.js becomes the contributor page's
 * (retiring-contribute-worker.ts), so an offline copy kept here is removed, not stranded.
 *
 * A page is told from a file by its address, not by the request's headers: a file's address ends in
 * an extension (`.js`, `.json`, `.png`), a page's does not, or ends in `.html`. The Sec-Fetch-Mode
 * and Accept headers that mark a navigation are missing from older browsers, curl and the watch, so
 * they would serve the old page to some and redirect it for others; an address says the same to
 * every client. Every script, style and picture the built pages ask for has an extension, so none is
 * ever sent to another host, where the browser would refuse it. /data/ and /api/ are never pages,
 * whatever their names.
 *
 * A 302, not a 301, and never stored: a browser keeps a 301 for good, so taking this file out puts
 * the old address back at once.
 */

import { retiringContributeWorkerResponse } from './retiring-contribute-worker';

const OLD_HOSTS: readonly string[] = ['www.para-commute.org', 'para-commute.org'];

/** Where the pages are now. */
const NEW_ORIGIN = 'https://para.ph';

/** The contributor page's offline worker, as the page registers it (register-worker.ts). */
const CONTRIBUTE_WORKER_PATH = '/contribute/sw.js';

/** Folders whose addresses are never pages: the published map's data, and the Worker's API. */
const FILE_FOLDERS = ['/data/', '/api/'] as const;

/** Whether `hostname` is the old address, in any case and with or without a trailing dot. */
export function isOldHost(hostname: string): boolean {
  return OLD_HOSTS.includes(hostname.toLowerCase().replace(/\.$/, ''));
}

/** Whether an address is a page: no extension, or `.html`, and outside /data/ and /api/. */
export function isPageAddress(pathname: string): boolean {
  if (FILE_FOLDERS.some((folder) => pathname.startsWith(folder))) return false;
  return !/\.(?!html?$)[a-z0-9]+$/i.test(pathname);
}

/**
 * The same path and query on para.ph. The path is set on its own, never read as a URL, so an
 * address like `//elsewhere.example/` can't name another host.
 */
function movedPage(url: URL, isRetiredPage: boolean): Response {
  const target = new URL(NEW_ORIGIN);
  if (!isRetiredPage) {
    target.pathname = url.pathname;
    target.search = url.search;
  }
  return new Response(null, {
    status: 302,
    headers: { location: target.toString(), 'cache-control': 'no-store' },
  });
}

/**
 * The old address's own answer to `request`, or null to serve it as any other host would. Only a
 * GET or HEAD is redirected: a 302 would turn any other method into a GET. A page that is gone
 * (`isRetiredPage`, the download page at /app) goes straight to para.ph's map, in one hop.
 */
export function oldAddressResponse(request: Request, isRetiredPage = false): Response | null {
  const url = new URL(request.url);
  if (!isOldHost(url.hostname)) return null;
  if (url.pathname === CONTRIBUTE_WORKER_PATH) return retiringContributeWorkerResponse();
  const isReadOnly = request.method === 'GET' || request.method === 'HEAD';
  if (isReadOnly && (isRetiredPage || isPageAddress(url.pathname))) {
    return movedPage(url, isRetiredPage);
  }
  return null;
}

/**
 * The contributor page (/contribute/) is off on the production site until recording returns as the
 * commuter app's Record tab, with its account (docs/adr/0019). Its code is kept and still built, so
 * every Preview, staging's among them, and a local server serve it as before (hosts.ts), and its
 * browser suites keep running on it.
 *
 * On every other host, para.ph and the Worker's own workers.dev address among them:
 *   - /contribute/sw.js is the contributor page's retiring worker (retiring-contribute-worker.ts),
 *     so a phone that kept the page removes its offline copy once no recording is open;
 *   - every other address under /contribute is a 302 to the map, its query dropped. A 302, not a
 *     301: a browser keeps a 301 for good, and the address will hold Record again.
 * The old address sends its pages to para.ph first (old-address.ts), so an old link ends on the map
 * a hop later.
 */

import { isPreviewHost } from './hosts';
import { retiringContributeWorkerResponse } from './retiring-contribute-worker';

const CONTRIBUTE_FOLDER = '/contribute';

/** The contributor page's offline worker, as the page registers it (register-worker.ts). */
const CONTRIBUTE_WORKER_PATH = '/contribute/sw.js';

/** Whether an address is the contributor page's folder or under it; `/contributors` is not. */
const isContributeAddress = (pathname: string): boolean =>
  pathname === CONTRIBUTE_FOLDER || pathname.startsWith(`${CONTRIBUTE_FOLDER}/`);

/** Whether the contributor page is off at `hostname`: all but a Preview and a local server. */
export function isContributorPageOff(hostname: string): boolean {
  return !isPreviewHost(hostname);
}

/** The answer to an address under /contribute where the page is off, or null to serve as built. */
export function contributorPageOffResponse(url: URL): Response | null {
  if (!isContributeAddress(url.pathname) || !isContributorPageOff(url.hostname)) return null;
  if (url.pathname === CONTRIBUTE_WORKER_PATH) return retiringContributeWorkerResponse();
  return new Response(null, {
    status: 302,
    headers: { location: new URL('/', url).toString(), 'cache-control': 'no-store' },
  });
}

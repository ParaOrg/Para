/**
 * The contributor page's offline worker, retired where the page's address now redirects: on the old
 * address (www.para-commute.org), whose pages go to para.ph (old-address.ts), and on the production
 * site, where the page is off (contributor-page-off.ts). A browser that kept the page opens it from
 * that worker's own store, so the redirect alone never reaches it. The browser re-checks
 * /contribute/sw.js on its own, and this is what it finds there.
 *
 * Unlike the map's retiring worker (retiring-worker.ts), it never takes over by itself: a recording
 * may be open, and the page's files must not change under it. It waits, as any update of the
 * contributor page does, for the page's SKIP_WAITING, which the page sends only when no recording is
 * open (src/app/contribute/register-worker.ts), or for every window to close. Once active it deletes
 * the page's stores, claims its windows and removes itself. It answers no requests (no fetch
 * handler), so everything goes to the network. The page reloads on the takeover when no recording
 * is open, reaches the network, and is redirected.
 *
 * The guard holds only while the tab stays open. If the phone discards the tab or the browser is
 * killed mid-recording, nothing sends SKIP_WAITING: the worker activates once no tab is left, and
 * the reopened page is redirected, so that ride stays in that address's IndexedDB, unsent. The
 * owner accepted that loss for browser rides at the old address (decision D4,
 * .scratch/para-ph-domain/README.md); on para.ph it is docs/adr/0019's. So it clears Cache Storage
 * alone, never IndexedDB, where the rides wait: they are still there should they ever need
 * rescuing.
 */

/**
 * What the contributor page's stores are named with (src/app/contribute/contribute-sw.ts,
 * CACHE_PREFIX and OLD_NAME_PREFIX). tests/unit/site-retiring-contribute-worker-test.mjs checks
 * them against that file.
 */
export const CONTRIBUTE_CACHE_PREFIXES = ['para-contribute-', 'parapo-contribute-'] as const;

/** The worker's script, served as /contribute/sw.js where the page's address redirects. */
export const RETIRING_CONTRIBUTE_WORKER = `// Para's contributor page is off here: this worker removes the offline copy kept here.
const CACHE_PREFIXES = ${JSON.stringify(CONTRIBUTE_CACHE_PREFIXES)};

const isContributeCache = (name) => CACHE_PREFIXES.some((prefix) => name.startsWith(prefix));

const isSkipWaiting = (data) =>
  typeof data === 'object' && data !== null && data.type === 'SKIP_WAITING';

self.addEventListener('message', (event) => {
  if (isSkipWaiting(event.data)) event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(names.filter(isContributeCache).map((name) => caches.delete(name)));
      await self.clients.claim();
      await self.registration.unregister();
    })(),
  );
});
`;

/** The answer to /contribute/sw.js where the page is retired: never stored, so every check sees it. */
export function retiringContributeWorkerResponse(): Response {
  return new Response(RETIRING_CONTRIBUTE_WORKER, {
    headers: {
      'content-type': 'text/javascript; charset=utf-8',
      'cache-control': 'no-cache, no-store, must-revalidate',
      'x-content-type-options': 'nosniff',
    },
  });
}

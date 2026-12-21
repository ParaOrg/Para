// A phone that installed the public map and kept the contributor page at the old address
// (www.para-commute.org), once the site has moved to para.ph, checked against the production build
// in `vite preview`. Run `npm run build` first.
//
//   node tests/e2e/retire-pwa-test.mjs
//
// Starts its own preview server on :4173 (or uses PARA_BASE) and the site in front of it on
// :4175. http://localhost:4175 plays the old address; http://127.0.0.1:4175, another origin, plays
// para.ph, and the old address's redirects to https://para.ph are pointed there. First the build is
// served as a Preview serves it: the map's worker installs and fills its stores, the contributor
// page's worker installs beside it, and the editor is open in a tab. Then every request is answered
// by the site Worker's own code (workers/site/src/index.ts), with the build as its files, and the
// map's tab checks for an update as an installed app does. Then:
//   - the map's worker is gone from the old address, and so are its stores, the precache among them
//   - the map's tab was reloaded, redirected, and shows para.ph's Coming soon
//   - the contributor page's worker and its store are still there, and the editor's tab was not
//     reloaded
// Then the contributor page checks for an update, with no recording open:
//   - the old address answered with the contributor page's retiring worker
//   - the tab was reloaded and redirected to para.ph, and on to its map, the contributor page being
//     off there (workers/site/src/contributor-page-off.ts)
//   - the old address has no contributor worker or store left
//   - no page errors
//
// Each check prints PASS/FAIL and the script exits non-zero on any failure.
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { until } from './lib/harness.mjs';
import { keepBasemapUnreachable } from './lib/stand-ins.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const require = createRequire(join(root, 'package.json'));
const { chromium } = require('playwright');

// The site Worker is TypeScript that imports without extensions, as the app does.
await import('../../scripts/node/ts-resolve.mjs');
const { default: siteWorker } = await import('../../workers/site/src/index.ts');
const { MAP_CACHES } = await import('../../workers/site/src/retiring-worker.ts');

const OLD_ADDRESS = 'https://www.para-commute.org';
const NEW_ADDRESS = 'https://para.ph';
const SITE_PORT = 4175;
const oldBase = `http://localhost:${SITE_PORT}`;
const newBase = `http://127.0.0.1:${SITE_PORT}`;

let failed = 0;
const check = (name, ok, detail = '') => {
  if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`);
};

if (!existsSync(join(root, 'dist', 'sw.js'))) {
  console.log('FAIL  dist/sw.js missing — run npm run build first');
  process.exit(1);
}

let server = null;
let base = process.env.PARA_BASE;
if (!base) {
  const { preview } = await import('vite');
  server = await preview({ preview: { port: 4173, strictPort: true }, logLevel: 'silent' });
  base = server.resolvedUrls.local[0].replace(/\/$/, '');
}
console.log(`preview at ${base}`);

// The site the browser visits: a server of its own in front of the preview. It passes each
// request to the preview as a Preview's host does, until `isProduction` is set; from then on it
// answers as the production site does, through the site Worker's code, as the old address or as
// para.ph by the host asked. The browser's update check for a worker is its own request, which
// only a real server sees.
let isProduction = false;
const files = {
  fetch: async (asked) => {
    const { pathname, search } = new URL(asked.url);
    return fetch(`${base}${pathname}${search}`, { redirect: 'manual' });
  },
};
/** Each time the old address answered a worker's script, by path: what a failed swap reports. */
const workerAnswers = { '/sw.js': 0, '/contribute/sw.js': 0 };
const site = createServer(async (incoming, outgoing) => {
  const path = incoming.url ?? '/';
  const isNewAddress = (incoming.headers.host ?? '').startsWith('127.0.0.1');
  const origin = isNewAddress ? NEW_ADDRESS : OLD_ADDRESS;
  const { pathname } = new URL(path, origin);
  if (isProduction && !isNewAddress && pathname in workerAnswers) workerAnswers[pathname]++;
  const asked = new Request(`${origin}${path}`, { method: incoming.method });
  const response = isProduction
    ? await siteWorker.fetch(asked, { ASSETS: files }, { waitUntil: () => {} })
    : await files.fetch(asked);
  const headers = Object.fromEntries(response.headers);
  // fetch has already decoded the body.
  delete headers['content-encoding'];
  delete headers['content-length'];
  // By origin, not by prefix: `https://para.ph.example` is not the new address.
  const movedTo = headers.location ? new URL(headers.location, origin) : undefined;
  if (movedTo?.origin === NEW_ADDRESS) {
    headers.location = newBase + movedTo.pathname + movedTo.search + movedTo.hash;
  }
  outgoing.writeHead(response.status, headers);
  outgoing.end(Buffer.from(await response.arrayBuffer()));
});
await new Promise((done) => site.listen(SITE_PORT, '127.0.0.1', done));

// Nothing but the site is reachable: every other host is not found, for the pages and the
// workers alike, so the basemap's requests fail at once rather than stay in flight, which would
// hold a new worker's activation back. A request route would not do: Playwright's interception
// of a page a worker controls can leave a request of the old worker open, and the new one
// waiting behind it.
// The basemap unanswered rather than stood in by a route, as in handover-test: the old worker's
// tile requests answered through Playwright's routing hold its update checks back.
keepBasemapUnreachable();
const browser = await chromium.launch({
  // 127.0.0.1 is para.ph's stand-in: the rules would map it away like any other name.
  args: ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1'],
});
const context = await browser.newContext({ viewport: { width: 393, height: 852 } });
const errors = [];

context.on('page', (page) => page.on('pageerror', (error) => errors.push(error.message)));

/**
 * What a page can see of its own origin's workers and stores, and each registration's workers,
 * for a failed swap to report. Read mid-navigation, a page has nothing to say yet.
 */
const state = (page) =>
  page
    .evaluate(async () => {
      const registrations = await navigator.serviceWorker.getRegistrations();
      return {
        scopes: registrations.map((r) => new URL(r.scope).pathname),
        settled: registrations
          .filter((r) => !r.installing && !r.waiting && r.active?.state === 'activated')
          .map((r) => new URL(r.scope).pathname),
        workers: registrations.map(
          (r) =>
            `${new URL(r.scope).pathname} ` +
            ['installing', 'waiting', 'active']
              .map((slot) => `${slot}:${r[slot]?.state ?? '-'}`)
              .join(','),
        ),
        caches: await caches.keys(),
        title: document.title,
        origin: location.origin,
        path: location.pathname,
        marked: window.__retirePwaMark === true,
      };
    })
    .catch(() => ({
      scopes: ['?'],
      settled: [],
      workers: [],
      caches: ['?'],
      title: '?',
      origin: '?',
      path: '?',
      marked: true,
    }));

try {
  // 1. As a Preview serves it: the map installs, then the contributor page, and the editor opens.
  const map = await context.newPage();
  await map.goto(`${oldBase}/`);
  await map.evaluate(() => navigator.serviceWorker.ready);
  await until(
    () => state(map),
    (s) => s.caches.some((n) => n.startsWith('workbox-precache')),
    20_000,
  );
  await map.reload();
  await until(
    () => state(map),
    (s) => s.caches.includes('map-file'),
    20_000,
  );

  const contribute = await context.newPage();
  await contribute.goto(`${oldBase}/contribute/`);
  await until(
    () => state(contribute),
    (s) =>
      s.settled.includes('/contribute/') && s.caches.some((n) => n.startsWith('para-contribute-')),
    30_000,
  );

  // The editor's tab stays on the old address throughout, so it reads that origin's state.
  const studio = await context.newPage();
  await studio.goto(`${oldBase}/studio/`);
  await studio.evaluate(() => (window.__retirePwaMark = true));
  await map.evaluate(() => (window.__retirePwaMark = true));

  const before = await state(map);
  check(
    'before: the map worker and the contributor page worker are installed and active, none pending',
    before.settled.includes('/') && before.settled.includes('/contribute/'),
    before.workers.join(' | '),
  );
  check(
    "before: the map's stores are filled",
    before.caches.some((n) => n.startsWith('workbox-precache')) &&
      before.caches.includes('map-file'),
    before.caches.join(' '),
  );
  check('before: the map tab is the map', before.title === 'Para', before.title);

  // 2. The move: the installed app checks for an update, as it does on a navigation, hourly, and
  //    at least daily. A request still in flight through the map's worker holds the next worker's
  //    activation back: the check comes once the page is quiet, as on a phone some time after
  //    opening it.
  await map.waitForLoadState('networkidle', { timeout: 30_000 }).catch(() => {});
  isProduction = true;
  await map.evaluate(async () => (await navigator.serviceWorker.getRegistration('/'))?.update());
  const seen = await until(
    () => state(map),
    (s) => s.origin === newBase && s.title === 'Para is coming soon',
    40_000,
  );
  check(
    'after: the old address answered the update check with the retiring worker',
    workerAnswers['/sw.js'] > 0,
    `${workerAnswers['/sw.js']} answer(s)`,
  );
  check(
    "after: the map's tab was reloaded onto para.ph's Coming soon",
    seen.origin === newBase && seen.title === 'Para is coming soon' && !seen.marked,
    `${map.url()} ${seen.title}; reloaded ${!seen.marked}`,
  );
  const old = await state(studio);
  check("after: the map's worker is gone", !old.scopes.includes('/'), old.workers.join(' | '));
  check(
    "after: the map's stores are gone, the precache among them",
    !old.caches.some((n) => n.startsWith('workbox-') || MAP_CACHES.includes(n)),
    old.caches.join(' '),
  );
  check(
    "after: the contributor page's worker and its store are still there",
    old.scopes.includes('/contribute/') && old.caches.some((n) => n.startsWith('para-contribute-')),
    `${old.scopes.join(' ')} | ${old.caches.join(' ')}`,
  );
  check("after: the editor's tab was not reloaded", old.marked, old.title);

  // 3. The contributor page checks for an update with no recording open: the page sends the
  //    waiting worker SKIP_WAITING, reloads on the takeover, and the reload is redirected to
  //    para.ph, where the contributor page is off and redirects on to the map.
  await contribute.evaluate(async () =>
    (await navigator.serviceWorker.getRegistration('/contribute/'))?.update(),
  );
  const moved = await until(
    () => state(contribute),
    (s) => s.origin === newBase && s.path === '/',
    40_000,
  );
  check(
    'contributor: the old address answered the update check with its retiring worker',
    workerAnswers['/contribute/sw.js'] > 0,
    `${workerAnswers['/contribute/sw.js']} answer(s)`,
  );
  check(
    "contributor: the tab was reloaded onto para.ph's map, the contributor page being off there",
    moved.origin === newBase && moved.path === '/',
    contribute.url(),
  );
  const cleared = await until(
    () => state(studio),
    (s) =>
      !s.scopes.includes('/contribute/') && !s.caches.some((n) => n.startsWith('para-contribute-')),
    10_000,
  );
  check(
    'contributor: the old address has no contributor worker or store left',
    !cleared.scopes.includes('/contribute/') &&
      !cleared.caches.some((n) => n.startsWith('para-contribute-')),
    `${cleared.workers.join(' | ')} | ${cleared.caches.join(' ')}`,
  );
} catch (error) {
  check('the suite ran to the end', false, error instanceof Error ? error.message : String(error));
} finally {
  check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  await browser.close();
  site.close();
  await server?.close();
}

console.log(failed === 0 ? 'all passed' : `${failed} failed`);
process.exit(failed === 0 ? 0 : 1);

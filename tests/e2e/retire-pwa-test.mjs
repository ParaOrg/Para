// A phone whose installed map was retired while the production site showed Coming soon gets the
// map's real offline worker back once the production site serves the map, checked against the
// production build in `vite preview`. Run `npm run build` first.
//
//   node tests/e2e/retire-pwa-test.mjs
//
// Starts its own preview server on :4173 (or uses PARA_BASE) and the site in front of it on
// :4175, which answers in three ways in turn:
//   1. as a Preview does: the build as it is. The map's worker installs and fills its stores.
//   2. as the production site did while it showed Coming soon: /sw.js is the retiring worker it
//      served (fixtures/retiring-worker.js) and a page is a Coming soon stand-in. The installed
//      map checks for an update, and the retiring worker removes it.
//   3. as the production site does now: every request through the site Worker's own code
//      (workers/site/src/index.ts), with the build as its files.
// Two phones go through it:
//   - one with only the map open: opened again, the map shows and registers its real worker,
//     which takes the page, fills its stores again, and shows the map with no network
//   - one with the editor open in a second tab while the map was retired, which keeps the retired
//     registration alive in the browser: the map still shows from the network, and its real worker
//     comes back by the page's own update check as the update card, whose Update one tap puts in place
//   - no page errors, and never a blank page
// It takes about three minutes: a retired phone opening the map is a first visit, which waits up
// to a minute for the map's opening before it registers its worker.
//
// Each check prints PASS/FAIL and the script exits non-zero on any failure.
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { existsSync, readFileSync } from 'node:fs';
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

const PRODUCTION = 'https://www.para-commute.org';
const SITE_PORT = 4175;
const RETIRING_WORKER = readFileSync(join(root, 'tests/e2e/fixtures/retiring-worker.js'), 'utf8');
const COMING_SOON = '<!doctype html><title>Para is coming soon</title><p>Coming soon</p>';
const COMING_SOON_TITLE = 'Para is coming soon';

let failed = 0;
const check = (name, ok, detail = '') => {
  if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`);
};

if (!existsSync(join(root, 'dist', 'sw.js'))) {
  console.log('FAIL  dist/sw.js missing — run npm run build first');
  process.exit(1);
}
const BUILT_WORKER = readFileSync(join(root, 'dist', 'sw.js'), 'utf8');

let server = null;
let base = process.env.PARA_BASE;
if (!base) {
  const { preview } = await import('vite');
  server = await preview({ preview: { port: 4173, strictPort: true }, logLevel: 'silent' });
  base = server.resolvedUrls.local[0].replace(/\/$/, '');
}
console.log(`preview at ${base}`);

// The site the browser visits: a server of its own in front of the preview, so the browser's
// update checks for a worker, which only a real server sees, are answered as `mode` says.
/** @type {'preview' | 'retiring' | 'production'} */
let mode = 'preview';
const files = {
  fetch: async (asked) => {
    const { pathname, search } = new URL(asked.url);
    return fetch(`${base}${pathname}${search}`, { redirect: 'manual' });
  },
};
const KEPT = ['/studio', '/contribute'];
const isKept = (pathname) => KEPT.some((p) => pathname === p || pathname.startsWith(p + '/'));

/** How the production site answered while it showed Coming soon. */
async function retiringSite(asked) {
  const { pathname } = new URL(asked.url);
  if (pathname === '/sw.js') {
    return new Response(RETIRING_WORKER, {
      headers: { 'content-type': 'text/javascript', 'cache-control': 'no-store' },
    });
  }
  const response = await files.fetch(asked);
  if (isKept(pathname) || !response.headers.get('content-type')?.startsWith('text/html')) {
    return response;
  }
  return new Response(COMING_SOON, { headers: { 'content-type': 'text/html; charset=utf-8' } });
}

/** Each /sw.js the site sent in today's production mode, and whether it was the built file. */
const productionWorkerAnswers = [];
const site = createServer(async (incoming, outgoing) => {
  const asked = new Request(`${PRODUCTION}${incoming.url ?? '/'}`, { method: incoming.method });
  const response =
    mode === 'preview'
      ? await files.fetch(asked)
      : mode === 'retiring'
        ? await retiringSite(asked)
        : await siteWorker.fetch(asked, { ASSETS: files }, { waitUntil: () => {} });
  const body = Buffer.from(await response.arrayBuffer());
  if (mode === 'production' && new URL(asked.url).pathname === '/sw.js') {
    productionWorkerAnswers.push(body.toString('utf8') === BUILT_WORKER);
  }
  const headers = Object.fromEntries(response.headers);
  // fetch has already decoded the body.
  delete headers['content-encoding'];
  delete headers['content-length'];
  outgoing.writeHead(response.status, headers);
  outgoing.end(body);
});
await new Promise((done) => site.listen(SITE_PORT, '127.0.0.1', done));
const siteBase = `http://localhost:${SITE_PORT}`;

// Nothing but the site is reachable: every other host is not found, so the basemap's requests
// fail at once rather than stay in flight and hold a new worker's activation back (as in
// handover-test).
keepBasemapUnreachable();
const browser = await chromium.launch({
  args: ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost'],
});
const errors = [];

/** What a page can see of the map's worker and the stores. Mid-navigation, it has nothing yet. */
const state = (page) =>
  page
    .evaluate(async () => {
      const map = await navigator.serviceWorker.getRegistration('/');
      const isMapScope = map && new URL(map.scope).pathname === '/';
      return {
        hasMapWorker: Boolean(isMapScope),
        mapWorker: isMapScope
          ? ['installing', 'waiting', 'active'].map((s) => `${s}:${map[s]?.state ?? '-'}`).join(',')
          : 'none',
        isSettled: Boolean(
          isMapScope && !map.installing && !map.waiting && map.active?.state === 'activated',
        ),
        isControlled: Boolean(navigator.serviceWorker.controller),
        caches: await caches.keys(),
        title: document.title,
        hasMap: Boolean(document.querySelector('[data-directions]')),
        hasUpdateOffer: Boolean(document.querySelector('[data-testid="update"]')),
      };
    })
    .catch(() => ({
      hasMapWorker: false,
      mapWorker: '?',
      isSettled: false,
      isControlled: false,
      caches: ['?'],
      title: '?',
      hasMap: false,
      hasUpdateOffer: false,
    }));

const isFilled = (s) =>
  s.caches.some((n) => n.startsWith('workbox-precache')) && s.caches.includes('map-file');
const isEmptied = (s) => !s.caches.some((n) => n.startsWith('workbox-') || n === 'map-file');

/** A phone with the map installed as a Preview serves it, then retired by Coming soon's site. */
async function installThenRetire(label, { isEditorOpen }) {
  mode = 'preview';
  const context = await browser.newContext({ viewport: { width: 393, height: 852 } });
  context.on('page', (page) => page.on('pageerror', (error) => errors.push(error.message)));
  const map = await context.newPage();
  await map.goto(`${siteBase}/`);
  await map.evaluate(() => navigator.serviceWorker.ready);
  await until(
    () => state(map),
    (s) => s.caches.some((n) => n.startsWith('workbox-precache')),
    20_000,
  );
  await map.reload();
  const installed = await until(() => state(map), isFilled, 20_000);
  check(
    `${label}, before: the map's worker is installed and its stores filled`,
    installed.isSettled && isFilled(installed),
    `${installed.mapWorker} | ${installed.caches.join(' ')}`,
  );

  const editor = isEditorOpen ? await context.newPage() : null;
  await editor?.goto(`${siteBase}/studio/`);

  // A request still in flight through the map's worker holds the next worker's activation back:
  // the update check comes once the page is quiet, as on a phone some time after opening it.
  await map.waitForLoadState('networkidle', { timeout: 30_000 }).catch(() => {});
  mode = 'retiring';
  await map.evaluate(async () => (await navigator.serviceWorker.getRegistration('/'))?.update());
  const retired = await until(
    () => state(map),
    (s) => !s.hasMapWorker && s.title === COMING_SOON_TITLE && isEmptied(s),
    40_000,
  );
  check(
    `${label}, retired: the map's worker and stores are gone and the tab shows Coming soon`,
    !retired.hasMapWorker && isEmptied(retired) && retired.title === COMING_SOON_TITLE,
    `${retired.mapWorker} | ${retired.caches.join(' ')} | ${retired.title}`,
  );
  return { context, map, editor };
}

/**
 * Today's production site: the map shows and its real worker takes the page again. With the
 * editor's tab open through the retirement, the browser kept the retired registration alive, and
 * the map's registration brings it back, retiring worker and all: it answers nothing (no fetch
 * handler), so the map shows from the network, and the real worker arrives as a new version
 * behind it, offered by the update card.
 */
async function comesBack(label, { context, map, editor }) {
  mode = 'production';
  const before = productionWorkerAnswers.length;
  await map.reload();
  const shown = await until(
    () => state(map),
    (s) => s.hasMap,
    20_000,
  );
  check(
    `${label}: opened again, the tab shows the map, not a blank page`,
    shown.hasMap && shown.title === 'Para',
    shown.title,
  );

  // Opened again, the page is a first visit: it registers its worker once the map's opening is
  // drawn, or after a minute (after-first-screen.ts), and here the basemap never answers. It also
  // asks for an update once an hour, which a phone that keeps the app open meets: asked here every
  // ten seconds. The update card's Update, once offered, is tapped, as a commuter would; dispatched, as in
  // handover-test, since a map with no basemap never settles for a pointer's click.
  let askedAt = Date.now();
  let isOffered = false;
  const back = await until(
    async () => {
      const s = await state(map);
      if (s.hasUpdateOffer && !isOffered) {
        isOffered = true;
        await map
          .getByTestId('update')
          .dispatchEvent('click')
          .catch(() => {});
      } else if (!(s.isSettled && isFilled(s)) && Date.now() - askedAt > 10_000) {
        askedAt = Date.now();
        await map
          .evaluate(async () =>
            (await navigator.serviceWorker.getRegistration('/'))?.update().catch(() => {}),
          )
          .catch(() => {});
      }
      return s;
    },
    (s) => s.isSettled && isFilled(s) && !s.hasUpdateOffer,
    150_000,
  );
  check(
    `${label}: the map's real worker is active again and its stores filled`,
    back.isSettled && isFilled(back),
    `${back.mapWorker} | ${back.caches.join(' ')}`,
  );
  check(
    editor
      ? `${label}: it came as the update card, and one tap put it in place`
      : `${label}: it came with no prompt`,
    isOffered === Boolean(editor),
    `offered ${isOffered}`,
  );
  const answers = productionWorkerAnswers.slice(before);
  check(
    `${label}: every /sw.js the site sent was the built worker`,
    answers.length > 0 && answers.every(Boolean),
    `${answers.length} answer(s)`,
  );

  await map.reload();
  const controlled = await until(
    () => state(map),
    (s) => s.hasMap && s.isControlled,
    20_000,
  );
  check(
    `${label}: reloaded, the page is controlled by the map's worker and shows the map`,
    controlled.hasMap && controlled.isControlled,
    controlled.mapWorker,
  );

  await context.setOffline(true);
  await map.reload().catch(() => {});
  const offline = await until(
    () => state(map),
    (s) => s.hasMap,
    20_000,
  );
  check(
    `${label}: with no network, a reload still shows the map`,
    offline.hasMap && offline.title === 'Para',
    offline.title,
  );
  await context.setOffline(false);
  await context.close();
}

try {
  await comesBack('map only', await installThenRetire('map only', { isEditorOpen: false }));
  await comesBack(
    'editor open too',
    await installThenRetire('editor open too', { isEditorOpen: true }),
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

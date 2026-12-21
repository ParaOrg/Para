// A phone that carries the old app's worker moves to this app, checked against
// the production build in `vite preview`. Run `npm run build` first.
//
//   node tests/e2e/handover-test.mjs
//
// www.para-commute.org served "Para PH" before this app; its worker (the copy
// in fixtures/para-ph-sw.js, fetched from the live site and never shipped)
// sits at the same address and scope as ours. Starts its own preview server on
// :4173 (or uses PARA_BASE), then:
//   - the old worker is served as /sw.js and takes control of the page
//   - this app's build replaces it: ours controls the page, no "Update Para!"
//     was offered, the page was not reloaded, `para-ph-v20260912` is gone, and
//     the map file is stored as on a first visit
//   - a later version of ours is offered as "Update Para!" and waits until tapped
//   - no page errors
//
// Each check prints PASS/FAIL and the script exits non-zero on any failure.
import { createRequire } from 'node:module';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { until } from './lib/harness.mjs';
import { checkPolicies, watchPolicies } from './lib/policy.mjs';
import { keepBasemapUnreachable } from './lib/stand-ins.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const require = createRequire(join(root, 'package.json'));
const { chromium } = require('playwright');

const OLD_CACHE = 'para-ph-v20260912';

let failed = 0;
const check = (name, ok, detail = '') => {
  if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`);
};

if (!existsSync(join(root, 'dist', 'sw.js'))) {
  console.log('FAIL  dist/sw.js missing — run npm run build first');
  process.exit(1);
}
const oldWorker = readFileSync(join(root, 'tests', 'e2e', 'fixtures', 'para-ph-sw.js'), 'utf8');
const swFile = join(root, 'dist', 'sw.js');
const ourWorker = readFileSync(swFile, 'utf8');

let server = null;
let base = process.env.PARA_BASE;
if (!base) {
  const { preview } = await import('vite');
  server = await preview({ preview: { port: 4173, strictPort: true }, logLevel: 'silent' });
  base = server.resolvedUrls.local[0].replace(/\/$/, '');
}
console.log(`preview at ${base}`);

const isWorker = (url) => new URL(url).pathname === '/sw.js';
const serveWorker = (body) => (route) =>
  route.fulfill({
    status: 200,
    contentType: 'application/javascript',
    headers: { 'cache-control': 'no-cache' },
    body,
  });

/** What the page can see of its worker and the caches. */
const state = (page) =>
  page.evaluate(async () => {
    const reg = await navigator.serviceWorker.getRegistration();
    return {
      controlled: !!navigator.serviceWorker.controller,
      controllerState: navigator.serviceWorker.controller?.state ?? null,
      waiting: !!reg?.waiting,
      caches: await caches.keys(),
      hasMapFile: await caches.has('map-file'),
      update: !!document.querySelector('[data-testid="update"]'),
      sameDocument: window.__handover === 'same',
    };
  });

// Nothing but the preview is reachable, so the basemap's requests fail at once.
// The browser lets the new worker activate only when the old one has no request
// in flight; with no route to the tile host those requests would hang for
// minutes and the hand-over would wait for them. So the basemap is not stood in
// either: with it stood in, Chromium finds a new worker on every update check,
// and "Update Para!" comes back after the reload (.scratch/ci-flakes/issues/04).
keepBasemapUnreachable();
const browser = await chromium.launch({
  args: ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost'],
});
try {
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  const flagged = await watchPolicies(ctx);
  const errors = [];
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));

  // ------------------------------------------------ the old app's worker
  const old = serveWorker(oldWorker);
  await ctx.route(isWorker, old);
  await page.goto(`${base}/`, { waitUntil: 'load' });
  // Registered as the old app registered it, at once: this build's page leaves a first visit's
  // worker until its map is drawn (after-first-screen.ts), which a basemap out of reach never is.
  await page.evaluate(() => navigator.serviceWorker.register('/sw.js'));
  await page
    .waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 15000 })
    .catch(() => {});
  const withOld = await state(page);
  check('the old worker controls the page', withOld.controlled, JSON.stringify(withOld));

  // The old worker opens its cache on a page load it controls, as on a phone.
  await page.goto(`${base}/`, { waitUntil: 'load' });
  const opened = await state(page);
  check(`the old worker's cache ${OLD_CACHE} exists`, opened.caches.includes(OLD_CACHE));

  // -------------------------------------------- this app's build replaces it
  await ctx.unroute(isWorker, old);
  await page.evaluate(() => {
    window.__handover = 'same';
  });
  await page.evaluate(async () => (await navigator.serviceWorker.getRegistration())?.update());
  // Ours installs (it precaches the shell), takes over, deletes the old cache and
  // stores the map file; the last of these is the end of the hand-over.
  let ours = false;
  for (let i = 0; i < 60 && !ours; i++) {
    const now = await state(page);
    ours = now.hasMapFile && !now.caches.includes(OLD_CACHE);
    if (!ours) await page.waitForTimeout(500);
  }
  check("this app's worker took over from the old one", ours);
  // Time for an "Update Para!" or a reload that must not come, then the worker settling in.
  await page.waitForTimeout(2000);
  const after = await until(
    () => state(page),
    (now) => now.controlled && now.controllerState === 'activated' && !now.waiting,
    20000,
  );
  check(
    "this app's worker controls the page, and nothing waits",
    after.controlled && after.controllerState === 'activated' && !after.waiting,
    JSON.stringify(after),
  );
  check('no "Update Para!" was offered', !after.update);
  check('the page was not reloaded', after.sameDocument);
  check(`${OLD_CACHE} is gone`, !after.caches.some((n) => n.startsWith('para-ph-')));
  check('the map file is stored, as after a first visit', after.hasMapFile);

  // ------------------------------------------------ a later version of ours
  writeFileSync(swFile, `${ourWorker}\n// updated build\n`);
  await page.evaluate(async () => (await navigator.serviceWorker.getRegistration())?.update());
  const offered = await page
    .locator('[data-testid="update"]')
    .waitFor({ timeout: 15000 })
    .then(
      () => true,
      () => false,
    );
  check('a later version of ours is offered as "Update Para!"', offered);
  const waiting = await state(page);
  check(
    'and waits while the current one keeps controlling the page',
    waiting.waiting && waiting.controlled,
  );
  if (offered) {
    await Promise.all([
      page.waitForEvent('load', { timeout: 15000 }).catch(() => {}),
      // Not a tap: with the basemap unreachable its failure banner sits over the button.
      page.locator('[data-testid="update"]').dispatchEvent('click'),
    ]);
    const done = await until(
      () => state(page),
      (now) => !now.waiting && now.controlled && !now.update,
      20000,
    );
    check(
      'tapping Reload brings it in and the button goes',
      !done.waiting && done.controlled && !done.update,
      JSON.stringify(done),
    );
  }

  check('no page errors', errors.length === 0, errors.join(' | '));
  checkPolicies(check, flagged);
  await ctx.close();
} finally {
  writeFileSync(swFile, ourWorker);
  await browser.close();
  await server?.close();
}

console.log(failed ? `\n${failed} FAILED` : '\nall passed');
process.exit(failed ? 1 : 0);

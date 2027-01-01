// The installable app, checked against the production build in `vite preview`
// (the service worker is off under `npm run dev`). Run `npm run build` first.
//
//   node tests/e2e/pwa-test.mjs
//
// Starts its own preview server on :4173 (or uses PARA_BASE), then:
//   - the manifest is served, valid, and names Para with its three icons
//   - the service worker registers on / and controls the page; /studio/ in a
//     fresh browser registers nothing and links no manifest
//   - the map file and the basemap are cached on the first visit
//   - offline: a reload of / still shows the routes and hotspots, the map
//     draws, and the notice says "Offline · map as of <date>"
//   - a trip whose tiles and stops cannot be fetched keeps its ends and says so, then has them
//     once they can be
//   - back online the notice goes; a changed worker (a deploy) is offered as
//     "Update Para!" and waits until tapped
//   - the usage counts: a visit's one note, and none once turned off or refused by the browser
//     (lib/usage-counts.mjs)
//   - housekeeping: no page errors, no request to the database
//
// A build made for a basemap host other than OpenFreeMap (VITE_BASEMAP_HOST, read off the built
// index.html) is run against a stand-in for that host on 127.0.0.1 (own-tiles-stand-in.mjs), so
// the worker's rules for Para's own tiles server are proved the same way.
//
// Each check prints PASS/FAIL and the script exits non-zero on any failure.
import { createRequire } from 'node:module';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { until } from './lib/harness.mjs';
import { checkPolicies, watchPolicies } from './lib/policy.mjs';
import { serveBasemapOverHttps } from './lib/stand-ins.mjs';
import { checkUsageCounts } from './lib/usage-counts.mjs';
import { OPENFREEMAP_HOST, builtBasemapHost, startOwnTilesStandIn } from './own-tiles-stand-in.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const require = createRequire(join(root, 'package.json'));
const { chromium } = require('playwright');

let failed = 0;
const check = (name, ok, detail = '') => {
  if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`);
};
/** A tile, by its z/x/y address: glyphs are .pbf files and the sprite a .png too. */
const isTile = (url) => /\/\d+\/\d+\/\d+\.(pbf|png)(\?.*)?$/.test(url);
/** How many of each outcome, as "200 direct ×4, net::ERR_FAILED ×2". */
const tally = (outcomes) => {
  const counts = new Map();
  for (const o of outcomes) counts.set(o, (counts.get(o) ?? 0) + 1);
  return [...counts].map(([o, n]) => `${o} ×${n}`).join(', ') || 'none asked';
};

if (!existsSync(join(root, 'dist', 'sw.js'))) {
  console.log('FAIL  dist/sw.js missing — run npm run build first');
  process.exit(1);
}
const published = JSON.parse(readFileSync(join(root, 'public', 'data', 'index.v6.json'), 'utf8'));
/** One past the shape this app reads (src/features/routes/published/map-file.ts, MAP_FILE_SCHEMA). */
const MAP_FILE_SCHEMA_NEXT = published.schema + 1;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const d = new Date(published.published_at);
const expectedDate = `${d.getDate()} ${MONTHS[d.getMonth()]}`;
const routeCount = published.variants.length;
const basemapHost = builtBasemapHost(readFileSync(join(root, 'dist', 'index.html'), 'utf8'));
if (!basemapHost) {
  console.log('FAIL  dist/index.html preconnects to no basemap host — run npm run build first');
  process.exit(1);
}
const isOwnTiles = basemapHost !== OPENFREEMAP_HOST;

/**
 * The map's 'load' on page `p`, as a production build shows it (it keeps
 * its map to itself): MapView's `data-loaded`, set at the 'load'; no
 * failure in the loader (map-loader-markup.ts);
 * and the loader gone. Not that the basemap's tiles are in: MapLibre
 * (6.7, tile_manager.ts, loaded()) counts a tile that failed as one that
 * came, so 'load' comes once every tile in view has come or failed, and
 * MapView's 'load' clears the banner a failed tile raised before it.
 * Offline here, with no tile in the worker's cache, it comes all the same.
 * What the tiles did is the check "tiles came from the worker's cache".
 * Nor does the text alone say 'load' any more: since the owner's answer to
 * question A of the cheap-phone report (2026-10-06) it goes with the first
 * frame that draws the routes, which come from the map file, before the
 * basemap's tiles. (Review of A, 2026-10-06: this was named for the tiles.)
 */
const mapLoad = (p) =>
  p.waitForFunction(
    () => {
      const loader = document.getElementById('map-loader');
      return (
        !!document.querySelector('[data-testid="map-view"][data-loaded]') &&
        (!loader || loader.dataset.state === 'gone')
      );
    },
    null,
    { timeout: 30000 },
  );

let server = null;
let base = process.env.PARA_BASE;
if (!base) {
  const { preview } = await import('vite');
  server = await preview({ preview: { port: 4173, strictPort: true }, logLevel: 'silent' });
  base = server.resolvedUrls.local[0].replace(/\/$/, '');
}
console.log(`preview at ${base}`);

/**
 * Opens a trip as a commuter does, by a tap on its line. A production build
 * keeps its map to itself (no window.__map) and trip links went on
 * 2026-10-03, so the line is found on a screenshot: a pixel in the colour
 * routes rest in (Map/RouteLine/surface-default, #c1bfff), away from the
 * screen's edges. A tap there opens a trip, or the route list where routes
 * share the road, whose first row then opens one. The directions it may be,
 * with its name: the row's own when the list was used, else every direction
 * of that name (a via is not in a name, so two can share one). Null when no
 * trip opened. Through the list the check is weaker than the link it
 * replaced: the list lights, and so reads, every line it lists. `part` is the test id a trip's
 * card is known by: its stops, or its ends (`trip-ends`) where the stops are kept from coming.
 */
async function openSomeTrip(page, part = 'trip') {
  let at = null;
  for (let i = 0; i < 10 && !at; i++) {
    const shot = (await page.screenshot()).toString('base64');
    at = await page.evaluate(async (b64) => {
      // Decoded here, not fetched as a data: address, which the page's own content policy flags.
      const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
      const img = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
      const c = new OffscreenCanvas(img.width, img.height);
      const g = c.getContext('2d');
      g.drawImage(img, 0, 0);
      const { data, width, height } = g.getImageData(0, 0, img.width, img.height);
      const scale = img.width / window.innerWidth;
      const hits = [];
      for (let y = Math.round(height * 0.15); y < height * 0.7; y += 2)
        for (let x = Math.round(width * 0.1); x < width * 0.9; x += 2) {
          const k = (y * width + x) * 4;
          if (
            Math.abs(data[k] - 0xc1) + Math.abs(data[k + 1] - 0xbf) + Math.abs(data[k + 2] - 0xff) <
            12
          )
            hits.push([x / scale, y / scale]);
        }
      return hits.length ? hits[Math.floor(hits.length / 2)] : null;
    }, shot);
    if (!at) await page.waitForTimeout(500);
  }
  if (!at) return null;
  await page.touchscreen.tap(at[0], at[1]);
  const trip = page.locator(`[data-testid="card"]:not([hidden]) [data-testid="${part}"]`);
  // A route's row (a hotspot under the tap is a row of the list too, without a direction).
  const row = page.locator(
    '[data-testid="chooser"] button[data-testid="chooser-item"][data-direction]',
  );
  await Promise.race([
    trip.first().waitFor({ timeout: 10000 }),
    row.first().waitFor({ timeout: 10000 }),
  ]).catch(() => {});
  let viaList = null;
  if (!(await trip.count()) && (await row.count())) {
    viaList = await row.first().getAttribute('data-direction');
    // The list opens at Low, where a tap on a row only raises it: a second tap picks.
    await row.first().tap();
    await trip
      .first()
      .waitFor({ timeout: 2000 })
      .catch(() => row.first().tap());
    await trip
      .first()
      .waitFor({ timeout: 10000 })
      .catch(() => {});
  }
  if (!(await trip.count())) return null;
  const label = await page
    .locator('[data-testid="card"]:not([hidden])')
    .filter({ has: page.locator(`[data-testid="${part}"]`) })
    .first()
    .getAttribute('aria-label');
  const ids = viaList
    ? [viaList]
    : published.variants.filter((v) => v.direction_name === label).map((v) => v.id);
  return ids.length ? { ids, name: label } : null;
}

const stopStandIn = isOwnTiles ? await startOwnTilesStandIn(basemapHost) : null;
// What the pages' content policies flag, both contexts' together. The stand-in's loopback address
// is a test build's alone: the policies name the hosts the site is deployed with.
const policyWatch = {
  into: [],
  allow: (blocked) => isOwnTiles && blocked.startsWith(basemapHost),
};
// Its worker caches the basemap, so the stand-in is a real server rather than routes
// (.scratch/ci-flakes/issues/04).
await serveBasemapOverHttps();
const browser = await chromium.launch();
const phone = {
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
};

try {
  // ---------------------------------------------------------------- manifest
  const res = await fetch(`${base}/manifest.webmanifest`);
  const manifest = res.ok ? await res.json() : null;
  check('manifest.webmanifest served', res.ok, `HTTP ${res.status}`);
  check(
    'manifest: Para, id / start_url / scope "/", standalone, maskable icon',
    !!manifest &&
      manifest.name === 'Para' &&
      manifest.short_name === 'Para' &&
      manifest.id === '/' &&
      manifest.start_url === '/' &&
      manifest.scope === '/' &&
      manifest.display === 'standalone' &&
      manifest.icons?.some((i) => i.purpose === 'maskable' && i.sizes === '512x512'),
  );
  for (const icon of manifest?.icons ?? []) {
    const r = await fetch(`${base}/${icon.src}`);
    check(
      `icon ${icon.src} served as PNG`,
      r.ok && r.headers.get('content-type')?.includes('image/png'),
    );
  }
  const swRes = await fetch(`${base}/sw.js`);
  check(
    'sw.js served as JavaScript',
    swRes.ok && /javascript/.test(swRes.headers.get('content-type') ?? ''),
  );

  // ------------------------------------------------- the studio: no worker
  {
    const ctx = await browser.newContext();
    await watchPolicies(ctx, policyWatch);
    const page = await ctx.newPage();
    await page.goto(`${base}/studio/`, { waitUntil: 'load' });
    // The positive control: the two negatives below mean nothing on a blank page.
    const door = await page
      .getByText('Studio sign in')
      .waitFor({ timeout: 15000 })
      .then(
        () => true,
        () => false,
      );
    check('/studio/ shows its sign-in door — the page rendered', door);
    const studio = await page.evaluate(async () => ({
      manifestLink: !!document.querySelector('link[rel="manifest"]'),
      registrations: (await navigator.serviceWorker.getRegistrations()).length,
      controlled: !!navigator.serviceWorker.controller,
    }));
    check('/studio/ links no manifest', !studio.manifestLink);
    check('/studio/ registers no service worker', studio.registrations === 0 && !studio.controlled);
    await ctx.close();
  }

  // ------------------------------------------------------- the usage counts
  await checkUsageCounts(check, browser, { phone, base, basemapHost, mapLoad, openSomeTrip });

  // ---------------------------------------------- the map: online, then off
  const ctx = await browser.newContext(phone);
  await watchPolicies(ctx, policyWatch);
  // Every request of this context's not yet answered, the page's and its worker's own, and when one
  // last started or ended: for the update check, which taps only once none is in flight.
  const inFlight = new Set();
  let lastRequestAt = Date.now();
  ctx.on('request', (r) => {
    inFlight.add(r);
    lastRequestAt = Date.now();
  });
  for (const ended of ['requestfinished', 'requestfailed'])
    ctx.on(ended, (r) => {
      inFlight.delete(r);
      lastRequestAt = Date.now();
    });
  /** How many requests are in flight, with the first three addresses, for a check's detail. */
  const inFlightNow = () => {
    const urls = [...inFlight].slice(0, 3).map((r) => r.url());
    return urls.length ? `${inFlight.size} (${urls.join(', ')})` : '0';
  };
  // How many new workers the browser found, for the update check's detail only: with the basemap
  // stood in, Chromium finds an extra one after the tap (.scratch/ci-flakes/issues/04).
  let workersFound = 0;
  await ctx.addInitScript(() => {
    const watch = async () => {
      const registration = await navigator.serviceWorker?.getRegistration();
      if (!registration || registration.onupdatefound) return;
      registration.onupdatefound = () => console.log('pwa-test: updatefound');
    };
    navigator.serviceWorker?.addEventListener('controllerchange', () => void watch());
    addEventListener('load', () => void watch());
  });
  const page = await ctx.newPage();
  page.on('console', (m) => {
    if (m.text() === 'pwa-test: updatefound') workersFound++;
  });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  let supabase = 0;
  page.on('request', (r) => {
    if (/\.supabase\.co/.test(r.url())) supabase++;
  });
  // What the first visit's tile requests did, and whether the worker answered them, for the day
  // no tile reaches the cache: the check below then says so. A tile that fails is not asked again
  // until the map moves, so no wait brings it.
  const firstVisitTiles = [];
  const noteTileResponse = (res) => {
    if (isTile(res.url()))
      firstVisitTiles.push(
        `${res.status()} ${res.fromServiceWorker() ? 'through the worker' : 'direct'}`,
      );
  };
  const noteTileFailure = (req) => {
    if (isTile(req.url())) firstVisitTiles.push(req.failure()?.errorText ?? 'failed');
  };
  page.on('response', noteTileResponse);
  page.on('requestfailed', noteTileFailure);

  await page.goto(`${base}/`, { waitUntil: 'load' });
  check(
    'index.html links the manifest',
    await page.evaluate(
      () => !!document.querySelector('link[rel="manifest"][href="/manifest.webmanifest"]'),
    ),
  );
  // The page as served starts in the brand colour the manifest carries; once
  // the map is up, the status bar takes the map's background (status-bar.ts).
  const served = await page.evaluate(
    async () =>
      (await (await fetch('/')).text()).match(/<meta name="theme-color" content="([^"]+)"/)?.[1] ??
      null,
  );
  check(
    'theme-color meta matches the manifest, as served',
    served === manifest?.theme_color,
    `${served} vs ${manifest?.theme_color}`,
  );
  // A production build keeps the map to itself: the bar leaving the brand
  // colour for another is the map's background taking it.
  const bar = await page
    .waitForFunction(
      (brand) => {
        const meta = document.querySelector('meta[name="theme-color"]')?.getAttribute('content');
        return !!meta && meta !== brand ? meta : false;
      },
      manifest?.theme_color,
      { timeout: 20000 },
    )
    .then((h) => h.jsonValue())
    .catch(() => null);
  check("once the map is up, the status bar wears the map's background", !!bar, String(bar));

  // The worker installs, activates and precaches on the first visit, once the map's opening has
  // been drawn (after-first-screen.ts): its tiles all in, which a live run's basemap can take over
  // 20 s to bring, or at the latest 60 s in.
  const sw = await page.evaluate(async () => {
    const reg = await Promise.race([
      navigator.serviceWorker.ready,
      new Promise((_, rej) => setTimeout(() => rej(new Error('ready timeout')), 75000)),
    ]).catch((e) => ({ error: String(e) }));
    if (reg.error) return reg;
    return { scope: reg.scope, active: !!reg.active };
  });
  check(
    'service worker ready on / with scope /',
    !sw.error && sw.scope === `${base}/` && sw.active,
    JSON.stringify(sw),
  );

  // Wait for the routes and the map's 'load', by which every basemap tile in
  // view has come or failed, so what came reaches the caches. The page
  // says how many directions its map file brought (`data-directions`): the
  // count pill that showed it went on 2026-09-29, the owner's "annoying for
  // users".
  const arrived = page.locator(`[data-directions="${routeCount}"]`);
  const online = await arrived.waitFor({ state: 'attached', timeout: 20000 }).then(
    () => true,
    () => false,
  );
  check(`online: the published map's ${routeCount} directions arrive`, online);
  await page.waitForSelector('canvas.maplibregl-canvas', { timeout: 20000 });
  await mapLoad(page);
  // The worker stores what came as each response lands, a tile from the basemap's host as slowly
  // as that host answers: read the caches until a tile is in, for up to 60 s. OpenFreeMap has taken
  // longer than 20 s (staging run 42792842300: no tile at 20 s, four in the cache a second later).
  const readCaches = () =>
    page.evaluate(async () => {
      const names = await window.caches.keys();
      const out = {};
      for (const n of names)
        out[n] = (await (await window.caches.open(n)).keys()).map((r) => r.url);
      return out;
    });
  const caches = await until(
    readCaches,
    (now) =>
      Object.entries(now).some(([n, urls]) => n.includes('basemap-tiles') && urls.length > 0),
    60000,
  );
  page.off('response', noteTileResponse);
  page.off('requestfailed', noteTileFailure);
  check('online: no offline notice', (await page.locator('[data-testid="offline"]').count()) === 0);

  const names = Object.keys(caches);
  const mapFile = names.find((n) => n.includes('map-file'));
  const meta = names.find((n) => n.includes('basemap-meta'));
  const tiles = names.find((n) => n.includes('basemap-tiles'));
  const precache = names.find((n) => n.includes('precache'));
  check(
    'caches: precache, map-file, basemap-meta, basemap-tiles all exist',
    !!(precache && mapFile && meta && tiles),
    names.join(', '),
  );
  check(
    'map-file cache holds /data/index.v6.json',
    !!mapFile && caches[mapFile].some((u) => u.endsWith('/data/index.v6.json')),
  );
  // OpenFreeMap's style names a TileJSON (/planet, or /backup_planet while it serves from its
  // backup); Para's own server writes the tiles into the style and serves the sprite and glyphs
  // under /assets.
  check(
    isOwnTiles
      ? `basemap-meta holds the style and its assets from ${basemapHost}`
      : 'basemap-meta holds the style and the TileJSON',
    !!meta &&
      caches[meta].some((u) => u.endsWith('/styles/positron')) &&
      caches[meta].some((u) =>
        isOwnTiles ? u.startsWith(`${basemapHost}/assets/`) : /\/(backup_)?planet$/.test(u),
      ),
  );
  const tilesKept = tiles ? caches[tiles].length : 0;
  check(
    `basemap-tiles holds tiles (${tilesKept})`,
    tilesKept > 0,
    tilesKept > 0 ? '' : `the first visit's tile requests: ${tally(firstVisitTiles)}`,
  );
  check(
    'precache holds no studio chunk',
    !!precache && !caches[precache].some((u) => /\/assets\/studio-/.test(u)),
  );
  check(
    'the index and the lines are never precached',
    !precache || !caches[precache].some((u) => u.includes('/data/')),
  );

  // The worker answers only the map's own address from the stored page. The
  // studio, with or without its slash, goes to the server untouched. (What the
  // server then does is its business: `vite preview` has a SPA fallback that
  // answers `/studio` with the map's HTML; Cloudflare redirects it to
  // `/studio/`. Only the worker is on trial.) The data file and the manifest
  // typed into a tab come through the worker's rules, as themselves.
  for (const [path, marker, viaWorker] of [
    ['/', '/assets/public-map-', true],
    ['/studio', null, false],
    ['/studio/', 'Para Studio', false],
    ['/data/index.v6.json', '"published_at"', null],
    ['/manifest.webmanifest', '"short_name"', null],
  ]) {
    const r = await page.goto(`${base}${path}`, { waitUntil: 'load' });
    const body = await page.evaluate(() => document.documentElement.outerHTML);
    const fromWorker = !!r && r.fromServiceWorker();
    const asItself =
      !marker ||
      (body.includes(marker) && !body.includes('/assets/public-map-') === (path !== '/'));
    check(
      `controlled page: ${path} ${viaWorker === true ? 'comes from the worker' : viaWorker === false ? 'is not answered by the worker' : 'is served'}${marker ? ' as itself' : ''}`,
      !!r?.ok() && asItself && (viaWorker === null || fromWorker === viaWorker),
    );
  }
  await page.goto(`${base}/`, { waitUntil: 'load' });
  await arrived.waitFor({ state: 'attached', timeout: 20000 });

  // Now with no network at all: the phone keeps everything it needs.
  await ctx.setOffline(true);
  let tilesFromWorker = 0;
  const countTiles = (res) => {
    if (isTile(res.url()) && res.fromServiceWorker()) tilesFromWorker++;
  };
  page.on('response', countTiles);
  await page.reload({ waitUntil: 'load' }).catch(() => {});
  const offlineOk = await arrived.waitFor({ state: 'attached', timeout: 20000 }).then(
    () => true,
    () => false,
  );
  check(`offline: reload of / still shows the routes (${routeCount})`, offlineOk);
  const notice = page.locator('[data-testid="offline"]');
  const noticeOk = await notice.waitFor({ timeout: 10000 }).then(
    () => true,
    () => false,
  );
  const noticeText = noticeOk ? (await notice.innerText()).trim() : '(none)';
  check(
    `offline: notice reads "Offline · map as of ${expectedDate}"`,
    noticeText === `Offline · map as of ${expectedDate}`,
    noticeText,
  );
  const loaded = await mapLoad(page).then(
    () => true,
    () => false,
  );
  check(
    "offline: the map's 'load' comes: the design button up, the loader gone with no failure",
    loaded,
  );
  await until(
    async () => tilesFromWorker,
    (count) => count > 0,
    20000,
  );
  page.off('response', countTiles);
  check(`offline: tiles came from the worker's cache (${tilesFromWorker})`, tilesFromWorker > 0);
  check(
    'offline: no routes-could-not-load toast',
    !(await page.evaluate(() => document.body.innerText.includes('The routes could not load'))),
  );
  await page.screenshot({ path: 'pwa-offline.png' });

  // Zoom in and drag away, into tiles the phone never saw: they cannot come,
  // and the map must stay up rather than declare itself failed.
  for (let i = 0; i < 6; i++) {
    await page.mouse.move(195, 400);
    await page.mouse.wheel(0, -300);
    await page.waitForTimeout(150);
  }
  await page.mouse.move(100, 400);
  await page.mouse.down();
  await page.mouse.move(300, 200, { steps: 10 });
  await page.mouse.up();
  await page.waitForTimeout(3000);
  check(
    'offline: panning into unseen tiles raises no failure',
    !(await page.evaluate(() => {
      const text = document.body.innerText;
      return text.includes('The map couldn’t load') || text.includes('You’re offline');
    })),
  );

  await ctx.setOffline(false);
  // Back to the bare address, with no card open.
  await page.goto(`${base}/`, { waitUntil: 'load' });
  // Time for an "Update Para!" that must not come, below.
  await page.waitForTimeout(2000);
  const offlineNotices = () => page.locator('[data-testid="offline"]').count();
  check(
    'back online: the notice is gone',
    (await until(offlineNotices, (n) => n === 0, 20000)) === 0,
  );
  check(
    'no "Update Para!" button on an unchanged build',
    (await page.locator('[data-testid="update"]').count()) === 0,
  );

  // Online but slow: the network does not answer within the worker's 3 s, the
  // stored copy is used, and the page must say so even though the phone
  // believes it is connected.
  const slow = async (route) => {
    await new Promise((r) => setTimeout(r, 6000));
    await route.continue().catch(() => {});
  };
  await ctx.route('**/data/index.v6.json', slow);
  await page.reload({ waitUntil: 'load' });
  const slowMap = await arrived.waitFor({ state: 'attached', timeout: 20000 }).then(
    () => true,
    () => false,
  );
  const slowNotice = page.locator('[data-testid="offline"]');
  const slowOk = await slowNotice.waitFor({ timeout: 10000 }).then(
    () => true,
    () => false,
  );
  const slowText = slowOk ? (await slowNotice.innerText()).trim() : '(none)';
  check(
    `slow network: the stored map shows with "Not refreshed · map as of ${expectedDate}"`,
    slowMap && slowText === `Not refreshed · map as of ${expectedDate}`,
    slowText,
  );
  check(
    'slow network: the notice goes by itself, the map still there',
    (await until(offlineNotices, (n) => n === 0, 10000)) === 0 && (await arrived.count()) > 0,
  );
  await ctx.unroute('**/data/index.v6.json', slow);
  await page.reload({ waitUntil: 'load' });
  check('fast again: no notice', (await until(offlineNotices, (n) => n === 0, 20000)) === 0);

  // A trip opened reads its direction's full line, and the worker keeps it.
  // Opened by a tap, as a commuter opens one: trip links (?r=<id>) went on
  // 2026-10-03.
  const opened = await openSomeTrip(page);
  if (!opened)
    check(
      'an opened trip reads its full line, and the worker keeps it',
      false,
      'no trip opened: no route line found on the screen to tap',
    );
  else {
    const kept = await until(
      () =>
        page.evaluate(async (ids) => {
          const name = (await window.caches.keys()).find((n) => n.includes('map-lines'));
          return (
            !!name &&
            (await (await window.caches.open(name)).keys()).some((r) =>
              ids.some((id) => r.url.endsWith(`/data/lines/${id}.json`)),
            )
          );
        }, opened.ids),
      (isKept) => isKept,
      20000,
    );
    check('an opened trip reads its full line, and the worker keeps it', kept, `"${opened.name}"`);
  }
  await page.goto(`${base}/`, { waitUntil: 'load' });
  await page.waitForTimeout(1000);

  // A trip's tiles and stops are a chunk of their own (trip-detail.tsx). Kept from coming, the trip
  // still opens on its ends and says it is loading; let through, they come at the next ask, which
  // is 10 s after the last (retrying-lazy.tsx). No worker here: its precache would answer for them.
  {
    const blocked = await browser.newContext({ ...phone, serviceWorkers: 'block' });
    await watchPolicies(blocked, policyWatch);
    const p = await blocked.newPage();
    const TRIP_BODY = /\/assets\/trip-body-[\w-]+\.js/;
    let refused = 0;
    const refuse = (route) => {
      refused += 1;
      return route.abort();
    };
    await p.route(TRIP_BODY, refuse);
    await p.goto(`${base}/`, { waitUntil: 'load' });
    await mapLoad(p);
    const trip = await openSomeTrip(p, 'trip-ends');
    const card = p.locator('[data-testid="card"]:not([hidden])').first();
    const line = card.getByRole('status').filter({ hasText: 'Still loading' });
    const isSaid = await line.waitFor({ timeout: 10000 }).then(
      () => true,
      () => false,
    );
    check(
      'a trip whose tiles and stops cannot be fetched keeps its ends, says it is loading, and the map stays',
      !!trip &&
        isSaid &&
        refused > 0 &&
        (await card.locator('[data-testid="trip-ends"]').isVisible()) &&
        (await card.locator('[data-testid="trip"]').count()) === 0 &&
        (await p.locator('[data-testid="map-view"][data-loaded]').count()) === 1,
      `${refused} request(s) refused`,
    );
    await p.unroute(TRIP_BODY, refuse);
    const hasStops = await card
      .locator('[data-testid="trip"]')
      .waitFor({ timeout: 20000 })
      .then(
        () => true,
        () => false,
      );
    check(
      '  let through, its tiles and stops come by themselves, and the line goes',
      hasStops &&
        (await card.locator('[data-testid="trip-km"]').isVisible()) &&
        (await line.count()) === 0,
    );
    await blocked.close();
  }

  // A map published for a newer app: a problem toast says so and offers Reload,
  // which goes through the worker (pwa.ts, reloadForNewerApp) and, with no
  // newer app waiting, reloads — here onto a map this app reads again.
  const newer = (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ ...published, schema: MAP_FILE_SCHEMA_NEXT }),
    });
  await ctx.route('**/data/index.v6.json', newer);
  await page.reload({ waitUntil: 'load' });
  const tooNewToast = page
    .locator('[data-testid="toast"]')
    .filter({ hasText: 'This map needs a newer Para' });
  const tooNewShown = await tooNewToast.waitFor({ timeout: 15000 }).then(
    () => true,
    () => false,
  );
  check(
    'a map published for a newer app: a toast says so, with Reload',
    tooNewShown &&
      (await tooNewToast.getByRole('button', { name: 'Reload', exact: true }).count()) > 0,
  );
  await ctx.unroute('**/data/index.v6.json', newer);
  if (tooNewShown) {
    await Promise.all([
      page.waitForEvent('load', { timeout: 20000 }).catch(() => {}),
      tooNewToast.getByRole('button', { name: 'Reload', exact: true }).click(),
    ]);
    const back = await arrived.waitFor({ state: 'attached', timeout: 20000 }).then(
      () => true,
      () => false,
    );
    check(
      '  its Reload reloads, and a map this app reads draws again',
      back && (await tooNewToast.count()) === 0,
    );
  }

  // ------------------------------------------------------------ an update
  // A deploy changes sw.js. Stand in for one by changing a byte of the built
  // worker, then ask the browser to look: the new worker must wait, the page
  // must offer "Update Para!", and the tap must bring the new one in.
  // The file is put back afterwards.
  const swFile = join(root, 'dist', 'sw.js');
  const swBefore = readFileSync(swFile, 'utf8');
  try {
    writeFileSync(swFile, swBefore + '\n// updated build\n');
    await page.evaluate(async () => (await navigator.serviceWorker.getRegistration())?.update());
    const offered = await page
      .locator('[data-testid="update"]')
      .waitFor({ timeout: 15000 })
      .then(
        () => true,
        () => false,
      );
    check('a changed worker is offered as "Update Para!", not applied', offered);
    const stillOld = await page.evaluate(async () => {
      const reg = await navigator.serviceWorker.getRegistration();
      return !!reg?.waiting && !!navigator.serviceWorker.controller;
    });
    check('the new worker waits while the old one keeps controlling the page', stillOld);
    if (offered) {
      // Chromium brings a waiting worker in at skipWaiting() only once the active one has no fetch
      // in flight, so a tap while the map still loads through the old worker waits on that load,
      // for as long as the slowest request takes: past the check's 35 s now and then on CI (runs
      // 46380176621 and 46438985638, one worker found, the new one still waiting). The page has
      // just reloaded, so let its map load and the network go quiet first: what the tap must then
      // do is the app's alone. Not quiet within 60 s, it taps all the same and the detail says so,
      // as it says what was in flight when the update was offered: what a tap then would wait on.
      const atOffer = inFlightNow();
      const waitFrom = Date.now();
      await mapLoad(page).catch(() => {});
      const quiet = await until(
        async () => inFlight.size === 0 && Date.now() - lastRequestAt >= 1000,
        (isQuiet) => isQuiet,
        60000,
      );
      const waited = ((Date.now() - waitFrom) / 1000).toFixed(1);
      const atTap = inFlightNow();
      await Promise.all([
        page.waitForEvent('load', { timeout: 15000 }).catch(() => {}),
        page.locator('[data-testid="update"]').click(),
      ]);
      const after = await until(
        () =>
          page.evaluate(async () => {
            const reg = await navigator.serviceWorker.getRegistration();
            return {
              waiting: !!reg?.waiting,
              controlled: !!navigator.serviceWorker.controller,
              button: !!document.querySelector('[data-testid="update"]'),
            };
          }),
        (now) => !now.waiting && now.controlled && !now.button,
        20000,
      );
      check(
        'tapping Reload brings the new worker in and the button goes',
        !after.waiting && after.controlled && !after.button,
        `${JSON.stringify(after)}, ${workersFound} new worker(s) found, ` +
          `in flight when offered ${atOffer}, ` +
          `${quiet ? `quiet after ${waited} s` : `in flight at the tap ${atTap}`}, ` +
          `in flight now ${inFlightNow()}`,
      );
    }
  } finally {
    writeFileSync(swFile, swBefore);
  }

  // --------------------------------------------------------- housekeeping
  check('no page errors', errors.length === 0, errors.join(' | '));
  check('no request to the database', supabase === 0);
  checkPolicies(check, policyWatch.into);
  await ctx.close();
} finally {
  await browser.close();
  await server?.close();
  await stopStandIn?.();
}

console.log(failed ? `\n${failed} FAILED` : '\nall passed');
process.exit(failed ? 1 : 0);

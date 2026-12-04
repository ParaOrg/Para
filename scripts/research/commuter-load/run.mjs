// The commuter map's load, end to end. One invocation = one device × network × CPU cell, N runs.
//   node run.mjs <device> <net> <cpu> <runs> [flags]
//   device  pixel7 | iphone13
//   net     none | fast4g | slow4g | 3g
//   cpu     1 | 4 | 6
//   flags   --tap      after the routes are drawn, tap a route at once and time the card
//           --profile  record a CPU profile of the first and return visits (one run)
//           --staging  time https://staging-para.para-ph-info.workers.dev instead (no shaping, real servers)
//           --no-offline  skip the offline visit
// Writes results/<cell>.json. Build first: build.sh.
import { execSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { chromium, devices } from '/home/user/Para/node_modules/playwright/index.mjs';

import { LINK, LOG, clearLog, startSite, startTiles } from './servers.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const [deviceName = 'pixel7', net = 'fast4g', cpuArg = '4', runsArg = '3', ...flags] = process.argv.slice(2);
const CPU = Number(cpuArg);
const RUNS = Number(runsArg);
const TAP = flags.includes('--tap');
const PROFILE = flags.includes('--profile');
const STAGING = flags.includes('--staging');
const OFFLINE = !flags.includes('--no-offline') && !STAGING;
const SITE_PORT = 4185;
const TILES_PORT = 4186;
const SITE = STAGING ? 'https://staging-para.para-ph-info.workers.dev/' : `https://localhost:${SITE_PORT}/`;

const DEVICES = {
  pixel7: devices['Pixel 7'],
  iphone13: devices['iPhone 13'],
};
// DevTools' presets: rate × 0.9 down, latency × the preset's factor, here per request.
const NETS = {
  none: { rttMs: 0, bytesPerSecond: Infinity, cap: 45000 },
  fast4g: { rttMs: 165, bytesPerSecond: 1_012_500, cap: 60000 },
  slow4g: { rttMs: 562.5, bytesPerSecond: 180_000, cap: 90000 },
  '3g': { rttMs: 2000, bytesPerSecond: 50_000, cap: 180000 },
};
const device = DEVICES[deviceName];
const link = NETS[net];
if (!device || !link) throw new Error('bad device or net');

const INSTR = readFileSync(join(HERE, 'instr.js'), 'utf8');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let servers = [];
if (!STAGING) {
  servers.push(await startSite(join(HERE, process.env.SITE_DIR ?? 'site'), SITE_PORT));
  servers.push(await startTiles(join(HERE, 'tiles-cache'), TILES_PORT, `https://localhost:${TILES_PORT}`));
}

const ARGS = [
  '--use-angle=swiftshader',
  '--enable-unsafe-swiftshader',
  '--ignore-gpu-blocklist',
  `--ignore-certificate-errors-spki-list=${execSync(`openssl x509 -in ${join(HERE, 'cert.pem')} -pubkey -noout | openssl pkey -pubin -outform der | openssl dgst -sha256 -binary | base64`).toString().trim()}`,
];
// Somewhere in Quezon City, inside the routes' area.
const WHERE = { latitude: 14.6507, longitude: 121.0494, accuracy: 15 };

async function open(userDir, { geo }) {
  const ctx = await chromium.launchPersistentContext(userDir, {
    executablePath: '/opt/pw-browsers/chromium',
    args: ARGS,
    ignoreHTTPSErrors: true,
    viewport: device.viewport,
    deviceScaleFactor: device.deviceScaleFactor,
    isMobile: device.isMobile,
    hasTouch: device.hasTouch,
    userAgent: device.userAgent,
    serviceWorkers: 'allow',
    permissions: geo ? ['geolocation'] : [],
    geolocation: WHERE,
    ...(STAGING ? { proxy: { server: process.env.HTTPS_PROXY } } : {}),
  });
  await ctx.addInitScript(INSTR);
  const page = ctx.pages()[0] ?? (await ctx.newPage());
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU });
  // Staging is timed on the real network, shaped by DevTools for the page only.
  if (STAGING && net !== 'none')
    await cdp.send('Network.emulateNetworkConditions', {
      offline: false,
      latency: link.rttMs,
      downloadThroughput: link.bytesPerSecond,
      uploadThroughput: link.bytesPerSecond / 4,
    });
  return { ctx, page, cdp };
}

const readState = (page) =>
  page.evaluate(() => ({
    marks: window.__cl.marks,
    longTasks: window.__cl.longTasks,
    loafs: window.__cl.loafs,
    gl: { compileMs: Math.round(window.__cl.gl.compileMs), compiles: window.__cl.gl.compiles, firstDraws: window.__cl.gl.firstDraws },
    geo: window.__cl.geo,
    events: window.__cl.events,
    frames: window.__cl.frames,
    programs: typeof window.__programs === 'function' ? window.__programs().length : null,
    zoom: window.__map ? window.__map.getZoom() : (window.__mapEarly?.getZoom() ?? null),
    zoomAtMade: window.__cl.zoomAtMade ?? null,
    timeOrigin: performance.timeOrigin,
    now: performance.now(),
    nav: (() => {
      const n = performance.getEntriesByType('navigation')[0];
      return n ? { ttfb: Math.round(n.responseStart), dcl: Math.round(n.domContentLoadedEventEnd), load: Math.round(n.loadEventEnd) } : null;
    })(),
    resources: performance.getEntriesByType('resource').map((r) => ({
      name: r.name.replace(/^https:\/\/[^/]+/, ''),
      host: new URL(r.name).host,
      start: Math.round(r.startTime),
      end: Math.round(r.responseEnd),
      size: r.transferSize,
      body: r.encodedBodySize,
      initiator: r.initiatorType,
    })),
  }));

/** Waits until the routes are drawn, the map has been idle, and nothing ran or loaded for 2 s. */
async function settle(page, { tap } = {}) {
  const t0 = Date.now();
  let tapped = false;
  let tapInfo = null;
  for (;;) {
    await sleep(tap && !tapped ? 30 : 250);
    let st;
    try {
      st = await page.evaluate(() => ({
        marks: window.__cl.marks,
        lastLong: window.__cl.longTasks.at(-1),
        now: performance.now(),
        timeOrigin: performance.timeOrigin,
      }));
    } catch {
      continue;
    }
    if (tap && !tapped && st.marks.routesDrawn !== undefined) {
      tapped = true;
      tapInfo = await tapRoute(page);
    }
    const quietJs = !st.lastLong || st.now - (st.lastLong.start + st.lastLong.dur) > 2000;
    const lastReq = LOG.length ? Math.max(...LOG.map((e) => e.end ?? e.start)) : 0;
    const quietNet = STAGING || Date.now() - lastReq > 2000;
    if (STAGING && st.marks.loadingGone !== undefined && st.now - st.marks.loadingGone > 6000) return { capped: false, tapInfo, settledAt: Math.round(st.now) };
    const done = st.marks.routesDrawn !== undefined && st.marks.firstIdle !== undefined && (!tap || st.marks.cardShown !== undefined || Date.now() - t0 > 20000);
    if (done && quietJs && quietNet) return { capped: false, tapInfo, settledAt: Math.round(st.now) };
    if (Date.now() - t0 > link.cap) return { capped: true, tapInfo, settledAt: Math.round(st.now) };
  }
}

/** A finger on a route, at once: a spot where only one route's hit area is, above the sheet. */
async function tapRoute(page) {
  let dismissed = null;
  const box = await page.evaluate(() => {
    const b = [...document.querySelectorAll('[data-testid=install-prompt] button')].find((x) => /later/i.test(x.textContent ?? ''));
    if (!b) return null;
    const r = b.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  });
  if (box) {
    await page.touchscreen.tap(box.x, box.y);
    dismissed = await page.evaluate(() => Math.round(performance.now()));
    for (let i = 0; i < 50; i++) {
      if (!(await page.evaluate(() => !!document.querySelector('[data-testid=install-prompt]')))) break;
      await sleep(50);
    }
  }
  let spot = null;
  for (let i = 0; i < 40 && !spot; i++) {
    spot = await findSpot(page);
    if (!spot) await sleep(100);
  }
  if (!spot) return { spot: null, err: await page.evaluate(() => [window.__cl.qrfError ?? null, window.__cl.spotDebug]) };
  const at = await page.evaluate(() => Math.round(performance.now()));
  await page.touchscreen.tap(spot.x, spot.y);
  return { spot, dismissed, at };
}

function findSpot(page) {
  return page.evaluate(() => {
    const m = window.__mapEarly;
    if (!m) return null;
    const h = innerHeight;
    let any = null;
    for (let y = 200; y < h * 0.55; y += 16) {
      for (let x = 40; x < innerWidth - 40; x += 16) {
        let f;
        try {
          f = m.queryRenderedFeatures([[x - 8, y - 8], [x + 8, y + 8]], { layers: ['saved-routes-hit'] });
        } catch (e) {
          window.__cl.qrfError = String(e);
          continue;
        }
        if (!f.length) continue;
        if (document.elementFromPoint(x, y)?.tagName !== 'CANVAS') continue;
        const ids = new Set(f.map((g) => g.properties?.routeId ?? g.properties?.id ?? g.id));
        any ??= { x, y, n: ids.size };
        if (ids.size === 1) return { x, y, n: 1 };
      }
    }
    if (!any) window.__cl.spotDebug = { hits: m.queryRenderedFeatures({ layers: ['saved-routes-hit'] }).length, layer: !!m.getLayer('saved-routes-hit'), el: document.elementFromPoint(200, 300)?.outerHTML.slice(0, 200), zoom: m.getZoom() };
    return any;
  });
}

/** "Turn on my location", with location already allowed: the tap → the app asks → the first fix → the camera there. */
async function locateMe(page) {
  const later = page.locator('[data-testid=install-prompt]').getByRole('button', { name: /later|not now/i });
  if (await later.count()) await later.first().tap();
  await sleep(500);
  const button = page.getByRole('button', { name: /Turn on my location|Show where I am/ }).first();
  if (!(await button.count())) return { missing: true };
  const before = await page.evaluate(() => {
    const m = window.__map;
    window.__cl.cameraAt = null;
    m?.once('moveend', () => (window.__cl.cameraAt = Math.round(performance.now())));
    return Math.round(performance.now());
  });
  await button.tap({ timeout: 5000 }).catch(() => {});
  for (let i = 0; i < 60; i++) {
    await sleep(250);
    const st = await page.evaluate(() => ({ m: window.__cl.marks, cam: window.__cl.cameraAt }));
    if (st.m.gpsFix !== undefined && st.cam) return { tap: before, asked: st.m.gpsAsked - before, fix: st.m.gpsFix - before, camera: st.cam - before };
  }
  const st = await page.evaluate(() => ({ m: window.__cl.marks, cam: window.__cl.cameraAt }));
  return { tap: before, asked: st.m.gpsAsked !== undefined ? st.m.gpsAsked - before : null, fix: st.m.gpsFix !== undefined ? st.m.gpsFix - before : null, camera: st.cam ? st.cam - before : null };
}

async function swReady(page, capMs = 120000) {
  const t0 = Date.now();
  for (;;) {
    const st = await page
      .evaluate(async () => {
        const r = await navigator.serviceWorker?.getRegistration();
        return { active: !!r?.active, installing: !!r?.installing || !!r?.waiting };
      })
      .catch(() => ({}));
    const lastReq = LOG.length ? Math.max(...LOG.map((e) => e.end ?? e.start)) : 0;
    if (st.active && !st.installing && Date.now() - lastReq > 3000) return Date.now() - t0;
    if (Date.now() - t0 > capMs) return null;
    await sleep(500);
  }
}

async function visit(kind, userDir, { geo, offline = false, profile = false }) {
  LINK.rttMs = link.rttMs;
  LINK.bytesPerSecond = link.bytesPerSecond;
  LINK.offline = offline;
  if (STAGING) LINK.rttMs = 0;
  const { ctx, page, cdp } = await open(userDir, { geo });
  if (offline) await ctx.setOffline(true);
  if (profile) {
    await cdp.send('Profiler.enable');
    await cdp.send('Profiler.setSamplingInterval', { interval: 500 });
    await cdp.send('Profiler.start');
  }
  const errors = [];
  const pw = [];
  if (STAGING)
    ctx.on('requestfinished', async (r) => {
      const t = r.timing();
      const sz = await r.sizes().catch(() => null);
      pw.push({ url: r.url().replace(/\?.*$/, ''), start: t.startTime, dns: t.domainLookupEnd - t.domainLookupStart, connect: t.connectEnd - t.connectStart, ttfb: t.responseStart - t.requestStart, end: t.responseEnd, bytes: sz ? sz.responseBodySize + sz.responseHeadersSize : null, fromSW: r.serviceWorker ? true : false });
    });
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 300)));
  clearLog();
  await page.goto(SITE, { waitUntil: 'commit' }).catch((e) => errors.push(String(e).slice(0, 200)));
  const s = await settle(page, { tap: TAP && !offline });
  let profileFile = null;
  if (profile) {
    const { profile: p } = await cdp.send('Profiler.stop');
    profileFile = join(HERE, 'results', `profile-${deviceName}-${net}-${CPU}x-${kind}.cpuprofile`);
    writeFileSync(profileFile, JSON.stringify(p));
  }
  const state = await readState(page);
  const requests = LOG.map((e) => ({ ...e, start: Math.round(e.start - state.timeOrigin), firstByte: e.firstByte && Math.round(e.firstByte - state.timeOrigin), end: e.end && Math.round(e.end - state.timeOrigin) }));
  let locate = null;
  if (TAP && kind === 'return') locate = await locateMe(page);
  let sw = null;
  if (kind === 'first' && !STAGING) {
    const pageReqs = LOG.length;
    const swMs = await swReady(page);
    sw = {
      readyAfterSettleMs: swMs,
      requests: LOG.slice(pageReqs).map((e) => ({ ...e, start: Math.round(e.start - state.timeOrigin), end: e.end && Math.round(e.end - state.timeOrigin) })),
    };
  }
  await ctx.close();
  return { kind, ...s, ...state, requests, sw, errors, profileFile, locate, pw };
}

mkdirSync(join(HERE, 'results'), { recursive: true });
const cell = `${process.env.TAG ?? ''}${STAGING ? 'staging-' : ''}${deviceName}-${net}-${CPU}x${TAP ? '-tap' : ''}`;
const out = { cell, device: deviceName, net, cpu: CPU, tap: TAP, staging: STAGING, at: new Date().toISOString(), runs: [] };
for (let i = 0; i < RUNS; i++) {
  const userDir = mkdtempSync(join(tmpdir(), 'cl-'));
  const run = {};
  run.first = await visit('first', userDir, { geo: false, profile: PROFILE && i === 0 });
  run.return = await visit('return', userDir, { geo: true, profile: PROFILE && i === 0 });
  if (OFFLINE) run.offline = await visit('offline', userDir, { geo: true, offline: true });
  out.runs.push(run);
  rmSync(userDir, { recursive: true, force: true });
  const f = run.first.marks;
  const r = run.return.marks;
  console.log(`${cell} run ${i + 1}: first fcp ${f.fcp} map ${f.basemapDrawn} routes ${f.routesDrawn} card ${f.cardShown ?? '-'} | return fcp ${r.fcp} map ${r.basemapDrawn} routes ${r.routesDrawn} card ${r.cardShown ?? '-'}${run.offline ? ` | offline routes ${run.offline.marks.routesDrawn} map ${run.offline.marks.basemapDrawn}` : ''}`);
}
writeFileSync(join(HERE, 'results', `${cell}.json`), JSON.stringify(out));
for (const s of servers) s.close();
process.exit(0);

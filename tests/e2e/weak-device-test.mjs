// The public map on a weak device: a budget phone's slow processor and dense screen, its graphics
// chip taking the map's drawing away (a lost WebGL context, as Android does under memory
// pressure), a laptop trackpad's pinch, and a browser zoomed to 150%.
//
//   node tests/e2e/weak-device-test.mjs      against http://localhost:5173
//
// What it proves: on a 390×844 phone at 3× with the processor 4× slower, the map opens, draws and
// follows a drag; once its WebGL context is lost and given back, it draws its routes again and
// still follows a drag. On a laptop, a trackpad's pinch (Ctrl with small wheels, as a Windows
// precision touchpad sends it) zooms in by a finite amount on the map's own trackpad wheel, and a
// two-finger swipe after it still pans; no camera value turns NaN. At 150% browser zoom the map
// opens and draws. On every page, no page error, and none naming NaN: a pinch step read as NaN
// throws "Invalid LngLat (NaN, NaN)" and leaves the camera stuck, the map blank at the next redraw.
import { chromium } from 'playwright';
import { BASE, emptyMapPoint, harness, mapIdle } from './lib/harness.mjs';
import { camera, drag, drawn, isFiniteCamera, loseAndRestore, moved } from './lib/weak-device.mjs';

const { check, tally } = harness();

/** How much slower the processor runs: Chrome's own setting for a mid-range phone. */
const CPU_SLOWDOWN = 4;
/** A throttled page's opening, on a runner: well past the 7 s scale-test holds a fast one to. */
const OPEN_MS = 120_000;
/** A pinch's wheels: small steps, read as a trackpad's (wheel-device.ts), negative to spread. */
const PINCH_WHEELS = 20;
const PINCH_STEP_PX = -5;

const b = await chromium.launch();

/** The public map opened and at rest in a fresh context, its errors gathered. */
const open = async (options, { cpuSlowdown = 1 } = {}) => {
  const context = await b.newContext(options);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text().slice(0, 160)));
  const cdp = await context.newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpuSlowdown });
  await page.goto(`${BASE}/`, { waitUntil: 'load', timeout: OPEN_MS });
  await page.waitForFunction(() => window.__map?.loaded(), null, { timeout: OPEN_MS });
  await mapIdle(page, OPEN_MS / 2);
  return { context, page, errors };
};

/** Whether the map comes to rest: what was not, when it does not, for a check to name. */
const rests = (page) =>
  mapIdle(page, 30_000).then(
    () => null,
    (e) => e.message,
  );

const errorChecks = (name, errors) => {
  check(`${name}: nothing names NaN`, !errors.some((e) => /NaN/.test(e)), errors.join(' | '));
  check(`${name}: no page errors`, errors.length === 0, errors.slice(0, 3).join(' | '));
};

// 1. A budget phone: 390×844 at 3×, the processor 4× slower.
{
  const phone = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true };
  const { context, page, errors } = await open(
    { ...phone, hasTouch: true },
    { cpuSlowdown: CPU_SLOWDOWN },
  );
  const first = await drawn(page);
  check('phone: the map draws', first.colours > 1 && first.routes > 0, JSON.stringify(first));
  const d1 = await drag(page);
  check('phone: a drag moves the map', moved(d1.before, d1.after) > 0, JSON.stringify(d1));
  const { lost, restored } = await loseAndRestore(page);
  check('phone: the map hears its WebGL context lost and given back', lost && restored);
  await page.waitForFunction(() => window.__map?.loaded(), null, { timeout: OPEN_MS });
  await mapIdle(page, OPEN_MS / 2);
  const again = await drawn(page);
  check(
    'phone: it draws its routes again',
    again.colours > 1 && again.routes > 0,
    JSON.stringify(again),
  );
  const d2 = await drag(page);
  check('phone: and a drag still moves it', moved(d2.before, d2.after) > 0, JSON.stringify(d2));
  check('phone: the camera stays finite', isFiniteCamera(d2.after), JSON.stringify(d2.after));
  errorChecks('phone', errors);
  await context.close();
}

// 2. A laptop's trackpad: a pinch, then a two-finger swipe.
{
  const { context, page, errors } = await open({ viewport: { width: 1280, height: 800 } });
  await page.evaluate(() => {
    window.__trackpadMoves = 0;
    window.__map.on('move', (e) => 'trackpadStep' in e && window.__trackpadMoves++);
  });
  const at = await emptyMapPoint(page);
  check('laptop: an empty point on the map to pinch at', !!at);
  const before = await camera(page);
  await page.mouse.move(at?.x ?? 900, at?.y ?? 400);
  await page.keyboard.down('Control');
  for (let i = 0; i < PINCH_WHEELS; i++) await page.mouse.wheel(0, PINCH_STEP_PX);
  await page.keyboard.up('Control');
  const unrest = await rests(page);
  check('laptop: the camera comes to rest after the pinch', !unrest, unrest ?? '');
  const pinched = await camera(page);
  const zoomed = pinched.zoom - before.zoom;
  check(
    'laptop: the pinch zooms in by a finite amount',
    Number.isFinite(zoomed) && zoomed > 0.1,
    `${before.zoom} → ${pinched.zoom}`,
  );
  check(
    "laptop: on the map's own trackpad wheel",
    (await page.evaluate(() => window.__trackpadMoves)) > 0,
  );
  check('laptop: the centre stays finite', isFiniteCamera(pinched), JSON.stringify(pinched));
  for (let i = 0; i < 10; i++) await page.mouse.wheel(4, 6);
  await rests(page);
  const swiped = await camera(page);
  check(
    'laptop: a swipe after it still pans',
    moved(pinched, swiped) > 0 && isFiniteCamera(swiped),
    JSON.stringify(swiped),
  );
  const drawnAfter = await drawn(page);
  check('laptop: the map still draws', drawnAfter.colours > 1, JSON.stringify(drawnAfter));
  errorChecks('laptop', errors);
  await context.close();
}

// 3. The laptop's browser at 150%: the page 1280 / 1.5 wide, drawn at 1.5×.
{
  const zoomed = { viewport: { width: 853, height: 533 }, deviceScaleFactor: 1.5 };
  const { context, page, errors } = await open(zoomed);
  const at150 = await drawn(page);
  check('150%: the map draws', at150.colours > 1 && at150.routes > 0, JSON.stringify(at150));
  errorChecks('150%', errors);
  await context.close();
}

await b.close();
tally();

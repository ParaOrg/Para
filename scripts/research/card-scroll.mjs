// How smoothly the route list scrolls on a budget phone: the public map at 390×844, 3× pixels,
// touch, the processor 4× slower, the list opened where the most routes meet and raised to full
// height, then flicked up and down by a finger (DevTools' touch events, which go through the same
// input path a real finger's do, blocking listeners and all).
//
//   node scripts/research/card-scroll.mjs        against the dev server (PARA_BASE, or :5173)
//
//   RUNS       how many times each probe runs, in turn with the others (3 by default)
//   PROBES     which probes, comma-separated (all of them by default): see PROBES below
//
// What it reads, per probe, from a Chrome trace of the scrolling alone and from the page:
//   start      a gesture's first scroll on screen, from the finger's first move (EventLatency
//                FIRST_GESTURE_SCROLL_UPDATE: input to the frame that shows it), p50 / max ms
//   update     every later scroll step, input to the frame that shows it, p50 / p95 ms
//   dropped    the compositor's frames dropped, of those it meant to draw (PipelineReporter)
//   main       the page's main thread: busy ms, tasks over 50 ms, its longest
//   raster     the raster threads' busy ms (RasterTask): what drawing the list's strips costs,
//                afresh as they come into sight or as what they hold changes (a card pressed)
//   missing    frames shown with a strip not yet drawn (checkerboarded)
//   raf        the main thread's frames: p95 gap ms, share over 33 ms
//   map        the map's own frames drawn ('render') while the list scrolls
//   heard      a gesture's first scroll as the page hears it: touchstart to the first scroll event
//   commits    React commits, ResizeObserver callbacks and long animation frames while it scrolls
// Every probe changes one thing in the page, so its numbers beside the baseline's say what that
// thing costs. Nothing in it is a pass or a fail: it is a measure, for a person to read.
import { chromium } from 'playwright';

import { BASE, cardsSettled, mapIdle } from '../../tests/e2e/lib/harness.mjs';

const RUNS = Number(process.env.RUNS ?? 3);
const CPU_SLOWDOWN = 4;
const OPEN_MS = 120_000;
const PHONE = {
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 3,
  isMobile: true,
  hasTouch: true,
};
const LIST = '[data-testid="chooser"]:not([hidden])';
const CARD = `${LIST} [data-testid="chooser-origin"]`;

/**
 * Each probe: `init`, set before the page loads (what only a fresh page can change), and `on` /
 * `off`, run in the page around the measure (what a loaded page can toggle).
 */
const PROBES = {
  baseline: {},
  // H1: touchmove/touchend listeners made passive, so they hold no scroll back: every one on an
  // element, the sheet's alone (use-sheet-pull), or the map's alone (MapLibre's own).
  passive: { init: 'passive' },
  'passive-sheet': { init: 'passive-sheet' },
  'passive-map': { init: 'passive-map' },
  // H2: what each card paints, taken away one kind at a time.
  'no-blob': { css: `${CARD} > img { display: none !important; }` },
  'no-shadow': { css: `${CARD} > span[aria-hidden] { box-shadow: none !important; }` },
  'no-mask': {
    css: `${LIST} .route-end-point-line { mask-image: none !important; -webkit-mask-image: none !important; }`,
  },
  // The cards' glow as it was: each Blob the SVG itself, the inverse one's 2 px CSS blur on it.
  'svg-blob': { svgBlob: true },
  // H3: the map stops drawing under the list.
  'no-map': { pauseMap: true },
  // H5: the cards out of sight skipped in layout and paint.
  'cv-auto': {
    css: `${CARD} { content-visibility: auto; contain-intrinsic-size: auto 240px; }`,
  },
};
const chosen = (process.env.PROBES ?? Object.keys(PROBES).join(','))
  .split(',')
  .map((p) => p.trim())
  .filter((p) => p in PROBES);

/** Set before anything of the page runs: counters, and the passive listeners for that probe. */
function instrument(mode) {
  const probe = { on: false, commits: 0, ro: 0, loaf: [], mapFrames: 0, starts: [] };
  window.__probe = probe;
  // A finger's first scroll as the page hears it: from its touchstart to the first scroll event.
  let downAt = null;
  const hear = { capture: true, passive: true };
  window.addEventListener('touchstart', (e) => (downAt = e.timeStamp), hear);
  window.addEventListener(
    'scroll',
    (e) => {
      if (downAt === null) return;
      if (probe.on) probe.starts.push(Math.round(e.timeStamp - downAt));
      downAt = null;
    },
    hear,
  );
  // A stand-in for React's DevTools hook, which React tells of every commit.
  window.__REACT_DEVTOOLS_GLOBAL_HOOK__ = {
    renderers: new Map(),
    supportsFiber: true,
    inject: () => 1,
    onScheduleFiberRoot() {},
    onCommitFiberRoot() {
      if (probe.on) probe.commits++;
    },
    onCommitFiberUnmount() {},
  };
  const Observer = window.ResizeObserver;
  window.ResizeObserver = class extends Observer {
    constructor(callback) {
      super((...args) => {
        if (probe.on) probe.ro++;
        return callback(...args);
      });
    }
  };
  new PerformanceObserver((list) => {
    if (probe.on) for (const e of list.getEntries()) probe.loaf.push(Math.round(e.duration));
  }).observe({ type: 'long-animation-frame', buffered: false });
  if (!mode) return;
  const isTarget = (el) =>
    mode === 'passive' ||
    (mode === 'passive-sheet' && !!el.closest('[role="dialog"]')) ||
    (mode === 'passive-map' && !!el.closest('.maplibregl-map'));
  const add = EventTarget.prototype.addEventListener;
  EventTarget.prototype.addEventListener = function (type, listener, options) {
    const isTouch = ['touchmove', 'touchend', 'touchcancel'].includes(type);
    if (isTouch && this instanceof Element && isTarget(this)) {
      const capture = typeof options === 'object' ? !!options?.capture : !!options;
      const base = typeof options === 'object' && options ? options : {};
      return add.call(this, type, listener, { ...base, capture, passive: true });
    }
    return add.call(this, type, listener, options);
  };
}

/** The point on the routes in sight where the most of them pass, as phone-test finds it. */
const busiestPoint = (page) =>
  page.evaluate(() => {
    const m = window.__map;
    const ids = m
      .getStyle()
      .layers.filter((l) => l.source === 'saved-routes' && l.type === 'line')
      .map((l) => l.id);
    let best = null;
    for (let x = 60; x < innerWidth - 70; x += 8)
      for (let y = 120; y < innerHeight * 0.55; y += 8) {
        const box = [
          [x - 3, y - 3],
          [x + 3, y + 3],
        ];
        const n = new Set(m.queryRenderedFeatures(box, { layers: ids }).map((f) => f.properties.id))
          .size;
        if (!best || n > best.n) best = { x, y, n };
      }
    return best;
  });

/** A finger on the page, through DevTools, moved in steps and held before it lifts: no throw. */
const fingerDrag = async (cdp, page, x, y, dy) => {
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  for (let i = 1; i <= 12; i++) {
    const at = { x, y: y + (dy * i) / 12 };
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [at] });
    await page.waitForTimeout(16);
  }
  await page.waitForTimeout(300);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
};

const snapOf = (page) => page.locator(LIST).getAttribute('data-snap');

/** The list opened at the busiest point and raised to full height; null and why when it is not. */
const openListAtFull = async (page, cdp) => {
  const at = await busiestPoint(page);
  if (!at?.n) return { why: 'no route in sight' };
  const box = await page.locator('canvas.maplibregl-canvas').boundingBox();
  await page.touchscreen.tap(box.x + at.x, box.y + at.y);
  await page.locator(LIST).waitFor({ state: 'visible', timeout: 20_000 });
  await cardsSettled(page, 20_000).catch(() => {});
  for (let i = 0; i < 4 && (await snapOf(page)) !== 'full'; i++) {
    const top = (await page.locator(LIST).boundingBox()).y;
    await fingerDrag(cdp, page, 200, Math.max(top + 40, 120), -Math.max(top, 300));
    await cardsSettled(page, 20_000).catch(() => {});
  }
  const snap = await snapOf(page);
  if (snap !== 'full') return { why: `the list rests at ${snap}, not full` };
  const shape = await page.evaluate((sel) => {
    const body = document.querySelector(`${sel} [data-sheet-content]`).lastElementChild;
    const under = (y) => {
      const el = document.elementFromPoint(195, y);
      return el?.closest('[data-testid]')?.getAttribute('data-testid') ?? el?.tagName ?? 'nothing';
    };
    return {
      under: [under(300), under(700)],
      cards: document.querySelectorAll(`${sel} [data-testid="chooser-origin"]`).length,
      nodes: body.querySelectorAll('*').length,
      room: body.scrollHeight - body.clientHeight,
    };
  }, LIST);
  return { ...shape, routesAtTap: at.n };
};

/** The probe's change, made in the loaded page; what undoes it. */
const applyProbe = (page, probe) =>
  page.evaluate(
    ({ css, pauseMap, svgBlob }) => {
      const swapped = [];
      for (const img of svgBlob
        ? document.querySelectorAll('[data-testid="chooser-origin"] > img')
        : []) {
        swapped.push([img, img.src]);
        img.src = img.src.replace(/\.webp$/, '.svg');
        if (img.src.includes('inverse')) img.style.filter = 'blur(2px)';
      }
      const style = document.createElement('style');
      style.textContent = css ?? '';
      document.head.append(style);
      const m = window.__map;
      const render = m._render;
      const repaint = m.triggerRepaint;
      if (pauseMap) {
        m._render = function () {
          return this;
        };
        m.triggerRepaint = () => {};
      }
      window.__undoProbe = () => {
        for (const [img, src] of swapped) Object.assign(img, { src }).style.filter = '';
        style.remove();
        m._render = render;
        m.triggerRepaint = repaint;
      };
    },
    { css: probe.css, pauseMap: !!probe.pauseMap, svgBlob: !!probe.svgBlob },
  );

const BODY = `${LIST} [data-sheet-content] > div:last-child`;

/**
 * A finger's flick through DevTools' touch events, as a person's reaches the page: down on the
 * list, 20 moves of 22 px a frame apart, and lifted while moving, so the list flings on. (Chrome's
 * synthesizeScrollGesture sends touches that never scroll a page under touch emulation.)
 */
const flick = async (cdp, page, y, dy) => {
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 195, y }] });
  for (let i = 1; i <= 20; i++) {
    const at = { x: 195, y: y + (dy * i) / 20 };
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [at] });
    await page.waitForTimeout(16);
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
};

/**
 * The finger's flicks, up and down the list, a moment apart. Turned before an end, and never
 * pulling down at the top, where the finger would take the sheet instead of the list.
 */
const scrollUpAndDown = async (page, cdp, gestures = 12) => {
  let isDown = true;
  const moved = [];
  for (let i = 0; i < gestures; i++) {
    const { top, room } = await page.evaluate((sel) => {
      const b = document.querySelector(sel);
      return { top: b.scrollTop, room: b.scrollHeight - b.clientHeight - b.scrollTop };
    }, BODY);
    if (isDown && room < 500) isDown = false;
    else if (!isDown && top < 700) isDown = true;
    await flick(cdp, page, isDown ? 700 : 260, isDown ? -440 : 440);
    await page.waitForTimeout(400);
    const after = await page.evaluate((sel) => document.querySelector(sel).scrollTop, BODY);
    moved.push(Math.round(after - top));
  }
  await page.waitForTimeout(1000);
  return moved;
};

const CATEGORIES = [
  'devtools.timeline',
  'disabled-by-default-devtools.timeline',
  'disabled-by-default-devtools.timeline.frame',
  'benchmark',
  'input',
  'latencyInfo',
  'toplevel',
  'cc',
].join(',');

const pct = (xs, p) => {
  if (xs.length === 0) return NaN;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))];
};

/** What the trace says of the scrolling: latencies, frames, and each thread's work. */
const readTrace = (buffer) => {
  const { traceEvents: events } = JSON.parse(buffer.toString());
  const threads = new Map();
  for (const e of events)
    if (e.ph === 'M' && e.name === 'thread_name') threads.set(`${e.pid}:${e.tid}`, e.args.name);
  const named = (e) => threads.get(`${e.pid}:${e.tid}`) ?? '';
  // The page's renderer: the main thread with the most work in the trace.
  const busy = new Map();
  for (const e of events)
    if (e.ph === 'X' && named(e) === 'CrRendererMain')
      busy.set(e.pid, (busy.get(e.pid) ?? 0) + (e.dur ?? 0));
  const pid = [...busy.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  const open = new Map();
  const latency = {};
  const frames = {};
  const samples = {};
  let checkered = 0;
  for (const e of events) {
    if (e.name !== 'EventLatency' && e.name !== 'PipelineReporter') continue;
    const key = `${e.name}:${e.pid}:${e.id ?? e.id2?.local ?? e.id2?.global}`;
    if (e.ph === 'b') open.set(key, e);
    else if (e.ph === 'e' && open.has(key)) {
      const begin = open.get(key);
      open.delete(key);
      const ms = (e.ts - begin.ts) / 1000;
      const args = { ...begin.args, ...e.args };
      samples[e.name] ??= JSON.stringify(args).slice(0, 400);
      if (e.name === 'EventLatency') {
        const type = args.event_latency?.event_type ?? args.data?.event_type ?? 'unknown';
        (latency[type] ??= []).push(ms);
      } else {
        const reporter = args.frame_reporter ?? args.chrome_frame_reporter ?? {};
        const state = reporter.state ?? 'unknown';
        frames[state] = (frames[state] ?? 0) + 1;
        if (reporter.checkerboarded_needs_raster || reporter.has_missing_content) checkered++;
      }
    }
  }
  let mainMs = 0;
  let longTasks = 0;
  let longest = 0;
  let rasterMs = 0;
  let rasterTasks = 0;
  let rasterMax = 0;
  const mainByName = {};
  const byThread = {};
  for (const e of events) {
    if (e.ph === 'X' && e.dur) {
      const t = `${e.pid === pid ? 'page' : e.pid} ${named(e)} ${e.name}`;
      byThread[t] = (byThread[t] ?? 0) + e.dur / 1000;
    }
  }
  for (const e of events) {
    if (e.ph !== 'X' || e.pid !== pid) continue;
    const thread = named(e);
    const ms = (e.dur ?? 0) / 1000;
    if (thread === 'CrRendererMain') {
      mainByName[e.name] = (mainByName[e.name] ?? 0) + ms;
      if (e.name === 'ThreadControllerImpl::RunTask' || e.name === 'RunTask') {
        mainMs += ms;
        longest = Math.max(longest, ms);
        if (ms > 50) longTasks++;
      }
    }
    if (e.name === 'RasterTask') {
      rasterMs += ms;
      rasterTasks++;
      rasterMax = Math.max(rasterMax, ms);
    }
  }
  const top = Object.entries(mainByName)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12)
    .map(([n, ms]) => `${n} ${Math.round(ms)}`);
  const threadTop = Object.entries(byThread)
    .filter(([t]) => !/CrRendererMain/.test(t))
    .sort((a, b) => b[1] - a[1])
    .slice(0, 15)
    .map(([n, ms]) => `${n} ${Math.round(ms)}`);
  return {
    latency,
    frames,
    checkered,
    mainMs,
    longTasks,
    longest,
    rasterMs,
    rasterTasks,
    rasterMax,
    top,
    samples,
    threadTop,
  };
};

/** One measure: the probe on, the trace and the page's counters around the gestures, then off. */
const measure = async (browser, page, cdp, name) => {
  const probe = PROBES[name];
  await applyProbe(page, probe);
  await page.evaluate((sel) => {
    document.querySelector(sel).scrollTop = 0;
  }, BODY);
  await page.waitForTimeout(1500);
  await page.evaluate(() => {
    const p = window.__probe;
    Object.assign(p, { on: true, commits: 0, ro: 0, loaf: [], mapFrames: 0, raf: [], starts: [] });
    if (!p.counting) {
      p.counting = true;
      window.__map.on('render', () => p.on && p.mapFrames++);
    }
    const tick = (t) => {
      if (!p.on) return;
      p.raf.push(t);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  await browser.startTracing(page, { categories: CATEGORIES.split(',') });
  const moved = await scrollUpAndDown(page, cdp);
  const trace = readTrace(await browser.stopTracing());
  const counted = await page.evaluate(() => {
    const p = window.__probe;
    p.on = false;
    window.__undoProbe?.();
    const gaps = p.raf.slice(1).map((t, i) => t - p.raf[i]);
    const { commits, ro, loaf, mapFrames, starts } = p;
    return { commits, ro, loaf, mapFrames, gaps, starts };
  });
  const snap = await snapOf(page);
  return { name, snap, moved, ...trace, ...counted };
};

const open = async (browser, mode) => {
  const context = await browser.newContext(PHONE);
  const page = await context.newPage();
  await page.addInitScript(instrument, mode);
  const cdp = await context.newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU_SLOWDOWN });
  await page.goto(`${BASE}/`, { waitUntil: 'load', timeout: OPEN_MS });
  await page.waitForFunction(() => window.__map?.loaded(), null, { timeout: OPEN_MS });
  await mapIdle(page, OPEN_MS / 2);
  const list = await openListAtFull(page, cdp);
  return { context, page, cdp, list };
};

const row = (r) => {
  const start = r.latency.FIRST_GESTURE_SCROLL_UPDATE ?? [];
  const update = r.latency.GESTURE_SCROLL_UPDATE ?? [];
  const fling = r.latency.INERTIAL_GESTURE_SCROLL_UPDATE ?? [];
  const drawnFrames = Object.values(r.frames).reduce((a, b) => a + b, 0);
  const dropped = r.frames.STATE_DROPPED ?? 0;
  const f = (n) => (Number.isFinite(n) ? Math.round(n) : '-');
  return [
    r.name.padEnd(10),
    `start ${f(pct(start, 50))}/${f(Math.max(...start))}`.padEnd(15),
    `update ${f(pct(update, 50))}/${f(pct(update, 95))}`.padEnd(15),
    `fling ${f(pct(fling, 50))}/${f(pct(fling, 95))}`.padEnd(14),
    `dropped ${dropped}/${drawnFrames}`.padEnd(15),
    `main ${f(r.mainMs)} (${r.longTasks}>50, max ${f(r.longest)})`.padEnd(28),
    `raster ${f(r.rasterMs)} (${r.rasterTasks}, max ${f(r.rasterMax)})`.padEnd(24),
    `missing ${r.checkered}`.padEnd(11),
    `raf p95 ${f(pct(r.gaps, 95))} >33 ${f((100 * r.gaps.filter((g) => g > 33).length) / Math.max(1, r.gaps.length))}%`.padEnd(
      22,
    ),
    `map ${r.mapFrames}`.padEnd(8),
    `heard ${f(pct(r.starts, 50))}/${f(Math.max(...r.starts))}`.padEnd(14),
    `commits ${r.commits} ro ${r.ro} loaf ${r.loaf.length}`,
    r.snap === 'full' ? '' : `  (sheet left full: ${r.snap})`,
  ].join(' ');
};

const browser = await chromium.launch();
const results = [];
for (let run = 1; run <= RUNS; run++) {
  // The probes that need a fresh page each get one; the rest share a page, baseline first and last.
  const fresh = chosen.filter((n) => PROBES[n].init);
  const shared = chosen.filter((n) => !PROBES[n].init);
  for (const [mode, names] of [
    ['', shared.length ? [...shared, 'baseline'] : []],
    ...fresh.map((n) => [PROBES[n].init, [n]]),
  ]) {
    if (names.length === 0) continue;
    const { context, page, cdp, list } = await open(browser, mode);
    console.log(`run ${run}${mode ? ` (${mode})` : ''}: ${JSON.stringify(list)}`);
    if (list.why) {
      await context.close();
      continue;
    }
    for (const name of names) {
      const r = await measure(browser, page, cdp, name);
      results.push(r);
      console.log(`  ${row(r)}`);
      if (run === 1 && name === names[0]) {
        console.log(`    main thread, ms by event: ${r.top.join(', ')}`);
        console.log(
          `    latency kinds: ${JSON.stringify(Object.fromEntries(Object.entries(r.latency).map(([k, v]) => [k, v.length])))}`,
        );
        console.log(`    frames: ${JSON.stringify(r.frames)}; loaf ms: ${r.loaf.join(' ')}`);
        console.log(`    moved: ${r.moved.join(' ')}`);
        console.log(`    other threads, ms by event: ${r.threadTop.join(', ')}`);
        for (const [k, v] of Object.entries(r.samples)) console.log(`    ${k} args: ${v}`);
      }
    }
    await context.close();
  }
}
await browser.close();

console.log('\nEvery run, pooled per probe:');
for (const name of chosen) {
  const rs = results.filter((r) => r.name === name);
  if (rs.length === 0) continue;
  const pool = (key) => rs.flatMap((r) => r.latency[key] ?? []);
  const sum = (f) => rs.reduce((a, r) => a + f(r), 0);
  const merged = {
    name,
    snap: 'full',
    latency: {
      FIRST_GESTURE_SCROLL_UPDATE: pool('FIRST_GESTURE_SCROLL_UPDATE'),
      GESTURE_SCROLL_UPDATE: pool('GESTURE_SCROLL_UPDATE'),
      INERTIAL_GESTURE_SCROLL_UPDATE: pool('INERTIAL_GESTURE_SCROLL_UPDATE'),
    },
    frames: {
      STATE_DROPPED: sum((r) => r.frames.STATE_DROPPED ?? 0),
      all: sum((r) => Object.values(r.frames).reduce((a, b) => a + b, 0)),
    },
    mainMs: sum((r) => r.mainMs) / rs.length,
    longTasks: sum((r) => r.longTasks),
    longest: Math.max(...rs.map((r) => r.longest)),
    rasterMs: sum((r) => r.rasterMs) / rs.length,
    rasterTasks: Math.round(sum((r) => r.rasterTasks) / rs.length),
    rasterMax: Math.max(...rs.map((r) => r.rasterMax)),
    checkered: sum((r) => r.checkered),
    gaps: rs.flatMap((r) => r.gaps),
    mapFrames: Math.round(sum((r) => r.mapFrames) / rs.length),
    commits: Math.round(sum((r) => r.commits) / rs.length),
    ro: Math.round(sum((r) => r.ro) / rs.length),
    loaf: rs.flatMap((r) => r.loaf),
    starts: rs.flatMap((r) => r.starts),
  };
  // The row adds every state up: `all` already holds the dropped ones.
  merged.frames.all -= merged.frames.STATE_DROPPED;
  console.log(`  ${row(merged)}  (${rs.length} runs)`);
}

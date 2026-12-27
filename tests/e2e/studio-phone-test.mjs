// The studio's drawing by finger: /studio/?e2e=1 as a phone, 390×844, touch
// only.
//
//   npm run dev                                (in another terminal)
//   node tests/e2e/studio-phone-test.mjs
//
// Taps go through Playwright's touchscreen; drags, long-presses and pinches
// are real touch events sent through the DevTools protocol, so MapLibre sees
// what a phone sends it. Points are put down on the pinned subject line
// (lib/subject-line.mjs), on its own vertices, so the router has a road to snap to. The
// router's requests are counted as the browser sends them (or as Node serves
// them, with PARA_NODE_FETCH=1). Last, on made-up tables, a train's station's entry point placed,
// set and dragged by a finger, and saved; and the sheets pulled down to their small bar.
import { chromium } from 'playwright';
import { fakeStudioDb } from './lib/fake-studio-db.mjs';
import { BASE, bareStyle, harness, nodeFetch, waitForSource } from './lib/harness.mjs';
import { checkSmallSheets } from './lib/small-sheets.mjs';
import { signInAsEditor } from './lib/studio-session.mjs';
import { drawing } from './lib/studio.mjs';
import { assertNoOverview, centreIndex, subjectLine, watchOverviews } from './lib/subject-line.mjs';

const W = 390,
  H = 844;
const { check, tally } = harness({ bracketed: true });
const b = await chromium.launch();
const PHONE = {
  viewport: { width: W, height: H },
  isMobile: true,
  hasTouch: true,
  deviceScaleFactor: 3,
};
const ctx = await b.newContext(PHONE);
const page = await ctx.newPage();
const overviews = watchOverviews(page);
let routerCalls = 0;
const isRouter = (url) => /routing\.openstreetmap\.de|route\/v1\/driving/.test(url);
if (process.env.PARA_NODE_FETCH)
  await nodeFetch(page, (req) => {
    if (isRouter(req.url())) routerCalls++;
  });
else
  page.on('request', (r) => {
    if (isRouter(r.url())) routerCalls++;
  });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.addInitScript(() => {
  window.__src = async (id) => {
    const s = window.__map?.getSource(id);
    return s ? await s.getData() : null;
  };
});
const cdp = await ctx.newCDPSession(page);
const { proj, idle } = drawing(page);

const bar = page.getByTestId('point-bar');
const cp = async () =>
  page.evaluate(async () =>
    ((await window.__src('draw-points'))?.features ?? []).map((f) => f.geometry.coordinates),
  );
const segs = async () =>
  page.evaluate(async () => (await window.__src('draw-line'))?.features ?? []);
const centreNow = () =>
  page.evaluate(() => {
    const c = window.__map.getCenter();
    return [c.lng, c.lat, window.__map.getZoom()];
  });
const settle = async () => {
  await page.waitForTimeout(300);
  await idle();
  await page.waitForTimeout(300);
};
/** Metres between two [lng, lat], near enough at Manila's latitude. */
const metres = (a, b) => Math.hypot((a[0] - b[0]) * 107_600, (a[1] - b[1]) * 110_600);

let box;
const tap = (x, y) => page.touchscreen.tap(box.x + x, box.y + y);
const finger = (x, y, id = 0) => ({
  x: box.x + x,
  y: box.y + y,
  id,
  radiusX: 5,
  radiusY: 5,
  force: 1,
});
const touch = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
/** One finger from `a` to `b` in `steps` moves, then lifted. */
const drag = async (a, z, steps = 10) => {
  await touch('touchStart', [finger(...a)]);
  for (let i = 1; i <= steps; i++) {
    await touch('touchMove', [
      finger(a[0] + ((z[0] - a[0]) * i) / steps, a[1] + ((z[1] - a[1]) * i) / steps),
    ]);
    await page.waitForTimeout(16);
  }
  await touch('touchEnd', []);
};
const tapButton = async (loc) => {
  const r = await loc.first().boundingBox();
  await page.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2);
  await page.waitForTimeout(300);
};
// ✕ asks first under a finger: Discard answers it.
const discard = async () => {
  for (const t of ['Discard this route', 'Discard this hotspot']) {
    const l = page.locator(`button[title="${t}"]`);
    if (await l.count()) await tapButton(l);
  }
  const yes = page.getByRole('button', { name: 'Discard', exact: true });
  if (await yes.count()) await tapButton(yes);
  await page.evaluate(() => localStorage.removeItem('para.draft.v1'));
};

await page.goto(`${BASE}/studio/?e2e=1`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__map?.loaded(), null, { timeout: 30000 });
const saved = await waitForSource(page, 'saved-routes', 20000);
// The pinned subject line (lib/subject-line.mjs): the same roads every run.
const subject = saved?.length ? subjectLine(saved, overviews) : null;
const line = subject?.geometry.coordinates ?? [];
if (subject) {
  assertNoOverview(overviews, subject.properties.id, 'putting points on its road vertices');
}
const centre = line.length ? line[centreIndex(line)] : [121.0527, 14.6187];
box = await page.locator('canvas.maplibregl-canvas').boundingBox();
const recentre = async (zoom = 15) => {
  await page.evaluate(
    ([c, z]) => {
      window.__map.jumpTo({ center: c, zoom: z });
    },
    [centre, zoom],
  );
  await page.waitForTimeout(500);
};
// The saved route's vertices on screen, `gap` px apart, clear of the
// attribution at the top and the toolbar and its hint at the foot. The band is
// measured from the canvas centre, which recentre() puts on a saved vertex, so
// the same vertices are picked however tall the map box is: the router refuses
// a point more than 25 m from a road, and a pick that moves with the box's
// height can land on a drop point it refuses.
const ABOVE_CENTRE_PX = 282;
const BELOW_CENTRE_PX = 182;
const roadPixels = (n, gap) =>
  page.evaluate(
    ([line, n, gap, above, below]) => {
      const m = window.__map,
        { clientWidth: w, clientHeight: h } = m.getCanvas(),
        picked = [];
      for (const c of line) {
        const p = m.project(c);
        if (p.x < 40 || p.x > w - 40 || p.y < h / 2 - above || p.y > h / 2 + below) continue;
        if (picked.every(([x, y]) => Math.hypot(p.x - x, p.y - y) >= gap)) picked.push([p.x, p.y]);
        if (picked.length === n) break;
      }
      return picked;
    },
    [line, n, gap, ABOVE_CENTRE_PX, BELOW_CENTRE_PX],
  );

/** A new route of `n` points tapped down on the saved route. */
const startRoute = async (n) => {
  await discard();
  await recentre();
  await tapButton(page.getByRole('button', { name: 'New route, terminal or hintuan' }));
  await tapButton(page.getByRole('menuitem', { name: /^Route(?! from)/ }));
  for (const [x, y] of await roadPixels(n, 70)) {
    await tap(x, y);
    await page.waitForTimeout(150);
  }
  await settle();
  return cp();
};

// ---------------------------------------------------------------- taps that add
let c = await startRoute(3);
check('tapping the map adds points', c.length === 3, `${c.length} points`);
// The spot on the line farthest from every point, so the tap is on the line
// and not on a point's dot.
const dots = await Promise.all(c.map(proj));
let at = null,
  clear = 0;
for (const f of await segs())
  for (const q of f.geometry.coordinates) {
    const p = await proj(q),
      d = Math.min(...dots.map((o) => Math.hypot(o[0] - p[0], o[1] - p[1])));
    if (d > clear) {
      at = p;
      clear = d;
    }
  }
if (clear > 30) {
  await tap(...at);
  await settle();
}
c = await cp();
check(
  'tapping the line between two points inserts one',
  clear > 30 && c.length === 4,
  `${c.length} points, the tap ${clear.toFixed(0)} px from the nearest`,
);

// ---------------------------------------------------------------- drag
c = await startRoute(3);
let calls = routerCalls;
const cam = await centreNow();
const from = await proj(c[1]);
await drag(from, [from[0] + 40, from[1] + 30]);
await settle();
let after = await cp();
const camAfter = await centreNow();
check(
  'a finger drag moves a route point',
  metres(after[1], c[1]) > 15 && metres(after[0], c[0]) < 1 && metres(after[2], c[2]) < 1,
  `moved ${metres(after[1], c[1]).toFixed(0)} m, the others ${metres(after[0], c[0]).toFixed(1)} and ${metres(after[2], c[2]).toFixed(1)} m`,
);
check(
  'the map holds still under the drag',
  metres(cam, camAfter) < 1 && cam[2] === camAfter[2],
  `centre moved ${metres(cam, camAfter).toFixed(1)} m`,
);
check(
  'the router is asked once, when the finger lifts',
  routerCalls - calls === 1,
  `${routerCalls - calls} router requests`,
);

// A finger starting just beside the dot still takes it.
c = after;
const beside = await proj(c[2]);
await drag([beside[0] + 12, beside[1] + 6], [beside[0] + 50, beside[1] - 30]);
await settle();
after = await cp();
check(
  'a drag from 13 px off a dot moves that point',
  after.length === 3 && metres(after[2], c[2]) > 15,
  `${after.length} points, moved ${metres(after[2], c[2]).toFixed(0)} m`,
);

// A second finger mid-drag puts the point back and pinches.
c = after;
const z0 = (await centreNow())[2];
const p1 = await proj(c[1]);
await touch('touchStart', [finger(...p1)]);
for (let i = 1; i <= 6; i++) {
  await touch('touchMove', [finger(p1[0] + 8 * i, p1[1])]);
  await page.waitForTimeout(16);
}
const other = [p1[0] + 48, p1[1] + 120];
await touch('touchStart', [finger(p1[0] + 48, p1[1], 0), finger(...other, 1)]);
for (let i = 1; i <= 8; i++) {
  await touch('touchMove', [
    finger(p1[0] + 48, p1[1] - 10 * i, 0),
    finger(other[0], other[1] + 10 * i, 1),
  ]);
  await page.waitForTimeout(16);
}
await touch('touchEnd', []);
await settle();
after = await cp();
const z1 = (await centreNow())[2];
check(
  'a second finger puts the dragged point back and pinches',
  after.length === 3 && metres(after[1], c[1]) < 1 && z1 > z0,
  `point ${metres(after[1], c[1]).toFixed(1)} m from where it was, zoom ${z0.toFixed(2)} → ${z1.toFixed(2)}`,
);

// A thumb resting off the map, on the toolbar, while a finger drags a point:
// lifting the finger ends the drag, and the map pans again after.
c = await startRoute(3);
const offMap = await page.evaluate(() => {
  const map = document.querySelector('canvas.maplibregl-canvas').parentElement.parentElement;
  for (let y = innerHeight - 10; y > 0; y -= 10)
    for (let x = 10; x < innerWidth; x += 10) {
      const el = document.elementFromPoint(x, y);
      if (el && !map.contains(el) && !el.closest('button,a,input')) return [x, y];
    }
  return null;
});
const p0 = await proj(c[1]);
await touch('touchStart', [finger(...p0)]);
for (let i = 1; i <= 6; i++) {
  await touch('touchMove', [finger(p0[0] + 8 * i, p0[1])]);
  await page.waitForTimeout(16);
}
await touch('touchStart', [finger(p0[0] + 48, p0[1]), finger(...offMap, 1)]);
await touch('touchMove', [finger(...offMap, 1)]);
await touch('touchEnd', []);
await settle();
after = await cp();
const panFrom = await centreNow();
await drag([W / 2, 300], [W / 2 - 100, 360]);
await page.waitForTimeout(400);
const panTo = await centreNow();
check(
  'a thumb resting on the toolbar does not stick a drag',
  metres(after[1], c[1]) > 15 &&
    (await segs()).every((f) => f.geometry.coordinates.length > 2) &&
    metres(panFrom, panTo) > 50,
  `point moved ${metres(after[1], c[1]).toFixed(0)} m, stretches ${(await segs()).map((f) => f.geometry.coordinates.length)}, then a pan of ${metres(panFrom, panTo).toFixed(0)} m`,
);

// A second finger mid-drag puts back a stretch still waiting for the router,
// and it is asked for again rather than left straight.
let slowRouter = false;
await page.route(/routing\.openstreetmap\.de|route\/v1\/driving/, async (route) => {
  if (slowRouter) await new Promise((r) => setTimeout(r, 3000));
  await route.fallback();
});
await startRoute(2);
slowRouter = true;
const [sx, sy] = (await roadPixels(5, 70))[3] ?? [W / 2, 250];
await tap(sx, sy);
await page.waitForTimeout(200);
const ps = await proj((await cp())[2]);
await touch('touchStart', [finger(...ps)]);
for (let i = 1; i <= 6; i++) {
  await touch('touchMove', [finger(ps[0] + 8 * i, ps[1])]);
  await page.waitForTimeout(16);
}
await touch('touchStart', [finger(ps[0] + 48, ps[1]), finger(ps[0] + 48, ps[1] + 120, 1)]);
await touch('touchEnd', []);
slowRouter = false;
await page.waitForTimeout(3500);
await settle();
const lens = (await segs()).map((f) => f.geometry.coordinates.length);
check(
  'a stretch put back while it waited for the router is routed after all',
  lens.length === 2 && lens.every((n) => n > 2),
  `stretch coordinates ${lens}`,
);

// ---------------------------------------------------------------- taps that add nothing
c = await startRoute(3);
const last = await proj(c[2]);
await tap(last[0] + 10, last[1] + 4);
await settle();
check(
  'a tap 11 px off a dot adds no point',
  (await cp()).length === 3,
  `${(await cp()).length} points`,
);
check(
  "…and opens that point's bar",
  (await bar.textContent().catch(() => '')).includes('Point 3 of 3'),
  await bar.textContent().catch(() => 'no bar'),
);
await tap(W / 2, 200);
await settle();
check(
  'a tap on the map with the bar open closes it and adds nothing',
  !(await bar.count()) && (await cp()).length === 3,
  `bar ${await bar.count()}, ${(await cp()).length} points`,
);

const [fx, fy] = (await roadPixels(6, 70))[4] ?? [W / 2, 200];
await tap(fx, fy);
await page.waitForTimeout(80);
await tap(fx, fy);
await settle();
check('a double-tap adds one point', (await cp()).length === 4, `${(await cp()).length} points`);
// Its second tap lands on the point the first added, and opens that point's bar.
if (await bar.count()) {
  await bar.getByRole('button', { name: 'Close' }).tap();
  await page.waitForTimeout(300);
}

c = await cp();
// Measured from the canvas centre, which recentre() put on the saved vertex, not from the
// window: the tap 60 px below `empty` adds a point, and the router's answer for it was recorded
// 36 px above that vertex. From the window's middle, a bar of another height above the map
// would move it, and the stand-in would have no answer for it.
const empty = [box.width / 2, box.height / 2 - 96];
await touch('touchStart', [finger(...empty)]);
await page.waitForTimeout(900);
await touch('touchEnd', []);
await settle();
check(
  'a long-press adds no point',
  (await cp()).length === c.length,
  `${c.length} → ${(await cp()).length} points`,
);
await touch('touchStart', [finger(...empty)]);
await page.waitForTimeout(900);
await touch('touchEnd', []);
await page.waitForTimeout(300);
await tap(empty[0], empty[1] + 60);
await settle();
check(
  'a tap soon after a long-press still adds its point',
  (await cp()).length === c.length + 1,
  `${c.length} → ${(await cp()).length} points`,
);
await page.getByRole('button', { name: /Undo/ }).tap();
await settle();

await drag(empty, [empty[0] - 120, empty[1] + 60]);
await settle();
await touch('touchStart', [finger(W / 2 - 40, H / 2), finger(W / 2 + 40, H / 2, 1)]);
for (let i = 1; i <= 8; i++) {
  await touch('touchMove', [
    finger(W / 2 - 40 - 8 * i, H / 2),
    finger(W / 2 + 40 + 8 * i, H / 2, 1),
  ]);
  await page.waitForTimeout(16);
}
await touch('touchEnd', []);
await settle();
check(
  'a pan and a pinch add no point',
  (await cp()).length === c.length,
  `${c.length} → ${(await cp()).length} points`,
);

// Android Chrome answers a long-press with a contextmenu, which is the
// desktop's delete. Held on a point, it must not delete it: MapLibre drops a
// contextmenu after a touch itself, and this keeps it doing so.
c = await cp();
await page.evaluate((p) => {
  window.__map.jumpTo({ center: p });
}, c[1]);
await page.waitForTimeout(300);
const held = await proj(c[1]);
// What Android sends: a bare contextmenu, no mousedown before it.
const androidContextMenu = (p) =>
  page.evaluate(([x, y]) => {
    const canvas = window.__map.getCanvas(),
      r = canvas.getBoundingClientRect();
    canvas.dispatchEvent(
      new MouseEvent('contextmenu', {
        bubbles: true,
        cancelable: true,
        clientX: r.left + x,
        clientY: r.top + y,
        button: 2,
      }),
    );
  }, p);
await touch('touchStart', [finger(...held)]);
await androidContextMenu(held);
await page.waitForTimeout(600);
await touch('touchEnd', []);
await settle();
check(
  "a long-press's contextmenu deletes no point",
  (await cp()).length === c.length,
  `${c.length} → ${(await cp()).length} points`,
);
// The same contextmenu with no finger down is a right-click, and deletes.
await page.waitForTimeout(1000);
await page.mouse.click(box.x + held[0], box.y + held[1], { button: 'right' });
await settle();
check(
  'a right-click with no finger down still deletes the point',
  (await cp()).length === c.length - 1,
  `${c.length} → ${(await cp()).length} points`,
);

// ---------------------------------------------------------------- the point bar
const snaps = async () =>
  page.evaluate(async () =>
    ((await window.__src('draw-line'))?.features ?? [])
      .sort((a, b) => a.properties.index - b.properties.index)
      .map((f) => f.properties.snap),
  );
c = await startRoute(3);
let at1 = await proj(c[1]);
await tap(...at1);
await page.waitForTimeout(300);
/** The points selected, by their index, as the map rings them. */
const selectedPoints = () =>
  page.evaluate(async () =>
    ((await window.__src('draw-points'))?.features ?? [])
      .filter((f) => f.properties.selected)
      .map((f) => f.properties.index)
      .join(),
  );
const ring = await selectedPoints();
check(
  'a tap on a point opens its bar and rings it',
  (await bar.count()) === 1 && ring === '1',
  `bar ${await bar.count()}, ringed ${ring}`,
);
const before = await snaps();
const stretch1 = page.getByTestId('stretch-1');
await stretch1.getByRole('button', { name: 'Straight line' }).tap();
await settle();
const flipped = await snaps();
check(
  "a stretch's Straight line turns that stretch straight, and only it",
  before.join() === 'snapped,snapped' && flipped.join() === 'snapped,freehand',
  `${before} → ${flipped}`,
);
await stretch1.getByRole('button', { name: 'Follow streets' }).tap();
await settle();
check(
  '…and its Follow streets turns it back',
  (await snaps()).join() === 'snapped,snapped',
  `${await snaps()}`,
);
await bar.getByRole('button', { name: 'Delete this point' }).tap();
await settle();
after = await cp();
check(
  'Delete takes the point out, healing its two stretches',
  after.length === 2 && metres(after[1], c[2]) < 1 && (await snaps()).length === 1,
  `${after.length} points, ${(await snaps()).length} stretch`,
);
await page.getByRole('button', { name: 'Put back' }).tap();
await settle();
after = await cp();
check(
  'Put back restores the point and both stretches',
  after.length === 3 && metres(after[1], c[1]) < 1 && (await snaps()).length === 2,
  `${after.length} points`,
);

// Several points by touch: one is held, and a tap on another adds it, or takes it out again.
{
  const [first, second] = await Promise.all((await cp()).slice(0, 2).map(proj));
  await touch('touchStart', [finger(...first)]);
  const hint = page.getByText('Tap more points to add them.');
  // Held until it is taken for a hold, which a slow page draws late.
  await hint.waitFor({ timeout: 5000 }).catch(() => undefined);
  const said = await hint.count();
  await touch('touchEnd', []);
  await page.waitForTimeout(300);
  const held = await selectedPoints();
  await tap(...second);
  await page.waitForTimeout(300);
  const both = await selectedPoints();
  const title = await bar.getByRole('heading').first().textContent();
  await tap(...second);
  await page.waitForTimeout(300);
  check(
    'a point held is selected, and a tap on another adds it, then takes it out',
    said === 1 &&
      held === '0' &&
      both === '0,1' &&
      title === '2 points selected' &&
      (await selectedPoints()) === '0',
    `${said} hint, held ${held}, then ${both} (${title}), then ${await selectedPoints()}`,
  );
  await bar.getByRole('button', { name: 'Close' }).tap();
  await page.waitForTimeout(700);
}

// With the bar open, a tap on the line closes it and inserts nothing. The bar stands under its
// point, so it is opened on the lowest one and the line above stays clear; the spot is the line's
// farthest from any dot outside the bar.
const lowest = (await Promise.all((await cp()).map(proj))).sort((a, z) => z[1] - a[1])[0];
await tap(...lowest);
await page.waitForTimeout(300);
const lineSpot = await (async () => {
  const dots = await Promise.all((await cp()).map(proj));
  const card = await bar.boundingBox();
  const isUnderBar = ([x, y]) =>
    box.x + x > card.x - 12 &&
    box.x + x < card.x + card.width + 12 &&
    box.y + y > card.y - 12 &&
    box.y + y < card.y + card.height + 12;
  let best = null,
    clear = 0;
  for (const f of await segs())
    for (const q of f.geometry.coordinates) {
      const p = await proj(q),
        d = Math.min(...dots.map((o) => Math.hypot(o[0] - p[0], o[1] - p[1])));
      if (d > clear && !isUnderBar(p)) {
        best = p;
        clear = d;
      }
    }
  return best;
})();
await tap(...lineSpot);
await settle();
check(
  'a tap on the line with the bar open only closes it',
  (await bar.count()) === 0 && (await cp()).length === 3,
  `bar ${await bar.count()}, ${(await cp()).length} points`,
);

// Put back while the router is slow: the stretch it brings back is asked for again.
{
  // The new stretch's first request is held, unanswered, until the check is made: Delete calls
  // it off, so only the request Put back makes can route the stretch. Not a timer: a slow
  // runner's Delete could come after it, and the stretch be routed with nothing asked again.
  // Only the first: the request Put back makes leaves before the tap's promise returns, so a
  // hold switched off after the tap would catch that one too.
  const held = /routing\.openstreetmap\.de|route\/v1\/driving/;
  let isFirst = true;
  let release = () => {};
  const released = new Promise((resolve) => {
    release = resolve;
  });
  const handler = async (route) => {
    if (isFirst) {
      isFirst = false;
      await released;
    }
    await route.fallback();
  };
  await page.route(held, handler);
  // Opening a point's card moves the map when it has to, to keep the point in sight. The road's
  // spots are counted from the middle, so the map goes back there first, or one lands on a point.
  await recentre();
  const [qx, qy] = (await roadPixels(6, 70))[3] ?? [W / 2, 250];
  await tap(qx, qy);
  await page.waitForTimeout(200);
  const n = (await cp()).length;
  await tap(...(await proj((await cp())[n - 1])));
  await page.waitForTimeout(300);
  await bar.getByRole('button', { name: 'Delete this point' }).tap();
  await page.waitForTimeout(200);
  // Waited on, not slept on: the stretch is routed once the router has answered the request
  // Put back makes, and none comes if it makes none.
  const reasked = page
    .waitForResponse((response) => held.test(response.url()), { timeout: 15000 })
    .then(
      () => true,
      () => false,
    );
  await page.getByRole('button', { name: 'Put back' }).tap();
  const isReasked = await reasked;
  await settle();
  const lastLen =
    (await segs()).sort((a, z) => a.properties.index - z.properties.index).at(-1)?.geometry
      .coordinates.length ?? 0;
  check(
    'Put back while the router works asks for the stretch again',
    isReasked &&
      (await cp()).length === n &&
      lastLen > 2 &&
      (await page.getByRole('button', { name: /Done/ }).isEnabled()),
    `${isReasked ? 'asked again' : 'not asked again'}, ${(await cp()).length} points, last stretch ${lastLen} coordinates`,
  );
  release();
  await page.unroute(held, handler);
  await page.getByRole('button', { name: /Undo/ }).tap();
  await settle();
}

// A mouse click on a dot opens the same bar a tap does.
at1 = await proj((await cp())[1]);
await page.mouse.click(box.x + at1[0], box.y + at1[1]);
await page.waitForTimeout(400);
check(
  'a mouse click on a point opens its bar too',
  (await bar.count()) === 1,
  `bar ${await bar.count()}`,
);
// Closed again, so that the tap below adds its point: with the bar open it would only close it.
await bar.getByRole('button', { name: 'Close' }).tap();
await page.waitForTimeout(300);

// --------------------------------------------------------------- Snap | Draw
const snapDraw = page.getByTestId('snap-draw');
await recentre();
const [nx, ny] = (await roadPixels(6, 70))[4] ?? [W / 2, 200];
await snapDraw.getByRole('button', { name: 'Draw' }).tap();
await tap(nx, ny);
await settle();
check(
  'Draw makes the next stretch straight',
  (await snaps()).at(-1) === 'freehand' &&
    (await snapDraw.getByRole('button', { name: 'Draw' }).getAttribute('aria-pressed')) === 'true',
  `${await snaps()}`,
);
await snapDraw.getByRole('button', { name: 'Snap' }).tap();
const [mx, my] = (await roadPixels(7, 70))[5] ?? [W / 2, 260];
await tap(mx, my);
await settle();
check(
  'Snap makes the next one follow the streets again',
  (await snaps()).at(-1) === 'snapped',
  `${await snaps()}`,
);

// ---------------------------------------------------------------- toolbar
// A point opened and closed again, so ✕ below is the drawing's, not the point's.
await tap(...(await proj((await cp())[0])));
await page.waitForTimeout(300);
await bar.getByRole('button', { name: 'Close' }).tap();
await page.waitForTimeout(300);
await page.locator('button[title="Discard this route"]').tap();
check(
  '✕ asks before discarding',
  (await page.getByRole('button', { name: 'Keep drawing' }).count()) === 1 &&
    (await cp()).length > 0,
);
await page.getByRole('button', { name: 'Keep drawing' }).tap();
check(
  'Keep drawing keeps the drawing',
  (await cp()).length > 0 && (await page.getByRole('button', { name: /Done/ }).count()) === 1,
);
// The owner dropped the 44 px floor (2026-10-16): a drawing button is sized by
// its padding and text, the same under a finger as under a mouse.
const floored = await page.evaluate(() =>
  [...document.querySelectorAll('[data-testid="draw-toolbar"] button')]
    .map((b) => [b.textContent.trim(), getComputedStyle(b).minHeight, getComputedStyle(b).minWidth])
    .filter(([, h, w]) => !['auto', '0px'].includes(h) || !['auto', '0px'].includes(w)),
);
check(
  'no drawing button has a size floor for a finger',
  floored.length === 0,
  JSON.stringify(floored),
);

// ---------------------------------------------------------------- follow by finger
// A tap on a saved line, away from the drawing, offers to follow it; taking
// the offer drops that tap's point and joins the line there.
c = await startRoute(2);
const onLine = (await roadPixels(8, 70))[4];
if (onLine) {
  await tap(...onLine);
  await settle();
  const chip = page.getByTestId('follow-chip');
  check(
    'a tap on a saved line offers to follow it',
    (await chip.count()) === 1,
    `chip ${await chip.count()}, ${(await cp()).length} points`,
  );
  await chip.tap();
  await page.waitForTimeout(1500);
  await settle();
  const joined = await page.evaluate(
    () => JSON.parse(localStorage.getItem('para.draft.v1') ?? 'null')?.borrow ?? null,
  );
  // The tap was on the line, so the join begins where the tap's point was:
  // kept, it would sit on the join's first point.
  const all = await cp();
  check(
    "Follow joins the saved line, in place of the tap's point",
    joined !== null && all.length > 3 && metres(all[1], c[1]) < 0.5 && metres(all[2], all[3]) > 1,
    `borrow ${JSON.stringify(joined)}, ${all.length} points, the join's first two ${metres(all[2], all[3]).toFixed(1)} m apart`,
  );
} else
  check(
    'a tap on a saved line offers to follow it',
    false,
    'no vertex of the saved line on screen',
  );

// ---------------------------------------------------------------- hotspot
await discard();
await recentre(16);
await tapButton(page.getByRole('button', { name: 'New route, terminal or hintuan' }));
await tapButton(page.getByRole('menuitem', { name: /Terminal/ }));
const cx = W / 2,
  cy = H / 2 - 80;
for (const [dx, dy] of [
  [-70, -60],
  [70, -60],
  [70, 60],
  [-70, 60],
]) {
  await tap(cx + dx, cy + dy);
  await page.waitForTimeout(200);
}
await page.waitForTimeout(300);
c = await cp();
calls = routerCalls;
const k0 = await proj(c[0]);
await drag(k0, [k0[0] - 30, k0[1] - 30]);
await page.waitForTimeout(400);
after = await cp();
check(
  'a finger drag moves a hotspot corner, with no router',
  after.length === 4 && metres(after[0], c[0]) > 10 && routerCalls === calls,
  `${after.length} corners, moved ${metres(after[0], c[0]).toFixed(0)} m, ${routerCalls - calls} router requests`,
);
await tap(...(await proj(after[3])));
await page.waitForTimeout(300);
await bar.getByRole('button', { name: 'Delete this corner' }).tap();
await page.waitForTimeout(300);
check(
  'a hotspot corner deletes from its bar',
  (await cp()).length === 3,
  `${(await cp()).length} corners`,
);
await tap(...(await proj((await cp())[0])));
await page.waitForTimeout(300);
check(
  '…but not below 3 corners',
  (await bar.count()) === 1 &&
    (await bar.getByRole('button', { name: 'Delete this corner' }).count()) === 0,
  await bar.textContent().catch(() => 'no bar'),
);
await discard();

// ------------------------------------------------ a station's entry points
// On the stand-in's own tables (lib/fake-studio-db.mjs), which can be saved to, and in a browser
// context of its own: the page above would take up its sign-in.
{
  const own = await b.newContext(PHONE);
  const STATION = '11111111-0000-4000-8000-000000000005';
  const BONI = [121.056, 14.704];
  /** Half the box's side, in degrees: about 44 m. */
  const HALF = 0.0004;
  const corner = (x, y) => [BONI[0] + x * HALF, BONI[1] + y * HALF];
  const phone = await own.newPage();
  phone.on('pageerror', (e) => errors.push(String(e)));
  await bareStyle(phone);
  await signInAsEditor(phone);
  const db = await fakeStudioDb(phone, {
    stop: [
      {
        id: STATION,
        name: 'MRT-3 Boni Station',
        informal: null,
        aliases: [],
        note: null,
        created_at: '2026-10-22T00:00:00+00:00',
        kind: 'hintuan',
        point: { type: 'Point', coordinates: BONI },
        area: {
          type: 'Polygon',
          coordinates: [
            [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1), corner(-1, -1)],
          ],
        },
        owner_id: 'owner',
        status: 'approved',
        revision: 1,
        line: 'MRT-3',
        bound: null,
      },
    ],
  });
  await phone.goto(`${BASE}/studio/?e2e=1`, { waitUntil: 'load' });
  await phone.waitForFunction(() => window.__map?.loaded(), null, { timeout: 30000 });
  await waitForSource(phone, 'saved-stops', 30000);
  const look = async () => {
    await phone.evaluate((center) => {
      window.__map.jumpTo({ center, zoom: 17 });
    }, BONI);
    await phone.waitForTimeout(500);
  };
  const pixel = async (at) => {
    // A step begun may ease the box clear of its sheet: aimed at once the map is at rest.
    await phone.waitForTimeout(200);
    await phone.waitForFunction(() => !window.__map.isMoving());
    const [x, y] = await drawing(phone).proj(at);
    // Read each time: the studio's bar makes way for the map while a box is drawn.
    const canvas = await phone.locator('canvas.maplibregl-canvas').boundingBox();
    return [canvas.x + x, canvas.y + y];
  };
  const tapAt = async (at) => {
    await phone.touchscreen.tap(...(await pixel(at)));
    await phone.waitForTimeout(500);
  };
  const held = () =>
    phone.evaluate(() => {
      const draft = JSON.parse(localStorage.getItem('para.draft.v1') ?? 'null');
      return { corners: draft?.controlPoints ?? [], points: draft?.entryPoints?.points ?? [] };
    });
  const heldOnce = async (isRight) => {
    let now = await held();
    for (let i = 0; i < 50 && !isRight(now); i++) {
      await phone.waitForTimeout(100);
      now = await held();
    }
    return now;
  };

  await look();
  await tapAt(corner(0.7, -0.7));
  const edit = phone.getByRole('button', { name: 'Edit hintuan' });
  await edit.waitFor({ timeout: 10000 });
  // The card opens part-way up with Edit under the fold: its handle raises it a third a tap.
  const isPressed = () =>
    edit.tap({ timeout: 1500 }).then(
      () => true,
      () => false,
    );
  for (let i = 0; i < 4 && !(await isPressed()); i++)
    await phone.getByTestId('dock-handle').first().tap();
  const done = phone.getByRole('button', { name: 'Done', exact: true });
  await done.tap();
  const form = phone.getByTestId('hotspot-panel');
  await form.getByRole('button', { name: 'Back to the box' }).waitFor({ timeout: 10000 });
  await look();
  const name = phone.getByPlaceholder('SM Fairview Ilalim');
  await name.fill('Boni');
  const add = form.getByRole('button', { name: 'Add entry point' });
  await add.tap();
  const ask = form.getByText('Tap the map to place it.');
  await ask.waitFor({ timeout: 5000 });
  const isAside = !(await name.isVisible());
  await form.getByRole('button', { name: 'Cancel' }).tap();
  await name.waitFor({ timeout: 5000 });
  check(
    'Cancel while an entry point waits for its tap brings the fields back, with the focus on Add',
    (await ask.count()) === 0 &&
      (await add.evaluate((e) => e === document.activeElement)) &&
      (await name.inputValue()) === 'Boni',
  );
  await add.tap();
  await ask.waitFor({ timeout: 5000 });
  const door = [BONI[0], BONI[1] + 80 / 110_600];
  await tapAt(door);
  await name.waitFor({ timeout: 5000 });
  const placed = await heldOnce(({ points }) => points.length === 1);
  check(
    "a station's form steps aside for the tap that places an entry point, and comes back as it was",
    isAside &&
      placed.points.length === 1 &&
      metres(placed.points[0].at, door) < 3 &&
      placed.corners.length === 4 &&
      (await name.inputValue()) === 'Boni',
    JSON.stringify(placed),
  );
  await form.getByText('Southbound', { exact: true }).tap();
  const bound = (await heldOnce(({ points }) => points[0]?.bound === 'Southbound')).points[0]
    ?.bound;
  const back = form.getByRole('button', { name: 'Back to the box' });
  await back.tap();
  await done.waitFor({ timeout: 5000 });

  const fingers = await own.newCDPSession(phone);
  const centreOf = () => phone.evaluate(() => window.__map.getCenter().toArray());
  const [x, y] = await pixel(placed.points[0].at);
  const still = await centreOf();
  const send = (type, touchPoints) =>
    fingers.send('Input.dispatchTouchEvent', { type, touchPoints });
  await send('touchStart', [{ x, y, id: 0 }]);
  for (let i = 1; i <= 10; i++) {
    await send('touchMove', [{ x: x + i * 6, y, id: 0 }]);
    await phone.waitForTimeout(16);
  }
  await send('touchEnd', []);
  const moved = await heldOnce(({ points }) => metres(points[0].at, placed.points[0].at) > 5);
  const far = metres(moved.points[0].at, placed.points[0].at);
  check(
    'an entry point is set and then dragged by a finger, the map held still',
    bound === 'Southbound' &&
      Math.abs(far - 35) < 4 &&
      metres(await centreOf(), still) < 0.1 &&
      moved.corners.length === 4,
    `${bound}, ${far.toFixed(1)} m`,
  );
  await phone.screenshot({ path: 'studio-phone-entry-point.png' });

  const card = phone.getByTestId('point-bar');
  await tapAt(corner(-1, -1));
  const isCardOpen = await card.isVisible();
  await done.tap();
  await back.tap();
  await done.waitFor({ timeout: 5000 });
  check(
    'Done lets the selected corner go: back at the box its card is closed, and the corner still there',
    isCardOpen && (await card.count()) === 0 && (await held()).corners.length === 4,
    `card open ${isCardOpen}, then ${await card.count()}`,
  );

  await done.tap();
  await back.waitFor({ timeout: 10000 });
  await form.getByText('Reading the lines near it…').waitFor({ state: 'detached' });
  await form.getByRole('button', { name: 'Save as draft', exact: true }).tap();
  const saved = () => db.tables.draft.find((d) => d.subject_id === STATION)?.payload.entry_points;
  for (let i = 0; i < 100 && !saved(); i++) await phone.waitForTimeout(100);
  check(
    '…and its draft holds it where the finger left it',
    saved()?.length === 1 &&
      saved()[0].bound === 'Southbound' &&
      metres(saved()[0].point.coordinates, moved.points[0].at) < 0.5,
    JSON.stringify(saved()),
  );
  await own.close();
}

// ------------------------------------------------ the sheets pulled down
await checkSmallSheets(b, PHONE, check);

check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
await b.close();
tally();

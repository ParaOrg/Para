// Route and hotspot drawing gestures in the studio editor.
//
//   npm run dev                                (in another terminal)
//   node tests/e2e/regression-gestures.mjs
//
// Opens /studio/?e2e=1, which in development skips the sign-in door so
// drawing can be exercised while signed out (Done still asks to sign in
// before saving). Before each drawing section the map is jumped to a
// street-level view centred on a fixed vertex of the pinned subject line
// (lib/subject-line.mjs), or a fixed Metro Manila point when the database has none.
// Route clicks and drags land on that saved route's own vertices, or along a segment's own
// road: the router refuses a click more than 25 m from a road, and a refused
// gap is drawn freehand, which would let the freehand checks below pass for
// the wrong reason. Point counts asserted throughout come from this script's
// own clicks, not from saved data.
import { chromium } from 'playwright';
import { discardDrawing } from './lib/discard-drawing.mjs';
import { BASE, harness, nodeFetch, waitForMapSettled, waitForSource } from './lib/harness.mjs';
import { drawing } from './lib/studio.mjs';
import { assertNoOverview, centreIndex, subjectLine, watchOverviews } from './lib/subject-line.mjs';

const { check, tally } = harness({ bracketed: true });
const b = await chromium.launch();
const page = await b.newPage({ viewport: { width: 1280, height: 800 } });
const overviews = watchOverviews(page);
let routerCalls = 0;
// With PARA_NODE_FETCH=1 every https request goes through Node's fetch, and
// the router's are counted as they are served.
if (process.env.PARA_NODE_FETCH) {
  await nodeFetch(page, (req) => {
    if (/routing\.openstreetmap\.de|route\/v1\/driving/.test(req.url())) routerCalls++;
  });
} else {
  // Otherwise count router requests as the browser sends them; without this the
  // counter never moves and "no router calls during any hotspot gesture" cannot fail.
  page.on('request', (r) => {
    if (/routing\.openstreetmap\.de|route\/v1\/driving/.test(r.url())) routerCalls++;
  });
}
await page.addInitScript(() => {
  window.__src = async (id) => {
    const s = window.__map?.getSource(id);
    return s ? await s.getData() : null;
  };
});
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text().slice(0, 160));
});
const pts = async (src = 'draw-points') =>
  await page.evaluate(async (s) => (await window.__src(s))?.features?.length ?? 0, src);
const segs = async () =>
  await page.evaluate(async () => (await window.__src('draw-line'))?.features ?? []);
const cp = async () =>
  await page.evaluate(async () =>
    (await window.__src('draw-points')).features.map((f) => f.geometry.coordinates),
  );
const { proj, idle, renderedAt } = drawing(page);
/** Whether two coordinates are the same spot, to a nanodegree. */
const near = (a, b) => Math.abs(a[0] - b[0]) < 1e-9 && Math.abs(a[1] - b[1]) < 1e-9;
const box0 = { x: 0, y: 0 };
// A gap waiting for the router is drawn as a straight stand-in that is also
// 'snapped', so draw-line cannot tell it from a routed segment. The draft can: a
// stand-in is written `pending` with no `streets`; a segment the router answered
// has a `streets` array (empty on an unnamed road).
const routed = async () =>
  page.evaluate(() => {
    const d = JSON.parse(localStorage.getItem('para.draft.v1') ?? 'null');
    if (!d) return { ok: false, detail: 'no draft in localStorage' };
    const sn = (d.segments ?? []).filter((x) => x?.snap === 'snapped'),
      real = sn.filter((x) => Array.isArray(x.streets) && !x.pending);
    return {
      ok: sn.length > 0 && real.length === sn.length,
      detail: `${real.length}/${sn.length} snapped routed, ${sn.filter((x) => x.pending).length} pending, ${sn.filter((x) => !Array.isArray(x.streets)).length} no streets`,
    };
  });

// Known risk: clicks used to land at the centre of a view fitted to whatever
// routes happen to be saved, which drifts as routes are added and can fall on
// water or a block the public OSRM router can't snap to. Recentre on real
// ground before drawing instead.
// The pinned subject line, not features[0]: saved routes come most recently
// updated first, so the first one changes whenever the owner edits a route. centerOnLand keeps its coordinates in savedLine for roadPixels, so the
// clicks come from the same route the view is centred on.
const CUBAO = [121.0527, 14.6187]; // Metro Manila land fallback, used when there are no saved routes yet
let savedLine = [];
const centerOnLand = async () => {
  await waitForSource(page, 'saved-routes', 6000);
  // The pinned subject line (lib/subject-line.mjs): the same roads every run.
  const subject = subjectLine(
    await page.evaluate(async () => (await window.__src('saved-routes'))?.features ?? []),
    overviews,
  );
  savedLine = subject?.geometry.coordinates ?? [];
  if (subject) assertNoOverview(overviews, subject.properties.id, 'clicking its road vertices');
  const center = savedLine.length > 0 ? savedLine[centreIndex(savedLine)] : CUBAO;
  await page.evaluate((c) => {
    window.__map.jumpTo({ center: c, zoom: 15 });
  }, center);
  await page.waitForTimeout(300);
};

// Canvas pixels of the centred saved route's own vertices in the current view,
// in order along it, each at least `gap` px from every earlier pick and clear of
// the cards and the toolbar, and of anything else over the map (the place search
// bar at the top): a pixel counts only where the canvas itself is the topmost
// element. They are on a road, so the router routes a gap between any two.
// The band's top is measured from the canvas centre and set by the router's
// recorded answers, not by the search bar's height: a bar resized or moved
// otherwise uncovers or hides the line's top vertices, and the first click
// moves to a point with no recorded answer. 260 px up keeps the vertex 244 px
// above the centre and drops the ones at 278 and 292, as the answers (the
// dragged point's among them) were recorded; hotspot-test's band is the same.
const roadPixels = async (n, gap) =>
  page.evaluate(
    ([line, n, gap]) => {
      const m = window.__map,
        canvas = m.getCanvas(),
        { clientWidth: w, clientHeight: h } = canvas,
        rect = canvas.getBoundingClientRect();
      const picked = [];
      for (const c of line) {
        const p = m.project(c);
        if (p.x < 80 || p.x > w - 80 || p.y < h / 2 - 260 || p.y > h - 140) continue;
        if (document.elementFromPoint(rect.left + p.x, rect.top + p.y) !== canvas) continue;
        if (picked.every(([x, y]) => Math.hypot(p.x - x, p.y - y) >= gap)) picked.push([p.x, p.y]);
        if (picked.length === n) break;
      }
      return picked;
    },
    [savedLine, n, gap],
  );

await page.goto(`${BASE}/studio/?e2e=1`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__map && window.__map.loaded(), null, { timeout: 30000 });
await page.waitForTimeout(800);
await centerOnLand();
const box = await page.locator('canvas.maplibregl-canvas').boundingBox();
box0.x = box.x;
box0.y = box.y;
const click = (x, y, o) => page.mouse.click(box0.x + x, box0.y + y, o);

console.log('== Route drawing gestures (ported from the retired Windows-only uitest.mjs)');
check(
  'map loads and the New + is enabled',
  await page.getByRole('button', { name: 'New route, terminal or hintuan' }).isEnabled(),
);
// The count itself is in the signed-in account menu (save-test); signed out, the bar offers Sign in.
check(
  'the saved routes are drawn',
  (await page.evaluate(async () => (await window.__src('saved-routes'))?.features.length ?? 0)) > 0,
);
await page.getByRole('button', { name: 'New route, terminal or hintuan' }).click();
await page.getByRole('menuitem', { name: /^Route(?! from)/ }).click();
await page.waitForTimeout(200);
check(
  '+ then Routes enters drawing mode',
  (await page.getByRole('button', { name: /Done/ }).count()) === 1,
);
const cx = box.width / 2,
  cy = box.height / 2;
const road = await roadPixels(4, 70);
check(
  'four on-road click positions found on a saved route',
  road.length === 4,
  `${road.length} found`,
);
for (const [x, y] of road) {
  await click(x, y);
  await page.waitForTimeout(120);
}
await idle();
check('four clicks add four control points', (await pts()) === 4, String(await pts()));
let s = await segs(),
  r = await routed();
check(
  'segments routed without error',
  s.length === 3 && s.every((f) => f.properties.snap === 'snapped') && r.ok,
  `${s.length} segs; ${r.detail}`,
);
// drag point 1 along its own road, to the middle of segment 1, so both its
// segments can still be routed
let c = await cp();
let p1 = await proj(c[1]);
const seg1 = s.find((f) => f.properties.index === 1).geometry.coordinates;
const along =
  seg1.length > 2
    ? seg1[Math.floor(seg1.length / 2)]
    : [(seg1[0][0] + seg1[1][0]) / 2, (seg1[0][1] + seg1[1][1]) / 2];
const to = await proj(along);
await page.mouse.move(box0.x + p1[0], box0.y + p1[1]);
await page.mouse.down();
for (let i = 1; i <= 6; i++)
  await page.mouse.move(
    box0.x + p1[0] + ((to[0] - p1[0]) * i) / 6,
    box0.y + p1[1] + ((to[1] - p1[1]) * i) / 6,
  );
await page.mouse.up();
await idle();
await page.waitForTimeout(200);
let c2 = await cp();
const dragged = Math.hypot(c2[1][0] - c[1][0], c2[1][1] - c[1][1]);
check(
  'dragging a point moves it (not the map)',
  dragged > 1e-4 && c2[0][0] === c[0][0],
  `moved ${(dragged * 1e5).toFixed(0)}e-5°`,
);
check('dragging keeps the point count', (await pts()) === 4);
s = await segs();
r = await routed();
check(
  'both segments of the dragged point are routed again (control for the shift-click)',
  s.length === 3 && s.every((f) => f.properties.snap === 'snapped') && r.ok,
  `${s.map((f) => f.properties.snap).join(',')}; ${r.detail}`,
);
/**
 * Where to press on stretch `gap` and nothing else: its spot nearest the middle that the map gives
 * to that stretch, out of every point's reach. A Shift+click just off a point's mark still picks
 * the point, and two stretches run close to each other beside the point they share.
 */
const OUT_OF_REACH_PX = 18;
const clearOn = async (coordinates, gap) => {
  const points = await Promise.all((await cp()).map(proj));
  const spots = coordinates.flatMap((a, i) => {
    const b = coordinates[i + 1] ?? a;
    return [0, 0.25, 0.5, 0.75].map((k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]);
  });
  const middle = 4 * (coordinates.length >> 1);
  const order = [...spots.keys()].sort((a, b) => Math.abs(a - middle) - Math.abs(b - middle));
  for (const i of order) {
    const at = await proj(spots[i]);
    const under = await page.evaluate(
      ([x, y]) =>
        window.__map
          .queryRenderedFeatures([x, y], { layers: ['draw-point-dots', 'draw-line-hit'] })
          .map((f) => (f.layer.id === 'draw-line-hit' ? f.properties.index : 'point')),
      at,
    );
    const isOutOfReach = points.every(
      ([x, y]) => Math.hypot(at[0] - x, at[1] - y) >= OUT_OF_REACH_PX,
    );
    if (under[0] === gap && isOutOfReach) return { at: spots[i], px: at };
  }
  throw new Error(`stretch ${gap} has no spot clear of the points`);
};
// shift-click segment 0 to straighten it
const seg0 = s.find((f) => f.properties.index === 0).geometry.coordinates;
const { px: onSeg0 } = await clearOn(seg0, 0);
// This headless Chromium drops the Shift modifier on synthesized mouse input
// (verified: map.on('click') saw shiftKey=false), so shift-click is dispatched
// as DOM events directly, which is what a real browser hands MapLibre.
await page.evaluate(([x, y]) => {
  const el = window.__map.getCanvas();
  const r = el.getBoundingClientRect();
  const o = {
    bubbles: true,
    cancelable: true,
    clientX: r.left + x,
    clientY: r.top + y,
    shiftKey: true,
    button: 0,
  };
  el.dispatchEvent(new MouseEvent('mousedown', o));
  el.dispatchEvent(new MouseEvent('mouseup', o));
  el.dispatchEvent(new MouseEvent('click', o));
}, onSeg0);
await page.waitForTimeout(300);
s = await segs();
check(
  'shift-clicking a segment marks it freehand',
  s.find((f) => f.properties.index === 0)?.properties.snap === 'freehand',
);
check('shift-click did not add a point', (await pts()) === 4);
// click segment 2 to insert a point into it
s = await segs();
const seg2 = s.find((f) => f.properties.index === 2).geometry.coordinates;
const { at: mid2, px: pm2 } = await clearOn(seg2, 2);
await click(pm2[0], pm2[1]);
await idle();
await page.waitForTimeout(200);
check('clicking the line inserts a point into that segment', (await pts()) === 5);
c = await cp();
check(
  'inserted point lands where clicked, as index 3',
  Math.abs(c[3][0] - mid2[0]) < 1e-4 && Math.abs(c[3][1] - mid2[1]) < 1e-4,
);
// right-click point 3 to delete it
let p3 = await proj(c[3]);
await renderedAt(p3);
await click(p3[0], p3[1], { button: 'right' });
await idle();
await page.waitForTimeout(200);
check('right-clicking a point deletes it', (await pts()) === 4);
// Undo steps back through every edit in order: first the delete, then the insert before it.
const beforeUndo = routerCalls;
await page.getByRole('button', { name: /Undo/ }).click();
await page.waitForTimeout(150);
let back = await cp();
check(
  'undo puts back the point the right-click deleted, where it was',
  back.length === 5 && near(back[3], c[3]),
  `${back.length} points`,
);
s = await segs();
check(
  '…with both its stretches on the road again, the router not asked',
  s.length === 4 &&
    s
      .filter((f) => f.properties.index >= 2)
      .every((f) => f.properties.snap === 'snapped' && f.geometry.coordinates.length > 2) &&
    routerCalls === beforeUndo,
  `${s.map((f) => f.geometry.coordinates.length)} coordinates; ${routerCalls - beforeUndo} router calls`,
);
await page.getByRole('button', { name: /Undo/ }).click();
await page.waitForTimeout(150);
back = await cp();
check(
  'undo again takes back the point the click inserted, the straightened stretch kept',
  back.length === 4 &&
    (await segs()).find((f) => f.properties.index === 0)?.properties.snap === 'freehand',
  `${back.length} points`,
);
check(
  'Done is enabled with a route drawn',
  await page.getByRole('button', { name: /Done/ }).isEnabled(),
);
await page.getByRole('button', { name: /Done/ }).click();
await page.waitForTimeout(200);
check(
  'Done while signed out opens the sign-in dialog',
  (await page.getByText('Sign in to save').count()) === 1,
);
await page.getByRole('button', { name: 'Cancel' }).click();
await page.waitForTimeout(100);
await page.reload({ waitUntil: 'load' });
await waitForMapSettled(page);
await page.waitForTimeout(800);
check(
  'reloading the page restores the route draft',
  (await pts()) === 4 && (await page.getByRole('button', { name: /Done/ }).count()) === 1,
);
await discardDrawing(page);
await page.waitForTimeout(200);
check(
  'cancel returns to idle',
  (await page.getByRole('button', { name: 'New route, terminal or hintuan' }).count()) === 1,
);

// The reload above re-fit the map to saved routes (or a default view), so
// recentre before the next drawing section too.
await centerOnLand();

// In Draw, where no stretch asks the router: the clicks need no road under them, and a deletion
// needs no recorded answer.
console.log('== Selecting a point with the mouse');
const beforeSelecting = routerCalls;
await page.getByRole('button', { name: 'New route, terminal or hintuan' }).click();
await page.getByRole('menuitem', { name: /^Route(?! from)/ }).click();
await page.waitForTimeout(200);
await page.getByTestId('snap-draw').getByRole('button', { name: 'Draw' }).click();
for (const [dx, dy] of [
  [-120, 40],
  [-40, -40],
  [40, 40],
  [120, -40],
]) {
  await click(cx + dx, cy + dy);
  await page.waitForTimeout(120);
}
check('Draw: four clicks add four points', (await pts()) === 4, String(await pts()));
const selectedPoints = async () =>
  page.evaluate(async () =>
    (await window.__src('draw-points')).features
      .filter((f) => f.properties.selected)
      .map((f) => f.properties.index),
  );
const bar = page.getByTestId('point-bar');
c = await cp();
// Where the point is, as the drawing holds it, not where it was clicked.
const second = await proj(c[1]);
await renderedAt(second);
await click(second[0], second[1]);
await page.waitForTimeout(200);
check(
  'clicking a middle point selects it, ringed, and shows its bar',
  JSON.stringify(await selectedPoints()) === '[1]' &&
    (await renderedAt(second, 'draw-point-selected')) &&
    /Point 2 of 4/.test(await bar.innerText({ timeout: 2000 }).catch(() => '')),
  `selected ${JSON.stringify(await selectedPoints())}`,
);
check(
  'selecting a point adds none and moves none',
  JSON.stringify(await cp()) === JSON.stringify(c),
);
await page.keyboard.press('Escape');
await page.waitForTimeout(150);
check(
  'Escape deselects it: no ring, no bar',
  (await selectedPoints()).length === 0 && (await bar.count()) === 0,
);
// Nothing selected now, so the next click on empty map adds its point as usual.
await click(cx + 200, cy + 40);
await page.waitForTimeout(200);
check('after Escape, the next click adds a point', (await pts()) === 5, String(await pts()));
c = await cp();
await click(second[0], second[1]);
await page.waitForTimeout(200);
await page.keyboard.press('Delete');
await page.waitForTimeout(300);
c2 = await cp();
s = (await segs()).sort((f, g) => f.properties.index - g.properties.index);
check(
  'Delete takes the selected point, its neighbours joined in one line',
  c2.length === 4 &&
    near(c2[0], c[0]) &&
    near(c2[1], c[2]) &&
    s.length === 3 &&
    s.every(
      (f, i) =>
        near(f.geometry.coordinates[0], c2[i]) && near(f.geometry.coordinates.at(-1), c2[i + 1]),
    ),
  `${c2.length} points, ${s.length} stretches`,
);
check(
  'the joined stretch stays straight, as Draw drew it, the router never asked',
  s.every((f) => f.properties.snap === 'freehand') && routerCalls === beforeSelecting,
  `${s.map((f) => f.properties.snap).join(',')}; ${routerCalls - beforeSelecting} router calls`,
);
await discardDrawing(page);
await page.waitForTimeout(200);

// Ctrl+click and Ctrl+drag, Shift+click and Shift+drag, as DOM events: this headless Chromium
// drops a held modifier on its own synthesized mouse input (see the shift-click above).
console.log('== Selecting several points with the mouse');
/** A mouse event of `type` at a map pixel, with the modifier `key` (ctrlKey, shiftKey) held. */
const withKey =
  (key) =>
  (type, [x, y]) =>
    page.evaluate(
      ([type, x, y, key]) => {
        const el = window.__map.getCanvas();
        const r = el.getBoundingClientRect();
        const o = {
          bubbles: true,
          cancelable: true,
          clientX: r.left + x,
          clientY: r.top + y,
          [key]: true,
          button: 0,
          buttons: type === 'mouseup' || type === 'click' ? 0 : 1,
        };
        el.dispatchEvent(new MouseEvent(type, o));
      },
      [type, x, y, key],
    );
const withCtrl = withKey('ctrlKey');
const withShift = withKey('shiftKey');
const clickWith = async (send, at) => {
  for (const type of ['mousedown', 'mouseup', 'click']) await send(type, at);
};
const ctrlClick = (at) => clickWith(withCtrl, at);
const shiftClick = (at) => clickWith(withShift, at);
/** A drag from `from` to `to` in six steps, its events sent by `send`. */
const dragWith = async (send, from, to) => {
  await send('mousedown', from);
  for (let i = 1; i <= 6; i++)
    await send('mousemove', [
      from[0] + ((to[0] - from[0]) * i) / 6,
      from[1] + ((to[1] - from[1]) * i) / 6,
    ]);
  await send('mouseup', to);
};
const beforeSeveral = routerCalls;
await page.getByRole('button', { name: 'New route, terminal or hintuan' }).click();
await page.getByRole('menuitem', { name: /^Route(?! from)/ }).click();
await page.waitForTimeout(200);
await page.getByTestId('snap-draw').getByRole('button', { name: 'Draw' }).click();
for (const [dx, dy] of [
  [-200, 60],
  [-120, -60],
  [-40, 60],
  [40, -60],
  [120, 60],
  [200, -60],
]) {
  await click(cx + dx, cy + dy);
  await page.waitForTimeout(120);
}
check('Draw: six clicks add six points', (await pts()) === 6, String(await pts()));
c = await cp();
for (const i of [1, 2, 4]) {
  const at = await proj(c[i]);
  await renderedAt(at);
  await ctrlClick(at);
  await page.waitForTimeout(150);
}
let rings = true;
for (const i of [1, 2, 4]) rings &&= await renderedAt(await proj(c[i]), 'draw-point-selected');
check(
  'Ctrl+click on three points selects all three, each ringed',
  JSON.stringify(await selectedPoints()) === '[1,2,4]' && rings,
  `selected ${JSON.stringify(await selectedPoints())}, rings ${rings}`,
);
check(
  '…the point bar reading "3 points selected"',
  /3 points selected/.test(await bar.innerText({ timeout: 2000 }).catch(() => '')),
);
check(
  'selecting several adds no point and moves none',
  JSON.stringify(await cp()) === JSON.stringify(c),
);
await page.keyboard.press('Delete');
await page.waitForTimeout(300);
c2 = await cp();
s = (await segs()).sort((f, g) => f.properties.index - g.properties.index);
check(
  'Delete takes all three: the count drops by 3',
  c2.length === 3 && near(c2[0], c[0]) && near(c2[1], c[3]) && near(c2[2], c[5]),
  `${c2.length} points`,
);
check(
  '…and the line rejoins across each gap: one connected line',
  s.length === 2 &&
    s.every(
      (f, i) =>
        near(f.geometry.coordinates[0], c2[i]) && near(f.geometry.coordinates.at(-1), c2[i + 1]),
    ),
  `${s.length} stretches`,
);
await page.keyboard.press('Control+z');
await page.waitForTimeout(300);
check(
  'Ctrl+Z brings all three back, at their exact coordinates',
  JSON.stringify(await cp()) === JSON.stringify(c),
  `${(await cp()).length} points`,
);
await page.keyboard.press('Control+Shift+Z');
await page.waitForTimeout(300);
check(
  'Ctrl+Shift+Z deletes them again',
  JSON.stringify(await cp()) === JSON.stringify(c2),
  `${(await cp()).length} points`,
);
await page.keyboard.press('Control+z');
await page.waitForTimeout(300);
// A box round the last three points, from above the fourth's left to below the sixth's right.
const corner = await Promise.all([3, 4, 5].map((i) => proj(c[i])));
const boxFrom = [corner[0][0] - 20, Math.min(...corner.map((q) => q[1])) - 20];
const boxTo = [corner[2][0] + 20, Math.max(...corner.map((q) => q[1])) + 20];
await dragWith(withCtrl, boxFrom, boxTo);
await page.waitForTimeout(200);
check(
  'a Ctrl+drag box selects the points inside it',
  JSON.stringify(await selectedPoints()) === '[3,4,5]' &&
    /3 points selected/.test(await bar.innerText({ timeout: 2000 }).catch(() => '')),
  `selected ${JSON.stringify(await selectedPoints())}`,
);
check(
  '…moving none, and the map not panned',
  JSON.stringify(await cp()) === JSON.stringify(c) &&
    Math.hypot(...(await proj(c[3])).map((v, k) => v - corner[0][k])) < 0.5,
);
await page.keyboard.press('Escape');
await page.waitForTimeout(150);
// The same with Shift, as in Figma: a click on a point adds it or takes it out, never straightening
// the stretch under it (Draw's are straight: one turned would ask the router, counted below).
const snaps = async () =>
  JSON.stringify(
    (await segs())
      .sort((f, g) => f.properties.index - g.properties.index)
      .map((f) => f.properties.snap),
  );
const snapsBefore = await snaps();
for (const i of [0, 2]) {
  const at = await proj(c[i]);
  await renderedAt(at);
  await shiftClick(at);
  await page.waitForTimeout(150);
}
check(
  'Shift+click on two points selects both, the line kept as it was',
  JSON.stringify(await selectedPoints()) === '[0,2]' &&
    /2 points selected/.test(await bar.innerText({ timeout: 2000 }).catch(() => '')) &&
    JSON.stringify(await cp()) === JSON.stringify(c) &&
    (await snaps()) === snapsBefore,
  `selected ${JSON.stringify(await selectedPoints())}`,
);
// Inside its selected ring, 10 px below the dot, a Shift+click counts as the point.
const p2 = await proj(c[2]);
await shiftClick([p2[0], p2[1] + 10]);
await page.waitForTimeout(150);
check(
  "…and a Shift+click inside one's ring, off its dot, takes it out",
  JSON.stringify(await selectedPoints()) === '[0]',
  `selected ${JSON.stringify(await selectedPoints())}`,
);
// A near miss, 20 px below the first point and outside its ring, and a Shift+click on the line:
// the selection is kept, no point added, no stretch straightened.
const p0 = await proj(c[0]);
await shiftClick([p0[0], p0[1] + 20]);
await page.waitForTimeout(150);
const [q3, q4] = await Promise.all([proj(c[3]), proj(c[4])]);
await shiftClick([(q3[0] + q4[0]) / 2, (q3[1] + q4[1]) / 2]);
await page.waitForTimeout(150);
check(
  'with a point selected, a Shift+click near it or on the line keeps it, changing nothing',
  JSON.stringify(await selectedPoints()) === '[0]' &&
    JSON.stringify(await cp()) === JSON.stringify(c) &&
    (await snaps()) === snapsBefore,
  `selected ${JSON.stringify(await selectedPoints())}, ${(await cp()).length} points`,
);
// A Shift+drag off the points draws the box, its points joining the one selected.
await dragWith(withShift, boxFrom, boxTo);
await page.waitForTimeout(200);
check(
  'a Shift+drag box adds the points inside it, placing no curve and panning nothing',
  JSON.stringify(await selectedPoints()) === '[0,3,4,5]' &&
    JSON.stringify(await cp()) === JSON.stringify(c) &&
    Math.hypot(...(await proj(c[3])).map((v, k) => v - corner[0][k])) < 0.5,
  `selected ${JSON.stringify(await selectedPoints())}, ${(await cp()).length} points`,
);
// Shift still held from selecting, Escape lets them all go.
await page.keyboard.press('Shift+Escape');
await page.waitForTimeout(150);
check('Shift+Escape deselects them all', (await selectedPoints()).length === 0);
// The ghost dot: the middle of the first stretch, then a point, then empty map.
const ghost = async () =>
  page.evaluate(async () => (await window.__src('draw-ghost'))?.features ?? []);
const [g0, g1] = await Promise.all([proj(c[0]), proj(c[1])]);
const mid = [(g0[0] + g1[0]) / 2, (g0[1] + g1[1]) / 2];
await page.mouse.move(box0.x + mid[0] + 2, box0.y + mid[1]);
await page.mouse.move(box0.x + mid[0], box0.y + mid[1]);
await page.waitForTimeout(150);
let ghosts = await ghost();
const ghostAt = ghosts[0] ? await proj(ghosts[0].geometry.coordinates) : null;
check(
  'hovering the line shows the ghost dot, where a click would add the point',
  ghosts.length === 1 && !!ghostAt && Math.hypot(ghostAt[0] - mid[0], ghostAt[1] - mid[1]) < 2,
  `${ghosts.length} ghosts${ghostAt ? `, ${Math.hypot(ghostAt[0] - mid[0], ghostAt[1] - mid[1]).toFixed(1)} px off` : ''}`,
);
await page.mouse.move(box0.x + g1[0], box0.y + g1[1]);
await page.waitForTimeout(150);
check('…and over a point it hides', (await ghost()).length === 0);
await page.mouse.move(box0.x + mid[0], box0.y + mid[1] + 80);
await page.waitForTimeout(150);
check('…and off the line', (await ghost()).length === 0);
check(
  'no router calls while selecting several in Draw',
  routerCalls === beforeSeveral,
  `${routerCalls - beforeSeveral}`,
);
await discardDrawing(page);
await page.waitForTimeout(200);

console.log('== Hotspot gestures');
const before = routerCalls;
await page.getByRole('button', { name: 'New route, terminal or hintuan' }).click();
await page.getByRole('menuitem', { name: /Terminal/ }).click();
await page.waitForTimeout(200);
for (const [dx, dy] of [
  [-80, -60],
  [80, -60],
  [80, 60],
  [-80, 60],
]) {
  await click(cx + dx, cy + dy);
  await page.waitForTimeout(120);
}
check('terminal: 4 corners, fill present', (await pts()) === 4 && (await pts('draw-area')) === 1);
check(
  'a new terminal is drawn in a terminal’s blue',
  (await page.evaluate(() => window.__map.getPaintProperty('draw-area-fill', 'fill-color'))) ===
    '#1447e6',
);
c = await cp();
p1 = await proj(c[1]);
await page.mouse.move(box0.x + p1[0], box0.y + p1[1]);
await page.mouse.down();
for (let i = 1; i <= 6; i++)
  await page.mouse.move(box0.x + p1[0] + (40 * i) / 6, box0.y + p1[1] - (40 * i) / 6);
await page.mouse.up();
await page.waitForTimeout(250);
c2 = await cp();
check(
  'drag a corner moves it and the ring follows',
  Math.abs(c2[1][0] - c[1][0]) > 1e-4 &&
    (await page.evaluate(
      async () => (await window.__src('draw-area')).features[0].geometry.coordinates[0][1][0],
    )) === c2[1][0],
);
// insert on edge 1 (between corner 1 and 2)
s = await segs();
const e1 = s.find((f) => f.properties.index === 1).geometry.coordinates;
const em = [(e1[0][0] + e1[1][0]) / 2, (e1[0][1] + e1[1][1]) / 2];
let pm = await proj(em);
await click(pm[0], pm[1]);
await page.waitForTimeout(250);
check(
  'click an edge inserts a corner there',
  (await pts()) === 5 && (await cp())[2][0].toFixed(5) === em[0].toFixed(5),
);
// insert on the CLOSING edge (last → first): appends a corner
s = await segs();
const cl = s.find((f) => f.properties.index === -1).geometry.coordinates;
const cm = [(cl[0][0] + cl[1][0]) / 2, (cl[0][1] + cl[1][1]) / 2];
pm = await proj(cm);
await click(pm[0], pm[1]);
await page.waitForTimeout(250);
c = await cp();
check(
  'click the closing edge appends a corner (ring re-closes through it)',
  c.length === 6 && c[5][0].toFixed(5) === cm[0].toFixed(5),
);
p3 = await proj(c[5]);
await renderedAt(p3);
await click(p3[0], p3[1], { button: 'right' });
await page.waitForTimeout(250);
check('right-click a corner deletes it', (await pts()) === 5);
c = await cp();
const third = await proj(c[2]);
await renderedAt(third);
await click(third[0], third[1]);
await page.waitForTimeout(200);
check(
  'clicking a corner selects it, its bar saying so',
  /Corner 3 of 5/.test(await bar.innerText({ timeout: 2000 }).catch(() => '')),
);
const fourth = await proj(c[3]);
await renderedAt(fourth);
await shiftClick(fourth);
await page.waitForTimeout(200);
check(
  'Shift+click on another corner adds it: two selected, no corner added',
  /2 corners selected/.test(await bar.innerText({ timeout: 2000 }).catch(() => '')) &&
    (await pts()) === 5,
);
await shiftClick(fourth);
await page.waitForTimeout(200);
await page.keyboard.press('Backspace');
await page.waitForTimeout(250);
check('Backspace deletes the selected corner', (await pts()) === 4);
// before > 0: the counter saw the route section's requests, so a 0 here is real.
check(
  'no router calls during any hotspot gesture',
  routerCalls === before && before > 0,
  `${routerCalls - before} during hotspots, ${before} while drawing the route`,
);
check('Done enabled for the outline', await page.getByRole('button', { name: /Done/ }).isEnabled());
await discardDrawing(page);
await page.waitForTimeout(200);
check(
  'cancel returns to idle with the New +',
  (await page.getByRole('button', { name: 'New route, terminal or hintuan' }).count()) === 1,
);
check('no page errors', errors.length === 0, errors.slice(0, 2).join(' | '));
await page.screenshot({ path: 'regression-final.png' });
await b.close();
tally();

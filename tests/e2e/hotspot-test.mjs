// The studio's hotspot & route drawing tools, in a development build.
//
//   npm run dev                          (in another terminal)
//   node tests/e2e/hotspot-test.mjs
//
// Opens /studio/?e2e=1 (the development-only sign-in bypass) and traces a
// Hintuan hotspot (4 corners -> polygon + edges + points), undoes back down
// to 2 corners, checks the draft survives a reload, then traces a 2-point
// route and checks it snaps to roads via the public OSRM router. To stay
// independent of whatever is saved today, the map is recentred on a fixed
// vertex of the pinned subject line, lib/subject-line.mjs (or a fixed Metro Manila
// fallback when there are none) before drawing, so clicks land on real streets instead of
// wherever the saved-routes bounding box happens to fit right now.
//
// Then, against a stand-in for the database (lib/fake-studio-db.mjs), which way a hintuan serves:
// the choice made with the keyboard alone, the directions it skips and its warnings the same as
// the links its draft holds, None saving no bound at all, no choice on a train's or an MRT-7
// station, and the choice at a phone's width. Last, a train's station's entry points: placed by a
// tap, none past 400 m, dragged, moved by the arrow keys, given a bound and deleted, on one undo
// history with the box's corners, through a reload, by the keyboard alone, and left out of a save
// that never touched them. By finger: studio-phone-test. And an outline changed over a draft and
// a reload, which Approve publishes as it is on screen, as it does a name typed back after a
// Publish that failed.
import { chromium } from 'playwright';
import { leaveBox, toBox, toBoxDetails } from './lib/box-form.mjs';
import { discardDrawing } from './lib/discard-drawing.mjs';
import { fakeStudioDb } from './lib/fake-studio-db.mjs';
import {
  BASE,
  bareStyle,
  comeBackTo,
  harness,
  nodeFetch,
  waitFor,
  waitForSource,
} from './lib/harness.mjs';
import { signInAsEditor } from './lib/studio-session.mjs';
import { assertNoOverview, centreIndex, subjectLine, watchOverviews } from './lib/subject-line.mjs';

const { check, tally } = harness();

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const overviews = watchOverviews(page);
// Headless Chromium cannot use this container's TLS relay, but Node can reach
// the internet directly: serve every https request through Node fetch.
let routerCalls = 0;
if (process.env.PARA_NODE_FETCH) {
  await nodeFetch(page, (req) => {
    if (/routing\.openstreetmap\.de|route\/v1\/driving/.test(req.url())) routerCalls++;
  });
} else {
  page.on('request', (r) => {
    if (/routing\.openstreetmap\.de|route\/v1\/driving/.test(r.url())) routerCalls++;
  });
}
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text());
});

await page.addInitScript(() => {
  // MapLibre 6: GeoJSONSource data is behind an async getter.
  window.__src = async (id) => {
    const s = window.__map?.getSource(id);
    return s ? await s.getData() : null;
  };
});

await page.goto(`${BASE}/studio/?e2e=1`, { waitUntil: 'load' });
// wait for the map to exist and be loaded: the check is the wait's outcome
// (loaded() goes false again while tiles arrive, so a second look can race)
check(
  'map loaded',
  await page
    .waitForFunction(() => window.__map && window.__map.loaded(), null, { timeout: 30000 })
    .then(
      () => true,
      () => false,
    ),
);

// saved routes fetched (public read) — proves Supabase config is live.
// The page normally has them in about a second; give a slow network up to
// 20s before calling it a failure, and say plainly when that's what happened.
const savedRoutes = await waitForSource(page, 'saved-routes');
const savedCount = savedRoutes.length;
if (savedCount > 0) {
  check('saved routes loaded from Supabase', true, `${savedCount} direction(s)`);
} else {
  // The page cannot tell an empty table from a slow one; either way the
  // route checks below have nothing to click, so say so rather than skip.
  check(
    'saved routes loaded from Supabase',
    false,
    'no saved routes in 20 s: none in the database, or a slow answer (normally ~1s)',
  );
}

// Known risk: the map's opening view fits the saved-routes bounds, which
// drifts as routes are added and can leave the centre over water or inside a
// block, where the public OSRM router can't snap. Recentre on solid ground
// before drawing: a fixed vertex of the pinned subject line
// (lib/subject-line.mjs), or a fixed Metro Manila fallback (Cubao) when the database has
// none yet. Not the first saved route: they come most recently updated first,
// so the first changes whenever the owner edits one. The route clicks below
// reuse this same line. Recentre both now and again after the reload below,
// since a reload resets the camera.
const FALLBACK_CENTER = [121.0527, 14.6187]; // Cubao, Metro Manila
// The pinned subject line (lib/subject-line.mjs): the same roads every run.
const savedLine = savedCount > 0 ? subjectLine(savedRoutes, overviews) : null;
if (savedLine) assertNoOverview(overviews, savedLine.properties.id, 'clicking its road vertices');
const center = savedLine
  ? savedLine.geometry.coordinates[centreIndex(savedLine.geometry.coordinates)]
  : FALLBACK_CENTER;
const recentre = () =>
  page.evaluate(([lng, lat]) => {
    window.__map.jumpTo({ center: [lng, lat], zoom: 15 });
  }, center);
await recentre();
await page.waitForTimeout(300);

// ---- Hotspot: open menu, choose Hintuan
await page.getByRole('button', { name: 'New route, terminal or hintuan' }).click();
await page.getByRole('menuitem', { name: /Hintuan/ }).click();
check(
  'toolbar shows Hintuan mode',
  await page.waitForSelector('text=Hintuan ·').then(
    () => true,
    () => false,
  ),
);
check('Snap | Draw hidden in area mode', (await page.getByTestId('snap-draw').count()) === 0);

// click 4 corners around the centre of the map
const box = await page.locator('canvas.maplibregl-canvas').boundingBox();
const cx = box.x + box.width / 2,
  cy = box.y + box.height / 2;
const corners = [
  [-80, -60],
  [80, -60],
  [80, 60],
  [-80, 60],
];
for (const [dx, dy] of corners) {
  await page.mouse.click(cx + dx, cy + dy);
  await page.waitForTimeout(150);
}
await page.waitForTimeout(300);

const probe = await page.evaluate(async () => {
  const m = window.__map;
  const area = await window.__src('draw-area');
  const line = await window.__src('draw-line');
  const pts = await window.__src('draw-points');
  return {
    polygons: area?.features?.length ?? 0,
    ringLen: area?.features?.[0]?.geometry?.coordinates?.[0]?.length ?? 0,
    type: area?.features?.[0]?.geometry?.type,
    lineFeatures: line?.features?.length ?? 0,
    hasClosing: !!line?.features?.find((f) => f.properties?.index === -1),
    points: pts?.features?.length ?? 0,
    fillColor: m.getPaintProperty('draw-area-fill', 'fill-color'),
    lineColor: m.getPaintProperty('draw-line-freehand', 'line-color'),
  };
});
check('4 corners placed', probe.points === 4, `${probe.points}`);
check('one Polygon feature in draw-area', probe.polygons === 1 && probe.type === 'Polygon');
check('ring is closed (5 coords for 4 corners)', probe.ringLen === 5, `${probe.ringLen}`);
check(
  '3 edges + closing edge in draw-line',
  probe.lineFeatures === 4 && probe.hasClosing,
  `${probe.lineFeatures} features, closing=${probe.hasClosing}`,
);
check(
  'a new hintuan is drawn in a hintuan’s green',
  probe.fillColor === '#008236' && probe.lineColor === '#008236',
  `${probe.fillColor}/${probe.lineColor}`,
);
check('no router calls made while tracing an area', routerCalls === 0, `${routerCalls}`);
const doneEnabled = await page.getByRole('button', { name: /Done/ }).isEnabled();
check('Done enabled with 4 corners', doneEnabled);

// undo down to 2 corners: fill must disappear, Done must disable
await page.getByRole('button', { name: /Undo/ }).click();
await page.getByRole('button', { name: /Undo/ }).click();
await page.waitForTimeout(200);
const afterUndo = await page.evaluate(async () => ({
  polygons: (await window.__src('draw-area'))?.features?.length ?? 0,
  points: (await window.__src('draw-points'))?.features?.length ?? 0,
}));
check('undo to 2 corners removes the fill', afterUndo.points === 2 && afterUndo.polygons === 0);
check(
  'Done disabled below 3 corners',
  !(await page.getByRole('button', { name: /Done/ }).isEnabled()),
);

// Redo puts the undone corners back, the button and Ctrl+Shift+Z alike; Undo takes one off again.
const cornersNow = async () => (await window.__src('draw-points'))?.features?.length ?? 0;
await page.getByRole('button', { name: 'Redo' }).click();
await page.keyboard.press('Control+Shift+Z');
await page.waitForTimeout(200);
const afterRedo = await page.evaluate(cornersNow);
check(
  'redo puts both corners back, and then has nothing left to redo',
  afterRedo === 4 && !(await page.getByRole('button', { name: 'Redo' }).isEnabled()),
  `${afterRedo}`,
);
await page.getByRole('button', { name: 'Undo' }).click();
await page.getByRole('button', { name: 'Undo' }).click();
await page.waitForTimeout(200);
check('undo after redo takes them off again', (await page.evaluate(cornersNow)) === 2);

// draft survives reload with kind. The reload waits until the third corner is on the map and in
// the stored draft: on a slow runner the click can land after a fixed wait. The wait polls from
// Node, as page.waitForFunction takes an async predicate's promise for a truthy answer at once.
const storedCorners = () =>
  page.evaluate(() => {
    try {
      return (
        JSON.parse(localStorage.getItem('para.draft.v1') ?? 'null')?.controlPoints?.length ?? 0
      );
    } catch {
      return -1;
    }
  });
await page.mouse.click(cx + 80, cy + 60);
const isThirdKept = await waitFor(
  async () => (await page.evaluate(cornersNow)) === 3 && (await storedCorners()) === 3,
  5000,
);
check(
  'the third corner is placed and kept in the draft before the reload',
  isThirdKept,
  `${await page.evaluate(cornersNow)} on the map, ${await storedCorners()} stored`,
);
const storedBefore = await storedCorners();
await page.reload({ waitUntil: 'load' });
const storedAfter = await storedCorners();
await page.waitForFunction(() => window.__map && window.__map.loaded(), null, { timeout: 30000 });
await recentre();
await page.waitForTimeout(500);
const afterReload = await page.evaluate(async () => ({
  toolbarHintuan: !!document.body.innerText.match(/Hintuan ·/),
  points: (await window.__src('draw-points'))?.features?.length ?? 0,
  polygons: (await window.__src('draw-area'))?.features?.length ?? 0,
}));
check(
  'draft restores as a Hintuan after reload',
  afterReload.toolbarHintuan && afterReload.points === 3 && afterReload.polygons === 1,
  JSON.stringify({ ...afterReload, storedBefore, storedAfter }),
);

await page.screenshot({ path: 'hotspot-trace.png' });
await discardDrawing(page);

// ---- Regression: a 2-point route still snaps to roads
await page.getByRole('button', { name: 'New route, terminal or hintuan' }).click();
await page.getByRole('menuitem', { name: /^Route(?! from)/ }).click();
await page.waitForTimeout(200);
// Two clicks on the centred saved route's own vertices (savedLine, the same
// route the view is centred on), each at least 120 px from every earlier pick
// and clear of the cards and the toolbar: on a road, so the router (which
// refuses a click more than 25 m from one) routes the gap. Fixed offsets from
// the centre can land inside a block, and a refused gap is drawn freehand.
// The band is measured from the canvas centre, so the picks do not move when
// the map box's height does. At zoom 15 a pixel is about 3 m; the studio's
// one-time fit to the saved routes can still land after a recentre (the routes
// arrive late), and at its zoom a pixel is about 100 m, which puts a click far
// from the road. So the view is put back and left to settle first.
await waitForSource(page, 'saved-routes');
for (let attempt = 0; attempt < 5; attempt++) {
  await recentre();
  await page.waitForTimeout(500);
  const settled = await page.evaluate(() => {
    const m = window.__map;
    return !m.isMoving() && m.getZoom() === 15;
  });
  if (settled) break;
}
// Only where the canvas itself is the topmost element: the place search bar sits over the
// top of the map. The band's top is set by the router's recorded answers, not by the bar's
// height: a bar resized or moved otherwise uncovers or hides the line's top vertices, and the
// first click moves to a point with no recorded answer. 260 px up keeps the vertex 244 px above
// the centre and drops the ones at 278 and 292, as the answers were recorded.
const onRoad = await page.evaluate((line) => {
  const m = window.__map,
    canvas = m.getCanvas(),
    { clientWidth: w, clientHeight: h } = canvas,
    rect = canvas.getBoundingClientRect();
  const picked = [];
  for (const c of line) {
    const p = m.project(c);
    if (p.x < 80 || p.x > w - 80 || p.y < h / 2 - 260 || p.y > h / 2 + 260) continue;
    if (document.elementFromPoint(rect.left + p.x, rect.top + p.y) !== canvas) continue;
    if (picked.every(([x, y]) => Math.hypot(p.x - x, p.y - y) >= 120)) picked.push([p.x, p.y]);
    if (picked.length === 2) break;
  }
  return picked;
}, savedLine?.geometry.coordinates ?? []);
check(
  'route: two on-road click positions found on a saved route',
  onRoad.length === 2,
  `${onRoad.length} found`,
);
for (const [x, y] of onRoad) {
  await page.mouse.click(box.x + x, box.y + y);
  await page.waitForTimeout(150);
}
await page.waitForFunction(() => !document.body.innerText.includes('snapping…'), null, {
  timeout: 30000,
});
const route = await page.evaluate(async () => {
  const line = await window.__src('draw-line');
  const seg = line?.features?.[0];
  return {
    features: line?.features?.length ?? 0,
    snap: seg?.properties?.snap,
    coords: seg?.geometry?.coordinates?.length ?? 0,
    polygons: (await window.__src('draw-area'))?.features?.length ?? 0,
    lineColor: window.__map.getPaintProperty('draw-line-snapped', 'line-color'),
    freehandVisible: !!document.querySelector('button[aria-pressed]'),
    distanceShown: /\d+ m|\d+\.\d+ km/.test(document.body.innerText),
  };
});
// A gap waiting for the router is drawn as a straight stand-in that is also
// 'snapped', so draw-line alone cannot tell it from a routed segment. The draft
// can: a stand-in is written `pending` with no `streets`; a segment the router
// answered has a `streets` array (empty on an unnamed road).
const routed = await page.evaluate(() => {
  const draft = JSON.parse(localStorage.getItem('para.draft.v1') ?? 'null');
  if (!draft) return { ok: false, detail: 'no draft in localStorage' };
  const snapped = (draft.segments ?? []).filter((s) => s?.snap === 'snapped');
  const real = snapped.filter((s) => Array.isArray(s.streets) && !s.pending);
  return {
    ok: snapped.length > 0 && real.length === snapped.length,
    detail: `${real.length}/${snapped.length} snapped routed, ${snapped.filter((s) => s.pending).length} pending, ${snapped.filter((s) => !Array.isArray(s.streets)).length} no streets`,
  };
});
check(
  'route: router WAS called for the route (positive control)',
  routerCalls > 0,
  `${routerCalls}`,
);
check(
  'route: one snapped segment',
  route.features === 1 && route.snap === 'snapped' && routed.ok,
  `snap=${route.snap}, ${routed.detail}`,
);
check('route: geometry is road-following (>2 coords)', route.coords > 2, `${route.coords} coords`);
check('route: no polygon fill in route mode', route.polygons === 0);
check("route: the drawn line's blue", route.lineColor === '#155dfc', route.lineColor);
check(
  'route: freehand toggle + distance readout back',
  route.freehandVisible && route.distanceShown,
);
await page.screenshot({ path: 'route-regression.png' });

// ---- Which way a hintuan serves (ADR 0021): one road north, a direction each way along it
const NOW = '2026-10-22T00:00:00+00:00';
const ROUTE = 'cccccccc-0000-4000-8000-00000000000c';
const NORTH = 'dddddddd-0000-4000-8000-00000000000d';
const SOUTH = 'dddddddd-0000-4000-8000-00000000000e';
const stopId = (n) => `11111111-0000-4000-8000-00000000000${n}`;
const ROAD = Array.from({ length: 21 }, (_, i) => [121.05, 14.7 + i * 0.0005]);
/** Half a box's side, in degrees: about 44 m. */
const HALF = 0.0004;
const stopRow = (n, name, [x, y], over = {}) => ({
  id: stopId(n),
  name,
  informal: null,
  aliases: [],
  note: null,
  created_at: NOW,
  kind: 'hintuan',
  point: { type: 'Point', coordinates: [x, y] },
  area: {
    type: 'Polygon',
    coordinates: [
      [
        [x - HALF, y - HALF],
        [x + HALF, y - HALF],
        [x + HALF, y + HALF],
        [x - HALF, y + HALF],
        [x - HALF, y - HALF],
      ],
    ],
  },
  owner_id: 'owner',
  status: 'approved',
  revision: 1,
  line: null,
  bound: null,
  ...over,
});
const LAGRO = [121.05, 14.704];
const REGALADO = [121.05, 14.707];
const ZABARTE = [121.05, 14.702];
const BONI = [121.056, 14.704];
const TANDANG_SORA = [121.056, 14.707];
const GUADALUPE = [121.056, 14.701];
const stops = [
  stopRow(1, 'Tala', ROAD[0], { kind: 'terminal' }),
  stopRow(2, 'Fairview', ROAD.at(-1), { kind: 'terminal' }),
  stopRow(3, 'Lagro', LAGRO),
  stopRow(4, 'Regalado', REGALADO),
  stopRow(5, 'MRT-3 Boni Station', BONI, { line: 'MRT-3' }),
  // As the station import makes an MRT-7 station: no line, and where its outline is from.
  stopRow(6, 'Tandang Sora Station', TANDANG_SORA, { note: 'OpenStreetMap way/1234' }),
  stopRow(7, 'Zabarte', ZABARTE),
  stopRow(8, 'Guadalupe Ferry Station', GUADALUPE, { line: 'PRFS' }),
];
const directionRow = (id, reversed) => {
  const line = reversed ? [...ROAD].reverse() : ROAD;
  const drawn = { type: 'LineString', coordinates: line };
  return {
    id,
    route_id: ROUTE,
    owner_id: 'owner',
    direction_name: null,
    origin_terminal: null,
    destination_terminal: null,
    shape: drawn,
    overview: drawn,
    control_points: [line[0], line.at(-1)],
    segments: [{ snap: 'snapped', coordinates: line, streets: [] }],
    reversed,
    confidence: 'drawn',
    borrowed_from: null,
    borrowed_part: null,
    borrowed_m: null,
    signboards: [],
    created_at: NOW,
    updated_at: NOW,
  };
};
const boundSeed = {
  stop: stops,
  route: [
    {
      id: ROUTE,
      owner_id: 'owner',
      signboard: null,
      route_code: null,
      short_name: null,
      long_name: null,
      mode: 'jeepney',
      fare_note: null,
      fare_as_of: null,
      head_stop_id: stopId(1),
      tail_stop_id: stopId(2),
      via: null,
      is_loop: false,
      status: 'approved',
      revision: 1,
      created_at: NOW,
      updated_at: NOW,
    },
  ],
  route_variant: [directionRow(NORTH, false), directionRow(SOUTH, true)],
  route_stop: [NORTH, SOUTH].flatMap((v) =>
    [1, 2, 3, 4, 7].map((n) => ({ route_variant_id: v, stop_id: stopId(n), stop_sequence: n })),
  ),
};

/** An editor's page on the stand-in, with the map and its route loaded. */
async function editorPage(options, shared) {
  const editor = await browser.newPage({ reducedMotion: 'reduce', ...options });
  editor.on('pageerror', (e) => errors.push(String(e)));
  editor.on('console', (m) => {
    if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text());
  });
  await bareStyle(editor);
  await signInAsEditor(editor);
  const db = await fakeStudioDb(editor, boundSeed, shared);
  await editor.goto(`${BASE}/studio/?e2e=1`, { waitUntil: 'load' });
  await editor.waitForFunction(() => window.__map && window.__map.loaded(), null, {
    timeout: 30000,
  });
  // The studio frames the routes once, as they arrive: a tap before that lands elsewhere.
  await waitForSource(editor, 'saved-routes', 30000);
  return { editor, db };
}

/** Taps a hintuan's box, clear of the road and its label, and opens its sidebar from its card. */
async function editBox(editor, [lng, lat]) {
  const spot = [lng + HALF * 0.7, lat - HALF * 0.7];
  await editor.evaluate((center) => {
    window.__map.jumpTo({ center, zoom: 17 });
  }, spot);
  await editor.waitForFunction(() => !window.__map.isMoving() && window.__map.loaded(), null, {
    timeout: 10000,
  });
  await editor.waitForTimeout(300);
  const canvas = await editor.locator('canvas.maplibregl-canvas').boundingBox();
  const [x, y] = await editor.evaluate((c) => {
    const p = window.__map.project(c);
    return [p.x, p.y];
  }, spot);
  await editor.mouse.click(canvas.x + x, canvas.y + y);
  const edit = editor.getByRole('button', { name: 'Edit hintuan' });
  await edit.waitFor({ timeout: 10000 });
  // A phone's card opens part-way up with Edit under the fold: its handle raises it a third a tap.
  // A computer's shows no handle, and a press that a slow machine is late with has only to wait.
  const handle = editor.getByTestId('dock-handle').first();
  const isPressed = () =>
    edit.click({ timeout: 1500 }).then(
      () => true,
      () => false,
    );
  if (await handle.isVisible())
    for (let i = 0; i < 4 && !(await isPressed()); i++) await handle.click();
  else await edit.click();
  // Its box first, then its names and what it links.
  const panel = await toBoxDetails(editor);
  await editor.getByText('Reading the lines near it…').waitFor({ state: 'detached' });
  return panel;
}
const saidIn = async (locator) => (await locator.innerText()).replace(/\s+/g, ' ').trim();
const draftOf = (db, n) => db.tables.draft.find((d) => d.subject_id === stopId(n))?.payload;
/** Saves hintuan `n` as a draft, and gives the draft stored; undefined where none was. */
const saveAsDraft = async (editor, panel, db, n) => {
  await panel.getByRole('button', { name: 'Save as draft', exact: true }).click();
  await editor.getByText('Saved as a draft').first().waitFor({ timeout: 10000 });
  // The notice may still be the save before's, so the draft itself is waited for too.
  for (let i = 0; i < 100 && !draftOf(db, n); i++) await editor.waitForTimeout(100);
  return draftOf(db, n);
};
const linkedIn = (payload) => payload?.links.map((l) => l.route_variant_id).sort() ?? [];

{
  const { editor, db } = await editorPage({ viewport: { width: 1280, height: 800 } });

  // A train's station, then an MRT-7 one: neither asks which way it serves.
  for (const [name, spot] of [
    ["a train's station", BONI],
    ['an MRT-7 station', TANDANG_SORA],
  ]) {
    const panel = await editBox(editor, spot);
    check(
      `bound: ${name} is not asked which way it serves`,
      (await panel.getByRole('radio').count()) === 0,
    );
    await leaveBox(editor);
    await panel.waitFor({ state: 'detached', timeout: 10000 });
  }

  // Another editor's bound is published after this page read the map: a save of the name alone keeps it.
  Object.assign(
    db.tables.stop.find((row) => row.id === stopId(7)),
    { bound: 'Northbound' },
  );
  let panel = await editBox(editor, ZABARTE);
  await editor.getByPlaceholder('SM Fairview Ilalim').fill('Zabarte Road');
  const renamed = await saveAsDraft(editor, panel, db, 7);
  check(
    "bound: a name fixed on a page from before another editor's bound leaves that bound, and its links",
    renamed?.stop.name === 'Zabarte Road' &&
      !('bound' in renamed.stop) &&
      linkedIn(renamed).join() === NORTH,
    JSON.stringify(renamed),
  );

  // None, the way every hintuan starts: picked again after a bound, its save says no bound.
  panel = await editBox(editor, REGALADO);
  check(
    'bound: a hintuan opens at None, with nothing said of it',
    (await panel.getByRole('radio', { name: 'None' }).isChecked()) &&
      (await panel.getByTestId('box-bound').getByRole('status').innerText()) === '',
  );
  await panel.getByRole('radio', { name: 'Southbound' }).check({ force: true });
  await panel.getByRole('radio', { name: 'None' }).check({ force: true });
  await editor.getByPlaceholder('SM Fairview Ilalim').fill('Regalado Avenue');
  const plain = await saveAsDraft(editor, panel, db, 4);
  check(
    'bound: with None the draft holds what it held before bounds: no bound, and both directions',
    plain?.stop.name === 'Regalado Avenue' &&
      !('bound' in plain.stop) &&
      linkedIn(plain).join() === [NORTH, SOUTH].join(),
    JSON.stringify(plain),
  );
  await editor.close();
}

{
  const { editor, db } = await editorPage({ viewport: { width: 1280, height: 800 } });
  const panel = await editBox(editor, LAGRO);
  const section = panel.getByTestId('box-bound');
  const result = section.getByTestId('bound-result');

  // The keyboard alone: Tab from the name to the choice, then the arrows along it.
  await editor.getByPlaceholder('SM Fairview Ilalim').focus();
  const isOnChoice = () => editor.evaluate(() => document.activeElement?.type === 'radio');
  for (let i = 0; i < 8 && !(await isOnChoice()); i++) await editor.keyboard.press('Tab');
  check('bound: Tab reaches the choice', await isOnChoice());
  for (let i = 0; i < 3; i++) await editor.keyboard.press('ArrowRight');
  await section.getByText(/^Which way these go past this box/).waitFor({ timeout: 10000 });
  const across = await saidIn(result);
  check(
    'bound: across the road each way is unclear, so both still stop, listed under one warning',
    across.startsWith('Which way these go past this box is unclear, so they still stop. ') &&
      /Jeep · Tala to Fairview/.test(across) &&
      /Jeep · Fairview to Tala/.test(across) &&
      !/Skipped|No saved route goes/.test(across),
    across,
  );
  await editor.keyboard.press('ArrowLeft');
  await editor.keyboard.press('ArrowLeft');
  await section.getByText('Skipped, going the other way · 1').waitFor({ timeout: 10000 });
  const north = await saidIn(result);
  const readOut = await saidIn(section.getByRole('status'));
  const passes = await saidIn(panel);
  check(
    'bound: Northbound skips the way south, and says Lagro loses it',
    north ===
      "Skipped, going the other way · 1 Jeep · Fairview to Tala With this bound, 1 direction doesn't stop at Lagro.",
    north,
  );
  check(
    '  read out in counts, with no name in it',
    readOut === '1 skipped · 1 with no stop here',
    readOut,
  );
  check(
    '  and only the way north is listed as passing through',
    /Passes through .*Tala to Fairview To Fairview/.test(passes) && !/To Tala/.test(passes),
    passes,
  );
  await editor.screenshot({ path: 'hotspot-bound.png' });
  const saved = await saveAsDraft(editor, panel, db, 3);
  check(
    '  and its draft holds just that: the bound, and the way north alone',
    saved?.stop.bound === 'Northbound' && linkedIn(saved).join() === NORTH,
    JSON.stringify(saved),
  );
  await editor.close();
}

{
  const { editor } = await editorPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  const panel = await editBox(editor, LAGRO);
  const section = panel.getByTestId('box-bound');
  await section.getByText('Southbound', { exact: true }).tap();
  await section.getByText('Skipped, going the other way · 1').waitFor({ timeout: 10000 });
  const width = await section.evaluate((e) => [e.scrollWidth, e.clientWidth]);
  check(
    'bound: on a phone a tap picks it, the skipped directions show, and nothing runs off the side',
    (await section.getByRole('radio', { name: 'Southbound' }).isChecked()) &&
      /Jeep · Tala to Fairview/.test(await saidIn(section)) &&
      width[0] <= width[1],
    width.join(' of '),
  );
  await editor.screenshot({ path: 'hotspot-bound-phone.png' });
  await editor.close();
}

// ---- A station's entry points (ADR 0021): placed, moved, given a bound and deleted, on the
// drawing's own undo history, and kept by the page's own draft
/** Metres between two [lng, lat], near enough at Manila's latitude. */
const metres = (a, b) => Math.hypot((a[0] - b[0]) * 107_600, (a[1] - b[1]) * 110_600);
/** What the page's own draft holds: the box's corners and the station's entry points. */
const heldIn = (editor) =>
  editor.evaluate(() => {
    const held = JSON.parse(localStorage.getItem('para.draft.v1') ?? 'null');
    return { corners: held?.controlPoints ?? [], points: held?.entryPoints?.points ?? [] };
  });
/** What it holds once `isRight` of it, or after 5 s, as it is then. */
const heldOnce = async (editor, isRight) => {
  let held = await heldIn(editor);
  for (let i = 0; i < 50 && !isRight(held); i++) {
    await editor.waitForTimeout(100);
    held = await heldIn(editor);
  }
  return held;
};
/** Presses Save as draft, and gives hintuan `n`'s draft once `isRight` of it, or as it is after 10 s. */
const saveUntil = async (editor, panel, db, n, isRight) => {
  await panel.getByRole('button', { name: 'Save as draft', exact: true }).click();
  for (let i = 0; i < 100 && !(draftOf(db, n) && isRight(draftOf(db, n))); i++)
    await editor.waitForTimeout(100);
  return draftOf(db, n);
};
const lookAt = async (editor, center, zoom) => {
  await editor.evaluate(
    (view) => {
      window.__map.jumpTo(view);
    },
    { center, zoom },
  );
  await editor.waitForTimeout(400);
};
/** Page pixels of a [lng, lat]. */
const pixelOf = async (editor, at) => {
  const canvas = await editor.locator('canvas.maplibregl-canvas').boundingBox();
  const [x, y] = await editor.evaluate((c) => {
    const p = window.__map.project(c);
    return [p.x, p.y];
  }, at);
  return [canvas.x + x, canvas.y + y];
};
/** Clicks the map at a [lng, lat], and lets a double click's time go by. */
const clickAt = async (editor, at) => {
  await editor.mouse.click(...(await pixelOf(editor, at)));
  await editor.waitForTimeout(500);
};
const marksOn = (editor) => editor.locator('[id^="entry-point-mark-"]');
const rowsIn = (panel) => panel.getByTestId('entry-point-row');
const northOf = ([lng, lat], m) => [lng, lat + m / 110_600];

{
  const { editor, db } = await editorPage({ viewport: { width: 1280, height: 800 } });
  let panel = await editBox(editor, BONI);
  let section = panel.getByTestId('entry-points');
  const add = section.getByRole('button', { name: 'Add entry point' });
  const { corners } = await heldIn(editor);

  await add.click();
  const isAsking = await section.getByText('Tap the map to place it. Esc cancels.').isVisible();
  await editor.keyboard.press('Escape');
  await add.waitFor({ timeout: 5000 });
  check(
    'entry points: Add waits for a tap on the map, and Escape stops it with none added',
    isAsking && (await rowsIn(panel).count()) === 0,
  );

  await add.click();
  await lookAt(editor, BONI, 15);
  await clickAt(editor, northOf(BONI, 500));
  const refused = await saidIn(section.getByRole('alert'));
  check(
    'entry points: a tap past 400 m of the box is refused, with how far it is, and Add still waits',
    /^That spot is 4[45]\d m from the station\. Tap within 400 m\./.test(refused) &&
      (await section.getByRole('button', { name: 'Cancel' }).isVisible()) &&
      (await marksOn(editor).count()) === 0,
    refused,
  );

  await lookAt(editor, BONI, 17);
  const door = northOf(BONI, 80);
  await clickAt(editor, door);
  let held = await heldOnce(editor, ({ points }) => points.length === 1);
  check(
    'entry points: a tap within it places one for both ways, and adds no corner',
    held.points.length === 1 &&
      held.points[0].bound === 'Both' &&
      metres(held.points[0].at, door) < 2 &&
      held.corners.length === corners.length,
    JSON.stringify(held),
  );
  check(
    '  on the map as a button named by its bound and place, with a row to match',
    /^Both ways entry point, (79|80|81) m north of the middle$/.test(
      (await marksOn(editor).first().getAttribute('aria-label')) ?? '',
    ) && (await rowsIn(panel).count()) === 1,
    await marksOn(editor).first().getAttribute('aria-label'),
  );

  check(
    'entry points: a train offers its own two bounds and both ways, and no other',
    /^Way it serves, \d+ m north of the middle Northbound Southbound Both ways$/.test(
      await saidIn(rowsIn(panel).getByRole('group')),
    ),
    await saidIn(rowsIn(panel).getByRole('group')),
  );
  await rowsIn(panel).getByText('Northbound', { exact: true }).click();
  held = await heldOnce(editor, ({ points }) => points[0]?.bound === 'Northbound');
  const counts = await saidIn(section.getByRole('status'));
  check(
    'entry points: set to Northbound, the other way has none and the panel says so, read out in counts',
    held.points[0]?.bound === 'Northbound' &&
      (await section
        .getByText('No entry point for Southbound. People going south will see no entrance.')
        .isVisible()) &&
      counts === '1 entry point, 1 warning',
    counts,
  );

  const before = held.points[0].at;
  const centre = () => editor.evaluate(() => window.__map.getCenter().toArray());
  const still = await centre();
  const [x, y] = await pixelOf(editor, before);
  await editor.mouse.move(x, y);
  await editor.mouse.down();
  await editor.mouse.move(x + 30, y, { steps: 5 });
  await editor.mouse.move(x + 60, y, { steps: 5 });
  await editor.mouse.up();
  held = await heldOnce(editor, ({ points }) => metres(points[0].at, before) > 5);
  const dragged = held.points[0].at;
  check(
    'entry points: a drag moves it with the map held still, and no corner',
    dragged[0] > before[0] &&
      Math.abs(metres(dragged, before) - 35) < 4 &&
      metres(await centre(), still) < 0.1 &&
      JSON.stringify(held.corners) === JSON.stringify(corners),
    `${metres(dragged, before).toFixed(1)} m`,
  );

  // The drag left the focus on it: the arrow keys go on from there.
  await editor.keyboard.press('ArrowUp');
  await editor.keyboard.press('Shift+ArrowRight');
  held = await heldOnce(editor, ({ points }) => metres(points[0].at, dragged) > 9);
  const stepped = held.points[0].at;
  check(
    'entry points: an arrow key moves it 1 m, and with Shift 10 m',
    Math.abs((stepped[1] - dragged[1]) * 110_600 - 1) < 0.2 &&
      Math.abs((stepped[0] - dragged[0]) * 107_600 - 10) < 0.5,
    metres(stepped, dragged).toFixed(2),
  );

  // The first click away only lets the entry point go; the next adds no corner while the details
  // are open, and one once the form is back at its box.
  const away = northOf(BONI, -90);
  await clickAt(editor, away);
  await clickAt(editor, away);
  const atDetails = (await heldIn(editor)).corners.length;
  await toBox(editor);
  await clickAt(editor, away);
  held = await heldOnce(editor, (h) => h.corners.length === corners.length + 1);
  check(
    'entry points: a click on the map adds no corner beside the details, and one beside the box',
    atDetails === corners.length && held.corners.length === corners.length + 1,
    `${corners.length}, ${atDetails}, ${held.corners.length} corners`,
  );
  await editor.keyboard.press('Control+z');
  const once = await heldOnce(editor, (h) => h.corners.length === corners.length);
  await editor.keyboard.press('Control+z');
  await editor.keyboard.press('Control+z');
  const thrice = await heldOnce(editor, ({ points }) => metres(points[0].at, dragged) < 0.1);
  check(
    'entry points: undo takes the corner back first, then the arrow keys, one at a time',
    once.corners.length === corners.length &&
      metres(once.points[0].at, stepped) < 0.1 &&
      metres(thrice.points[0].at, dragged) < 0.1,
    JSON.stringify([once.points, thrice.points]),
  );
  await editor.keyboard.press('Control+Shift+z');
  await editor.keyboard.press('Control+Shift+z');
  held = await heldOnce(editor, ({ points }) => metres(points[0].at, stepped) < 0.1);
  check(
    '  and redo brings the moves again, in their order',
    metres(held.points[0].at, stepped) < 0.1 && held.corners.length === corners.length,
    JSON.stringify(held.points),
  );
  await toBoxDetails(editor);
  await editor.screenshot({ path: 'hotspot-entry-points.png' });

  await editor.reload({ waitUntil: 'load' });
  await marksOn(editor).first().waitFor({ timeout: 30000 });
  await toBoxDetails(editor);
  await editor.getByText('Reading the lines near it…').waitFor({ state: 'detached' });
  check(
    'entry points: a reload keeps them, with their bounds',
    JSON.stringify((await heldIn(editor)).points) === JSON.stringify(held.points) &&
      (await rowsIn(panel).getByRole('radio', { name: 'Northbound' }).isChecked()),
    JSON.stringify((await heldIn(editor)).points),
  );
  const saved = await saveUntil(editor, panel, db, 5, (d) => d.entry_points?.length === 1);
  check(
    '  and the draft saved holds just them, and the box as it was',
    saved?.entry_points?.length === 1 &&
      saved.entry_points[0].bound === 'Northbound' &&
      metres(saved.entry_points[0].point.coordinates, stepped) < 0.5 &&
      saved.stop.line === 'MRT-3' &&
      !('bound' in saved.stop),
    JSON.stringify(saved),
  );

  // The draft opened again, and its last one deleted. One has been published since, by another
  // editor, so the draft must say there is none: left out, it would leave that one standing.
  db.tables.stop_entry_point.push({
    stop_id: stopId(5),
    position: 1,
    bound: 'Both',
    point: { type: 'Point', coordinates: door },
  });
  await panel.waitFor({ state: 'detached', timeout: 10000 });
  panel = await editBox(editor, BONI);
  section = panel.getByTestId('entry-points');
  const opened = await rowsIn(panel).count();
  await rowsIn(panel)
    .getByRole('button', { name: /^Delete Northbound/ })
    .click();
  await section.getByText('No entry points yet.').waitFor({ timeout: 5000 });
  const isOnAdd = await add.evaluate((e) => e === document.activeElement);
  const emptied = await saveUntil(editor, panel, db, 5, (d) => d.entry_points?.length === 0);
  check(
    'entry points: the draft opens with its own; the last deleted, Add has the focus and it says none',
    opened === 1 && isOnAdd && emptied?.entry_points?.length === 0,
    `${opened} row, focus on Add: ${isOnAdd}, ${JSON.stringify(emptied)}`,
  );
  await editor.close();
}

{
  const { editor, db } = await editorPage({ viewport: { width: 1280, height: 800 } });

  // Another editor's entry point, published after this page read the map: a name alone keeps it.
  db.tables.stop_entry_point.push({
    stop_id: stopId(8),
    position: 1,
    bound: 'Both',
    point: { type: 'Point', coordinates: northOf(GUADALUPE, 30) },
  });
  const ferry = await editBox(editor, GUADALUPE);
  await editor.getByPlaceholder('SM Fairview Ilalim').fill('Guadalupe Ferry');
  const renamed = await saveAsDraft(editor, ferry, db, 8);
  check(
    "entry points: a name fixed on a page from before another editor's says nothing of them",
    renamed?.stop.name === 'Guadalupe Ferry' && !('entry_points' in renamed),
    JSON.stringify(renamed),
  );

  // The keyboard alone, from the name to a moved entry point with its bound chosen, then deleted.
  await ferry.waitFor({ state: 'detached', timeout: 10000 });
  const station = await editBox(editor, BONI);
  await editor.getByPlaceholder('SM Fairview Ilalim').focus();
  const tabTo = async (isThere) => {
    for (let i = 0; i < 25; i++) {
      if (await editor.evaluate(isThere)) return true;
      await editor.keyboard.press('Tab');
    }
    return false;
  };
  const isReached = await tabTo(() => document.activeElement?.id === 'entry-point-add');
  await editor.keyboard.press('Enter');
  await marksOn(editor).first().waitFor({ timeout: 5000 });
  const isOnMark = await marksOn(editor)
    .first()
    .evaluate((e) => e === document.activeElement);
  await editor.keyboard.press('Shift+ArrowUp');
  await editor.keyboard.press('Shift+ArrowUp');
  await heldOnce(editor, ({ points }) => points[0] && metres(points[0].at, BONI) > 19);
  const spoken = await saidIn(editor.getByTestId('entry-point-marks').getByRole('status'));
  check(
    'entry points: by the keyboard alone, Add puts one at the middle, focused, for the arrow keys',
    isReached && isOnMark && spoken === 'Both ways entry point, 20 m north of the middle',
    `Add reached: ${isReached}, focus on the sign: ${isOnMark}, "${spoken}"`,
  );
  await editor.getByPlaceholder('SM Fairview Ilalim').focus();
  await tabTo(() => document.activeElement?.type === 'radio');
  await editor.keyboard.press('ArrowLeft');
  let held = await heldOnce(editor, ({ points }) => points[0]?.bound === 'Southbound');
  const chosen = held.points[0]?.bound;
  await editor.keyboard.press('Delete');
  held = await heldOnce(editor, ({ points }) => points.length === 0);
  const isDeleted = held.points.length === 0;
  await editor.keyboard.press('Control+z');
  held = await heldOnce(editor, ({ points }) => points.length === 1);
  check(
    '  the arrows along its choice set the bound, Delete deletes it, and Ctrl+Z brings it back',
    chosen === 'Southbound' && isDeleted && held.points[0]?.bound === 'Southbound',
    `${chosen}, ${JSON.stringify(held.points)}`,
  );

  // One published for it by another editor since this page read the map: not saved over.
  db.tables.stop_entry_point.push({
    stop_id: stopId(5),
    position: 1,
    bound: 'Northbound',
    point: { type: 'Point', coordinates: northOf(BONI, 60) },
  });
  // The whole list read again, not the save's own read of the one station.
  const isReadAgain = editor.waitForResponse(
    (r) => /\/rest\/v1\/stop\?.*offset=0/.test(r.url()) && !/[?&]id=/.test(r.url()),
  );
  await station.getByRole('button', { name: 'Save as draft', exact: true }).click();
  await station
    .getByText('This changed on the map since you opened it. Close this and open it again.')
    .waitFor({ timeout: 10000 });
  await isReadAgain;
  await discardDrawing(editor);
  await station.waitFor({ state: 'detached', timeout: 10000 });
  await editBox(editor, BONI);
  const theirs = await rowsIn(station).count();
  check(
    "entry points: a save over another editor's is refused, and the station opened again shows theirs",
    draftOf(db, 5) === undefined &&
      theirs === 1 &&
      (await rowsIn(station).getByRole('radio', { name: 'Northbound' }).isChecked()),
    `${theirs} row, draft ${JSON.stringify(draftOf(db, 5))}`,
  );
  await editor.close();
}

// ---- Approve publishes the outline on screen, not the draft it was opened from
{
  const { editor, db } = await editorPage({ viewport: { width: 1280, height: 800 } });
  let panel = await editBox(editor, ZABARTE);
  await editor.getByPlaceholder('SM Fairview Ilalim').fill('Zabarte Road');
  await saveAsDraft(editor, panel, db, 7);
  await panel.waitFor({ state: 'detached', timeout: 10000 });
  panel = await editBox(editor, ZABARTE);
  // West of the box, between its last corner and its first: the outline must not cross itself.
  const fifth = [ZABARTE[0] - HALF * 2, ZABARTE[1]];
  await toBox(editor);
  await clickAt(editor, fifth);
  await heldOnce(editor, ({ corners }) => corners.length === 5);

  // The corner selected, and Exit asked: no key reaches the outline behind the question.
  await clickAt(editor, fifth);
  const card = editor.getByTestId('point-bar');
  await card.waitFor({ timeout: 5000 });
  await leaveBox(editor);
  await editor.getByTestId('leave-dialog').waitFor({ timeout: 5000 });
  for (const key of ['Delete', 'Control+z', 'Escape']) await editor.keyboard.press(key);
  await editor.getByTestId('leave-dialog').waitFor({ state: 'detached', timeout: 5000 });
  await editor.waitForTimeout(400);
  check(
    'behind the question on leaving, no key edits the outline or lets its corner go',
    (await heldIn(editor)).corners.length === 5 && (await card.isVisible()),
  );
  await editor.reload({ waitUntil: 'load' });
  await panel.waitFor({ timeout: 30000 });
  await toBoxDetails(editor);
  await editor.getByText('Reading the lines near it…').waitFor({ state: 'detached' });
  await panel.getByRole('button', { name: 'Approve', exact: true }).click();
  const published = () => db.tables.stop.find((row) => row.id === stopId(7));
  await waitFor(async () => published().name === 'Zabarte Road');
  check(
    'a corner added to a hintuan with a draft, and the page reloaded: Approve publishes that outline',
    published().name === 'Zabarte Road' && published().area.coordinates[0].length === 6,
    `${published().name}, ${published().area.coordinates[0].length - 1} corners`,
  );
  await editor.close();
}

// ---- A Publish that fails once its draft is stored: Approve then publishes what is on screen
{
  const { editor, db } = await editorPage({ viewport: { width: 1280, height: 800 } });
  const panel = await editBox(editor, REGALADO);
  const name = editor.getByPlaceholder('SM Fairview Ilalim');
  const approve = panel.getByRole('button', { name: 'Approve', exact: true });
  await name.fill('Wrong Name');
  db.fault = (_method, table) => table === 'publish_draft';
  await panel.getByRole('button', { name: 'Publish', exact: true }).click();
  await approve.waitFor({ timeout: 10000 });
  await name.fill('Regalado');
  await approve.click();
  const published = () => db.tables.stop.find((row) => row.id === stopId(4));
  await waitFor(async () => draftOf(db, 4) === undefined);
  check(
    'a wrong name whose Publish failed, then the old name typed back: Approve publishes the old name',
    draftOf(db, 4) === undefined && published().name === 'Regalado',
    published().name,
  );
  await panel.waitFor({ state: 'detached', timeout: 10000 });

  // The tab left and come back to, and the one read of the draft that starts fails.
  await editBox(editor, LAGRO);
  await name.fill('Typed Name');
  db.fault = (method, table, url) =>
    method === 'GET' && table === 'draft' && url.search.includes('subject_id=eq');
  const isReadFailed = await comeBackTo(editor, () => db.fault === null);
  await editor.waitForTimeout(500);
  const kept = await name.inputValue();
  check(
    'a read of the draft that fails on coming back to the tab leaves the name typed',
    isReadFailed && kept === 'Typed Name',
    `"${kept}"`,
  );
  await editor.close();
}

check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
await browser.close();
tally();

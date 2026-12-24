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
// station, and the choice at a phone's width.
import { chromium } from 'playwright';
import { discardDrawing } from './lib/discard-drawing.mjs';
import { fakeStudioDb } from './lib/fake-studio-db.mjs';
import { BASE, bareStyle, harness, nodeFetch, waitFor, waitForSource } from './lib/harness.mjs';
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
  'a new hotspot is drawn in the brand colour',
  probe.fillColor === '#4900be' && probe.lineColor === '#4900be',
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
await page.getByRole('menuitem', { name: /Routes/ }).click();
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
const stops = [
  stopRow(1, 'Tala', ROAD[0], { kind: 'terminal' }),
  stopRow(2, 'Fairview', ROAD.at(-1), { kind: 'terminal' }),
  stopRow(3, 'Lagro', LAGRO),
  stopRow(4, 'Regalado', REGALADO),
  stopRow(5, 'MRT-3 Boni Station', BONI, { line: 'MRT-3' }),
  // As the station import makes an MRT-7 station: no line, and where its outline is from.
  stopRow(6, 'Tandang Sora Station', TANDANG_SORA, { note: 'OpenStreetMap way/1234' }),
  stopRow(7, 'Zabarte', ZABARTE),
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
  const isPressed = () =>
    edit.click({ timeout: 1500 }).then(
      () => true,
      () => false,
    );
  for (let i = 0; i < 4 && !(await isPressed()); i++)
    await editor.getByTestId('dock-handle').first().click();
  const panel = editor.getByTestId('hotspot-panel');
  // On a phone the outline is drawn first, and the form comes over the map at Done.
  const doneButton = editor.getByRole('button', { name: /Done/ });
  await panel.or(doneButton).first().waitFor({ timeout: 10000 });
  if (!(await panel.isVisible())) await doneButton.click();
  await panel.waitFor({ timeout: 10000 });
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
    await panel.getByRole('button', { name: 'Exit' }).click();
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
      /Jeepney · Tala to Fairview/.test(across) &&
      /Jeepney · Fairview to Tala/.test(across) &&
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
      "Skipped, going the other way · 1 Jeepney · Fairview to Tala With this bound, 1 direction doesn't stop at Lagro.",
    north,
  );
  check(
    '  read out in counts, with no name in it',
    readOut === '1 skipped · 1 with no stop here',
    readOut,
  );
  check(
    '  and only the way north is listed as passing through',
    /Tala → Fairview/.test(passes) && !/Fairview → Tala/.test(passes),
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
      /Jeepney · Tala to Fairview/.test(await saidIn(section)) &&
      width[0] <= width[1],
    width.join(' of '),
  );
  await editor.screenshot({ path: 'hotspot-bound-phone.png' });
  await editor.close();
}

check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
await browser.close();
tally();

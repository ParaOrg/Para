// save-test's core flows a second time, against the other stand-in that keeps
// drafts (lib/fake-studio-db.mjs), with the review flow's own steps: signed
// in, on today's published map. The
// basemap is a flat grey and the router has no roads, so every line is
// freehand and nothing reaches the live project.
//
//   npm run dev                          (in another terminal)
//   node tests/e2e/save-drafts-test.mjs
//
// What it checks, flow by flow as save-test drives them, each save a draft
// and no write to the approved tables but by approval: a hintuan traced and
// saved; a new route with its slot and its links to the two hintuans; the
// return trip from the card's SWITCH, filling the slot; Edit route on the
// approved revision; a signboard into the route's draft and out again;
// Delete, approved in the same press (discarding the editor's own draft of the route after a
// confirm, refused on another editor's), and refused in words when another
// editor's change makes its base stale; then Delete emptying one way while
// the route keeps the other, then the last way, which takes the route down;
// an ikot with no ends; a
// saved hintuan edited twice, the second edit updating the draft kept for it;
// a hintuan taken down; and two places made from the save panel's pickers,
// each its own draft, with the route's draft ending at them; and the return
// trip of a route that is a draft only, from its card, on a phone's sheet too. Between flows
// the stand-in approves the drafts, as an editor's Approve would, so each
// flow starts from the approved map as save-test's does.
import { chromium } from 'playwright';

import { answerQuestion } from './lib/answer-question.mjs';
import { readPublished } from './lib/big-map.mjs';
import { leaveBox, toBoxDetails } from './lib/box-form.mjs';
import { BASE, bareStyle, harness, waitFor, waitForSource } from './lib/harness.mjs';
import { discardDrawing } from './lib/discard-drawing.mjs';
import { fakeStudioDb } from './lib/fake-studio-db.mjs';
import { fakeTurnstile } from './lib/fake-turnstile.mjs';
import { openDetails } from './lib/open-details.mjs';
import { signInAsEditor } from './lib/studio-session.mjs';
import { endName, endValue, newPlaceAt, pickEnd } from './lib/route-ends.mjs';

const { check, tally } = harness();

// ------------------------------------------------------------- the tables
const m = readPublished();
const now = '2026-09-25T12:00:00+00:00';
const routes = new Map();
for (const v of m.variants) {
  routes.set(v.route.id, {
    id: v.route.id,
    owner_id: 'owner',
    signboard: v.route.signboard ?? null,
    route_code: null,
    short_name: null,
    long_name: v.route.long_name ?? null,
    mode: v.route.mode,
    fare_note: v.route.fare_note ?? null,
    fare_as_of: null,
    head_stop_id: v.route.head_stop_id ?? null,
    tail_stop_id: v.route.tail_stop_id ?? null,
    via: v.route.via ?? null,
    is_loop: v.route.is_loop === true,
    status: 'approved',
    revision: 1,
    created_at: now,
    updated_at: now,
  });
}
const seed = {
  route: [...routes.values()],
  route_variant: m.variants.map((v) => ({
    id: v.id,
    route_id: v.route_id,
    owner_id: 'owner',
    direction_name: null,
    origin_terminal: null,
    destination_terminal: null,
    shape: v.shape,
    overview: v.shape,
    control_points: v.shape ? [v.shape.coordinates[0], v.shape.coordinates.at(-1)] : [],
    segments: v.shape ? [{ snap: 'snapped', coordinates: v.shape.coordinates, streets: [] }] : [],
    reversed: v.reversed,
    confidence: v.confidence ?? 'drawn',
    borrowed_from: null,
    borrowed_part: null,
    borrowed_m: null,
    signboards: [],
    created_at: now,
    updated_at: now,
  })),
  stop: m.stops.map((s) => ({
    ...s,
    owner_id: 'owner',
    status: 'approved',
    revision: 1,
    created_at: now,
  })),
  route_stop: m.links.map((l) => ({
    route_variant_id: l.route_variant_id,
    stop_id: l.stop_id,
    stop_sequence: l.stop_sequence,
  })),
};

// The empty ground east of the data, where save-test draws too.
const all = m.variants.flatMap((v) => v.shape?.coordinates ?? []);
const east = Math.max(...all.map((c) => c[0]));
const south = Math.min(...all.map((c) => c[1]));
const north = Math.max(...all.map((c) => c[1]));
const A = [east + 0.03, (south + north) / 2];
const at = (dx, dy) => [A[0] + dx, A[1] + dy];
const P1 = at(-0.004, 0);
const P2 = at(0.004, 0);
const OUT = [P1, at(0, 0.0012), P2];
const R = 0.0004;
const APPROVED_TABLES = ['route', 'route_variant', 'route_stop', 'stop'];

// The signboards bucket (0010), as save-test answers it: an upload, the public read, a delete.
const bucket = new Map();
const storageLog = [];
const storage = async (r) => {
  const req = r.request();
  const u = new URL(req.url());
  const name = decodeURIComponent(u.pathname.split('/').pop());
  storageLog.push(`${req.method()} ${u.pathname}`);
  if (req.method() === 'GET' && u.pathname.includes('/object/public/signboards/'))
    return bucket.has(name)
      ? r.fulfill({ status: 200, contentType: 'image/svg+xml', body: bucket.get(name) })
      : r.fulfill({ status: 400, body: '{"error":"not_found"}' });
  if (req.method() === 'DELETE') {
    for (const n of JSON.parse(req.postData() ?? '{}').prefixes ?? []) bucket.delete(n);
    return r.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  }
  const svg = (req.postDataBuffer()?.toString('utf8') ?? '').match(/<svg[\s\S]*<\/svg>/)?.[0] ?? '';
  bucket.set(name, svg);
  return r.fulfill({
    status: 200,
    contentType: 'application/json',
    headers: { 'access-control-allow-origin': '*' },
    body: JSON.stringify({ Key: `signboards/${name}`, Id: name }),
  });
};

// ------------------------------------------------------------ the browser
const browser = await chromium.launch();
const errors = [];
// Still chevrons: their flow re-sets the drawing's arrows every frame, so while a drawing is open
// map.loaded() is true only between frames, and a busy runner can miss every gap for the 30 s
// load() waits (.scratch/ci-flakes/issues/09-save-drafts-map-wait.md). No check here reads the flow.
const page = await browser.newPage({
  viewport: { width: 1280, height: 800 },
  reducedMotion: 'reduce',
});
page.on('pageerror', (e) => errors.push('pageerror: ' + String(e)));
page.on('console', (msg) => {
  if (msg.type() === 'error' && /Warning|key/.test(msg.text()))
    errors.push(msg.text().slice(0, 160));
});
await bareStyle(page, '#e8e8e8');
await signInAsEditor(page);
const db = await fakeStudioDb(page, seed);
const { tables, log } = db;
await page.route(/\/storage\/v1\/object\//, storage);
// The reads of who holds a draft, still on their way: an open card offers only what cannot clash
// with another editor's draft until they are answered.
const draftReads = new Set();
page.on('request', (r) => {
  if (r.method() === 'GET' && /\/rest\/v1\/draft\?/.test(r.url())) draftReads.add(r);
});
page.on('requestfinished', (r) => draftReads.delete(r));
page.on('requestfailed', (r) => draftReads.delete(r));
await fakeTurnstile(page);
await page.route(/router\.project-osrm\.org|routing\.openstreetmap\.de/, (r) =>
  r.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ code: 'NoRoute', routes: [] }),
  }),
);

/**
 * What holds `map.loaded()` false: the style's state, the sources still loading, and how many data
 * events the map fires in 2 s (a source updated in a loop never settles, however fast the runner).
 */
async function mapWaitState() {
  return page.evaluate(async () => {
    const map = window.__map;
    if (!map) return 'no map on the page';
    const events = {};
    const count = (event) => {
      const key = `${event.dataType}:${event.sourceId ?? ''}`;
      events[key] = (events[key] ?? 0) + 1;
    };
    map.on('data', count);
    await new Promise((resolve) => setTimeout(resolve, 2000));
    map.off('data', count);
    const style = map.style;
    const managers = style?.tileManagers ?? style?.sourceCaches ?? {};
    const loading = Object.entries(managers)
      .filter(([, manager]) => !manager.loaded())
      .map(([id]) => id);
    return JSON.stringify({
      isStyleLoaded: map.isStyleLoaded(),
      isMoving: map.isMoving(),
      loading,
      dataEventsIn2s: events,
    });
  });
}

/** The studio, loaded with its routes: the first time, and again after the stand-in approves. */
async function load() {
  await page.goto(`${BASE}/studio/`, { waitUntil: 'load' });
  await page
    .waitForFunction(() => window.__map && window.__map.loaded(), null, { timeout: 30000 })
    .catch(async (error) => {
      // Say what the map is still waiting on, and keep the screen, before failing: a source that
      // never settles is named (.scratch/ci-flakes/issues/09-save-drafts-map-wait.md).
      const state = await mapWaitState().catch((stateError) => `unreadable: ${stateError}`);
      await page.screenshot({ path: 'save-drafts-test-failure.png' }).catch(() => {});
      throw new Error(`the map did not load in 30 s: ${state}`, { cause: error });
    });
  if ((await waitForSource(page, 'saved-routes', 30000)).length === 0)
    throw new Error('the routes did not load in 30 s');
  await page.waitForTimeout(500);
}
await load();

const body = async () => (await page.locator('body').innerText()).replace(/\s+/g, ' ');
const writesSince = (n) => log.slice(n).filter((w) => w.method !== 'GET' && w.method !== 'HEAD');
const said = (ws) => ws.map((w) => `${w.method} ${w.table}${w.query.slice(0, 70)}`).join(' · ');
const approvedWrites = (ws) => ws.filter((w) => APPROVED_TABLES.includes(w.table));
const rpcs = (ws, name) => ws.filter((w) => w.method === 'POST' && w.table === name);
const go = async (c, zoom) => {
  await page.evaluate(
    ([c, z]) => {
      window.__map.jumpTo({ center: c, zoom: z });
    },
    [c, zoom],
  );
  await page.waitForTimeout(400);
};
const px = async (ll) => {
  await page
    .waitForFunction(() => !window.__map.isMoving(), null, { timeout: 3000 })
    .catch(() => {});
  const box = await page.locator('canvas.maplibregl-canvas').boundingBox();
  const p = await page.evaluate((ll) => {
    const q = window.__map.project(ll);
    return [q.x, q.y];
  }, ll);
  return [box.x + p[0], box.y + p[1]];
};
const clickAt = async (ll, wait = 250) => {
  const [x, y] = await px(ll);
  await page.mouse.click(x, y);
  await page.waitForTimeout(wait);
};
const idle = () =>
  page
    .waitForFunction(() => !document.body.innerText.includes('snapping…'), null, { timeout: 15000 })
    .catch(() => {});
// The drawing's count: the toolbar's "3 points", or beside the map Line detail's Points (or a
// hotspot's Corners); never the sidebar's "Add at least 2 points" while a save waits.
const countIn = (text) => {
  const toolbar = text.match(/(?<!at least )(\d+) (?:points?|corners?)\b/);
  const detail = text.match(/\b(?:Points|Corners)\s+(\d+)/);
  return Number(detail?.[1] ?? toolbar?.[1] ?? 0);
};
const pointsShown = async () => countIn(await body());
const done = async () => {
  await idle();
  await openDetails(page);
  await page.waitForTimeout(600);
};
const saveButton = () => page.getByRole('button', { name: 'Save as draft', exact: true });
const publishButton = () => page.getByRole('button', { name: 'Publish', exact: true });
const DRAFTED = 'Saved as a draft. Commuters see it after you approve it.';
const drafted = () => waitFor(async () => (await body()).includes(DRAFTED));
const draftOf = (kind, subjectId) =>
  tables.draft.find((d) => d.kind === kind && d.subject_id === subjectId);
/** The stand-in approves every draft, as an editor's Approve would, and the studio reads the map again. */
const approveAll = async () => {
  for (const d of [...tables.draft]) db.approve(d.id);
  await load();
};

// ---- 1. Two hintuans, traced and saved as drafts
async function hintuan(c, name) {
  await go(c, 17);
  await page.getByRole('button', { name: 'New route, terminal or hintuan' }).click();
  await page.getByRole('menuitem', { name: /Hintuan/ }).click();
  await page.waitForTimeout(200);
  for (const [dx, dy] of [
    [-R, -R],
    [R, -R],
    [R, R],
    [-R, R],
  ])
    await clickAt([c[0] + dx, c[1] + dy], 150);
  await done();
  await page.getByPlaceholder('SM Fairview Ilalim').fill(name);
  const n = log.length;
  await page.getByRole('button', { name: 'Save as draft', exact: true }).click();
  await waitFor(
    async () =>
      (await page.getByRole('button', { name: 'Save as draft', exact: true }).count()) === 0,
  );
  await page.waitForTimeout(500);
  return writesSince(n);
}
let w = await hintuan(P1, 'Stand-in Head');
const headDraft = tables.draft.find(
  (d) => d.kind === 'hotspot' && d.payload.stop.name === 'Stand-in Head',
);
check(
  'a hintuan traced and saved is one new hotspot draft',
  !!headDraft && headDraft.is_new === true && rpcs(w, 'claim_draft').length === 1,
  said(w),
);
check(
  '  with its traced box and no links, where no line passes',
  headDraft?.payload.stop.kind === 'hintuan' &&
    headDraft?.payload.stop.area?.type === 'Polygon' &&
    headDraft?.payload.links.length === 0,
  JSON.stringify(headDraft?.payload.links),
);
check('  and nothing written to the approved tables', approvedWrites(w).length === 0, said(w));
check('  the studio says it is a draft', await drafted());
w = await hintuan(P2, 'Stand-in Tail');
check(
  'a second one',
  tables.draft.some((d) => d.kind === 'hotspot' && d.payload.stop.name === 'Stand-in Tail') &&
    approvedWrites(w).length === 0,
  said(w),
);
// ---- 1a. A hintuan that is a draft only opens in its card from a tap on its mark, to read
// first; its Edit hintuan opens the sidebar on the draft.
await go(P1, 17);
await clickAt(P1, 700);
const placeCard = page.getByTestId('draft-place-card');
await placeCard.waitFor({ timeout: 10000 });
check(
  "a tap on a new hintuan's draft opens its card, named, marked Draft, not the editor",
  /Stand-in Head/.test(await placeCard.innerText()) &&
    /Draft, not published\s+Changed\s+.+, by you/.test(await placeCard.innerText()) &&
    (await page.getByTestId('hotspot-panel').count()) === 0,
);
await page.keyboard.press('Escape');
await placeCard.waitFor({ state: 'detached', timeout: 5000 }).catch(() => {});
check('  Escape closes it', (await placeCard.count()) === 0);
{
  // By name, from the Drafts panel: the same card, the list behind it.
  const list = page.getByTestId('drafts-panel');
  await page.getByRole('button', { name: 'Drafts · 2' }).click();
  const yours = list.getByRole('list', { name: 'Yours' });
  await yours.waitFor({ timeout: 10000 });
  check("Drafts lists the editor's own by name", (await yours.getByRole('button').count()) === 2);
  await yours.getByRole('button', { name: /Stand-in Head/ }).click();
  await placeCard.waitFor({ timeout: 10000 });
  const isBehind = !(await yours.isVisible());
  await placeCard.getByRole('button', { name: 'Close' }).click();
  check(
    '  one pressed opens its card in the list’s place, and Close goes back to the list',
    isBehind && (await placeCard.count()) === 0 && (await yours.isVisible()),
  );
  await page.keyboard.press('Escape');
  await list.waitFor({ state: 'detached' });
}
{
  await page.setViewportSize({ width: 390, height: 844 });
  await go(P1, 17);
  await clickAt(P1, 700);
  check(
    'on a phone a tap on it opens the same card, with Edit hintuan, not the editor',
    (await placeCard.getByRole('button', { name: 'Edit hintuan' }).isEnabled()) &&
      (await page.getByTestId('hotspot-panel').count()) === 0,
  );
  await page.keyboard.press('Escape');
  await placeCard.waitFor({ state: 'detached' });
  await page.setViewportSize({ width: 1280, height: 800 });
  await go(P1, 17);
}
await clickAt(P1, 700);
await placeCard.getByRole('button', { name: 'Edit hintuan' }).click();
const hotspotPanel = await toBoxDetails(page);
check(
  '  its Edit hintuan opens the sidebar on the draft, with no review sheet and no card',
  (await hotspotPanel.count()) === 1 &&
    (await page.getByPlaceholder('SM Fairview Ilalim').inputValue()) === 'Stand-in Head' &&
    (await page.locator('dialog[open]').count()) === 0 &&
    (await placeCard.count()) === 0,
);
check(
  '  and offers Approve',
  await hotspotPanel.getByRole('button', { name: 'Approve' }).isVisible(),
);
await leaveBox(page);
await waitFor(async () => (await hotspotPanel.count()) === 0);
await approveAll();
const head = tables.stop.find((s) => s.name === 'Stand-in Head');
const tail = tables.stop.find((s) => s.name === 'Stand-in Tail');
check('  approved, both are places on the map', !!head && !!tail);

// ---- 2. A route between them, saved as a draft with its slot
await go(at(0, 0), 15);
await page.getByRole('button', { name: 'New route, terminal or hintuan' }).click();
await page.getByRole('menuitem', { name: /^Route(?! from)/ }).click();
await page.waitForTimeout(200);
for (const p of OUT) await clickAt(p, 300);
await done();
check(
  'Done opens the save panel, the ends guessed from where the line runs',
  (await endValue(page, 'save-head')) !== '' && (await endValue(page, 'save-tail')) !== '',
);
let n = log.length;
await saveButton().click();
await drafted();
w = writesSince(n);
const routeDraft = tables.draft.find(
  (d) =>
    d.kind === 'route' &&
    d.payload.route.head_stop_id === head?.id &&
    d.payload.route.tail_stop_id === tail?.id,
);
const draftDirections = routeDraft?.payload.directions ?? [];
check(
  'a new route is one new route draft: two directions, one of them an empty slot',
  !!routeDraft &&
    routeDraft.is_new === true &&
    draftDirections.length === 2 &&
    draftDirections.filter((v) => v.shape === null).length === 1,
  said(w),
);
const outDraft = draftDirections.find((v) => v.shape);
check(
  '  its line carries the overview beside it (0009)',
  !!outDraft?.overview && outDraft.overview.coordinates.length >= 2,
);
check(
  '  the line is linked to the two hintuans it runs between',
  [head?.id, tail?.id].every((id) => outDraft?.links.some((l) => l.stop_id === id)),
  JSON.stringify(outDraft?.links),
);
check('  nothing written to the approved tables', approvedWrites(w).length === 0, said(w));
check(
  '  the drawing kept on the device is gone',
  (await page.evaluate(() => localStorage.getItem('para.draft.v1'))) === null,
);
// ---- 2a. A route that is a draft only opens in the route line detail from a tap on its dashed
// line, to read first; Edit Route opens it into its sidebar.
await openCard(OUT[1]);
const draftDetail = page.getByTestId('route-line-detail');
await draftDetail.waitFor({ timeout: 10000 });
check(
  "a tap on a new route's draft opens its route line detail, marked Draft, not editing",
  (await draftDetail.getByText('Draft', { exact: true }).isVisible()) &&
    (await pointsShown()) === 0 &&
    (await page.getByTestId('sidebar').count()) === 0 &&
    (await page.locator('dialog[open]').count()) === 0,
  `${await pointsShown()} points`,
);
check(
  '  with Edit Route, and no Extend or Delete, which need approved rows',
  (await draftDetail.getByRole('button', { name: 'Edit route' }).isVisible()) &&
    (await draftDetail.getByRole('button', { name: 'Extend' }).count()) === 0 &&
    (await draftDetail.getByRole('button', { name: 'More' }).count()) === 0,
);
// The dashed line tapped again is DraftLines' tap, not an empty one: the detail stays.
await clickAt(OUT[1], 700);
check('  a second tap on its dashed line keeps it open', (await draftDetail.count()) === 1);
await page.keyboard.press('Escape');
await draftDetail.waitFor({ state: 'detached', timeout: 5000 }).catch(() => {});
check('  Escape closes it', (await draftDetail.count()) === 0);
await openCard(OUT[1]);
await draftDetail.getByRole('button', { name: 'Edit route' }).click();
await waitFor(async () => (await pointsShown()) > 0);
check(
  '  its Edit Route opens it into its sidebar, with no review sheet',
  (await pointsShown()) === OUT.length && (await page.locator('dialog[open]').count()) === 0,
  `${await pointsShown()} points`,
);
const draftPanel = page.getByTestId('route-panel');
await done();
check(
  '  the sidebar says it is a draft, and offers Approve',
  (await page.getByTestId('route-status').innerText()).includes('Draft') &&
    (await draftPanel.getByText('Draft', { exact: true }).first().isVisible()) &&
    (await draftPanel.getByRole('button', { name: 'Approve' }).isVisible()),
);
// Approve with nothing changed publishes the stored draft at the revision read: no new save.
n = log.length;
await draftPanel.getByRole('button', { name: 'Approve' }).click();
await waitFor(async () => (await pointsShown()) === 0);
w = writesSince(n);
check(
  "  Approve publishes the stored draft as it is: publish_draft at the draft's revision, no save",
  rpcs(w, 'publish_draft').length === 1 &&
    rpcs(w, 'save_draft').length === 0 &&
    rpcs(w, 'claim_draft').length === 0 &&
    !tables.draft.some((d) => d.id === routeDraft?.id),
  said(w),
);
await approveAll();
const route = tables.route.find((r) => r.id === routeDraft?.subject_id);
const outV = tables.route_variant.find((v) => v.id === outDraft?.id);
check(
  '  approved, the route is on the map with its line',
  route?.status === 'approved' && !!outV?.shape,
  `${route?.status}; ${outV ? 'line' : 'no line'}`,
);

async function openCard(ll) {
  await go(at(0, 0), 15);
  await clickAt(ll, 700);
}
/** Closes the line by a click at its connect badge, as the editor does (use-connect-hint.ts). */
const closeByBadge = async () => {
  const outbound = (await page.evaluate(() => window.__src('draw-outbound')))?.features?.find(
    (f) => f.properties.role === 'start',
  )?.geometry.coordinates;
  const points = (await page.evaluate(() => window.__src('draw-points')))?.features ?? [];
  const target = outbound ?? points[0]?.geometry.coordinates;
  const [x, y] = await px(target);
  await page.mouse.move(x + 4, y + 4, { steps: 3 });
  await page.waitForTimeout(150);
  await page.mouse.click(x + 4, y + 4);
};

/** The route line detail's tab for a way not drawn yet, named by where it goes. */
const undrawnTab = () => page.getByTestId('route-line-detail').getByRole('tab', { name: /^To / });

const moreButton = () =>
  page.getByTestId('route-line-detail').getByRole('button', { name: 'More' });

/** The open trip's Delete, in the route line detail's ⋮ menu. */
async function pressDelete() {
  await moreButton().click();
  await page.getByRole('menuitem', { name: 'Delete' }).click();
}

// ---- 2b. The return trip, into the slot
const slotId = draftDirections.find((v) => v.shape === null)?.id;
const BACK_MID = at(0, -0.0015);
await openCard(OUT[1]);
await waitFor(() => undrawnTab().isVisible());
check(
  "the outbound's detail has a tab for the way back while it is a slot",
  await undrawnTab().isVisible(),
);
await undrawnTab().click();
const undrawnPanel = page.getByRole('tabpanel');
check(
  '  it says the way is not drawn yet: draw it, or start from an OSM or an old Para route',
  (await undrawnPanel.innerText()).includes('This way isn’t drawn yet.') &&
    (await undrawnPanel.getByRole('button').allInnerTexts()).join() ===
      'Draw the return trip,Start from an OSM route,Start from an old Para route',
);
await undrawnPanel.getByRole('button', { name: 'Draw the return trip' }).click();
await page.waitForTimeout(400);
check(
  '"Draw the return trip" starts it with no point placed',
  (await pointsShown()) === 0,
  `${await pointsShown()} points`,
);
await clickAt(P2, 300);
await clickAt(BACK_MID, 300);
await closeByBadge();
await idle();
await done();
check(
  '  the panel says they are the details of the return trip',
  (await page.getByTestId('route-panel').innerText()).includes('Return trip details'),
);
n = log.length;
await saveButton().click();
await drafted();
w = writesSince(n);
const returnDraft = draftOf('route', route?.id);
const returned = returnDraft?.payload.directions ?? [];
check(
  '  it is a draft of the same route that fills the slot: two directions, both drawn',
  !!returnDraft &&
    returnDraft.is_new === false &&
    returnDraft.base_revision === route?.revision &&
    returned.length === 2 &&
    returned.every((v) => v.shape) &&
    returned.some((v) => v.id === slotId && v.reversed === true),
  said(w),
);
check('  nothing written to the approved tables', approvedWrites(w).length === 0, said(w));
// The way back is the approved route's slot, drawn by the draft alone: a tap on its dashed line
// opens Edit Route on the draft, not "cannot be opened". A save leaves the drawing.
await waitFor(async () => (await pointsShown()) === 0);
await openCard(BACK_MID);
await waitFor(async () => (await pointsShown()) > 0);
check(
  "  a tap on the slot's dashed line opens the draft's way back into editing",
  (await pointsShown()) > 0 && !(await body()).includes('This draft cannot be opened'),
  `${await pointsShown()} points`,
);
await discardDrawing(page);
await approveAll();
check(
  '  approved, the route is drawn both ways',
  tables.route_variant.filter((v) => v.route_id === route?.id && v.shape).length === 2,
);

// ---- 3. Edit a direction
await openCard(OUT[1]);
await waitFor(async () => (await page.getByRole('button', { name: 'Edit route' }).count()) === 1);
check(
  'a tap on the line opens its card, with Edit route',
  (await page.getByRole('button', { name: 'Edit route' }).count()) === 1,
);
await page.getByRole('button', { name: 'Edit route' }).click();
await waitFor(async () => (await pointsShown()) === OUT.length);
check(
  '  Edit route loads its points',
  (await pointsShown()) === OUT.length,
  `${await pointsShown()} points`,
);
await done();
check(
  '  a published route with no draft opens as Published',
  (await page.getByTestId('route-status').innerText()).includes('Published'),
);
await page.getByRole('button', { name: 'Back to the line' }).click();
// Edit route opens in Move, where a click adds nothing: Snap, to add.
await page.getByTestId('snap-draw').getByRole('button', { name: 'Snap' }).click();
await go(at(0, 0), 15);
await clickAt(at(0.0055, 0.0005), 300);
await waitFor(async () => (await pointsShown()) === OUT.length + 1);
await done();
check(
  '  the panel says it updates this direction',
  / to /.test(
    (await page.getByTestId('route-panel').getByRole('heading').first().innerText()).trim(),
  ),
);
// A via in this edit: a route fact, kept in the draft, for 3a to find again.
const viaField = () => page.getByLabel('Via (if applicable)');
await viaField().fill('Zabarte');
n = log.length;
const revisionBefore = route?.revision;
await saveButton().click();
await drafted();
w = writesSince(n);
const editDraft = draftOf('route', route?.id);
const editedOut = editDraft?.payload.directions.find((v) => v.id === outV?.id);
check(
  '  Update is a draft of the route, built on its approved revision',
  !!editDraft &&
    editDraft.is_new === false &&
    editDraft.base_revision === revisionBefore &&
    rpcs(w, 'claim_draft').length === 1,
  said(w),
);
check(
  '  with the edited line: one point more, the same two directions',
  editedOut?.control_points.length === OUT.length + 1 && editDraft?.payload.directions.length === 2,
  `${editedOut?.control_points.length} points`,
);
check('  nothing written to the approved tables', approvedWrites(w).length === 0, said(w));
check(
  '  the approved line is as it was until approval',
  outV?.control_points.length === OUT.length,
);

// ---- 3a. Edit again before approval: the editor's own draft opens, not the approved line
// Saving builds on the draft, so opening the approved line would save it over the first edit.
// No reload between the two: the studio's cache of the draft must not seed the second edit.
await openCard(OUT[1]);
// The draft's line is drawn over the approved one: a tap on it opens the route line detail to
// read first, and its Edit Route the editor's own draft on the way tapped, with no review sheet.
await page.getByTestId('route-line-detail').waitFor({ timeout: 10000 });
check(
  "a tap on the editor's own draft opens the route line detail, not editing",
  (await pointsShown()) === 0 && (await page.getByTestId('sidebar').count()) === 0,
  `${await pointsShown()} points`,
);
await page.getByTestId('route-line-detail').getByRole('button', { name: 'Edit route' }).click();
await waitFor(async () => (await pointsShown()) > 0);
check(
  "  its Edit Route opens the editor's own draft into editing, with no review sheet",
  (await pointsShown()) > 0 && (await page.locator('dialog[open]').count()) === 0,
  `${await pointsShown()} points`,
);
await page.waitForTimeout(300);
check(
  "  the tap opens the draft's own line",
  (await pointsShown()) === OUT.length + 1,
  `${await pointsShown()} points`,
);
await done();
check(
  "  and opens as a Draft: the editor's own draft is waiting",
  (await page.getByTestId('route-status').innerText()).includes('Draft'),
);
await page.getByRole('button', { name: 'Back to the line' }).click();
await page.getByTestId('snap-draw').getByRole('button', { name: 'Snap' }).click();
await go(at(0, 0), 15);
await clickAt(at(0.006, 0.001), 300);
await waitFor(async () => (await pointsShown()) === OUT.length + 2);
await done();
check(
  "  and its form opens on the draft's route facts: the via saved before",
  (await viaField().inputValue()) === 'Zabarte',
  await viaField().inputValue(),
);
// Save waits while the draft is read ("Reading your draft of this route…").
await waitFor(async () => await saveButton().isEnabled());
n = log.length;
await saveButton().click();
// The first save's "Saved as a draft" may still be up: wait for this save's own write, then
// for the drawing to end, which is when the save has finished and the kept drawing is cleared.
await waitFor(async () => writesSince(n).some((x) => x.table === 'draft'));
await waitFor(async () => (await pointsShown()) === 0);
await drafted();
w = writesSince(n);
check(
  '  and its save keeps the first edit: the same draft, two points more than approved',
  draftOf('route', route?.id)?.id === editDraft?.id &&
    draftOf('route', route?.id)?.payload.directions.find((v) => v.id === outV?.id)?.control_points
      .length ===
      OUT.length + 2 &&
    draftOf('route', route?.id)?.payload.route.via === 'Zabarte' &&
    approvedWrites(w).length === 0,
  said(w),
);
await approveAll();

// ---- 4. Signboards, per direction
const items = () => page.getByTestId('signboard-item');
const upload = (name, text) =>
  page
    .getByTestId('signboard-file')
    .setInputFiles({ name, mimeType: 'image/svg+xml', buffer: Buffer.from(text) });
await openCard(OUT[1]);
await page.getByRole('button', { name: 'Edit route' }).click();
await done();
// The signboards wait for the route's draft to be read: a save just before dropped the cached one.
await waitFor(async () => (await page.getByTestId('signboard-editor').count()) === 1);
check(
  'Edit Route has a Signboard for the direction it edits',
  (await page.getByTestId('signboard-editor').count()) === 1 && (await items().count()) === 0,
);
n = log.length;
await upload(
  'board.svg',
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 98 40" onload="alert(1)"><rect width="98" height="40" fill="#111"/></svg>',
);
await waitFor(async () => (await items().count()) === 1);
w = writesSince(n);
const boardDraft = draftOf('route', route?.id);
const board = boardDraft?.payload.directions.find((v) => v.id === outV?.id)?.signboards?.[0];
check(
  '  an upload lands in the bucket cleaned, and is listed in the route draft',
  /^[0-9a-f-]{36}\.svg$/.test(board ?? '') &&
    bucket.has(board) &&
    !/onload|alert/.test(bucket.get(board) ?? ''),
  `${board}; ${said(w)}`,
);
check(
  '  the approved direction lists no board until approval',
  tables.route_variant.find((v) => v.id === outV?.id)?.signboards.length === 0 &&
    approvedWrites(w).length === 0,
  said(w),
);
// Reopened later, Edit Route lists the draft's boards, not the approved row's empty list:
// a change saved on top of the draft would otherwise drop the board the draft added.
await load();
await openCard(OUT[1]);
// The drawing kept on the device opens again into editing, Add signboard after its Next.
await waitFor(async () => (await pointsShown()) > 0);
await done();
await waitFor(async () => (await items().count()) === 1);
check(
  "  reopened, Edit Route lists the editor's draft's board",
  (await items().count()) === 1,
  `${await items().count()} boards`,
);
n = log.length;
await page.getByRole('button', { name: 'Remove signboard 1' }).click();
await waitFor(async () => (await items().count()) === 0);
w = writesSince(n);
check(
  '  ✕ takes it out of the draft, which is updated in place',
  draftOf('route', route?.id)?.id === boardDraft?.id &&
    draftOf('route', route?.id)?.payload.directions.find((v) => v.id === outV?.id)?.signboards
      .length === 0 &&
    approvedWrites(w).length === 0,
  said(w),
);
check('  and leaves the file in the bucket: the approved map may still list it', bucket.has(board));
// Out of Edit Route and the page read again; a tap on the editor's own draft opens the route's
// detail.
await discardDrawing(page);
await load();
await openCard(OUT[1]);
await page.getByTestId('route-line-detail').waitFor({ timeout: 10000 });

// ---- 4a. Delete while the editor already has a draft of the route: confirm, discard it, delete
// The signboard's draft is still the editor's, unreviewed. The confirm says it is discarded, so
// the delete is the only change approved with it.
const ownDraft = draftOf('route', route?.id);
const OWN_CONFIRM =
  /^Delete “.+ to .+”, \w+bound\? Your unapproved changes to this route will be discarded\.$/;
// A real change waits in the own draft: a board listed, which the delete must not publish.
const keptBoard = 'kept-board.svg';
const ownDirection = ownDraft?.payload.directions.find((v) => v.id === outV?.id);
if (ownDirection) ownDirection.signboards = [keptBoard];
const stateBefore = structuredClone({
  v: tables.route_variant,
  r: tables.route,
  l: tables.route_stop,
  s: tables.stop,
});
n = log.length;
await pressDelete();
const asked = await answerQuestion(page, 'Cancel');
await page.waitForTimeout(800);
w = writesSince(n);
check(
  'Delete with an own draft, Cancel: nothing changes',
  OWN_CONFIRM.test(asked) &&
    w.length === 0 &&
    draftOf('route', route?.id)?.id === ownDraft?.id &&
    draftOf('route', route?.id)?.revision === ownDraft?.revision &&
    !!tables.route_variant.find((v) => v.id === outV?.id)?.shape,
  `${asked}; ${said(w)}`,
);
n = log.length;
await pressDelete();
await answerQuestion(page, 'Delete');
await waitFor(async () => (await page.getByRole('button', { name: 'Edit route' }).count()) === 0);
await page.waitForTimeout(800);
w = writesSince(n);
check(
  'Delete with an own draft, Delete: the draft is discarded, then the direction is deleted and approved',
  rpcs(w, 'discard_draft').length === 1 &&
    rpcs(w, 'save_draft').length === 0 &&
    w.findIndex((x) => x.table === 'claim_draft') >
      w.findIndex((x) => x.table === 'discard_draft') &&
    rpcs(w, 'publish_draft').length === 1 &&
    tables.route_variant.find((v) => v.id === outV?.id)?.signboards.length === 0 &&
    !draftOf('route', route?.id) &&
    tables.route_variant.find((v) => v.id === outV?.id)?.shape === null &&
    !(await body()).includes('Added to your draft'),
  said(w),
);
// The stand-in restores the approved map so the next flows start with OUT drawn.
tables.route_variant.splice(0, tables.route_variant.length, ...stateBefore.v);
tables.route.splice(0, tables.route.length, ...stateBefore.r);
tables.route_stop.splice(0, tables.route_stop.length, ...stateBefore.l);
tables.stop.splice(0, tables.stop.length, ...stateBefore.s);
tables.draft = tables.draft.filter((d) => d.subject_id !== route?.id);
await load();

// ---- 4a2. Another editor's draft still refuses the delete
await openCard(OUT[1]);
// The draft begins after the card has read that there is none: read later, it would lock the card,
// and there would be no Delete to refuse.
await moreButton().waitFor({ timeout: 10000 });
await waitFor(() => draftReads.size === 0);
tables.draft.push({
  ...ownDraft,
  id: 'other-editors-draft',
  editor_id: '00000000-0000-4000-8000-0000000000ee',
});
n = log.length;
await pressDelete();
await waitFor(async () =>
  (await body()).includes('is changing this route, so it can’t be deleted now'),
);
w = writesSince(n);
check(
  "Delete refuses on another editor's draft: no confirm, no write",
  (await page.getByTestId('confirm-dialog').count()) === 0 &&
    w.length === 0 &&
    !!tables.route_variant.find((v) => v.id === outV?.id)?.shape,
  said(w),
);
tables.draft = tables.draft.filter((d) => d.subject_id !== route?.id);
await load();

// ---- 4b. An approval on a stale base is refused, and the studio says so
// Another editor's change lands between Delete's draft and its approval: the
// route's revision moves on, so publish_draft answers conflict and applies nothing.
const CONFLICT_SAID =
  'Published data changed since this draft began. Refresh and compare before making a new draft.';
await openCard(OUT[1]);
db.meanwhile = {
  when: (method, table) => method === 'POST' && table === 'publish_draft',
  run: () => {
    const row = tables.route.find((r) => r.id === route?.id);
    if (row) row.revision += 1;
  },
};
n = log.length;
await pressDelete();
await answerQuestion(page, 'Delete');
await waitFor(async () => (await body()).includes(CONFLICT_SAID), 25000);
w = writesSince(n);
check(
  'an approval on a stale base is refused as conflict, and the studio says so in words',
  (await body()).includes(CONFLICT_SAID) && rpcs(w, 'publish_draft').length === 1,
  `${said(w)} · ${(await body()).slice(-200)}`,
);
check(
  '  and nothing is applied: the direction keeps its line, the draft waits',
  !!tables.route_variant.find((v) => v.id === outV?.id)?.shape &&
    draftOf('route', route?.id)?.status === 'draft',
);
// The refused draft is the editor's to discard; the stand-in drops it so the next flow starts clean.
tables.draft = tables.draft.filter((d) => d.subject_id !== route?.id);
await load();

// ---- 4c. Another editor's line published over the editor's own draft: both on the map to choose from
{
  await openCard(OUT[1]);
  await page.getByRole('button', { name: 'Edit route' }).click();
  await waitFor(async () => (await pointsShown()) > 0);
  await done();
  await viaField().fill('Behind Road');
  await saveButton().click();
  await drafted();
  await load();
  await openCard(OUT[1]);
  await draftDetail.getByRole('button', { name: 'Edit route' }).click();
  await waitFor(async () => (await pointsShown()) > 0);
  await done();
  const row = tables.route_variant.find((v) => v.id === outV?.id);
  const before = row.shape;
  const revised = tables.route.find((r) => r.id === route?.id);
  row.shape = { type: 'LineString', coordinates: [P1, at(0, 0.004), P2] };
  revised.revision += 1;
  const panel = page.getByTestId('route-panel');
  await panel.getByRole('button', { name: 'Approve' }).click();
  await panel.getByRole('button', { name: 'Keep my draft' }).waitFor({ timeout: 10000 });
  const tags = await waitFor(
    async () =>
      (await page.getByText('Published now', { exact: true }).isVisible()) &&
      (await page.getByText('Your draft', { exact: true }).isVisible()),
  );
  const drawn = await page.evaluate(() => window.__src('draw-published-line'));
  check(
    'a draft another editor published past: their line shows beside it, each line named',
    tags && drawn?.geometry.coordinates.length === 3,
    JSON.stringify(drawn),
  );
  check(
    '  the only ways on are to keep the draft or discard it',
    (await panel.getByRole('button', { name: 'Discard my draft' }).isVisible()) &&
      (await panel.getByRole('button', { name: 'Approve' }).count()) === 0 &&
      (await saveButton().count()) === 0,
  );
  n = log.length;
  await panel.getByRole('button', { name: 'Discard my draft' }).click();
  await answerQuestion(page, 'Discard draft');
  await waitFor(async () => (await body()).includes('Draft discarded. What is published is'));
  w = writesSince(n);
  check(
    '  discarded, their line goes from the map with it, and what is published is left alone',
    rpcs(w, 'discard_draft').length === 1 &&
      approvedWrites(w).length === 0 &&
      !draftOf('route', route?.id) &&
      (await page.getByText('Published now', { exact: true }).count()) === 0,
    said(w),
  );
  row.shape = before;
  await load();
}

// ---- 5. Delete a direction: a draft approved in the same press
await openCard(OUT[1]);
n = log.length;
await pressDelete();
await answerQuestion(page, 'Delete');
await waitFor(async () => (await page.getByRole('button', { name: 'Edit route' }).count()) === 0);
await page.waitForTimeout(800);
w = writesSince(n);
check(
  'Delete stores a draft and publishes it: claim, then publish, no submit',
  rpcs(w, 'claim_draft').length === 1 &&
    rpcs(w, 'submit_draft').length === 0 &&
    rpcs(w, 'publish_draft').length === 1 &&
    !draftOf('route', route?.id),
  said(w),
);
const emptied = tables.route_variant.find((v) => v.id === outV?.id);
check(
  '  the direction is emptied into a slot: the row stays, with no line, overview or links',
  !!emptied &&
    emptied.shape === null &&
    emptied.overview === null &&
    !tables.route_stop.some((l) => l.route_variant_id === outV?.id),
);
check(
  '  the route stays, on its other way',
  tables.route.find((r) => r.id === route?.id)?.status === 'approved' &&
    !!tables.route_variant.find((v) => v.id === slotId)?.shape,
);
check(
  '  no error shown',
  !/error|refused|Nothing was saved/i.test(await body()),
  (await body()).slice(-160),
);

// ---- 5b. Delete the other way too: the route's last line, so the route comes down
await openCard(BACK_MID);
n = log.length;
await pressDelete();
await answerQuestion(page, 'Delete');
await waitFor(async () => (await page.getByRole('button', { name: 'Edit route' }).count()) === 0);
await page.waitForTimeout(800);
w = writesSince(n);
check(
  'Delete on the last line: approved in the same press, and the route comes down',
  rpcs(w, 'publish_draft').length === 1 &&
    tables.route_variant.find((v) => v.id === slotId)?.shape === null &&
    tables.route.find((r) => r.id === route?.id)?.status === 'taken_down',
  said(w),
);
await load();

// ---- 6. An ikot: one direction, no ends, its signboard
const IKOT = [
  P1,
  at(-0.002, 0.0025),
  at(0.002, 0.0025),
  P2,
  at(0.002, -0.0025),
  at(-0.002, -0.0025),
];
await go(at(0, 0), 15);
await page.getByRole('button', { name: 'New route, terminal or hintuan' }).click();
await page.getByRole('menuitem', { name: /^Route(?! from)/ }).click();
await page.waitForTimeout(200);
for (const p of IKOT) await clickAt(p, 300);
await closeByBadge();
await idle();
await done();
await page.getByLabel('Ikot name').fill('UP – Ikot');
n = log.length;
await saveButton().click();
await drafted();
w = writesSince(n);
const ikotDraft = tables.draft.find((d) => d.kind === 'route' && d.payload.route.is_loop);
const ikotLine = ikotDraft?.payload.directions ?? [];
check(
  'an ikot is a new route draft: is_loop, no ends, its signboard, one direction and no slot',
  !!ikotDraft &&
    ikotDraft.is_new === true &&
    ikotDraft.payload.route.head_stop_id === null &&
    ikotDraft.payload.route.tail_stop_id === null &&
    ikotDraft.payload.route.signboard === 'UP – Ikot' &&
    ikotLine.length === 1 &&
    ikotLine[0].reversed === false &&
    !!ikotLine[0].shape,
  said(w),
);
check(
  '  its line is linked to the two hintuans it goes round',
  [head?.id, tail?.id].every((id) => ikotLine[0]?.links.some((l) => l.stop_id === id)),
  JSON.stringify(ikotLine[0]?.links),
);
check('  nothing written to the approved tables', approvedWrites(w).length === 0, said(w));
await approveAll();
check(
  '  approved, it is a loop on the map',
  tables.route.find((r) => r.id === ikotDraft?.subject_id)?.is_loop === true,
);

// ---- 7. Edit a saved hintuan, twice: a draft on its revision, then that draft again
const nameField = () => page.getByPlaceholder('SM Fairview Ilalim');
async function editHintuan(spot, name) {
  await go(spot, 17);
  await clickAt([spot[0] + R * 0.7, spot[1] - R * 0.7], 700);
  // The tap opens the hintuan's card to read first, on a computer too; its Edit opens the sidebar.
  const sidebar = page.getByTestId('sidebar');
  const edit = page.getByRole('button', { name: 'Edit hintuan' });
  await edit.waitFor({ timeout: 3000 }).catch(() => {});
  let tookRow = false;
  if (!(await edit.isVisible())) {
    // A row of the chooser, and nothing else by that name: once the hintuan has a draft the map
    // carries a label with it.
    const row = page.getByTestId('chooser').getByRole('button', { name: /Stand-in Tail/ });
    if (await row.count()) {
      tookRow = true;
      await row.first().click();
    }
  }
  await edit.waitFor({ timeout: 10000 });
  openedAsCard.push(!tookRow && (await sidebar.count()) === 0);
  await edit.click();
  await sidebar.waitFor({ timeout: 10000 });
  await done();
  // The name the form opened with: the editor's own draft's, when there is one.
  shownName = await nameField().inputValue();
  await nameField().fill(name);
  const from = log.length;
  await page.getByRole('button', { name: 'Save as draft', exact: true }).click();
  await drafted();
  await page.waitForTimeout(300);
  return writesSince(from);
}
let shownName = '';
const openedAsCard = [];
const tailRevision = tables.stop.find((x) => x.id === tail?.id)?.revision;
w = await editHintuan(P2, 'Stand-in Tail Renamed');
const tailDraft = draftOf('hotspot', tail?.id);
check(
  'on a computer a tap on a saved hintuan opens its card, not editing; Edit opens the sidebar',
  openedAsCard[0] === true,
);
check(
  "editing a saved hintuan is a draft of it, built on the stop's revision",
  !!tailDraft &&
    tailDraft.is_new === false &&
    tailDraft.base_revision === tailRevision &&
    tailDraft.payload.stop.name === 'Stand-in Tail Renamed' &&
    rpcs(w, 'claim_draft').length === 1,
  said(w),
);
check('  nothing written to the approved tables', approvedWrites(w).length === 0, said(w));
w = await editHintuan(P2, 'Stand-in Tail Twice');
check(
  "  edited again, the form opens on the editor's draft: the name saved before",
  shownName === 'Stand-in Tail Renamed',
  shownName,
);
const tailDraftAgain = draftOf('hotspot', tail?.id);
check(
  '  edited again, the draft kept for it is updated in place: same draft, its revision on',
  tailDraftAgain?.id === tailDraft?.id &&
    tailDraftAgain.payload.stop.name === 'Stand-in Tail Twice' &&
    rpcs(w, 'claim_draft').length === 0 &&
    rpcs(w, 'save_draft').length === 1 &&
    !w.some((x) => x.method === 'PATCH' && x.table === 'draft') &&
    approvedWrites(w).length === 0,
  said(w),
);
await approveAll();
check(
  '  approved, the stop has the last name',
  tables.stop.find((x) => x.id === tail?.id)?.name === 'Stand-in Tail Twice',
);

// ---- 8. Take a hintuan down
// In a tablet's window: its card floats over the map there too.
await page.setViewportSize({ width: 900, height: 800 });
await go(P1, 17);
await clickAt([P1[0] + R * 0.7, P1[1] - R * 0.7], 700);
{
  const edit = page.getByRole('button', { name: 'Edit hintuan' });
  if ((await edit.count()) === 0) {
    const row = page.getByRole('button', { name: /Stand-in Head/ });
    if (await row.count()) await row.first().click();
    await page.waitForTimeout(500);
  }
}
n = log.length;
await page.getByRole('button', { name: 'Take down' }).click();
await answerQuestion(page, 'Take down');
await waitFor(() => tables.stop.find((x) => x.id === head?.id)?.status === 'taken_down');
await page.setViewportSize({ width: 1280, height: 800 });
w = writesSince(n);
check(
  'Take down on a hintuan no route ends at: one take_down, no row deleted',
  rpcs(w, 'take_down').length === 1 &&
    tables.stop.find((x) => x.id === head?.id)?.status === 'taken_down' &&
    !w.some((x) => x.method === 'DELETE') &&
    !/Nothing was saved|refused/i.test(await body()),
  said(w),
);
const listedIds = async () =>
  (await page.evaluate(async () => (await window.__src('saved-stops'))?.features ?? [])).map(
    (f) => f.properties?.id,
  );
await waitFor(async () => !(await listedIds()).includes(head?.id));
check(
  '  and the studio no longer lists it',
  !(await listedIds()).includes(head?.id),
  `${(await listedIds()).length} features listed`,
);

// ---- 9. "+ New place here…" from the save panel: each place a draft of its own
{
  const L = [at(-0.003, 0.02), at(0, 0.0212), at(0.003, 0.02)];
  const form = (end) =>
    page.getByRole('group', {
      name: `New place for the ${end === 'head' ? 'origin' : 'destination'}`,
    });
  await go(at(0, 0.02), 15);
  await page.getByRole('button', { name: 'New route, terminal or hintuan' }).click();
  await page.getByRole('menuitem', { name: /^Route(?! from)/ }).click();
  await page.waitForTimeout(200);
  for (const p of L) await clickAt(p, 300);
  await done();
  n = log.length;
  await newPlaceAt(page, 'save-head');
  await form('head')
    .getByLabel(/Ground name/)
    .fill('Stand-in Newhead');
  await form('head').getByRole('button', { name: 'Save place' }).click();
  await form('head').waitFor({ state: 'hidden' });
  await newPlaceAt(page, 'save-tail');
  await form('tail')
    .getByLabel(/Ground name/)
    .fill('Stand-in Newtail');
  await form('tail').getByRole('button', { name: 'Save place' }).click();
  await form('tail').waitFor({ state: 'hidden' });
  w = writesSince(n);
  const placeDraft = (name) =>
    tables.draft.find((d) => d.kind === 'hotspot' && d.payload.stop.name === name);
  const newHead = placeDraft('Stand-in Newhead');
  const newTail = placeDraft('Stand-in Newtail');
  check(
    'a place made from the pickers is a new hotspot draft each, and no stop row',
    newHead?.is_new === true &&
      newTail?.is_new === true &&
      newHead.payload.stop.kind === 'terminal' &&
      rpcs(w, 'claim_draft').length === 2 &&
      approvedWrites(w).length === 0,
    said(w),
  );
  check(
    '  the pickers show them',
    (await endName(page, 'save-head')) === 'Stand-in Newhead' &&
      (await endName(page, 'save-tail')) === 'Stand-in Newtail',
  );
  n = log.length;
  await saveButton().click();
  await drafted();
  w = writesSince(n);
  const newRoute = tables.draft.find(
    (d) => d.kind === 'route' && d.payload.route.head_stop_id === newHead?.subject_id,
  );
  check(
    '  the route saved on them is a draft whose ends are those two places',
    !!newRoute &&
      newRoute.is_new === true &&
      newRoute.payload.route.tail_stop_id === newTail?.subject_id &&
      approvedWrites(w).length === 0,
    said(w),
  );
  await waitFor(async () => (await pointsShown()) === 0);
  await clickAt(L[1], 700);
  const detail = page.getByTestId('route-line-detail');
  await detail.waitFor({ timeout: 10000 });
  const shown = (await detail.innerText()).replace(/\s+/g, ' ');
  check(
    '  its card is named from those two drafted places, and lists them',
    shown.includes('Stand-in Newhead to Stand-in Newtail') &&
      shown.includes('Stand-in Newhead Start') &&
      shown.includes('Stand-in Newtail End'),
    shown,
  );
  await page.keyboard.press('Escape');
  await detail.waitFor({ state: 'detached', timeout: 5000 });
}

// ---- Publish: the sidebar's other save makes the draft published in the same press
{
  await go(at(0, 0), 15);
  await page.getByRole('button', { name: 'New route, terminal or hintuan' }).click();
  await page.getByRole('menuitem', { name: /^Route(?! from)/ }).click();
  await page.waitForTimeout(200);
  for (const p of [P1, at(0, 0.0035), P2]) await clickAt(p, 300);
  await idle();
  await done();
  // Late in the suite the stand-in's places are drafts and edits: two of today's map's are picked.
  await pickEnd(page, 'save-head', 'Cogeo');
  await pickEnd(page, 'save-tail', 'Tala');
  await viaField().fill('Published Road');
  n = log.length;
  await publishButton().click();
  await waitFor(async () => (await body()).includes('Published. The Studio map shows it now'));
  w = writesSince(n);
  const published = tables.route.find((r) => r.via === 'Published Road');
  check(
    'Publish saves the draft, then publishes it in one call: the route is on the map',
    rpcs(w, 'claim_draft').length === 1 &&
      rpcs(w, 'publish_draft').length === 1 &&
      rpcs(w, 'submit_draft').length === 0 &&
      published?.status === 'approved' &&
      !(await page.getByTestId('sidebar').isVisible()),
    said(w),
  );
}

// ---- A publish that fails, the line turned round, and saved again: the way out drawn already
{
  const ENDS = [at(-0.004, -0.02), at(0.004, -0.02)];
  const LINE = [ENDS[0], at(0, -0.0212), ENDS[1]];
  const [head, tail] = ['Turned Head', 'Turned Tail'].map((name, i) => {
    const [x, y] = ENDS[i];
    const ring = [
      [x - R, y - R],
      [x + R, y - R],
      [x + R, y + R],
      [x - R, y + R],
      [x - R, y - R],
    ];
    return {
      ...{ id: `7e000000-0000-4000-8000-00000000000${i}`, name, informal: null, aliases: [] },
      ...{ kind: 'terminal', note: null, line: null, owner_id: 'owner', created_at: now },
      ...{ status: 'approved', revision: 1, point: { type: 'Point', coordinates: [x, y] } },
      area: { type: 'Polygon', coordinates: [ring] },
    };
  });
  tables.stop.push(head, tail);
  const route = {
    ...seed.route[0],
    ...{ id: '7e000000-0000-4000-8000-00000000000a', signboard: null, via: null, is_loop: false },
    ...{ head_stop_id: head.id, tail_stop_id: tail.id, status: 'approved', revision: 1 },
  };
  tables.route.push(route);
  const shape = { type: 'LineString', coordinates: LINE };
  const [out, back] = [false, true].map((reversed) => ({
    ...seed.route_variant[0],
    id: `7e000000-0000-4000-8000-00000000001${reversed ? 1 : 0}`,
    ...{ route_id: route.id, reversed },
    ...{ shape: reversed ? null : shape, overview: reversed ? null : shape },
    ...{ control_points: reversed ? [] : LINE },
    segments: reversed ? [] : [{ snap: 'freehand', coordinates: LINE }],
  }));
  tables.route_variant.push(out, back);
  const waysOf = () => {
    const { directions = [] } = draftOf('route', route.id)?.payload ?? {};
    return JSON.stringify(directions.map((d) => [d.id, d.reversed, d.shape !== null]).sort());
  };
  const BOTH = JSON.stringify([
    [out.id, false, true],
    [back.id, true, true],
  ]);
  await load();
  await go(at(0, -0.02), 15);
  await page.getByRole('button', { name: 'New route, terminal or hintuan' }).click();
  await page.getByRole('menuitem', { name: /^Route(?! from)/ }).click();
  await page.waitForTimeout(200);
  for (const p of [at(-0.0035, -0.022), at(0, -0.0232), at(0.0035, -0.022)]) await clickAt(p, 300);
  await done();
  await pickEnd(page, 'save-head', 'Turned Head');
  await pickEnd(page, 'save-tail', 'Turned Tail');
  /** The line turned round, back on it, and its details again. */
  const reverse = async () => {
    await page.getByRole('button', { name: 'Back to the line' }).click();
    await page.getByRole('button', { name: 'Reverse' }).click();
    await done();
  };
  await reverse();
  db.fault = (_method, table) => table === 'publish_draft';
  await publishButton().click();
  await waitFor(() => db.fault === null);
  check(
    'a line on a route’s empty way back, its publish failed, is its draft',
    await waitFor(() => waysOf() === BOTH),
    waysOf(),
  );
  await reverse();
  await saveButton().click();
  check(
    '  turned round and saved again, it is refused, for that way is drawn, and the draft keeps both',
    (await waitFor(async () => (await body()).includes('already has this direction drawn'))) &&
      waysOf() === BOTH,
    waysOf(),
  );
  await reverse();
  await publishButton()
    .or(page.getByRole('button', { name: 'Approve', exact: true }))
    .first()
    .click();
  check(
    '  turned back and pressed again, the way back is published, and the way out is as it was',
    await waitFor(
      () =>
        !draftOf('route', route.id) &&
        tables.route_variant.filter((v) => v.route_id === route.id && v.shape).length === 2,
    ),
    waysOf(),
  );
}

// ---- A route that is a draft only gets its return trip: into the same draft, on a phone too
{
  const ENDS = [at(-0.004, -0.04), at(0.004, -0.04)];
  const LINE = [ENDS[0], at(0, -0.0388), ENDS[1]];
  const WAY_BACK = [ENDS[1], at(0, -0.0415), ENDS[0]];
  const NAMES = ['Draft Head', 'Draft Middle', 'Draft Tail', 'Old Stop'];
  const places = [ENDS[0], LINE[1], ENDS[1], at(0.002, -0.036)].map(([x, y], i) => {
    const ring = [
      [x - R, y - R],
      [x + R, y - R],
      [x + R, y + R],
      [x - R, y + R],
      [x - R, y - R],
    ];
    return {
      ...{ id: `7f000000-0000-4000-8000-00000000000${i}`, name: NAMES[i], informal: null },
      ...{ kind: i % 2 === 1 ? 'hintuan' : 'terminal', aliases: [], note: null, line: null },
      ...{ owner_id: 'owner', created_at: now, status: 'approved', revision: 1 },
      point: { type: 'Point', coordinates: [x, y] },
      area: { type: 'Polygon', coordinates: [ring] },
    };
  });
  const ROUTE = '7f000000-0000-4000-8000-00000000000a';
  const [OUT_WAY, BACK_WAY] = [0, 1].map((i) => `7f000000-0000-4000-8000-00000000001${i}`);
  const slot = {
    ...{ direction_name: null, origin_terminal: null, destination_terminal: null },
    ...{ control_points: [], segments: [], shape: null, overview: null, confidence: 'drawn' },
    ...{ borrowed_from: null, borrowed_part: null, borrowed_m: null, signboards: [], links: [] },
  };
  const shape = { type: 'LineString', coordinates: LINE };
  const newRoute = () => ({
    ...{ id: '7f000000-0000-4000-8000-00000000000e', kind: 'route', subject_id: ROUTE },
    ...{ is_new: true, base_revision: null, revision: 1, status: 'draft', note: null },
    ...{ editor_id: null, created_at: now, updated_at: now, submitted_at: null },
    payload: {
      version: 1,
      route: {
        ...{ signboard: null, mode: 'jeepney', fare_note: null, via: null, is_loop: false },
        ...{ head_stop_id: places[0].id, tail_stop_id: places[2].id },
      },
      directions: [
        {
          ...{ ...slot, id: OUT_WAY, reversed: false, control_points: LINE },
          ...{ shape, overview: shape },
          segments: [{ snap: 'freehand', coordinates: LINE, streets: [] }],
          links: places.slice(0, 3).map((p, i) => ({ stop_id: p.id, stop_sequence: i })),
        },
        { ...slot, id: BACK_WAY, reversed: true },
      ],
    },
  });
  const RETURN_DRAFTED =
    'Return trip saved in this draft. Commuters see both ways after you approve it.';
  const detail = page.getByTestId('route-line-detail');
  const ways = () => tables.draft.find((d) => d.subject_id === ROUTE)?.payload.directions ?? [];
  const openDraft = async () => {
    await go(at(0, -0.04), 15);
    await clickAt(at(-0.002, -0.0394), 700);
    await detail.waitFor({ timeout: 10000 });
  };
  const startReturn = async () => {
    await detail.getByRole('tab', { name: /^To / }).click();
    await detail.getByRole('button', { name: 'Draw the return trip' }).click();
    await detail.waitFor({ state: 'detached', timeout: 5000 });
  };
  const words = async () => (await detail.innerText()).replace(/\s+/g, ' ');

  // What the flows before left drafted is not looked at here.
  tables.draft.length = 0;
  // Its last stop is a draft only as well. The links are left of a time it was published.
  const [draftHead, middle, draftTail, oldStop] = places;
  tables.stop.push(draftHead, middle, oldStop);
  const { id: tailId, status: _status, revision: _revision, ...tailFacts } = draftTail;
  const tailDraft = {
    ...{ ...newRoute(), id: '7f000000-0000-4000-8000-00000000000f', kind: 'hotspot' },
    ...{ subject_id: tailId, payload: { version: 1, stop: tailFacts, links: [] } },
  };
  tables.draft.push(tailDraft, newRoute());
  tables.route_stop.push(
    { route_variant_id: OUT_WAY, stop_id: draftHead.id, stop_sequence: 0 },
    { route_variant_id: OUT_WAY, stop_id: oldStop.id, stop_sequence: 1 },
  );
  await load();
  await openDraft();
  let shown = await words();
  check(
    'the card of a route that is a draft only counts and lists the stops its draft has',
    shown.includes('Draft Head to Draft Tail') &&
      shown.includes('Stops 3') &&
      shown.includes('Draft Middle Hintuan') &&
      !shown.includes('Old Stop'),
    shown,
  );
  await detail.getByRole('button', { name: 'Edit route' }).click();
  await waitFor(async () => (await pointsShown()) > 0);
  await done();
  await waitFor(() => saveButton().isEnabled());
  const editedEnds = [await endName(page, 'save-head'), await endName(page, 'save-tail')];
  await page.getByLabel('Via (if applicable)').fill('Draft Road');
  await saveButton().click();
  await waitFor(async () => (await pointsShown()) === 0);
  const edited = tables.draft.find((d) => d.subject_id === ROUTE);
  check(
    '  Edit route names both its ends, and its save keeps the stops, the drafted ones too',
    editedEnds.join() === 'Draft Head,Draft Tail' &&
      edited?.payload.route.via === 'Draft Road' &&
      edited.payload.route.tail_stop_id === tailId &&
      ways().find((v) => v.id === OUT_WAY)?.links.length === 3,
    `${editedEnds.join()} | ${JSON.stringify(ways().find((v) => v.id === OUT_WAY)?.links)}`,
  );
  await openDraft();
  await startReturn();
  const outbound = await page.evaluate(() => window.__src('draw-outbound'));
  check(
    '  its return trip is drawn over the way the draft has, with no point placed',
    (await pointsShown()) === 0 && outbound?.features?.length > 0,
    `${await pointsShown()} points, ${outbound?.features?.length} outbound features`,
  );
  await clickAt(WAY_BACK[0], 300);
  await clickAt(WAY_BACK[1], 300);
  await done();
  let n = log.length;
  await page.getByTestId('route-panel').getByRole('button', { name: 'Discard' }).click();
  await page
    .getByTestId('leave-dialog')
    .getByRole('button', { name: 'Discard', exact: true })
    .click();
  await page.getByTestId('route-panel').waitFor({ state: 'detached', timeout: 5000 });
  check(
    '  Discard drops the return trip being drawn, never the draft and the way it has',
    writesSince(n).length === 0 && ways().filter((v) => v.shape).length === 1,
    said(writesSince(n)),
  );

  await openDraft();
  await startReturn();
  await clickAt(WAY_BACK[0], 300);
  await clickAt(WAY_BACK[1], 300);
  await closeByBadge();
  await done();
  const form = page.getByTestId('route-panel');
  shown = (await form.innerText()).replace(/\s+/g, ' ');
  check(
    '  its details name both ends, the one that is a draft only too',
    (await endName(page, 'save-head')) === 'Draft Head' &&
      (await endName(page, 'save-tail')) === 'Draft Tail' &&
      shown.includes('Draft Tail Start'),
    shown,
  );
  n = log.length;
  db.fault = (_method, table) => table === 'publish_draft';
  await form.getByRole('button', { name: 'Approve' }).click();
  await waitFor(() => db.fault === null && ways().every((v) => v.shape));
  await waitFor(async () => (await form.getByRole('button', { name: 'Discard' }).count()) === 0);
  check(
    '  Approve refused leaves it in the draft with the form open, and no Discard to take both ways',
    ways().every((v) => v.shape) &&
      (await form.isVisible()) &&
      (await form.getByRole('button', { name: 'Discard' }).count()) === 0,
  );
  // The drafts read again now have both ways: the form is still the way back's.
  await page.waitForTimeout(500);
  await saveButton().click();
  await waitFor(async () => (await body()).includes(RETURN_DRAFTED));
  const saved = tables.draft.find((d) => d.subject_id === ROUTE);
  check(
    '  saved, it is in the same draft: still a new route, both ways drawn, nothing approved',
    (await body()).includes(RETURN_DRAFTED) &&
      tables.draft.length === 2 &&
      saved?.is_new === true &&
      ways().length === 2 &&
      ways().every((v) => v.shape) &&
      ways().find((v) => v.id === OUT_WAY)?.links.length === 3 &&
      ways().some((v) => v.id === BACK_WAY && v.reversed) &&
      approvedWrites(writesSince(n)).length === 0,
    said(writesSince(n)),
  );
  await detail.waitFor({ timeout: 10000 }).catch(() => {});
  shown = (await detail.count()) ? await words() : 'no card';
  check(
    '  and the card opens again on the way just drawn, with no way left to add',
    shown.includes('Draft Tail to Draft Head') &&
      (await detail.getByRole('tab').count()) === 2 &&
      (await detail.getByRole('tab', { name: /^To / }).count()) === 0,
    shown,
  );
  db.approve(tailDraft.id);
  await load();
  await openDraft();
  await detail.getByRole('button', { name: 'Edit route' }).click();
  await waitFor(async () => (await pointsShown()) > 0);
  await done();
  await page.getByTestId('route-panel').getByRole('button', { name: 'Approve' }).click();
  await waitFor(() => tables.draft.length === 0);
  check(
    '  Approve publishes both ways at once',
    tables.route.find((r) => r.id === ROUTE)?.status === 'approved' &&
      tables.route_variant.filter((v) => v.route_id === ROUTE && v.shape).length === 2,
  );

  /** The draft as it was first, with one way, and its route on no map. */
  const startOver = () => {
    tables.route = tables.route.filter((r) => r.id !== ROUTE);
    tables.route_variant = tables.route_variant.filter((v) => v.route_id !== ROUTE);
    tables.route_stop = tables.route_stop.filter(
      (l) => ![OUT_WAY, BACK_WAY].includes(l.route_variant_id),
    );
    tables.draft.splice(0, tables.draft.length, newRoute());
  };

  // Saved with no Approve before it, nothing has read the drafts again yet as the save ends.
  startOver();
  await load();
  await openDraft();
  await startReturn();
  await clickAt(WAY_BACK[0], 300);
  await clickAt(WAY_BACK[1], 300);
  await closeByBadge();
  await done();
  await saveButton().click();
  await detail.waitFor({ timeout: 10000 }).catch(() => {});
  shown = (await detail.count()) ? await words() : 'no card';
  check(
    'saved as a draft at once, a return trip opens the card on the way just drawn too',
    shown.includes('Draft Tail to Draft Head') && (await body()).includes(RETURN_DRAFTED),
    shown,
  );

  // The page read again in the middle of one: the line is back before the drafts are.
  startOver();
  await load();
  await openDraft();
  await startReturn();
  await clickAt(WAY_BACK[0], 300);
  await clickAt(LINE[1], 300); // Through the hintuan between the ends, to be linked to it.
  await closeByBadge();
  await idle();
  const [drafts, hintuans] = [Promise.withResolvers(), Promise.withResolvers()];
  const heldUntil = (gate) => async (r) => {
    if (r.request().method() === 'GET') await gate.promise;
    await r.fallback();
  };
  const held = [
    [/\/rest\/v1\/draft\?/, heldUntil(drafts)],
    // The hintuans' links: the hintuans themselves are read with the routes.
    [/\/rest\/v1\/route_stop\?/, heldUntil(hintuans)],
  ];
  for (const [url, handler] of held) await page.route(url, handler);
  await load();
  await done();
  const waitsFor = async (reading) => {
    await waitFor(async () => (await body()).includes(reading));
    return (await body()).includes(reading) && !(await saveButton().isEnabled());
  };
  const isHeld = await waitsFor('Reading the route this line is for…');
  drafts.resolve();
  const isHeldAgain = await waitsFor('Reading the hintuans on the map…');
  hintuans.resolve();
  await waitFor(() => saveButton().isEnabled());
  await saveButton().click();
  await waitFor(async () => (await body()).includes(RETURN_DRAFTED));
  for (const [url, handler] of held) await page.unroute(url, handler);
  const isStopSaved = ways()
    .find((v) => v.id === BACK_WAY)
    ?.links.some((l) => l.stop_id === places[1].id);
  check(
    'a return trip back after a reload waits for its route and the hintuans, then is saved in the same draft with its stops',
    isHeld &&
      isHeldAgain &&
      tables.draft.length === 1 &&
      ways().every((v) => v.shape) &&
      isStopSaved,
    `waited for the route: ${isHeld}, the hintuans: ${isHeldAgain}; ${tables.draft.length} drafts; its stop saved: ${isStopSaved}`,
  );

  // The same draft on a phone: its card first, as a sheet, and everything from it.
  startOver();
  await page.setViewportSize({ width: 390, height: 844 });
  await load();
  await openDraft();
  shown = await words();
  check(
    'on a phone too a tap on the draft opens its card to read first, not editing',
    shown.includes('Stops 3') &&
      (await detail.getByRole('button', { name: 'Edit route' }).isVisible()) &&
      (await page.getByTestId('route-panel').count()) === 0,
    shown,
  );
  await startReturn();
  check(
    '  and its return trip starts from there',
    await waitFor(async () => (await page.getByText('Return trip', { exact: true }).count()) > 0),
  );
  await discardDrawing(page);
}

check('no React warnings or page errors', errors.length === 0, errors.join(' | '));
await browser.close();
tally();

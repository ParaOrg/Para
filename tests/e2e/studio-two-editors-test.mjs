// Two editors, one route: "being changed by", looked at and not changed, then
// discarded and taken over. /studio/?e2e=1, against
// a stand-in for the database that two pages share; no router, no tiles, no
// account, nothing reaches the live project.
//
//   npm run dev                            (in another terminal)
//   node tests/e2e/studio-two-editors-test.mjs
//
// What it checks: editor A edits a route and saves, which stores a draft
// under A's id. Editor B opens the same route and is told it is being changed
// by A's name (from `editor_name`), sees no Edit, Extend, Delete or signboard
// controls, and sends no write; the card offers B Approve on A's draft and no
// Discard. With no name on file, B is told "another editor" and no id or email
// shows. A discards the draft from A's own sidebar; B reloads, can edit, and
// B's save stores a draft under B's id. A card opened before A's draft cannot save over it, and a
// direct update of A's draft by B changes nothing (the stand-in applies
// draft_update as the migration 20261026090000 writes it). A hotspot's draft is held the same way: B's
// card for it says so and offers no Edit or Delete. B is offered no Discard on A's draft while it is
// younger than 7 days, only a line saying from when (20261128090000_discard_stale_draft); once it has
// gone 7 days without a change, the card offers Discard…, which asks first and drops it, and a card
// that went stale (the draft changed after it opened) is refused in words and keeps the draft.
// B's form open since before A's draft offers no Approve of it, a route's and a hotspot's, and its
// Publish is refused. A's draft of a new route opens from B's Drafts panel in a panel of its own, all
// of it locked, to approve as it stands or, after the 7 days, to discard. B's Keep my draft on A's draft, sent straight to the database, is refused (refresh_draft_base).
import { chromium } from 'playwright';

import { answerQuestion } from './lib/answer-question.mjs';
import { toBoxDetails } from './lib/box-form.mjs';
import { BASE, bareStyle, comeBackTo, harness, waitForSource } from './lib/harness.mjs';
import { fakeStudioDb } from './lib/fake-studio-db.mjs';
import { openDetails } from './lib/open-details.mjs';
import { signInAsEditor } from './lib/studio-session.mjs';

const { check, tally } = harness();

const A_ID = 'aaaaaaaa-0000-4000-8000-00000000000a';
const B_ID = 'bbbbbbbb-0000-4000-8000-00000000000b';
const ROUTE_ID = 'cccccccc-0000-4000-8000-00000000000c';
const OUT_ID = 'dddddddd-0000-4000-8000-00000000000d';
const BACK_ID = 'dddddddd-0000-4000-8000-00000000000e';
const NOW = '2026-10-22T00:00:00+00:00';
const LINE = [
  [121.05, 14.7],
  [121.0505, 14.7035],
  [121.049, 14.707],
  [121.05, 14.71],
];
const MIDDLE = [(LINE[1][0] + LINE[2][0]) / 2, (LINE[1][1] + LINE[2][1]) / 2];

const terminal = (id, name, [x, y]) => ({
  id,
  name,
  informal: name,
  aliases: [],
  note: null,
  created_at: NOW,
  kind: 'terminal',
  point: { type: 'Point', coordinates: [x, y] },
  area: {
    type: 'Polygon',
    coordinates: [
      [
        [x - 0.0004, y - 0.0004],
        [x + 0.0004, y - 0.0004],
        [x + 0.0004, y + 0.0004],
        [x - 0.0004, y + 0.0004],
        [x - 0.0004, y - 0.0004],
      ],
    ],
  },
  owner_id: 'owner',
  status: 'approved',
  revision: 1,
  line: null,
  updated_at: NOW,
  status_at: NOW,
});
const T1 = '11111111-0000-4000-8000-000000000001';
const T2 = '11111111-0000-4000-8000-000000000002';
const shape = { type: 'LineString', coordinates: LINE };

const direction = (id, reversed, line) => ({
  id,
  route_id: ROUTE_ID,
  owner_id: 'owner',
  direction_name: null,
  origin_terminal: null,
  destination_terminal: null,
  shape: line ? shape : null,
  overview: line ? shape : null,
  control_points: line ? [LINE[0], LINE.at(-1)] : [],
  segments: line ? [{ snap: 'snapped', coordinates: LINE, streets: [] }] : [],
  reversed,
  confidence: 'drawn',
  borrowed_from: null,
  borrowed_part: null,
  borrowed_m: null,
  signboards: [],
  created_at: NOW,
  updated_at: NOW,
});

const seed = {
  stop: [terminal(T1, 'Tala', LINE[0]), terminal(T2, 'Fairview', LINE.at(-1))],
  route: [
    {
      id: ROUTE_ID,
      owner_id: 'owner',
      signboard: null,
      route_code: null,
      short_name: null,
      long_name: null,
      mode: 'jeepney',
      fare_note: null,
      fare_as_of: null,
      head_stop_id: T1,
      tail_stop_id: T2,
      via: null,
      is_loop: false,
      status: 'approved',
      revision: 1,
      created_at: NOW,
      updated_at: NOW,
      status_at: NOW,
    },
  ],
  route_variant: [direction(OUT_ID, false, true), direction(BACK_ID, true, false)],
  route_stop: [
    { route_variant_id: OUT_ID, stop_id: T1, stop_sequence: 0 },
    { route_variant_id: OUT_ID, stop_id: T2, stop_sequence: 1 },
  ],
  editor_name: [
    { user_id: A_ID, name: 'Marisol' },
    { user_id: B_ID, name: 'Dindo' },
  ],
};

const browser = await chromium.launch();
const errors = [];

/** The map and its routes, loaded. */
async function load(page) {
  await page.goto(`${BASE}/studio/?e2e=1`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__map && window.__map.loaded(), null, { timeout: 30000 });
  // The routes too: the studio frames them once, as they first arrive, and a
  // tap made before that would land where the framing moves the map.
  if ((await waitForSource(page, 'saved-routes', 30000)).length === 0)
    throw new Error('the routes did not load in 30 s');
}

/** An editor's page on the stand-in (shared with the other editor's), with the map loaded. */
async function editor(id, email, shared) {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 800 },
    reducedMotion: 'reduce',
  });
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (msg) => {
    if (msg.type() === 'error' && !/Failed to load resource/.test(msg.text()))
      errors.push(msg.text().slice(0, 160));
  });
  await bareStyle(page);
  await signInAsEditor(page, { id, email });
  const db = await fakeStudioDb(page, seed, shared);
  await load(page);
  return { page, db };
}

/** Taps the map at a [lng, lat], once the camera is on it. */
async function tapAt(page, ll, zoom) {
  await page.evaluate(
    ([c, z]) => {
      window.__map.jumpTo({ center: c, zoom: z });
    },
    [ll, zoom],
  );
  await page.waitForFunction(
    (z) => window.__map.getZoom() === z && !window.__map.isMoving() && window.__map.loaded(),
    zoom,
    { timeout: 10000 },
  );
  const box = await page.locator('canvas.maplibregl-canvas').boundingBox();
  const [x, y] = await page.evaluate((c) => {
    const p = window.__map.project(c);
    return [p.x, p.y];
  }, ll);
  await page.mouse.click(box.x + x, box.y + y);
  await page.waitForTimeout(700);
}

/**
 * Opens the route's trip card by tapping its line, once the line is drawn there: the map can be
 * loaded before the route's data has come and been drawn, and a tap on an empty map opens nothing
 * (seen once on a slow runner).
 */
async function openRoute(page) {
  await page.evaluate(
    ([c]) => {
      window.__map.jumpTo({ center: c, zoom: 15 });
    },
    [MIDDLE],
  );
  await page.waitForFunction(
    (c) => window.__map.queryRenderedFeatures(window.__map.project(c)).length > 0,
    MIDDLE,
    { timeout: 15000 },
  );
  await tapAt(page, MIDDLE, 15);
}

/**
 * Opens the route's trip card from the place at its end, clear of the draft's
 * dashed line, so the card is reached the same way whoever's draft is on it.
 */
async function openRouteFromPlace(page) {
  // Inside the place's box, clear of the line's end and the draft's marker.
  // The draft's marker may sit over the place: leave it out of the tap's way.
  await page.addStyleTag({ content: '.maplibregl-marker { pointer-events: none !important; }' });
  // The place's card lists its routes: opened in a tablet's window, and the trip seen in a wide one.
  // Any card open is closed first: it would cover the place.
  const viewport = page.viewportSize();
  const close = page.getByTestId('card').getByRole('button', { name: 'Close' });
  if (await close.count()) await close.first().click();
  // A computer's route line detail has no Close: Escape leaves it.
  if (await page.getByTestId('route-line-detail').count()) await page.keyboard.press('Escape');
  await page.setViewportSize({ width: 900, height: 800 });
  await tapAt(page, [LINE.at(-1)[0] + 0.0003, LINE.at(-1)[1] - 0.0002], 17);
  await page.getByTestId('card-item').first().click();
  await page.waitForTimeout(700);
  if (viewport) await page.setViewportSize(viewport);
}

const body = async (page) => (await page.locator('body').innerText()).replace(/\s+/g, ' ');
/** The writes in the log, from its `from`th request on. */
const writesOf = (db, from = 0) =>
  db.log.slice(from).filter((r) => r.method !== 'GET' && r.method !== 'HEAD');
const APPROVED_TABLES = ['route', 'route_variant', 'route_stop', 'stop'];

/** Edit route → Update: the editor's own save, which becomes a draft. */
async function editAndSave(page) {
  await page.getByRole('button', { name: 'Edit route' }).click();
  await page.waitForFunction(() => /\d+ points?\b|\bPoints\s+\d+/.test(document.body.innerText));
  await page
    .waitForFunction(() => !document.body.innerText.includes('snapping…'), null, { timeout: 15000 })
    .catch(() => {});
  await openDetails(page);
  // Published and unchanged, the sidebar offers Unpublish, not a save: a via makes it a change.
  await page.getByLabel('Via (if applicable)').fill('Two Editors Road');
  await page.getByRole('button', { name: 'Save as draft', exact: true }).click();
  await page.getByText('Saved as a draft').waitFor({ timeout: 10000 });
}

// ---- A starts a draft on the route.
const a = await editor(A_ID, 'a@example.com', null);
const db = a.db;
await openRoute(a.page);
// The card arrives a moment after the tap: waited for, so a slow runner is not read as no button.
await a.page
  .getByRole('button', { name: 'Edit route' })
  .waitFor({ timeout: 10000 })
  .catch(() => {});
check(
  'A, with no draft on the route, is offered Edit route',
  (await a.page.getByRole('button', { name: 'Edit route' }).count()) === 1,
);
// ---- The route line detail, over the map's left on a computer (Figma 50:223).
{
  const page = a.page;
  const detail = page.getByTestId('route-line-detail');
  const tabs = await detail.getByRole('tab').allInnerTexts();
  check(
    'the trip opens as the route line detail: a tab named by its bound, and one for the way back to draw',
    (await detail.getByRole('dialog').isVisible()) && /^Northbound,To [^,]+$/.test(tabs.join()),
    tabs.join(),
  );
  const text = await detail.innerText();
  check(
    '  it says it is public, and what rides it as a trip names it',
    /\bPublic\b/.test(text) && /\bJeep\b/.test(text) && !/\bEAT\b/.test(text),
  );
  await detail.getByRole('button', { name: 'Export' }).click();
  const formats = await page.getByRole('menuitem').allInnerTexts();
  await page.keyboard.press('Escape');
  check(
    '  Export is a menu of CSV, GeoJSON and JSON; Escape closes it, not the detail, and focus is back on Export',
    formats.join() === 'CSV,GeoJSON,JSON' &&
      (await page.getByRole('menu').count()) === 0 &&
      (await detail.getByRole('dialog').isVisible()) &&
      (await detail
        .getByRole('button', { name: 'Export' })
        .evaluate((e) => e === document.activeElement)),
    formats.join(),
  );
  await detail.getByRole('button', { name: 'More' }).click();
  const more = await page.getByRole('menuitem').allInnerTexts();
  await page.keyboard.press('Escape');
  check('  ⋮ holds Delete alone', more.join() === 'Delete', more.join());
  await page.getByRole('radio', { name: 'Public' }).check({ force: true });
  const onPublic = await detail.getByRole('dialog').isVisible();
  await page.getByRole('radio', { name: 'Playground' }).check({ force: true });
  check(
    "  it leaves the screen on the studio's other maps, and is back on the Playground",
    !onPublic && (await detail.getByRole('dialog').isVisible()),
  );
  await page.keyboard.press('Escape');
  check('  Escape leaves it', (await detail.count()) === 0);
  await openRoute(page);
  await detail.waitFor({ timeout: 10000 });
}

const logBeforeSave = db.log.length;
await editAndSave(a.page);
const approvedWrites = writesOf(db, logBeforeSave).filter((r) => APPROVED_TABLES.includes(r.table));
check(
  "A's save is a draft under A's id, and the approved route is untouched",
  db.tables.draft.length === 1 &&
    db.tables.draft[0].editor_id === A_ID &&
    db.tables.draft[0].subject_id === ROUTE_ID &&
    approvedWrites.length === 0,
  JSON.stringify({
    drafts: db.tables.draft.map((d) => [d.kind, d.editor_id]),
    approvedWrites: approvedWrites.map((r) => `${r.method} ${r.table}`),
  }),
);

// ---- B opens the same route: looks, cannot change.
const b = await editor(B_ID, 'b@example.com', db);
const writesBefore = writesOf(db).length;
// A tap on A's dashed line opens the route's card, to read: no sidebar and no editing.
await openRoute(b.page);
await b.page.getByText('Being changed by Marisol').waitFor({ timeout: 10000 });
check(
  "B's tap on A's draft line opens the route's card to read, with no sidebar",
  (await b.page.locator('dialog[open]').count()) === 0 &&
    (await b.page.getByTestId('sidebar').count()) === 0 &&
    (await b.page.getByRole('button', { name: 'Edit route' }).isDisabled()),
);
{
  // On a computer that card is the route line detail, the lock's notice above what it can do.
  const detail = b.page.getByTestId('route-line-detail');
  const notice = await detail.getByText('Being changed by Marisol').boundingBox();
  const edit = await detail.getByRole('button', { name: 'Edit route' }).boundingBox();
  check(
    '  on a computer, the route line detail, with the lock notice above its buttons',
    !!notice && !!edit && notice.y + notice.height <= edit.y,
    JSON.stringify({ notice, edit }),
  );
}
await openRouteFromPlace(b.page);
await b.page.getByText('Being changed by Marisol').waitFor({ timeout: 10000 });
check(
  "B is told the route is being changed by A's name",
  (await body(b.page)).includes('Being changed by Marisol. You can look at it, but not change it.'),
);
check(
  '  Edit route cannot be pressed, and there is no Extend, Delete (⋮) or signboard control',
  (await b.page.getByRole('button', { name: 'Edit route' }).isDisabled()) &&
    (await b.page.getByRole('button', { name: /^(Extend|Delete|More)/i }).count()) === 0 &&
    (await b.page.getByTestId('signboard-editor').count()) === 0,
);
check(
  '  no user id or email shows',
  !(await body(b.page)).includes(A_ID) && !(await body(b.page)).includes('a@example.com'),
);
check('  and B has sent no write', writesOf(db).length === writesBefore);
check(
  "  the card offers B Approve on A's draft, and no Discard while it is younger than 7 days",
  (await b.page.getByRole('button', { name: 'Approve', exact: true }).count()) === 1 &&
    (await b.page.getByRole('button', { name: /^Discard/ }).count()) === 0,
);
{
  const from = new Date(Date.parse(db.tables.draft[0].updated_at) + 7 * 24 * 60 * 60 * 1000);
  const day = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' }).format(from);
  check(
    '  instead one line says from when B can: "You can discard this from <day> if it isn\'t changed."',
    (await body(b.page)).includes(`You can discard this from ${day} if it isn't changed.`),
    day,
  );
}

// ---- No name on file: plain words.
db.tables.editor_name = db.tables.editor_name.filter((r) => r.user_id !== A_ID);
await load(b.page);
await openRouteFromPlace(b.page);
await b.page.getByText('Being changed by another editor').waitFor({ timeout: 10000 });
check(
  'with no name on file for A, B is told "another editor", and no id shows',
  !(await body(b.page)).includes(A_ID),
);

// ---- 7 days without a change: B may discard A's draft.
const DAYS_8_AGO = () => new Date(Date.now() - 8 * 24 * 60 * 60 * 1000).toISOString();
const aDraft = structuredClone(db.tables.draft[0]);
const aDraftId = aDraft.id;
db.tables.editor_name = [{ user_id: A_ID, name: 'Marisol' }];
db.tables.draft[0].updated_at = DAYS_8_AGO();
await load(b.page);
await openRouteFromPlace(b.page);
await b.page.getByRole('button', { name: 'Discard…' }).waitFor({ timeout: 10000 });
check(
  "A's draft, 8 days without a change: B is offered Discard…, and the wait line is gone",
  (await b.page.getByRole('button', { name: 'Discard…' }).count()) === 1 &&
    !(await body(b.page)).includes('You can discard this from'),
);
// Stale card: the draft is changed after the card opened, so the database refuses. The change
// lands while B's confirm is open, after the click: made before it, a refetch as the card settles
// (staleTime 0) can read the fresh date first and rightly take Discard… away mid-click.
await b.page.getByRole('button', { name: 'Discard…' }).click();
const question = await answerQuestion(b.page, 'Discard draft', () => {
  db.tables.draft[0].updated_at = new Date().toISOString();
});
await b.page
  .getByText('Nothing was discarded. This draft was changed in the last 7 days.')
  .waitFor({
    timeout: 10000,
  });
check(
  'B asked first, and a draft changed since the card opened is refused in words: it stays',
  /Discard another editor's draft\?/.test(question) &&
    db.tables.draft.length === 1 &&
    db.tables.draft[0].id === aDraftId,
  question,
);
// Reloaded and old again: B discards it, after confirming.
db.tables.draft[0].updated_at = DAYS_8_AGO();
await load(b.page);
await openRouteFromPlace(b.page);
await b.page.getByRole('button', { name: 'Discard…' }).click();
await answerQuestion(b.page, 'Discard draft');
await b.page.getByRole('button', { name: 'Edit route' }).waitFor({ timeout: 10000 });
check(
  "B discards A's old draft after confirming: it is gone, and the card offers Edit route",
  db.tables.draft.length === 0,
);
// Put A's draft back, as it was and changed just now, for the steps that follow.
db.tables.draft.push({ ...aDraft, updated_at: new Date().toISOString() });

// ---- A discards from the sidebar; B can claim the route.
// A tap on A's own dashed line opens the route line detail to read first; its Edit route opens
// A's draft, whose footer has Discard for its maker.
await openRoute(a.page);
const aDetail = a.page.getByTestId('route-line-detail');
await aDetail.waitFor({ timeout: 10000 });
check(
  "A's tap on A's own draft line opens the route line detail, not editing",
  (await a.page.getByTestId('sidebar').count()) === 0,
);
await aDetail.getByRole('button', { name: 'Edit route' }).click();
const aPanel = a.page.getByTestId('route-panel');
await aPanel.getByRole('button', { name: 'Next: details' }).click();
await aPanel.getByRole('button', { name: 'Discard', exact: true }).waitFor({ timeout: 10000 });
check(
  "A's own draft opens in A's sidebar, marked Draft, with Discard and Approve",
  (await aPanel.getByText('Draft', { exact: true }).first().isVisible()) &&
    (await aPanel.getByRole('button', { name: 'Approve', exact: true }).isVisible()),
);
await aPanel.getByRole('button', { name: 'Discard', exact: true }).click();
await answerQuestion(a.page, 'Discard draft');
await a.page.getByText('Draft discarded').first().waitFor();
check('A discards: no draft is left', db.tables.draft.length === 0);

await load(b.page);
await openRouteFromPlace(b.page);
await b.page.getByRole('button', { name: 'Edit route' }).waitFor({ timeout: 10000 });
check(
  'B, now that the draft is gone, is offered Edit route and no notice',
  !(await body(b.page)).includes('Being changed by'),
);
await editAndSave(b.page);
check(
  "B's save is a draft under B's id",
  db.tables.draft.length === 1 && db.tables.draft[0].editor_id === B_ID,
  JSON.stringify(db.tables.draft.map((d) => d.editor_id)),
);

// ---- A card opened before A's draft cannot save over it.
db.tables.draft = [];
await load(b.page);
await openRouteFromPlace(b.page);
await b.page.getByRole('button', { name: 'Edit route' }).waitFor();
await b.page.getByRole('button', { name: 'Edit route' }).click();
await b.page.waitForFunction(() => /\d+ points?|\bPoints\s+\d+/.test(document.body.innerText));
db.tables.editor_name = [{ user_id: A_ID, name: 'Marisol' }];
db.tables.draft.push({
  id: 'eeeeeeee-0000-4000-8000-0000000000aa',
  kind: 'route',
  subject_id: ROUTE_ID,
  is_new: false,
  base_revision: 1,
  revision: 1,
  status: 'draft',
  payload: { version: 1 },
  note: null,
  editor_id: A_ID,
  created_at: NOW,
  updated_at: new Date().toISOString(),
  submitted_at: null,
});
const staleWrites = writesOf(db).length;
await openDetails(b.page);
// Published and unchanged, the sidebar offers Unpublish, not a save: a via makes it a change.
await b.page.getByLabel('Via (if applicable)').fill('Two Editors Road');
await b.page.getByRole('button', { name: 'Save as draft', exact: true }).click();
await b.page.getByText('This is being changed by Marisol').waitFor({ timeout: 10000 });
check(
  "B's save from a card opened before A's draft is refused, and nothing is written",
  writesOf(db).length === staleWrites &&
    db.tables.draft.length === 1 &&
    db.tables.draft[0].revision === 1,
);
const direct = await b.page.evaluate(
  async ([url]) => {
    const r = await fetch(url, {
      method: 'PATCH',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => k.endsWith('-auth-token')))).access_token}`,
        prefer: 'return=representation',
      },
      body: JSON.stringify({ note: 'overwritten' }),
    });
    return r.json();
  },
  [`${new URL(b.page.url()).origin}/rest/v1/draft?id=eq.eeeeeeee-0000-4000-8000-0000000000aa`],
);
check(
  "a direct update of A's draft by B changes nothing (draft_update)",
  db.tables.draft[0].note === null && Array.isArray(direct) && direct.length === 0,
  JSON.stringify(direct),
);

// ---- Keep my draft (refresh_draft_base) on A's draft, sent by B straight to the database: refused.
{
  const kept = db.tables.draft[0];
  const before = JSON.stringify(kept);
  // The stand-in answers as the migration's function does; the SQL itself is proven by
  // supabase/apply/20261128120000_refresh_draft_base_maker_check.sql.
  const keep = (revision) =>
    b.page.evaluate(
      async ([origin, draftId, p_revision]) => {
        const token = JSON.parse(
          localStorage.getItem(Object.keys(localStorage).find((k) => k.endsWith('-auth-token'))),
        ).access_token;
        const r = await fetch(`${origin}/rest/v1/rpc/refresh_draft_base`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
          body: JSON.stringify({ p_draft: draftId, p_revision, p_base_revision: 7 }),
        });
        return r.json();
      },
      [new URL(b.page.url()).origin, kept.id, revision],
    );
  const answer = await keep(1);
  // A wrong revision must not be told to B either: the maker test comes first.
  const wrong = await keep(99);
  check(
    "B's Keep on A's draft sent straight to the database is refused, with no revision told, and the draft is unchanged",
    answer.code === 'not_your_draft' &&
      wrong.code === 'not_your_draft' &&
      wrong.current_revision === undefined &&
      JSON.stringify(db.tables.draft[0]) === before,
    JSON.stringify([answer, wrong]),
  );
}

// ---- A hotspot's draft is held the same way.
db.tables.draft = [];
db.tables.editor_name = [{ user_id: A_ID, name: 'Marisol' }];
db.tables.draft.push({
  id: 'eeeeeeee-0000-4000-8000-00000000000f',
  kind: 'hotspot',
  subject_id: T2,
  is_new: false,
  base_revision: 1,
  revision: 1,
  status: 'draft',
  payload: { version: 1, stop: { name: 'Fairview' }, links: [] },
  note: null,
  editor_id: A_ID,
  created_at: NOW,
  updated_at: new Date().toISOString(),
  submitted_at: null,
});
// The refused save left B's line on B's device, as any unsaved drawing is; drop it.
await b.page.addInitScript(() => localStorage.removeItem('para.draft.v1'));
await load(b.page);
await tapAt(b.page, [LINE.at(-1)[0] + 0.0003, LINE.at(-1)[1] - 0.0002], 17);
await b.page.getByText('Being changed by Marisol').waitFor({ timeout: 10000 });
check(
  "B is told a hotspot is being changed by A's name, and neither Edit nor Take down can be pressed",
  (await b.page.getByRole('button', { name: /^Edit (terminal|hintuan)$/ }).isDisabled()) &&
    (await b.page.getByRole('button', { name: 'Take down' }).isDisabled()) &&
    (await b.page.getByRole('button', { name: /^Discard/ }).count()) === 0,
);

// ---- A form open before A's draft, its tab left and come back to: A's draft is read, and is never
// what B publishes from the form.
const T2_BOX = [LINE.at(-1)[0] + 0.0003, LINE.at(-1)[1] - 0.0002];
const { informal, aliases, note, kind: boxKind, point, area, line } = seed.stop[1];
const theirBox = { informal, aliases, note, kind: boxKind, point, area, line };
const theirs = { is_new: false, revision: 1, status: 'draft', note: null, submitted_at: null };
const rowOf = (kind, id) => db.tables[kind === 'route' ? 'route' : 'stop'].find((r) => r.id === id);
for (const { kind, id, open, field, published, payload } of [
  {
    kind: 'route',
    id: ROUTE_ID,
    open: async () => {
      await openRouteFromPlace(b.page);
      await b.page.getByRole('button', { name: 'Edit route' }).click();
      await b.page.getByRole('button', { name: 'Next: details' }).click();
    },
    field: () => b.page.getByLabel('Via (if applicable)'),
    published: () => rowOf('route', ROUTE_ID).via,
    payload: structuredClone(aDraft.payload),
  },
  {
    kind: 'hotspot',
    id: T2,
    open: async () => {
      await tapAt(b.page, T2_BOX, 17);
      await b.page.getByRole('button', { name: 'Edit terminal' }).click();
      await toBoxDetails(b.page);
    },
    field: () => b.page.getByPlaceholder('SM Fairview Terminal A'),
    published: () => rowOf('hotspot', T2).name,
    payload: {
      version: 1,
      stop: { ...theirBox, name: 'Their Fairview' },
      links: [{ route_variant_id: OUT_ID, stop_sequence: 1 }],
    },
  },
]) {
  db.tables.draft = [];
  await load(b.page);
  await open();
  const panel = b.page.getByTestId(`${kind}-panel`);
  await panel.waitFor({ timeout: 10000 });
  await b.page.getByText('Reading the lines near it…').waitFor({ state: 'detached' });
  const before = published();
  db.tables.draft.push({
    ...{ ...theirs, id: 'eeeeeeee-0000-4000-8000-0000000000bb', kind, subject_id: id, payload },
    ...{ editor_id: A_ID, created_at: NOW, updated_at: new Date().toISOString() },
    // Begun on what is published now, so nothing but the form keeps it from being approved.
    base_revision: rowOf(kind, id).revision,
  });
  const asked = db.log.length;
  const isRead = await comeBackTo(b.page, () =>
    db.log.slice(asked).some((r) => r.table === 'draft' && r.query.includes(id)),
  );
  await b.page.waitForTimeout(500);
  const approve = panel.getByRole('button', { name: 'Approve', exact: true });
  const isApproveOffered = (await approve.count()) > 0;
  if (isApproveOffered) await approve.click();
  await b.page.waitForTimeout(500);
  check(
    `B's open ${kind} form, A's draft of it read since: no Approve of what B isn't shown, and nothing published`,
    isRead && !isApproveOffered && db.tables.draft.length === 1 && published() === before,
    `Approve offered: ${isApproveOffered}, published "${published()}"`,
  );
  if (isApproveOffered) continue;
  await field().fill("B's own");
  await panel.getByRole('button', { name: 'Publish', exact: true }).click();
  await panel.getByText('This is being changed by Marisol').waitFor({ timeout: 10000 });
  check(
    `  and with a change of B's own, Publish is refused with A's name, and A's draft stays as it was`,
    db.tables.draft.length === 1 && db.tables.draft[0].revision === 1 && published() === before,
  );
}

// ---- A new route of A's, which has no card: B opens it from the Drafts panel, into a panel of its own.
const NEW_ROUTE = 'cccccccc-0000-4000-8000-0000000000cc';
const newRouteDraft = (updated_at) => {
  const payload = structuredClone(aDraft.payload);
  payload.route.via = 'New Road';
  payload.directions = payload.directions.map((way, i) => ({
    ...way,
    id: `dddddddd-0000-4000-8000-0000000000d${i}`,
  }));
  return {
    ...{ ...theirs, id: 'eeeeeeee-0000-4000-8000-0000000000cc', kind: 'route', payload },
    ...{ subject_id: NEW_ROUTE, is_new: true, base_revision: null },
    ...{ editor_id: A_ID, created_at: NOW, updated_at },
  };
};
const listOnB = b.page.getByTestId('drafts-panel');
const heldOnB = b.page.getByTestId('held-draft');
const openHeld = async (updated_at) => {
  db.tables.draft = [newRouteDraft(updated_at)];
  await load(b.page);
  await b.page.getByRole('button', { name: 'Drafts · 1' }).click();
  await listOnB.getByRole('button', { name: /Tala to Fairview/ }).click();
  await heldOnB.getByText('Being changed by Marisol').waitFor({ timeout: 10000 });
};
const held = (name) => heldOnB.getByRole('button', { name, exact: true });
{
  db.tables.draft = [newRouteDraft(new Date().toISOString())];
  await load(b.page);
  const sent = writesOf(db).length;
  await b.page.getByRole('button', { name: 'Drafts · 1' }).click();
  const others = listOnB.getByRole('list', { name: 'Other editors' });
  await others.waitFor({ timeout: 10000 });
  check(
    "Drafts lists A's new route under the other editors, by its ends and A's name, and none as B's",
    /^Tala to Fairview\s+Marisol · via New Road · changed just now$/.test(
      (await others.innerText()).trim(),
    ) && (await listOnB.getByRole('list', { name: 'Yours' }).count()) === 0,
    await others.innerText(),
  );
  await others.getByRole('button').click();
  await heldOnB.getByText('Being changed by Marisol').waitFor({ timeout: 10000 });
  const fields = await heldOnB.getByRole('textbox').all();
  const areLocked = await Promise.all(fields.map((field) => field.isDisabled()));
  check(
    '  it opens to look at: its four facts, none to be changed, its line lit between A and B',
    areLocked.length === 4 &&
      areLocked.every(Boolean) &&
      (await heldOnB.getByLabel('Via (if applicable)').inputValue()) === 'New Road' &&
      (await b.page.getByTestId('preview-end').count()) === 2,
    `${areLocked.length} fields`,
  );
  check(
    '  Approve is offered, Discard… waits its 7 days, and B has sent no write',
    (await held('Approve').isEnabled()) &&
      (await held('Discard…').isDisabled()) &&
      /You can discard this from \d+ \w+ if it isn't changed\./.test(await heldOnB.innerText()) &&
      writesOf(db).length === sent,
  );
  await b.page.keyboard.press('Escape');
  await heldOnB.waitFor({ state: 'detached' });
  check('  Escape goes back to the list, and again closes it', await others.isVisible());
  await b.page.keyboard.press('Escape');
  await listOnB.waitFor({ state: 'detached' });
}
{
  await openHeld(DAYS_8_AGO());
  const says = await heldOnB.innerText();
  await held('Discard…').click();
  db.tables.draft[0].updated_at = new Date().toISOString();
  await answerQuestion(b.page, 'Discard draft');
  await heldOnB.getByText('Nothing was discarded.').waitFor({ timeout: 10000 });
  check(
    "  8 days without a change: Discard… can be pressed, and A's change since it opened still refuses it",
    says.includes('Not changed for 8 days. You can discard it.') && db.tables.draft.length === 1,
  );
  await openHeld(DAYS_8_AGO());
  await held('Discard…').click();
  await answerQuestion(b.page, 'Discard draft');
  await heldOnB.waitFor({ state: 'detached' });
  check('  discarded after the question: the draft is gone', db.tables.draft.length === 0);
}
{
  await openHeld(new Date().toISOString());
  const from = db.log.length;
  await held('Approve').click();
  await heldOnB.waitFor({ state: 'detached' });
  check(
    "  approved as it stands: one publish of A's draft and no save, and the route is on the map",
    writesOf(db, from)
      .map((r) => r.table)
      .join() === 'publish_draft' && db.tables.route.some((r) => r.id === NEW_ROUTE),
    writesOf(db, from)
      .map((r) => r.table)
      .join(),
  );
}

check('no page errors', errors.length === 0, errors.join(' | '));
await browser.close();
tally();

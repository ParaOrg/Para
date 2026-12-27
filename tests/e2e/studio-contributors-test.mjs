// The Contributors map's actions, signed in as an editor, against a stand-in
// for the database: Use this line, Draw a hintuan here, Hide and Show again,
// Block and Unblock, and the opened recording's marks. The reader and the writer are the stand-in's
// (lib/fake-studio-db.mjs); no router, no tiles, no account, nothing reaches
// the live project.
//
//   VITE_CONTRIBUTIONS=1 npm run dev     (in another terminal)
//   node tests/e2e/studio-contributors-test.mjs     against http://localhost:5173
//
// What it checks: the list opens on what is waiting, its counts match its rows under a ride filter,
// a row pointed at is drawn strong, and On the map shows hintos, flagged stops and Para's routes;
// a recording says its fare and its phone's six characters, never a name; Block and Unblock call
// the two functions with the note and show the state; Hide keeps its note; Use this line begins a
// direction in the Playground from the recording's line, shows the two names as hints, and a save
// records `contribution_use` (direction) against the direction it wrote, once its draft is stored
// and before it is published, a step that fails stopping the next, which moves the recording
// from Waiting to Used; Draw a hintuan here begins a box, and a save records one
// `contribution_use` (hintuan) for each recording with a hinto inside the box, none for one outside;
// a recording of two rides offers each on its own, its row highlighting it on
// the map and its Use copying its own line;
// a drawing in progress is never replaced;
// a recording whose contributor withdrew their consent begins no drawing, holds back the save of
// one begun before, over a reload too, and is listed as withdrawn with no line, trail or hintos;
// it leaves the map the moment any read says so, though the list then fails to be read;
// a read failing behind an opened recording leaves it open with a small Try again; one gone from
// the list closes for good; Use this line closed before its answer begins nothing; a delete under
// way is neither left nor sent twice;
// any no is remembered, from a list, a check at a save, or a press, whatever is read after it and
// though the map loses its WebGL context meanwhile, which leaves the page standing; Hide and Block
// wait for no list to be read, and one never answered can be left; and an opened recording is fitted
// clear of the panel and the strip.
import { chromium } from 'playwright';

import { toBoxDetails } from './lib/box-form.mjs';
import { discardDrawing } from './lib/discard-drawing.mjs';
import { BASE, bareStyle, harness, waitFor } from './lib/harness.mjs';
import { fakeStudioDb } from './lib/fake-studio-db.mjs';
import { filterRecordings } from './lib/filter-recordings.mjs';
import { openDetails } from './lib/open-details.mjs';
import { signInAsEditor } from './lib/studio-session.mjs';
import { pickEnd } from './lib/route-ends.mjs';

const { check, tally } = harness();

// ------------------------------------------------------------- the tables
const PHONE_A = 'aaaaaa01-0000-4000-8000-000000000001';
const PHONE_B = 'bbbbbb02-0000-4000-8000-000000000002';
const [C1, C2, C3, C4, C5] = [1, 2, 3, 4, 5].map((n) => `c0000000-0000-4000-8000-00000000000${n}`);
/** Where the ride starts, 14.7 N 121.05 E, and ends 1.1 km north. */
const START = [121.05, 14.7];
const END = [121.05, 14.71];
const LINE = [START, [121.0505, 14.7035], [121.049, 14.707], END];
const HINTO = [121.0502, 14.7035];
const HOUR = 3_600_000;
const iso = (ms) => new Date(ms).toISOString();
const RIDE_START = Date.now() - 3 * HOUR;
const upload = (id, phone, over) => ({
  id,
  contributor_id: phone,
  started_at: iso(Date.now() - 3 * HOUR),
  ended_at: iso(Date.now() - 2 * HOUR),
  received_at: iso(Date.now() - HOUR),
  vehicle: 'jeep',
  start_name: null,
  end_name: null,
  description: null,
  distance_m: 1100,
  moving_s: 900,
  standing_s: 240,
  lost_s: 0,
  point_count: 40,
  line: { type: 'LineString', coordinates: LINE },
  west: 121.049,
  south: 14.7,
  east: 121.0505,
  north: 14.71,
  hidden_at: null,
  hidden_note: null,
  consent_withdrawn_at: null,
  fare_php: null,
  events: [],
  ...over,
});
/** C1's trail, one fix a minute along its line, as the phone packs it (degrees × 1e6). */
const trailBatch = (contribution) => {
  const at = (n) => LINE[n];
  return {
    contribution_id: contribution,
    seq: 0,
    first_at: iso(RIDE_START),
    first_lat: Math.round(at(0)[1] * 1e6),
    first_lng: Math.round(at(0)[0] * 1e6),
    dt_ms: [0, 60_000, 60_000, 60_000],
    dlat: [0, 3500, 3500, 3000],
    dlng: [0, 500, -1500, 100],
    accuracy_m: [6, 6, 6, 6],
  };
};
/**
 * C4, 2 km east of the others: walked 2 min to the jeep, rode 3 min north, walked 1 min.
 * One fix a minute; the one at minute 3 is 1 km off to the east and too vague to count.
 */
const C4_START = Date.now() - 5 * HOUR;
const C4_TRAIL = [0, 1, 2, 3, 4, 5, 6].map((n) => [n === 3 ? 121.08 : 121.07, 14.7 + n * 0.002]);
const C4_ACCURACY = C4_TRAIL.map((_, n) => (n === 3 ? 120 : 6));
const c4Batch = {
  contribution_id: C4,
  seq: 0,
  first_at: iso(C4_START),
  first_lat: Math.round(C4_TRAIL[0][1] * 1e6),
  first_lng: Math.round(C4_TRAIL[0][0] * 1e6),
  dt_ms: C4_TRAIL.map((_, n) => (n === 0 ? 0 : 60_000)),
  dlat: C4_TRAIL.map((_, n) => (n === 0 ? 0 : 2000)),
  dlng: C4_TRAIL.map(([lng], n) => (n === 0 ? 0 : Math.round((lng - C4_TRAIL[n - 1][0]) * 1e6))),
  accuracy_m: C4_ACCURACY,
};
/**
 * C5, 4 km east: walked a minute, rode 3 north, walked a minute to change, rode 2 more.
 * One fix a minute, every one accurate.
 */
const C5_START = Date.now() - 6 * HOUR;
const C5_TRAIL = [0, 1, 2, 3, 4, 5, 6, 7].map((n) => [121.09, 14.7 + n * 0.002]);
const c5Batch = {
  contribution_id: C5,
  seq: 0,
  first_at: iso(C5_START),
  first_lat: Math.round(C5_TRAIL[0][1] * 1e6),
  first_lng: Math.round(C5_TRAIL[0][0] * 1e6),
  dt_ms: C5_TRAIL.map((_, n) => (n === 0 ? 0 : 60_000)),
  dlat: C5_TRAIL.map((_, n) => (n === 0 ? 0 : 2000)),
  dlng: C5_TRAIL.map(() => 0),
  accuracy_m: C5_TRAIL.map(() => 6),
};
const hinto = (contribution, lng, lat, seconds, started = Date.now() - 2.5 * HOUR, seq = 0) => ({
  contribution_id: contribution,
  seq,
  started_at: iso(started),
  seconds,
  lat,
  lng,
});
const terminal = (id, name, [x, y]) => ({
  id,
  name,
  informal: name,
  aliases: [],
  note: null,
  created_at: '2026-10-01T00:00:00+00:00',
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
  line: null,
});

const b = await chromium.launch();
const page = await b.newPage({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
// Once the map is up, MapLibre's errors reach the console as warnings (map-view.tsx).
const warnings = [];
page.on('console', (msg) => {
  if (msg.type() === 'error' && !/Failed to load resource/.test(msg.text()))
    errors.push(msg.text().slice(0, 160));
  if (msg.type() === 'warning') warnings.push(msg.text().slice(0, 160));
});
await bareStyle(page);
await signInAsEditor(page);
const db = await fakeStudioDb(page, {
  contributor: [
    {
      id: PHONE_A,
      name: 'Maria Santos',
      phone: '+639171234567',
      blocked_at: null,
      block_note: null,
    },
    { id: PHONE_B, name: null, blocked_at: null, block_note: null },
  ],
  contribution: [
    upload(C1, PHONE_A, {
      start_name: 'SM Fairview',
      end_name: 'Cubao',
      started_at: iso(RIDE_START),
      fare_php: 13,
      events: [
        { kind: 'mark', at: iso(RIDE_START + 30_000), note: 'Dito ang pila' },
        { kind: 'switch', at: iso(RIDE_START + 90_000), to: 'return' },
        { kind: 'mark', at: iso(RIDE_START + 150_000) },
      ],
    }),
    upload(C2, PHONE_B, {
      start_name: 'Fairview',
      end_name: 'Cubao',
      received_at: iso(Date.now() - 2 * HOUR),
    }),
    upload(C3, PHONE_A, {
      vehicle: 'bus',
      description: 'Far away',
      received_at: iso(Date.now() - 3 * HOUR),
    }),
    upload(C4, PHONE_B, {
      start_name: 'Bahay',
      end_name: 'Opisina',
      started_at: iso(C4_START),
      ended_at: iso(C4_START + 6 * 60_000),
      received_at: iso(Date.now() - 4 * HOUR),
      line: { type: 'LineString', coordinates: C4_TRAIL },
      west: 121.07,
      south: 14.7,
      east: 121.07,
      north: 14.712,
      events: [
        { kind: 'mode', at: iso(C4_START), to: 'walk' },
        { kind: 'mode', at: iso(C4_START + 2 * 60_000), to: 'ride' },
        { kind: 'switch', at: iso(C4_START + 3 * 60_000), to: 'return' },
        { kind: 'mode', at: iso(C4_START + 5 * 60_000), to: 'walk' },
        { kind: 'mode', at: 'junk', to: 'ride' },
      ],
    }),
    upload(C5, PHONE_B, {
      start_name: 'Palengke',
      end_name: 'Eskwela',
      started_at: iso(C5_START),
      ended_at: iso(C5_START + 7 * 60_000),
      received_at: iso(Date.now() - 5 * HOUR),
      line: { type: 'LineString', coordinates: C5_TRAIL },
      west: 121.09,
      south: 14.7,
      east: 121.09,
      north: 14.714,
      events: [
        { kind: 'mode', at: iso(C5_START), to: 'walk' },
        { kind: 'mode', at: iso(C5_START + 60_000), to: 'ride' },
        { kind: 'mode', at: iso(C5_START + 4 * 60_000), to: 'walk' },
        { kind: 'mode', at: iso(C5_START + 5 * 60_000), to: 'ride' },
      ],
    }),
  ],
  // C2's hinto is 7 m from C1's, inside a box round it; C3's is 600 m north, outside.
  point_batch: [trailBatch(C1), c4Batch, c5Batch],
  hinto: [
    hinto(C1, ...HINTO, 240),
    hinto(C2, HINTO[0] + 0.00006, HINTO[1], 120),
    hinto(C3, HINTO[0], HINTO[1] + 0.0055, 300),
    // C4's first hinto is while walking, its second while riding.
    hinto(C4, ...C4_TRAIL[1], 60, C4_START + 60_000),
    hinto(C4, ...C4_TRAIL[3], 90, C4_START + 3 * 60_000, 1),
  ],
  stop: [
    terminal('55555555-0000-4000-8000-000000000001', 'Fairview Terminal', START),
    terminal('55555555-0000-4000-8000-000000000002', 'Cubao Terminal', END),
  ],
});
await page.route(/router\.project-osrm\.org/, (route) =>
  route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ code: 'NoRoute', routes: [] }),
  }),
);

await page.goto(`${BASE}/studio/?map=contributors`, { waitUntil: 'load' });
const list = page.getByRole('list', { name: 'Recordings' });
await list.waitFor({ timeout: 30000 });
const body = async () => (await page.locator('body').innerText()).replace(/\s+/g, ' ');
/** Opens a recording from All, a used one not waiting, until it is read: its line may be used. */
const open = async (name) => {
  await page.getByRole('button', { name: /^All \d/ }).click();
  await list
    .getByRole('button', { name: new RegExp(`^${name}`) })
    .first()
    .click();
  await page
    .getByRole('button', { name: /^Use (this line ·|line ·|Ride 1$)/ })
    .waitFor({ timeout: 15000 });
};
const menu = async (item) => {
  await page.getByRole('button', { name: 'More', exact: true }).click();
  await page.getByRole('menuitem', { name: item }).click();
};
const back = () => page.getByRole('button', { name: 'Back to the recordings' }).click();
const pins = (kind) =>
  page.evaluate(async (wanted) => {
    const data = await window.__src('studio-contribution-pins');
    return (data?.features ?? []).filter((f) => f.properties.kind === wanted).length;
  }, kind);
const shot = (name) =>
  process.env.PARA_SHOTS
    ? page.screenshot({ path: `${process.env.PARA_SHOTS}/${name}.png` })
    : null;
// am_i_editor is asked by POST as the page opens, and writes nothing.
const writes = () =>
  db.log.filter((r) => r.method !== 'GET' && r.method !== 'HEAD' && r.table !== 'am_i_editor');

// -------------------------------------------------------------- the list
const rowCount = () => list.getByRole('listitem').count();
check(
  'the list opens on what is waiting, and the counts match the rows',
  (await page.getByRole('button', { name: 'Waiting 5', pressed: true }).count()) === 1 &&
    (await page.getByRole('button', { name: 'Used 0' }).count()) === 1 &&
    (await rowCount()) === 5 &&
    (await body()).includes('5 recordings, newest first'),
);
await filterRecordings(page, 'Ride', 'Bus');
check(
  '  under a ride filter too',
  (await page.getByRole('button', { name: 'Waiting 1' }).count()) === 1 &&
    (await page.getByRole('button', { name: 'All 1' }).count()) === 1 &&
    (await rowCount()) === 1,
);
await filterRecordings(page, 'Ride', 'Ferry');
await page.getByRole('button', { name: 'Show any ride' }).click();
check('  and one that leaves none says so, and clears itself', (await rowCount()) === 5);
const strong = () =>
  page.evaluate(() => JSON.stringify(window.__map.getFilter('studio-contributions-pointed')));
await list.getByRole('button', { name: /^SM Fairview to Cubao/ }).hover();
check(
  'pointing at a row draws its line strong on the map',
  await waitFor(async () => (await strong()).includes(C1)),
  await strong(),
);
await shot('list-pointed');
await page.getByRole('heading', { name: 'Recordings' }).hover();
check('  and leaving it, no line is', await waitFor(async () => !(await strong()).includes(C1)));
const ownRoutes = () =>
  page.evaluate(() =>
    window.__map
      .getStyle()
      .layers.filter((l) => l.id.startsWith('saved-') && l.layout?.visibility !== 'none')
      .map((l) => l.id),
  );
check(
  "Para's own routes and hotspots are off the map until asked for",
  await waitFor(async () => (await ownRoutes()).length === 0),
  JSON.stringify(await ownRoutes()),
);
await page.getByRole('button', { name: 'Routes on the map' }).click();
check('  and on it when they are', await waitFor(async () => (await ownRoutes()).length > 0));
await page.getByRole('button', { name: 'Routes on the map' }).click();
await page.getByRole('button', { name: 'Hintos' }).click();
await page.getByRole('button', { name: 'Flagged stops' }).click();
check(
  'On the map shows every hinto and flagged stop of the recordings listed',
  await waitFor(async () => (await pins('hinto')) === 5 && (await pins('flag')) === 2),
  `${await pins('hinto')} hintos, ${await pins('flag')} flags`,
);
await shot('list-pins');
await page.getByRole('button', { name: 'Hintos' }).click();
await page.getByRole('button', { name: 'Flagged stops' }).click();
check('  and takes them off again', await waitFor(async () => (await pins('hinto')) === 0));

// -------------------------------------------------------- Block, Unblock
await open('SM Fairview to Cubao');
check(
  'a recording says its ride, its fare and its phone',
  (await body()).includes('Jeep · ₱13 · ') && (await body()).includes('Phone aaaaaa · 40 points'),
);
check(
  "  and never its contributor's name or number, which are not asked for",
  !(await body()).includes('Maria Santos') &&
    !(await body()).includes('09171234567') &&
    !(await body()).includes('639171234567') &&
    db.log.every((r) => r.table !== 'contributor' || !/phone|email|name/.test(r.query)),
);
const way = page.getByRole('list', { name: 'Flags and hintos' });
const wayText = async () => (await way.innerText()).replace(/\s+/g, ' ');
check(
  '  and lists its stops flagged and its hinto in order, the way switch left out',
  (await way.getByRole('listitem').count()) === 3 &&
    /“Dito ang pila” .*No note .*Hinto, 4 min /.test(await wayText()),
  await wayText(),
);
check(
  '  a stop inside a hotspot by its name, one beside it Near it',
  /Fairview Terminal [^·]*· “Dito ang pila” Near Cubao Terminal [^·]*· No note/.test(
    await wayText(),
  ),
  await wayText(),
);
/** Presses what is along the opened recording on its strip, and gives back its card. */
const placeCard = async (name) => {
  await page
    .getByRole('region', { name: 'From start to end' })
    .getByRole('button', { name })
    .click();
  const card = page.getByTestId('place-card');
  await card.waitFor({ timeout: 8000 });
  return card;
};
const drawHere = { name: 'Draw a hintuan here' };
check(
  '  its hinto with Draw a hintuan here, on its card',
  (await (await placeCard(/^Hinto, 4 min/)).getByRole('button', drawHere).count()) === 1,
);
await page.keyboard.press('Escape');
check(
  '  and draws them on its ride, with its two ends',
  await waitFor(
    async () =>
      (await pins('flag')) === 2 && (await pins('start')) === 1 && (await pins('end')) === 1,
  ),
);
const placeLabels = () =>
  page.evaluate(() =>
    window.__map
      .queryRenderedFeatures({ layers: ['studio-contribution-places'] })
      .map((f) => f.properties.words),
  );
check(
  '  each flagged stop with its place under it',
  await waitFor(async () => (await placeLabels()).includes('Near Cubao Terminal')),
  JSON.stringify(await placeLabels()),
);
await shot('marks-pins');
await page.getByRole('button', { name: 'More', exact: true }).click();
check(
  '  its menu says how many recordings its phone has sent',
  await waitFor(
    async () =>
      (await page
        .getByRole('menuitem', { name: 'Block phone aaaaaa It has sent 2 recordings' })
        .count()) === 1,
  ),
);
await page.getByRole('menuitem', { name: /^Block phone/ }).click();
check(
  'Block asks why, the note focused and optional',
  await page.getByLabel('Why block it? (optional)').evaluate((el) => el === document.activeElement),
);
await page.getByLabel('Why block it? (optional)').fill('Sends rides that are walks');
await shot('block-1-asking');
await page.getByRole('button', { name: 'Block phone' }).click();
await page
  .getByText('Phone aaaaaa blocked. Its next recordings are refused.')
  .waitFor({ timeout: 8000 });
await page.getByRole('button', { name: 'More', exact: true }).click();
await shot('block-2-blocked');
const blockCall = writes().find((r) => r.table === 'block_contributor');
check(
  '  Block calls block_contributor with the whole phone and the note',
  blockCall?.body.target === PHONE_A && blockCall.body.note === 'Sends rides that are walks',
  JSON.stringify(blockCall?.body),
);
check(
  '  and the phone shows Blocked, with the note',
  /Unblock phone aaaaaa Blocked .*: Sends rides that are walks/.test(await body()),
);
await page.getByRole('menuitem', { name: /^Unblock phone/ }).click();
await page.getByText('Phone aaaaaa unblocked.').waitFor({ timeout: 8000 });
check(
  'Unblock calls unblock_contributor, and the phone is as before',
  writes().some((r) => r.table === 'unblock_contributor' && r.body.target === PHONE_A) &&
    db.tables.contributor.find((c) => c.id === PHONE_A).blocked_at === null,
);

// ------------------------------------------------------------ Hide, Show
await menu('Hide this recording');
await page.getByLabel('Why hide it? (optional)').fill('Test ride');
await shot('hide-1-asking');
await page.getByRole('button', { name: 'Hide recording' }).click();
await page
  .getByText('Recording hidden. Turn on Hidden to see it again.')
  .waitFor({ timeout: 8000 });
const hidePatch = writes().find((r) => r.method === 'PATCH' && r.table === 'contribution');
check(
  'Hide records its note, and the recording leaves the list, the focus going to its heading',
  hidePatch?.body.hidden_note === 'Test ride' &&
    (await page.getByRole('button', { name: /^SM Fairview to Cubao/ }).count()) === 0 &&
    (await page
      .getByRole('heading', { name: 'Recordings' })
      .evaluate((el) => el === document.activeElement)),
);
await page.getByRole('switch', { name: 'Hidden' }).click();
await list.getByRole('button', { name: /^SM Fairview to Cubao.*Hidden$/ }).click();
check('  which Hidden brings back, saying why', /Hidden .*: Test ride/.test(await body()));
await shot('hide-2-hidden');
await menu('Show again');
await page.getByText('Recording shown again.').waitFor({ timeout: 8000 });
check('Show again clears it', db.tables.contribution.find((c) => c.id === C1).hidden_at === null);
await back();
check(
  'back from a recording, its row has the focus',
  await list
    .getByRole('button', { name: /^SM Fairview to Cubao/ })
    .evaluate((el) => el === document.activeElement),
);
await page.getByRole('switch', { name: 'Hidden' }).click();

// --------------------------------------------------------- Use this line
await open('SM Fairview to Cubao');
await shot('1-contributors-opened');
const before = writes().length;
await page.getByRole('button', { name: /^Use this line/ }).click();
await page.getByTestId('draw-toolbar').waitFor({ timeout: 10000 });
const draft = async () =>
  page.evaluate(() => JSON.parse(localStorage.getItem('para.draft.v1') ?? 'null'));
await page
  .waitForFunction(() => !document.body.innerText.includes('snapping…'), null, { timeout: 15000 })
  .catch(() => {});
await page.waitForTimeout(600);
const drawn = await draft();
check(
  'Use this line opens the Playground with the line begun as a new direction',
  (await page.getByRole('radio', { name: /Playground/ }).isChecked()) &&
    drawn?.controlPoints?.length >= 2 &&
    !drawn.area &&
    !drawn.target?.directionId,
  `${drawn?.controlPoints?.length} control points`,
);
check(
  "  starting at the upload's start and ending at its end",
  Math.abs(drawn.controlPoints[0][0] - START[0]) < 1e-6 &&
    Math.abs(drawn.controlPoints.at(-1)[1] - END[1]) < 1e-6,
);
const hint = page.getByRole('region', { name: 'From the recording' });
/** What a hintuan drawn from a recording says over the map, which has no such card in its form. */
const hintuanHint = page.getByRole('region', { name: 'From a recording' });
check(
  "  the contributor's start and end names show as hints",
  /Start: SM Fairview/.test(await hint.innerText()) && /End: Cubao/.test(await hint.innerText()),
  (await hint.innerText()).replace(/\s+/g, ' '),
);
check('  nothing is written yet', writes().length === before);
/** The stops and hintos standing beside a line drawn from a recording. */
const marksBeside = () =>
  page.evaluate(async () => {
    const data = await window.__src('studio-drawn-from-marks').catch(() => null);
    return (data?.features ?? []).length;
  });
check(
  '  its two flagged stops and its hinto stand beside the line, said to be to look at only',
  (await waitFor(async () => (await marksBeside()) === 3)) &&
    /2 flagged stops and 1 hinto, to look at only/.test(await hint.innerText()) &&
    /Left behind: the fare and the times/.test(await hint.innerText()),
  `${await marksBeside()} marks; ${(await hint.innerText()).replace(/\s+/g, ' ')}`,
);
check(
  '  and are not in the drawing kept for a reload',
  !/Dito ang pila|marks|flag/.test(JSON.stringify(await draft())),
);
await shot('2-use-this-line');
await page.getByRole('button', { name: 'Reverse' }).click();
await page.waitForTimeout(300);
const turnedHint = await hint.innerText();
await page.getByRole('button', { name: 'Reverse' }).click();
check(
  '  and Reverse turns them round with the line',
  /Start: Cubao/.test(turnedHint) && /End: SM Fairview/.test(turnedHint),
  turnedHint.replace(/\s+/g, ' '),
);
await openDetails(page);
await page.getByTestId('save-head').waitFor({ timeout: 10000 });
await pickEnd(page, 'save-head', 'Fairview Terminal');
await pickEnd(page, 'save-tail', 'Cubao Terminal');
await shot('3-save-panel');
const modeField = page.getByLabel('Vehicle', { exact: true });
check(
  '  its ride is the vehicle, said to come from the recording',
  (await modeField.inputValue()) === 'jeepney' &&
    (await page.getByText('From the recording. You can change it.').isVisible()),
);
await page.getByRole('button', { name: 'Save as draft', exact: true }).click();
// The save is a draft: the direction it holds is the one the use is recorded against.
const routeDraft = () => db.tables.draft.find((d) => d.kind === 'route');
const wrote = await waitFor(() => !!routeDraft() && db.tables.contribution_use.length > 0);
const drawnDirection = routeDraft()?.payload.directions.find((v) => v.shape);
check(
  'saving the direction records contribution_use (direction), against the direction its draft holds',
  wrote &&
    db.tables.contribution_use.length === 1 &&
    db.tables.contribution_use[0].kind === 'direction' &&
    db.tables.contribution_use[0].contribution_id === C1 &&
    db.tables.contribution_use[0].subject_id === drawnDirection?.id,
  JSON.stringify(db.tables.contribution_use),
);
await waitFor(async () => (await hint.count()) === 0);
check(
  '  and the hint and the marks go with the drawing',
  await waitFor(async () => (await hint.count()) === 0 && (await marksBeside()) === 0),
);
check(
  '  nothing marked on the recording is in the draft stored',
  !/Dito ang pila|hinto/i.test(JSON.stringify(routeDraft()?.payload)),
);

// ------------------------------------------------- Draw a hintuan here
await page.getByText('Contributors', { exact: true }).click();
await list.waitFor();
await page.getByRole('button', { name: 'Used 1' }).click();
check(
  'the recording drawn from is now Used, not Waiting, with no reload of the page',
  (await rowCount()) === 1 &&
    (await list.getByRole('button', { name: /^SM Fairview to Cubao/ }).count()) === 1 &&
    (await page.getByRole('button', { name: 'Waiting 4' }).count()) === 1,
);
await open('SM Fairview to Cubao');
await (await placeCard(/^Hinto, 4 min/)).getByRole('button', drawHere).click();
await page.getByTestId('draw-toolbar').waitFor({ timeout: 10000 });
const box = await draft();
check(
  'Draw a hintuan here opens the Playground with a box begun round the hinto',
  box?.area?.kind === 'hintuan' && !box.area.hotspotId && box.controlPoints.length === 4,
  JSON.stringify(box?.area),
);
check('  and the hint says what it is for', /Shape the box/.test(await hintuanHint.innerText()));
await shot('4-draw-a-hintuan');
await toBoxDetails(page);
await page.getByPlaceholder('SM Fairview Ilalim').fill('Mid-route Hintuan');
await page.getByRole('button', { name: 'Save as draft', exact: true }).click();
await waitFor(() => db.tables.contribution_use.length > 1);
const newStopDraft = db.tables.draft.find(
  (d) => d.kind === 'hotspot' && d.payload.stop.name === 'Mid-route Hintuan',
);
const newStop = newStopDraft && { id: newStopDraft.subject_id };
const hintuanUses = db.tables.contribution_use.filter((u) => u.kind === 'hintuan');
check(
  "saving the hintuan records contribution_use (hintuan) for each upload with a hinto inside the box, against its draft's id",
  !!newStop &&
    hintuanUses.length === 2 &&
    hintuanUses.every((u) => u.subject_id === newStop.id) &&
    [C1, C2].every((id) => hintuanUses.some((u) => u.contribution_id === id)),
  JSON.stringify(hintuanUses.map((u) => u.contribution_id.slice(-1))),
);
check(
  '  and none for an upload whose hinto is outside it',
  !hintuanUses.some((u) => u.contribution_id === C3),
);

// ------------------------------------------------ walk and ride parts
const trailModes = () =>
  page.evaluate(async () => {
    const data = await window.__src('studio-contribution-opened');
    return (data?.features ?? []).map((f) => f.properties.mode);
  });
await page.getByText('Contributors', { exact: true }).click();
await list.waitFor();
await open('SM Fairview to Cubao');
check(
  'an upload without mode events reads as all ride: one ride line, no walking said',
  await waitFor(async () => JSON.stringify(await trailModes()) === '["ride"]'),
  JSON.stringify(await trailModes()),
);
check('  and no note of walking left out', !(await body()).includes('Walking is left out'));
await back();
await open('Bahay to Opisina');
check(
  'an upload of walk and ride parts draws each part, walk, ride, walk',
  await waitFor(async () => JSON.stringify(await trailModes()) === '["walk","ride","walk"]'),
  JSON.stringify(await trailModes()),
);
const walkLook = await page.evaluate(() => {
  const m = window.__map;
  return {
    dashes: m.getPaintProperty('studio-contribution-walk', 'line-dasharray'),
    placement: m.getLayoutProperty('studio-contribution-walk-feet', 'symbol-placement'),
    icon: m.getLayoutProperty('studio-contribution-walk-feet', 'icon-image'),
    hasFoot: m.hasImage('walk-foot'),
  };
});
check(
  '  the walking dashed, with a foot repeated along it',
  Array.isArray(walkLook.dashes) &&
    walkLook.placement === 'line' &&
    walkLook.icon === 'walk-foot' &&
    walkLook.hasFoot,
  JSON.stringify(walkLook),
);
/** The images a recording is drawn with. */
const recordingImages = () =>
  page.evaluate(() =>
    window.__map
      .listImages()
      .filter((id) => id.startsWith('studio-recording-') || id === 'walk-foot')
      .sort()
      .join(', '),
  );
// Counted from now: the check below waits for the new style, not the old one still showing.
await page.evaluate(() => {
  window.__styleLoads = 0;
  window.__map.on('style.load', () => (window.__styleLoads += 1));
});
await page.getByTestId('basemap').click();
await page.getByRole('button', { name: 'Dark' }).click();
const switched = await waitFor(() => page.evaluate(() => window.__styleLoads > 0));
const afterSwitch = async () =>
  page.evaluate(() => {
    const m = window.__map;
    const order = m.getStyle().layers.map((l) => l.id);
    return {
      hasFoot: m.hasImage('walk-foot'),
      feetUnderPins:
        order.indexOf('studio-contribution-walk-feet') <
          order.indexOf('studio-contribution-hintos') &&
        order.indexOf('studio-contribution-hintos') < order.indexOf('studio-contribution-marks'),
    };
  });
check(
  '  a basemap switch keeps the foot, and the feet under the hintos and pins',
  switched &&
    (await waitFor(async () => {
      const now = await afterSwitch();
      return now.hasFoot && now.feetUnderPins;
    })),
  JSON.stringify({ switched, ...(await afterSwitch()) }),
);
// The stand-in's basemaps differ too little for MapLibre to build the style anew, which is what
// drops its images: built anew here.
await page.evaluate(async () => {
  const styled = new Promise((resolve) => window.__map.once('style.load', resolve));
  window.__map.setStyle(window.__map.getStyle(), { diff: false });
  await styled;
});
const ITS_IMAGES = [
  ...['arrow', 'cut', 'end', 'flag', 'hinto', 'start'].map((name) => `studio-recording-${name}`),
  'walk-foot',
].join(', ');
check(
  '  and every image the recording is drawn with, on a style that brings none',
  await waitFor(async () => (await recordingImages()) === ITS_IMAGES),
  await recordingImages(),
);
check(
  '  with no error of an image or layer added twice',
  ![...errors, ...warnings].some((e) => /already exists/.test(e)),
  [...errors, ...warnings].filter((e) => /already exists/.test(e)).join(' | '),
);
check(
  '  and says its parts in text, the walks left out',
  /Lakad 3 min Sakay 3 min/.test(await body()) &&
    /Walk [\d.]+ km · 2 min Left out Ride 1 [\d.]+ km · 3 min Walk [\d.]+ km · 1 min Left out/.test(
      await body(),
    ),
  (await body()).match(/Lakad.{160}/)?.[0],
);
const isDrawnFrom = async (name) =>
  (await (await placeCard(name)).getByRole('button', drawHere).count()) === 1;
check(
  '  its walking hinto offers no hintuan, its riding one does',
  !(await isDrawnFrom(/^Hinto, 1 min/)) && (await isDrawnFrom(/^Hinto, 2 min/)),
);
await page.keyboard.press('Escape');
await page.getByRole('button', { name: /^Use this line/ }).click();
await page.getByTestId('draw-toolbar').waitFor({ timeout: 10000 });
const rideOnly = await draft();
check(
  '  which begins the direction at the ride: from the 2nd minute to the 5th',
  Math.abs(rideOnly.controlPoints[0][1] - C4_TRAIL[2][1]) < 1e-6 &&
    Math.abs(rideOnly.controlPoints.at(-1)[1] - C4_TRAIL[5][1]) < 1e-6,
  JSON.stringify(rideOnly?.controlPoints),
);
check(
  '  and never through the fix too vague to place the ride',
  !rideOnly.controlPoints.some(([lng]) => Math.abs(lng - 121.08) < 1e-6),
  JSON.stringify(rideOnly?.controlPoints),
);
check(
  '  with B on its last point, a line laid out whole, though no place is near',
  (await page.locator('[data-testid="drawing-end"][data-end="end"]').count()) === 1,
);
await shot('5-walk-and-ride');
await discardDrawing(page);
await waitFor(async () => (await hint.count()) === 0);

// ------------------------------------------------ two rides, each on its own
await page.getByText('Contributors', { exact: true }).click();
await list.waitFor();
await open('Palengke to Eskwela');
const useButtons = page.getByRole('button', { name: /^Use Ride \d$/ });
await waitFor(async () => (await useButtons.count()) === 2);
check(
  'an upload of two rides offers each on its own: two Use, named Ride 1 and Ride 2',
  (await useButtons.count()) === 2 &&
    (await body()).includes('Walking is left out: each ride can be used on its own.') &&
    /Ride 1 [\d.]+ km/.test(await body()) &&
    /Ride 2 [\d.]+ km/.test(await body()),
  (await body()).match(/Walking is left out.{0,120}/)?.[0],
);
const highlighted = () =>
  page.evaluate(() => JSON.stringify(window.__map.getFilter('studio-contribution-ride-highlight')));
await page
  .getByRole('listitem')
  .filter({ hasText: /^Ride 2/ })
  .hover();
const pointedAt = await highlighted();
check(
  "  pointing at a ride's row highlights that ride on the map (trail part 3, the second ride)",
  /"piece"\],3\]/.test(pointedAt),
  pointedAt,
);
// Focused, then closed without the focus moving (a script's click): the row goes
// with no blur, so only closing can clear what it highlighted.
await page.getByRole('button', { name: 'Use Ride 2', exact: true }).focus();
await page.evaluate(() =>
  document.querySelector('button[aria-label="Back to the recordings"]')?.click(),
);
await open('Palengke to Eskwela');
await waitFor(async () => (await useButtons.count()) === 2);
const afterReopen = await highlighted();
check(
  '  closing the upload clears its highlight: reopened, no ride is highlighted',
  /"piece"\],-1\]/.test(afterReopen),
  afterReopen,
);
/** The control points a ride's Use this line begins, read off the draft. */
const useRide = async (n) => {
  await useButtons.nth(n).click();
  await page.getByTestId('draw-toolbar').waitFor({ timeout: 10000 });
  const points = (await draft())?.controlPoints ?? [];
  await discardDrawing(page);
  await waitFor(async () => (await hint.count()) === 0);
  return points;
};
const startsAt = (points, n) => Math.abs((points[0]?.[1] ?? 0) - C5_TRAIL[n][1]) < 1e-6;
const endsAt = (points, n) => Math.abs((points.at(-1)?.[1] ?? 0) - C5_TRAIL[n][1]) < 1e-6;
check(
  '  each button says its ride to a screen reader',
  (await page.getByRole('button', { name: 'Use Ride 1', exact: true }).count()) === 1 &&
    (await page.getByRole('button', { name: 'Use Ride 2', exact: true }).count()) === 1,
);
const secondRide = await useRide(1);
check(
  "  the second ride's Use this line copies its own line: the 5th minute to the 7th",
  startsAt(secondRide, 5) && endsAt(secondRide, 7),
  JSON.stringify(secondRide),
);
await page.getByText('Contributors', { exact: true }).click();
await list.waitFor();
await open('Palengke to Eskwela');
await waitFor(async () => (await useButtons.count()) === 2);
const firstRide = await useRide(0);
check(
  "  the first ride's copies its own: the 1st minute to the 4th, where the walk began",
  startsAt(firstRide, 1) && endsAt(firstRide, 4),
  JSON.stringify(firstRide),
);

// ------------------------------------- a drawing in progress is kept
await page.getByText('Contributors', { exact: true }).click();
await list.waitFor();
await open('SM Fairview to Cubao');
await page.getByRole('button', { name: /^Use this line/ }).click();
await page.getByTestId('draw-toolbar').waitFor({ timeout: 10000 });
const first = await draft();
await page.getByText('Contributors', { exact: true }).click();
await open('Fairview to Cubao');
await page.getByRole('button', { name: /^Use this line/ }).click();
await page.getByText('Finish or cancel the drawing in progress first').waitFor({ timeout: 8000 });
check(
  'Use this line never replaces a drawing in progress: it says so, and the drawing is as it was',
  JSON.stringify((await draft())?.controlPoints) === JSON.stringify(first.controlPoints),
);

// ------------------------------------------ consent withdrawn meanwhile
const withdraw = (id) => {
  db.tables.contribution.find((c) => c.id === id).consent_withdrawn_at = iso(Date.now());
};
await discardDrawing(page);
await page.getByText('Contributors', { exact: true }).click();
await list.waitFor();
await open('SM Fairview to Cubao');
await (await placeCard(/^Hinto, 4 min/)).getByRole('button', drawHere).click();
await page.getByTestId('draw-toolbar').waitFor({ timeout: 10000 });
/** Names the hintuan drawn and saves it: whether the page says its upload is no longer available. */
const isSaveRefused = async () => {
  await toBoxDetails(page);
  await page.getByPlaceholder('SM Fairview Ilalim').fill('Withdrawn Hintuan');
  await page.getByRole('button', { name: 'Save as draft', exact: true }).click();
  return waitFor(async () =>
    (await body()).includes('The recording this drawing began from is no longer available'),
  );
};
withdraw(C1);
const beforeRefusal = writes().length;
check(
  'a drawing whose upload was withdrawn meanwhile is not saved: it says so, and writes nothing',
  (await isSaveRefused()) && writes().length === beforeRefusal,
);
await page.reload({ waitUntil: 'load' });
await page.getByTestId('draw-toolbar').waitFor({ timeout: 30000 });
const reloaded = {
  isHintShown: await hintuanHint.isVisible(),
  isRefused: await isSaveRefused(),
  written: writes().length - beforeRefusal,
};
check(
  '  nor after a reload, which keeps the drawing and that it is from an upload',
  reloaded.isHintShown && reloaded.isRefused && reloaded.written === 0,
  JSON.stringify(reloaded),
);
await page.getByText('Contributors', { exact: true }).click();
await list.waitFor();
await open('Bahay to Opisina');
withdraw(C4);
await page.getByRole('button', { name: /^Use this line/ }).click();
check(
  'Use this line on an upload withdrawn since it was opened begins nothing, and says why',
  (await waitFor(async () => (await body()).includes('This recording is no longer available'))) &&
    (await page.getByRole('radio', { name: /Contributors/ }).isChecked()),
);
check(
  '  and the recording says when, and offers nothing to draw from',
  await waitFor(
    async () =>
      (await body()).includes('Consent withdrawn') &&
      (await page
        .getByRole('button', { name: /^(Use |Take a part|Draw a hintuan)/, disabled: false })
        .count()) === 0 &&
      (await page.getByRole('region', { name: 'From start to end' }).count()) === 0,
  ),
);
await menu('Delete from Para');
check(
  '  asked first, with Keep it focused',
  await page
    .getByRole('button', { name: 'Keep it' })
    .evaluate((el) => el === document.activeElement),
);
await page.keyboard.press('Escape');
check(
  '  and Escape deletes nothing',
  (await page.getByRole('dialog').count()) === 0 && !writes().some((r) => r.method === 'DELETE'),
);
const uploadsOnMap = () =>
  page.evaluate(async () => {
    const data = await window.__src('studio-contributions');
    return (data?.features ?? []).map((f) => f.properties.id);
  });
check(
  '  and the map draws nothing of either withdrawn upload, the others kept',
  await waitFor(async () => {
    const ids = await uploadsOnMap();
    return (
      !ids.includes(C1) &&
      !ids.includes(C4) &&
      ids.includes(C5) &&
      (await trailModes()).length === 0
    );
  }),
  JSON.stringify(await uploadsOnMap()),
);
await back();
await list.waitFor();
check(
  '  and the list says which are withdrawn',
  (await list.getByText('Withdrawn', { exact: true }).count()) === 1 &&
    (await list.getByText('Used', { exact: true }).count()) === 2,
);
const c4AsSent = {
  ...db.tables.contribution.find((c) => c.id === C4),
  consent_withdrawn_at: null,
};
await list.getByRole('button', { name: /^Bahay to Opisina/ }).click();
await menu('Delete from Para');
await page.getByRole('button', { name: 'Delete recording' }).click();
await page.getByText('Recording deleted from Para.').waitFor({ timeout: 8000 });
check(
  '  and a withdrawn one can still be deleted',
  !db.tables.contribution.some((c) => c.id === C4) &&
    (await list.getByRole('button', { name: /^Bahay to Opisina/ }).count()) === 0,
);

// ------------------------------ what changes, or fails to be read, while it is open
const row = (id) => db.tables.contribution.find((c) => c.id === id);
// The drawing refused above goes first: while one is kept, no other begins.
await page.getByText('Playground', { exact: true }).click();
await discardDrawing(page);
await page.getByText('Contributors', { exact: true }).click();
row(C1).consent_withdrawn_at = null;
db.tables.contribution.push(c4AsSent);
await page.reload({ waitUntil: 'load' });
await list.waitFor({ timeout: 30000 });
const isListRead = (method, table, url) =>
  method === 'GET' && table === 'contribution' && /received_at/.test(url.search);
/** Every read of the list fails until the function given back is called. */
const failListReads = () => {
  let isFailing = true;
  // The stand-in clears a fault once it has refused with it.
  const arm = () => {
    db.fault = (...asked) => {
      const isRefused = isFailing && isListRead(...asked);
      if (isRefused) queueMicrotask(() => isFailing && arm());
      return isRefused;
    };
  };
  arm();
  return () => {
    isFailing = false;
    db.fault = null;
  };
};
/** The next request that matches waits for the function given back, once it has been made. */
const hold = async (isHeld, { isEvery = false } = {}) => {
  let release;
  let made;
  const isMade = new Promise((resolve) => (made = resolve));
  const isReleased = new Promise((resolve) => (release = resolve));
  let isTaken = false;
  await page.route(/\/rest\/v1\//, async (route) => {
    const request = route.request();
    if ((isEvery || !isTaken) && isHeld(request.method(), new URL(request.url()))) {
      isTaken = true;
      made();
      await isReleased;
    }
    await route.fallback();
  });
  return { isMade, release };
};
/**
 * Whether a recording may still be drawn from. The opened one read again asks it in the same words
 * as a press does, so every asking is held: with the first alone, the press could be answered.
 */
const holdUploadCheck = () =>
  hold(
    (method, url) =>
      method === 'GET' &&
      /consent_withdrawn_at/.test(url.search) &&
      /id=eq/.test(url.search) &&
      !/received_at/.test(url.search),
    { isEvery: true },
  );
/** As a tab come back to: whatever is on screen is read again. */
const readAgain = () => page.evaluate(() => window.dispatchEvent(new Event('visibilitychange')));
/** Read again until `holds`: one asked for while a read is still out starts none. */
const readUntil = (holds) =>
  waitFor(async () => {
    if (await holds()) return true;
    await readAgain();
    return false;
  });
const isStale = async () => (await body()).includes('Reading this again failed');
const hasFocus = (locator) => locator.evaluate((el) => el === document.activeElement);
const heading = page.getByRole('heading', { name: 'Recordings' });

// Withdrawn between the list and the opening, with the list then failing to be read.
await page.getByRole('button', { name: /^All \d/ }).click();
await page.getByRole('button', { name: 'Hintos' }).click();
await waitFor(async () => (await pins('hinto')) === 5);
const hadLine = (await uploadsOnMap()).includes(C1);
withdraw(C1);
let mendList = failListReads();
await list.getByRole('button', { name: /^SM Fairview to Cubao/ }).click();
check(
  'a recording whose own read says it is withdrawn leaves the map at once, the list unread',
  hadLine &&
    (await waitFor(
      async () =>
        (await body()).includes('This recording is no longer available') &&
        !(await uploadsOnMap()).includes(C1) &&
        (await trailModes()).length === 0,
    )),
  JSON.stringify(await uploadsOnMap()),
);
await waitFor(isStale);
await page
  .getByRole('button', { name: 'Back to the recordings' })
  .click({ timeout: 3000 })
  .catch(() => {});
check(
  '  its hintos with it, the others kept, and so does the list, which says it may be out of date',
  (await waitFor(async () => (await pins('hinto')) === 4)) &&
    (await isStale()) &&
    (await rowCount().catch(() => 0)) === 5,
  `${await pins('hinto')} hintos`,
);
mendList();
const tryAgain = page.getByRole('button', { name: 'Try again' });
await tryAgain.click({ timeout: 3000 }).catch(() => {});
check(
  '  and Try again reads it, the focus going to the heading',
  (await waitFor(async () => !(await isStale()))) && (await hasFocus(heading)),
);
await page.getByRole('button', { name: 'Hintos' }).click();

// The same no, from Use this line, with the recording read whole before it.
const opisina = () => open('Bahay to Opisina');
await opisina();
await waitFor(async () => (await trailModes()).length === 3);
withdraw(C4);
mendList = failListReads();
await page.getByRole('button', { name: /^Use this line/ }).click();
check(
  'a no to Use this line takes the line, the pins and the trail off too, the list unread',
  (await waitFor(async () => !(await uploadsOnMap()).includes(C4))) &&
    (await trailModes()).length === 0 &&
    (await pins('start')) === 0,
  JSON.stringify(await uploadsOnMap()),
);
mendList();
await page.reload({ waitUntil: 'load' });
await list.waitFor({ timeout: 30000 });

// A read failing behind an opened recording.
await open('Palengke to Eskwela');
await menu('Hide this recording');
const reason = page.getByLabel('Why hide it? (optional)');
await reason.fill('Half a note');
mendList = failListReads();
const sawStale = await readUntil(isStale);
check(
  'a read failing behind an opened recording leaves it open, with the note being typed',
  sawStale && (await reason.inputValue({ timeout: 2000 }).catch(() => null)) === 'Half a note',
);
await page.keyboard.press('Escape');
await shot('stale-opened');
mendList();
await tryAgain.click({ timeout: 3000 }).catch(() => {});
check(
  '  and a small Try again reads it, the recording still open',
  (await waitFor(async () => !(await isStale()))) &&
    (await page.getByRole('heading', { name: 'Palengke to Eskwela' }).count()) === 1,
);

// Left by a list read afresh: another editor hid it.
row(C5).hidden_at = iso(Date.now());
const hasLeft = await readUntil(async () => (await heading.count()) === 1);
check(
  'a recording gone from the list closes, the focus going to the heading',
  hasLeft && (await hasFocus(heading)),
);
row(C5).hidden_at = null;
await readUntil(async () => (await list.getByRole('button', { name: /^Palengke/ }).count()) === 1);
check(
  '  for good: back in the list, it is not opened again',
  (await heading.count()) === 1 &&
    (await page.getByRole('heading', { name: 'Palengke to Eskwela' }).count()) === 0,
);

// Use this line, then away before the database has answered.
await open('Palengke to Eskwela');
await waitFor(async () => (await useButtons.count()) === 2);
const asked = await holdUploadCheck();
await useButtons.first().click();
await asked.isMade;
await back();
await list.getByRole('button', { name: /^Fairview to Cubao/ }).click();
asked.release();
await page.waitForTimeout(1200);
check(
  'Use this line on a recording then closed begins nothing over the one opened since',
  (await page.getByTestId('draw-toolbar').count()) === 0 &&
    (await page.getByRole('heading', { name: 'Fairview to Cubao' }).count()) === 1,
);
if (await page.getByTestId('draw-toolbar').count()) {
  await discardDrawing(page);
  await page.getByText('Contributors', { exact: true }).click();
  await open('Fairview to Cubao');
}

// ------------------------------- a no remembered, whoever said it and whatever is read after
/** Every recording as it was sent, and the page opened afresh on All. */
const startAgain = async () => {
  db.fault = null;
  for (const r of db.tables.contribution)
    Object.assign(r, { consent_withdrawn_at: null, hidden_at: null, hidden_note: null });
  await page.reload({ waitUntil: 'load' });
  await list.waitFor({ timeout: 30000 });
  await page.getByRole('button', { name: /^All \d/ }).click();
  await waitFor(async () => (await uploadsOnMap()).includes(C1));
};
const waitingCount = async () =>
  (await page.getByRole('button', { name: /^Waiting \d/ }).innerText()).replace(/\D/g, '');
/** Whether the row says it is withdrawn, or no longer available where nothing said why. */
const saysState = (name, state) =>
  list
    .getByRole('button', { name: new RegExp(`^${name}`) })
    .first()
    .getByText(state, { exact: true })
    .isVisible();
/** Whether `id` stays off the map for a second, with what is on it. */
const staysOff = async (id) => {
  for (let i = 0; i < 10; i += 1) {
    if ((await uploadsOnMap()).includes(id)) return false;
    await page.waitForTimeout(100);
  }
  return true;
};
await startAgain();
await page.getByRole('button', { name: 'Hintos' }).click();
await waitFor(async () => (await pins('hinto')) === 5);
await filterRecordings(page, 'Received in', 'Last 7 days');
await waitFor(async () => (await uploadsOnMap()).includes(C4));
const waitingBefore = Number(await waitingCount());
withdraw(C4);
await readUntil(async () => !(await uploadsOnMap()).includes(C4));
mendList = failListReads();
await filterRecordings(page, 'Received in', 'Last 30 days');
await waitFor(isStale);
check(
  'a withdrawal one list reported is kept in another read before it, which cannot be read again',
  (await staysOff(C4)) && (await uploadsOnMap()).includes(C1),
  JSON.stringify(await uploadsOnMap()),
);
check(
  '  its hintos with it, and it waits for nothing: Withdrawn, and out of the count',
  (await pins('hinto')) === 3 &&
    (await saysState('Bahay to Opisina', 'Withdrawn')) &&
    Number(await waitingCount()) === waitingBefore - 1,
  `${await pins('hinto')} hintos, ${await waitingCount()} waiting of ${waitingBefore}`,
);

mendList();

// Said by the first half of a read, whose second half then fails.
await startAgain();
const waitingAll = Number(await waitingCount());
withdraw(C4);
mendList = failListReads();
const hintosUrl = /\/rest\/v1\/hinto\?/;
await page.route(hintosUrl, (route) => route.abort());
await page.getByRole('button', { name: 'Hintos' }).click();
check(
  'a no from a read that then failed takes the line off and out of Waiting, the list unread',
  (await waitFor(async () => !(await uploadsOnMap()).includes(C4))) &&
    (await staysOff(C4)) &&
    (await uploadsOnMap()).includes(C1) &&
    (await saysState('Bahay to Opisina', 'No longer available')) &&
    Number(await waitingCount()) === waitingAll - 1,
  `${JSON.stringify(await uploadsOnMap())} ${await waitingCount()} waiting of ${waitingAll}`,
);
await page.unroute(hintosUrl);
mendList();

// Said to a save.
await startAgain();
await open('Bahay to Opisina');
await (await placeCard(/^Hinto, 2 min/)).getByRole('button', drawHere).click();
await page.getByTestId('draw-toolbar').waitFor({ timeout: 10000 });
withdraw(C4);
mendList = failListReads();
const isHeldBack = await isSaveRefused();
await page.getByText('Contributors', { exact: true }).click();
await list.waitFor();
await waitFor(isStale);
await page.getByRole('button', { name: /^All \d/ }).click();
check(
  'a no said to a save takes the recording off the map and out of Waiting, the list unread',
  isHeldBack &&
    (await staysOff(C4)) &&
    (await saysState('Bahay to Opisina', 'No longer available')),
  JSON.stringify(await uploadsOnMap()),
);
mendList();
await page.getByText('Playground', { exact: true }).click();
await discardDrawing(page);
await page.getByText('Contributors', { exact: true }).click();

// ------------------------------- another list that cannot be read, and a check never answered
await startAgain();
const hiddenRide = 'Palengke to Eskwela';
row(C5).hidden_at = iso(Date.now());
await readUntil(async () => !(await uploadsOnMap()).includes(C5));
const heldRows = await rowCount();
mendList = failListReads();
await page.getByRole('switch', { name: 'Hidden' }).click();
check(
  'Hidden turned on while its list cannot be read keeps the list held, and says what it leaves out',
  (await waitFor(async () =>
    (await body()).includes('The hidden ones could not be read, so they are not in this list.'),
  )) &&
    (await rowCount()) === heldRows &&
    (await uploadsOnMap()).includes(C1),
  `${await rowCount()} rows of ${heldRows}`,
);
await shot('hidden-unread');
mendList();
await tryAgain.click();
check(
  '  and Try again reads the hidden ones',
  await waitFor(
    async () =>
      (await list.getByRole('button', { name: new RegExp(`^${hiddenRide}`) }).count()) === 1 &&
      !(await body()).includes('could not be read'),
  ),
);
await page.getByRole('switch', { name: 'Hidden' }).click();
mendList = failListReads();
await filterRecordings(page, 'Received in', 'Last 90 days');
check(
  'so does a longer period that cannot be read, saying which one is shown',
  (await waitFor(async () =>
    (await body()).includes('The last 90 days could not be read. These are of the last 30.'),
  )) &&
    (await rowCount()) === heldRows &&
    (await uploadsOnMap()).includes(C1),
);
mendList();
row(C5).hidden_at = null;

await startAgain();
await open('SM Fairview to Cubao');
const writtenBefore = writes().length;
const UNCHECKED = 'The recording could not be checked: Para did not answer in time';
let unanswered = await holdUploadCheck();
await page.getByRole('button', { name: /^Use this line/ }).click();
await unanswered.isMade;
const useLine = page.getByRole('button', { name: /^Use this line/ });
check(
  'Use this line never answered is given up on, says it could not be checked, and begins nothing',
  (await waitFor(async () => (await body()).includes(UNCHECKED), 20_000)) &&
    (await useLine.isEnabled()) &&
    (await page.getByTestId('draw-toolbar').count()) === 0,
);
await shot('use-unanswered');
unanswered.release();
await page.waitForTimeout(500);
check(
  '  nor once the answer comes too late',
  (await page.getByTestId('draw-toolbar').count()) === 0,
);
await useLine.click();
await page.getByTestId('draw-toolbar').waitFor({ timeout: 10000 });
await openDetails(page);
await pickEnd(page, 'save-head', 'Fairview Terminal');
await pickEnd(page, 'save-tail', 'Cubao Terminal');
unanswered = await holdUploadCheck();
const saveDraft = page.getByRole('button', { name: 'Save as draft', exact: true });
await saveDraft.click();
await unanswered.isMade;
check(
  'a save whose check is never answered is given up on too: nothing written, the drawing kept',
  (await waitFor(async () => (await body()).includes(UNCHECKED), 20_000)) &&
    writes().length === writtenBefore &&
    (await saveDraft.isEnabled()) &&
    (await draft())?.controlPoints.length >= 2,
  `${writes().length - writtenBefore} written`,
);
await shot('save-unanswered');
unanswered.release();
await discardDrawing(page);
await page.getByText('Contributors', { exact: true }).click();

// ------------------------------------------------ the map's WebGL context lost, and given back
const loseContext = () =>
  page.evaluate(async () => {
    const canvas = window.__map.getCanvas();
    window.__lose ??= canvas.getContext('webgl2').getExtension('WEBGL_lose_context');
    const lost = new Promise((resolve) => window.__map.once('webglcontextlost', resolve));
    window.__lose.loseContext();
    await lost;
  });
const giveContextBack = () =>
  page.evaluate(async () => {
    const styled = new Promise((resolve) => window.__map.once('style.load', resolve));
    window.__lose.restoreContext();
    await styled;
  });
await startAgain();
await loseContext();
withdraw(C4);
await readUntil(() => saysState('Bahay to Opisina', 'Withdrawn'));
await giveContextBack();
check(
  "a recording withdrawn while the map's context was lost does not come back with it",
  (await staysOff(C4)) && (await waitFor(async () => (await uploadsOnMap()).includes(C1))),
  JSON.stringify(await uploadsOnMap()),
);
await loseContext();
await page.getByRole('button', { name: 'Hintos' }).click();
await open('Palengke to Eskwela').catch(() => {});
check(
  'with the context lost, a recording and the hintos are opened, and the page stands',
  await page.getByRole('heading', { name: 'Palengke to Eskwela' }).isVisible(),
);
await giveContextBack();
check(
  '  drawn once it is back: the line, its pins and their images',
  (await waitFor(
    async () => JSON.stringify(await trailModes()) === '["walk","ride","walk","ride"]',
  )) &&
    (await pins('start')) === 1 &&
    (await recordingImages()).includes('studio-recording-ride:Ride 1'),
  `${JSON.stringify(await trailModes())} ${await recordingImages()}`,
);
await loseContext();
withdraw(C5);
await useButtons.first().click();
check(
  '  Use this line on a withdrawn one says so, the page standing',
  await waitFor(async () => (await body()).includes('This recording is no longer available')),
);
await giveContextBack();
await page.waitForTimeout(500);
check(
  '  and its line and pins do not come back',
  (await staysOff(C5)) && (await trailModes()).length === 0 && (await pins('start')) === 0,
);
await loseContext();
await page.getByText('Playground', { exact: true }).click();
await giveContextBack();
await page.waitForTimeout(500);
const leftBehind = await page.evaluate(() =>
  window.__map
    .getStyle()
    .layers.map((l) => l.id)
    .filter((id) => id.startsWith('studio-contribution')),
);
check(
  '  and leaving the Contributors map with it lost leaves nothing of it, and Para’s routes back',
  leftBehind.length === 0 && (await ownRoutes()).length > 0,
  leftBehind.join(', '),
);

// ------------------------------- changes end with their answer, not with the lists read again
await page.getByText('Contributors', { exact: true }).click();
await startAgain();
await open('Palengke to Eskwela');
const question = page.getByRole('dialog');
let reading = await hold(
  (method, url) => method === 'GET' && url.pathname.endsWith('/contributor'),
);
await menu(/^Block phone/);
/** Two presses in the one task, before the first can have drawn the button again. */
const pressTwice = (name) =>
  page.getByRole('button', { name, exact: true }).evaluate((button) => {
    button.click();
    button.click();
  });
const calls = (table) => writes().filter((r) => r.table === table).length;
const blocksBefore = calls('block_contributor');
await pressTwice('Block phone');
check(
  'Block ends with its answer, the phone still being read again',
  await waitFor(
    async () => (await body()).includes('blocked. Its next') && (await question.count()) === 0,
  ),
);
check(
  '  and a double press blocks once',
  calls('block_contributor') === blocksBefore + 1,
  `${calls('block_contributor') - blocksBefore}`,
);
await page.getByRole('button', { name: 'More', exact: true }).click();
check(
  '  the menu offering Unblock already',
  (await page.getByRole('menuitem', { name: /^Unblock phone/ }).count()) === 1,
);
await page.keyboard.press('Escape');
reading.release();
reading = await hold(
  (method, url) =>
    method === 'GET' && url.pathname.endsWith('/contribution') && /received_at/.test(url.search),
);
await menu('Hide this recording');
await page.getByRole('button', { name: 'Hide recording' }).click();
check(
  'Hide ends with its answer, the list still being read again: it closes, and leaves the list',
  await waitFor(
    async () =>
      (await body()).includes('Recording hidden.') &&
      (await question.count()) === 0 &&
      (await list.getByRole('button', { name: /^Palengke/ }).count()) === 0,
  ),
);
reading.release();

// Closed before its answer.
await page.getByRole('switch', { name: 'Hidden' }).click();
await list.getByRole('button', { name: /^Palengke to Eskwela.*Hidden$/ }).click();
const showing = await hold((method) => method === 'PATCH');
await menu('Show again');
await showing.isMade;
await back();
showing.release();
check(
  'Show again on a recording then closed still says how it ended',
  await waitFor(async () => (await body()).includes('Recording shown again.')),
);
await page.getByRole('switch', { name: 'Hidden' }).click();

// Never answered.
await open('Palengke to Eskwela');
const hanging = await hold((method) => method === 'PATCH');
await menu('Hide this recording');
await page.getByRole('button', { name: 'Hide recording' }).click();
await hanging.isMade;
const saidUnsure = await waitFor(
  async () => (await body()).includes('the recording may still have been hidden'),
  18_000,
);
await shot('hide-3-no-answer');
await page.keyboard.press('Escape');
check(
  'a Hide never answered is given up on, saying it may have happened, and can be left',
  saidUnsure && (await question.count()) === 0,
);
hanging.release();

// Made, and its answer lost: the list read again closes the recording and the question with it.
const toast = page.getByTestId('toast');
const dismissToast = () =>
  toast
    .getByRole('button', { name: 'Dismiss' })
    .click({ timeout: 2000 })
    .catch(() => {});
const toastText = () => toast.innerText({ timeout: 2000 }).catch(() => '');
const { contribution } = db.tables;
const c5AsSent = row(C5);
for (const [item, confirm, method, words, make] of [
  [
    'Hide this recording',
    'Hide recording',
    'PATCH',
    'the recording may still have been hidden',
    () => Object.assign(c5AsSent, { hidden_at: iso(Date.now()) }),
  ],
  [
    'Delete from Para',
    'Delete recording',
    'DELETE',
    'the recording may still have been deleted',
    () => contribution.splice(contribution.indexOf(c5AsSent), 1),
  ],
]) {
  await dismissToast();
  const withoutAnswer = (route) => {
    if (route.request().method() !== method) return route.fallback();
    make();
  };
  await page.route(/\/rest\/v1\/contribution\?/, withoutAnswer);
  await menu(item);
  await page.getByRole('button', { name: confirm }).click();
  const isClosed = await waitFor(async () => (await heading.count()) === 1, 18_000);
  await page.waitForTimeout(500);
  check(
    `${item} made without an answer closes the recording, and what is not known is still said`,
    isClosed && (await question.count()) === 0 && (await toastText()).includes(words),
  );
  await shot(`no-answer-${method.toLowerCase()}`);
  await page.unroute(/\/rest\/v1\/contribution\?/, withoutAnswer);
  c5AsSent.hidden_at = null;
  if (!contribution.includes(c5AsSent)) contribution.push(c5AsSent);
  await readUntil(
    async () => (await list.getByRole('button', { name: /^Palengke/ }).count()) === 1,
  );
  await open('Palengke to Eskwela');
}
await dismissToast();

// With no signal, as the browser itself says: refused, never kept waiting for it. The client asks
// a read again for 7 seconds first, and a change only once.
const noSignal = (route) => route.abort('internetdisconnected');
await page.route(/\/rest\/v1\//, noSignal);
await page.context().setOffline(true);
const refusals = {
  'Use this line': [() => useButtons.first().click(), 'The recording could not be checked'],
  Unblock: [() => menu(/^Unblock phone/), 'The phone was not unblocked'],
  Hide: [
    async () => {
      await menu('Hide this recording');
      await page.getByRole('button', { name: 'Hide recording' }).click();
    },
    'The recording was not hidden',
  ],
  Delete: [
    async () => {
      await menu('Delete from Para');
      await page.getByRole('button', { name: 'Delete recording' }).click();
    },
    'The recording was not deleted',
  ],
};
for (const [name, [press, words]] of Object.entries(refusals)) {
  await press();
  check(
    `with no signal, ${name} ends, saying it could not be done`,
    await waitFor(async () => (await body()).includes(words), 10_000),
  );
  await page.keyboard.press('Escape');
}
await dismissToast();
await page.context().setOffline(false);
await page.unroute(/\/rest\/v1\//, noSignal);
await readAgain();
await waitFor(async () => !(await isStale()));

// A recording sent meanwhile goes first in the list, so every other row is one further down.
await page.evaluate(() => {
  window.__map.jumpTo({ center: [121.2, 14.9], zoom: 11 });
});
const cameraNow = () =>
  page.evaluate(() => [...window.__map.getCenter().toArray(), window.__map.getZoom()].join());
const cameraMoved = await cameraNow();
const C6 = 'c0000000-0000-4000-8000-000000000006';
contribution.push(upload(C6, PHONE_B, { received_at: iso(Date.now()) }));
const isC6Drawn = await readUntil(async () => (await uploadsOnMap()).includes(C6));
await page.waitForTimeout(300);
check(
  'a new recording read while one is opened leaves the map where the editor moved it',
  isC6Drawn && (await cameraNow()) === cameraMoved,
  `${cameraMoved} → ${await cameraNow()}`,
);
contribution.splice(contribution.indexOf(row(C6)), 1);
await readUntil(async () => !(await uploadsOnMap()).includes(C6));

// Another recording opened straight from the map, before the first has its answer.
const answering = await holdUploadCheck();
await useButtons.first().click();
await answering.isMade;
await page.evaluate(() => {
  window.__map.jumpTo({ center: [121.07, 14.706], zoom: 13 });
});
// Pressed once its line is drawn there: a slow page draws it well after the map has moved.
check(
  'another recording’s line is drawn where it is pressed',
  await waitFor(() =>
    page.evaluate(
      (at) =>
        window.__map.queryRenderedFeatures(window.__map.project(at), {
          layers: ['studio-contributions-line'],
        }).length > 0,
      C4_TRAIL[1],
    ),
  ),
);
const onC4 = await page.evaluate((at) => {
  const { left, top } = window.__map.getContainer().getBoundingClientRect();
  const { x, y } = window.__map.project(at);
  return [x + left, y + top];
}, C4_TRAIL[1]);
await page.mouse.click(...onC4);
await page.getByRole('heading', { name: 'Bahay to Opisina' }).waitFor({ timeout: 5000 });
answering.release();
await page.waitForTimeout(1200);
check(
  'Use this line begins nothing over another recording opened since from the map',
  (await page.getByTestId('draw-toolbar').count()) === 0 &&
    (await page.getByRole('heading', { name: 'Bahay to Opisina' }).count()) === 1,
);
if (await page.getByTestId('draw-toolbar').count()) {
  await discardDrawing(page);
  await page.getByText('Contributors', { exact: true }).click();
}
await back().catch(() => {});
await open('Fairview to Cubao');

// A delete under way.
await menu('Delete from Para');
const dialog = page.getByRole('dialog');
const deleting = await hold((method) => method === 'DELETE');
const deletes = () => writes().filter((r) => r.method === 'DELETE').length;
const deletedBefore = deletes();
await page.getByRole('button', { name: 'Delete recording' }).dblclick();
await deleting.isMade;
await page.keyboard.press('Escape');
await page.keyboard.press('Escape');
await page
  .getByRole('button', { name: 'Keep it' })
  .click({ timeout: 1500, force: true })
  .catch(() => {});
await page.waitForTimeout(300);
check(
  'a delete under way is not left: Keep it and Escape, twice, do nothing',
  (await dialog.count()) === 1 &&
    (await page.getByRole('button', { name: 'Keep it' }).isDisabled()) &&
    (await page.getByRole('button', { name: 'Deleting…' }).isDisabled()),
);
await shot('delete-running');
mendList = failListReads();
deleting.release();
check(
  '  its end is said, a double press deletes once, and it leaves the list and the map, the list unread',
  (await waitFor(async () => (await body()).includes('Recording deleted from Para.'))) &&
    deletes() === deletedBefore + 1 &&
    (await dialog.count()) === 0 &&
    (await list.getByRole('button', { name: /^Fairview to Cubao/ }).count()) === 0 &&
    (await waitFor(async () => !(await uploadsOnMap()).includes(C2))),
);
mendList();

// Fitted in the part of the map the panel leaves clear.
/** The opened line's box on the page, and the panel's, in pixels. */
const fitted = async () => ({
  line: await page.evaluate((line) => {
    const { left, top } = window.__map.getContainer().getBoundingClientRect();
    const at = line.map((point) => window.__map.project(point));
    const xs = at.map(({ x }) => x + left);
    const ys = at.map(({ y }) => y + top);
    return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)].map(Math.round);
  }, C5_TRAIL),
  panel: await page.getByRole('complementary', { name: 'Contributors' }).boundingBox(),
  strip: await page.getByRole('region', { name: 'From start to end' }).boundingBox(),
});
for (const [name, width, height] of [
  ['a computer', 1280, 800],
  ['a tablet', 800, 900],
  ['a phone', 390, 844],
]) {
  await page.setViewportSize({ width, height });
  await page.waitForTimeout(500);
  if ((await heading.count()) === 0) await back();
  await page.evaluate(() => {
    window.__map.jumpTo({ center: [120.9, 14.5], zoom: 9 });
  });
  await open('Palengke to Eskwela');
  await page.waitForTimeout(500);
  const { line, panel, strip } = await fitted();
  const [west, north, east, south] = line;
  const isClear = width < 640 ? south < panel.y : west > panel.x + panel.width && south < strip.y;
  // As tall as it can be there: over the phone's panel, over the strip on the others.
  const room = (width < 640 ? panel.y : strip.y) - 2 * 64;
  check(
    `opening one on ${name} fits its line in the map the panel leaves clear`,
    isClear && north > 0 && east < width && south < height && south - north > 0.8 * room,
    JSON.stringify({ line, panel }),
  );
  await shot(`fit-${width}`);
}

// ------------------------------- a phone's sheet pulled down to its small bar
{
  await back();
  await open('SM Fairview to Cubao');
  await page.waitForTimeout(600);
  const panel = page.getByRole('complementary', { name: 'Contributors' });
  const smallBar = page.locator('[data-sheet-small]').filter({ visible: true });
  const top = async () => Math.round((await panel.boundingBox()).y);
  const pullDown = async () => {
    const y = (await top()) + 10;
    await page.mouse.move(195, y);
    await page.mouse.down();
    await page.mouse.move(195, 840, { steps: 8 });
    await page.mouse.up();
    await page.waitForTimeout(400);
  };
  const useLine = page.getByRole('button', { name: /^Use /, includeHidden: true }).first();
  const isPutAway = (locator) => locator.evaluate((e) => e.closest('[inert]') !== null);
  const stood = await top();
  await pullDown();
  check(
    'a recording pulled down on a phone is not closed: its bar says it, and Use line is put away',
    (await top()) === 844 - 76 &&
      /SM Fairview to Cubao\s+\S.* · [\d.]+ km · /.test(await smallBar.innerText()) &&
      (await isPutAway(useLine)),
    `${await top()}, ${JSON.stringify(await smallBar.innerText())}`,
  );
  await shot('phone-small');
  const flag = await page.evaluate(async () => {
    const { features } = await window.__src('studio-contribution-pins');
    // Its last one: the first stands at its start, under the start's own pin.
    const { coordinates } = features.findLast((f) => f.properties.kind === 'flag').geometry;
    const { left, top } = window.__map.getContainer().getBoundingClientRect();
    const { x, y } = window.__map.project(coordinates);
    return [left + x, top + y];
  });
  const place = page.getByRole('button', { name: 'Draw a hintuan here' }).filter({ visible: true });
  for (const [title, isAgain] of [
    ['  a stop flagged on it, pressed on the map, opens the sheet on that stop', false],
    ['  and the same one pressed again opens it again', true],
  ]) {
    if (isAgain) await pullDown();
    const wasSmall = (await smallBar.count()) === 1;
    await page.mouse.click(...flag);
    await page.waitForTimeout(500);
    check(title, wasSmall && (await smallBar.count()) === 0 && (await place.count()) === 1);
  }
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  check('  Escape goes back to the recording, as tall as it was', (await top()) === stood);
  await back();
  await page.getByRole('button', { name: /^Used \d/ }).click();
  await pullDown();
  const said = await smallBar.innerText();
  await smallBar.getByRole('button', { name: 'Open Recordings' }).click();
  await page.waitForTimeout(400);
  check(
    '  the list keeps its tab under its bar, which counts it, and its arrow opens it',
    /^Recordings\s+\d+ used$/.test(said) &&
      (await smallBar.count()) === 0 &&
      (await page.getByRole('button', { name: /^Used \d/ }).getAttribute('aria-pressed')) ===
        'true',
    JSON.stringify(said),
  );
  await open('Bahay to Opisina');
}

// ------------------------------- the draft, its use, its publish: a step that fails stops the next
await page.setViewportSize({ width: 1280, height: 800 });
await page.waitForTimeout(500);
db.tables.draft.length = db.tables.contribution_use.length = 0;
await back();
await open('Bahay to Opisina');
await page.getByRole('button', { name: /^Use this line/ }).click();
await page.getByTestId('draw-toolbar').waitFor({ timeout: 10000 });
await openDetails(page);
await pickEnd(page, 'save-head', 'Fairview Terminal');
await pickEnd(page, 'save-tail', 'Cubao Terminal');
const form = page.getByTestId('sidebar');
/** Presses Publish with the database refusing `step` once; whether the form then says `words`. */
const publishRefused = async (step, words) => {
  db.fault = (_method, table) => table === step;
  await form.getByRole('button', { name: 'Publish', exact: true }).click();
  return waitFor(async () => db.fault === null && words.test(await form.innerText()));
};
const publishedLines = () => db.tables.route_variant.filter((v) => v.shape).length;
const publishedBefore = publishedLines();
/** The recording recorded once, against the line `lines` hold. */
const isRecordedOnce = (lines) =>
  db.tables.contribution_use.length === 1 &&
  db.tables.contribution_use[0].contribution_id === C4 &&
  db.tables.contribution_use[0].subject_id === lines?.find((v) => v.shape)?.id;
check(
  'a publish whose draft is refused leaves the recording unused',
  (await publishRefused('claim_draft', /refused on purpose/)) &&
    db.tables.draft.length === 0 &&
    db.tables.contribution_use.length === 0,
);
check(
  '  one whose recording could not be recorded stops there, a draft, and says so',
  (await publishRefused(
    'contribution_use',
    /Saved as a draft, not published\. Para could not record which recording it came from/,
  )) &&
    db.tables.draft.length === 1 &&
    db.tables.contribution_use.length === 0 &&
    publishedLines() === publishedBefore,
);
await shot('use-not-recorded');
check(
  '  one refused at the last step has its recording recorded, against the line its draft holds',
  (await publishRefused(
    'publish_draft',
    /could not say whether it was published\. Check the map/,
  )) &&
    db.tables.draft.length === 1 &&
    isRecordedOnce(db.tables.draft[0].payload.directions),
  JSON.stringify(db.tables.contribution_use),
);
await form.getByRole('button', { name: 'Publish', exact: true }).click();
check(
  '  and pressed again it is published, the recording recorded once, against the published line',
  (await waitFor(() => publishedLines() === publishedBefore + 1)) &&
    db.tables.draft.length === 0 &&
    isRecordedOnce(db.tables.route_variant),
  JSON.stringify(db.tables.contribution_use),
);

check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
await b.close();
tally();

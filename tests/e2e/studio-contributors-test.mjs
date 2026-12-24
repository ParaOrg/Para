// The Contributors map's actions, signed in as an editor, against a stand-in
// for the database: Use this line, Draw a hintuan here, Hide and Show again,
// Block and Unblock, and the opened upload's marks. The reader and the writer are the stand-in's
// (lib/fake-studio-db.mjs); no router, no tiles, no account, nothing reaches
// the live project.
//
//   VITE_CONTRIBUTIONS=1 npm run dev     (in another terminal)
//   node tests/e2e/studio-contributors-test.mjs     against http://localhost:5173
//
// What it checks: an upload's phone says how many uploads it has sent; Block
// and Unblock call the two functions with the note and show the state; Hide
// keeps its note; Use this line begins a direction in the Playground from the
// upload's line, shows the two names as hints, and a save records
// `contribution_use` (direction) against the direction it wrote; Draw a
// hintuan here begins a box, and a save records one `contribution_use`
// (hintuan) for each upload with a hinto inside the box, none for one outside;
// an upload of two rides offers each on its own, its row highlighting it on
// the map and its Use this line copying its own line;
// a drawing in progress is never replaced;
// an upload whose contributor withdrew their consent begins no drawing, holds back the save of one
// begun before, over a reload too, and is listed as withdrawn with no line, trail or hintos.
import { chromium } from 'playwright';

import { discardDrawing } from './lib/discard-drawing.mjs';
import { BASE, bareStyle, harness, waitFor } from './lib/harness.mjs';
import { fakeStudioDb } from './lib/fake-studio-db.mjs';
import { signInAsEditor } from './lib/studio-session.mjs';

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
      events: [
        { kind: 'mark', at: iso(RIDE_START + 30_000) },
        { kind: 'switch', at: iso(RIDE_START + 90_000), to: 'return' },
        { kind: 'mark', at: iso(RIDE_START + 150_000) },
      ],
    }),
    upload(C2, PHONE_B, {
      start_name: 'Fairview',
      end_name: 'Cubao',
      received_at: iso(Date.now() - 2 * HOUR),
    }),
    upload(C3, PHONE_A, { description: 'Far away', received_at: iso(Date.now() - 3 * HOUR) }),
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
const list = page.getByRole('list', { name: 'Uploads' });
await list.waitFor({ timeout: 30000 });
const body = async () => (await page.locator('body').innerText()).replace(/\s+/g, ' ');
const open = async (name) => {
  await page
    .getByRole('button', { name: new RegExp(name) })
    .first()
    .click();
  await page.getByText(/On the map: the whole trail/).waitFor({ timeout: 15000 });
};
const shot = (name) =>
  process.env.PARA_SHOTS
    ? page.screenshot({ path: `${process.env.PARA_SHOTS}/${name}.png` })
    : null;
// am_i_editor is asked by POST as the page opens, and writes nothing.
const writes = () =>
  db.log.filter((r) => r.method !== 'GET' && r.method !== 'HEAD' && r.table !== 'am_i_editor');

// -------------------------------------------------------- Block, Unblock
await open('SM Fairview to Cubao');
check(
  'an upload says how many uploads its phone has sent',
  await waitFor(async () => (await body()).includes('Phone aaaaaa has sent 2 uploads.')),
  (await body()).match(/Phone aaaaaa[^.]*\./)?.[0],
);
check(
  "  and shows the contributor's name, never their number",
  (await body()).includes('Maria Santos') &&
    !(await body()).includes('09171234567') &&
    !(await body()).includes('639171234567') &&
    db.log.every((r) => r.table !== 'contributor' || !/phone|email/.test(r.query)),
);
check(
  '  and lists its hintos as text, each with Draw a hintuan here',
  (await body()).includes('Hinto 1: 4 min') &&
    (await page.getByRole('button', { name: 'Draw a hintuan here' }).count()) === 1,
);
check(
  '  and lists its two marks as text, the way switch left out',
  (await body()).includes('2 marks. Marked at'),
  (await body()).match(/.{20}Marked at.{40}/)?.[0],
);
const pinCount = () =>
  page.evaluate(async () => {
    const data = await window.__src('studio-contribution-opened');
    return data?.features.filter((f) => f.properties.kind === 'mark').length ?? 0;
  });
check('  and draws two pins on its ride', await waitFor(async () => (await pinCount()) === 2));
await shot('marks-pins');
await page.getByRole('button', { name: 'Block phone' }).click();
check(
  'Block asks why, the note focused and optional',
  await page.getByLabel('Why block it? (optional)').evaluate((el) => el === document.activeElement),
);
await page.getByLabel('Why block it? (optional)').fill('Sends rides that are walks');
await page.getByRole('button', { name: 'Block phone' }).scrollIntoViewIfNeeded();
await shot('block-1-asking');
await page.getByRole('button', { name: 'Block phone' }).click();
await page.getByRole('button', { name: 'Unblock phone' }).waitFor({ timeout: 8000 });
await shot('block-2-blocked');
const blockCall = writes().find((r) => r.table === 'block_contributor');
check(
  '  Block calls block_contributor with the whole phone and the note',
  blockCall?.body.target === PHONE_A && blockCall.body.note === 'Sends rides that are walks',
  JSON.stringify(blockCall?.body),
);
check(
  '  and the phone shows Blocked, with the note',
  /Blocked .*: Sends rides that are walks\. Its next uploads are refused\./.test(await body()),
);
await page.getByRole('button', { name: 'Unblock phone' }).click();
await page.getByRole('button', { name: 'Block phone', exact: true }).waitFor({ timeout: 8000 });
check(
  'Unblock calls unblock_contributor, and the phone is as before',
  writes().some((r) => r.table === 'unblock_contributor' && r.body.target === PHONE_A) &&
    !/Blocked /.test(await body()),
  (await body()).match(/.{30}Blocked .{30}/)?.[0],
);

// ------------------------------------------------------------ Hide, Show
await page.getByRole('button', { name: 'Hide', exact: true }).click();
await page.getByLabel('Why hide it? (optional)').fill('Test ride');
await shot('hide-1-asking');
await page.getByRole('button', { name: 'Hide upload' }).click();
await page.getByText('Upload hidden. Show hidden lists it again.').waitFor({ timeout: 8000 });
const hidePatch = writes().find((r) => r.method === 'PATCH' && r.table === 'contribution');
check(
  'Hide records its note, and the upload leaves the list',
  hidePatch?.body.hidden_note === 'Test ride' &&
    (await page.getByRole('button', { name: /SM Fairview to Cubao/ }).count()) === 0,
);
await page.getByLabel('Show hidden').check();
await page.getByRole('button', { name: /Hidden · SM Fairview to Cubao/ }).click();
await shot('hide-2-hidden');
await page.getByRole('button', { name: 'Show again' }).click();
await page.getByText('Upload shown again.').waitFor({ timeout: 8000 });
check('Show again clears it', db.tables.contribution.find((c) => c.id === C1).hidden_at === null);
await page.getByLabel('Show hidden').uncheck();
await page.getByRole('button', { name: 'Close' }).click();

// --------------------------------------------------------- Use this line
await open('SM Fairview to Cubao');
await shot('1-contributors-opened');
const before = writes().length;
await page.getByRole('button', { name: 'Use this line' }).click();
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
const hint = page.getByRole('region', { name: 'From an upload' });
check(
  "  the contributor's start and end names show as hints",
  /Start: SM Fairview/.test(await hint.innerText()) && /End: Cubao/.test(await hint.innerText()),
  (await hint.innerText()).replace(/\s+/g, ' '),
);
check('  nothing is written yet', writes().length === before);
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
// On a computer the route's form already stands beside the map; narrower, Done opens it.
if (!(await page.getByTestId('sidebar').isVisible()))
  await page.getByRole('button', { name: /Done/ }).click();
await page.getByTestId('save-head').waitFor({ timeout: 10000 });
await page.getByTestId('save-head').selectOption({ label: 'Fairview Terminal' });
await page.getByTestId('save-tail').selectOption({ label: 'Cubao Terminal' });
await shot('3-save-panel');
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
await waitFor(
  async () => (await page.getByRole('region', { name: 'From an upload' }).count()) === 0,
);
check(
  '  and the hint goes with the drawing',
  (await page.getByRole('region', { name: 'From an upload' }).count()) === 0,
);

// ------------------------------------------------- Draw a hintuan here
await page.getByText('Contributors', { exact: true }).click();
await list.waitFor();
await open('SM Fairview to Cubao');
await page.getByRole('button', { name: 'Draw a hintuan here' }).click();
await page.getByTestId('draw-toolbar').waitFor({ timeout: 10000 });
const box = await draft();
check(
  'Draw a hintuan here opens the Playground with a box begun round the hinto',
  box?.area?.kind === 'hintuan' && !box.area.hotspotId && box.controlPoints.length === 4,
  JSON.stringify(box?.area),
);
check(
  '  and the hint says what it is for',
  /Shape the box/.test(await page.getByRole('region', { name: 'From an upload' }).innerText()),
);
await shot('4-draw-a-hintuan');
// On a computer the hotspot's sidebar already stands beside the map; narrower, Done opens it.
if (!(await page.getByTestId('sidebar').isVisible()))
  await page.getByRole('button', { name: /Done/ }).click();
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
    return (data?.features ?? [])
      .filter((f) => f.properties.kind === 'trail')
      .map((f) => f.properties.mode);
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
await page.getByRole('button', { name: 'Close' }).click();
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
    hasFoot: m.hasImage('studio-walk-foot'),
  };
});
check(
  '  the walking dashed, with a foot repeated along it',
  Array.isArray(walkLook.dashes) &&
    walkLook.placement === 'line' &&
    walkLook.icon === 'studio-walk-foot' &&
    walkLook.hasFoot,
  JSON.stringify(walkLook),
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
      hasFoot: m.hasImage('studio-walk-foot'),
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
check(
  '  with no error of an image or layer added twice',
  ![...errors, ...warnings].some((e) => /already exists/.test(e)),
  [...errors, ...warnings].filter((e) => /already exists/.test(e)).join(' | '),
);
check(
  '  and says its parts in text',
  /In 1 ride and 2 walks: [\d.]+ km riding, [\d.]+ km walking, the walking dashed\./.test(
    await body(),
  ),
  (await body()).match(/In \d.{60}/)?.[0],
);
check(
  '  its walking hinto offers no hintuan, its riding one does',
  (await body()).includes('While walking: not a hintuan.') &&
    (await page.getByRole('button', { name: 'Draw a hintuan here' }).count()) === 1,
);
check(
  '  and Use this line says the walking is left out',
  (await body()).includes('Walking is left out: Use this line takes the ride only.'),
);
await page.getByRole('button', { name: 'Use this line' }).click();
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
await waitFor(
  async () => (await page.getByRole('region', { name: 'From an upload' }).count()) === 0,
);

// ------------------------------------------------ two rides, each on its own
await page.getByText('Contributors', { exact: true }).click();
await list.waitFor();
await open('Palengke to Eskwela');
const useButtons = page.getByRole('button', { name: /^Use this line: Ride \d$/ });
await waitFor(async () => (await useButtons.count()) === 2);
check(
  'an upload of two rides offers each on its own: two Use this line, named Ride 1 and Ride 2',
  (await useButtons.count()) === 2 &&
    (await body()).includes('Walking is left out: each ride can be used on its own.') &&
    /Ride 1 · [\d.]+ km/.test(await body()) &&
    /Ride 2 · [\d.]+ km/.test(await body()),
  (await body()).match(/Walking is left out.{0,120}/)?.[0],
);
const highlighted = () =>
  page.evaluate(() => JSON.stringify(window.__map.getFilter('studio-contribution-ride-highlight')));
await page.getByRole('list', { name: 'Rides' }).getByRole('listitem').nth(1).hover();
const pointedAt = await highlighted();
check(
  "  pointing at a ride's row highlights that ride on the map (trail part 3, the second ride)",
  /"piece"\],3\]/.test(pointedAt),
  pointedAt,
);
// Focused, then closed without the focus moving (a script's click): the row goes
// with no blur, so only closing can clear what it highlighted.
await page.getByRole('button', { name: 'Use this line: Ride 2', exact: true }).focus();
await page.evaluate(() =>
  [...document.querySelectorAll('button')].find((b) => b.textContent === 'Close')?.click(),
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
  await waitFor(
    async () => (await page.getByRole('region', { name: 'From an upload' }).count()) === 0,
  );
  return points;
};
const startsAt = (points, n) => Math.abs((points[0]?.[1] ?? 0) - C5_TRAIL[n][1]) < 1e-6;
const endsAt = (points, n) => Math.abs((points.at(-1)?.[1] ?? 0) - C5_TRAIL[n][1]) < 1e-6;
check(
  '  each button says its ride to a screen reader',
  (await page.getByRole('button', { name: 'Use this line: Ride 1', exact: true }).count()) === 1 &&
    (await page.getByRole('button', { name: 'Use this line: Ride 2', exact: true }).count()) === 1,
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
await page.getByRole('button', { name: 'Use this line' }).click();
await page.getByTestId('draw-toolbar').waitFor({ timeout: 10000 });
const first = await draft();
await page.getByText('Contributors', { exact: true }).click();
await open('Fairview to Cubao');
await page.getByRole('button', { name: 'Use this line' }).click();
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
await page.getByRole('button', { name: 'Draw a hintuan here' }).click();
await page.getByTestId('draw-toolbar').waitFor({ timeout: 10000 });
/** Names the hintuan drawn and saves it: whether the page says its upload is no longer available. */
const isSaveRefused = async () => {
  if (!(await page.getByTestId('sidebar').isVisible()))
    await page.getByRole('button', { name: /Done/ }).click();
  await page.getByPlaceholder('SM Fairview Ilalim').fill('Withdrawn Hintuan');
  await page.getByRole('button', { name: 'Save as draft', exact: true }).click();
  return waitFor(async () =>
    (await body()).includes('The upload this drawing began from is no longer available'),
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
  isHintShown: await hint.isVisible(),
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
await page.getByRole('button', { name: 'Use this line' }).click();
check(
  'Use this line on an upload withdrawn since it was opened begins nothing, and says why',
  (await waitFor(async () => (await body()).includes('This upload is no longer available'))) &&
    (await page.getByRole('radio', { name: /Contributors/ }).isChecked()),
);
check(
  '  and the upload says when, offers nothing to draw from, and can still be deleted',
  await waitFor(
    async () =>
      (await body()).includes('Consent withdrawn') &&
      (await page.getByRole('button', { name: /^(Use this|Draw a hintuan)/ }).count()) === 0 &&
      (await page.getByRole('button', { name: 'Delete upload' }).count()) === 1,
  ),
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
await page.getByRole('button', { name: 'Close' }).click();
await list.waitFor();
check(
  '  and the list says which are withdrawn',
  (await page.getByRole('button', { name: /^Withdrawn · / }).count()) === 2,
);

check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
await b.close();
tally();

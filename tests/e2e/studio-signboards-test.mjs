// The signboard library: the switches on a route's card, and the library
// opened from it. /studio/?e2e=1, signed in as an editor, against a stand-in
// for the database (lib/fake-studio-db.mjs) and the signboards bucket, with a
// route, hotspots and pictures of its own; no router, no tiles, no account,
// nothing reaches the live project.
//
//   npm run dev                            (in another terminal)
//   node tests/e2e/studio-signboards-test.mjs
//
// What it checks. On the card: the boards on, in the order commuters see them,
// then those of the places the way passes; a file the library does not know is
// listed and can be switched off; pointing at a board, by mouse or by focus,
// shows it over its hotspot; a switch, two quick ones and a new order are
// stored in the route's draft on top of what it holds, never in the approved
// row; a refused one goes back and says so; before the library or the draft is
// read, and when either can't be, nothing is there to switch. In the library:
// its boards by city, search, a switch for each, one switched on for a way that
// passes none of its places, a hotspot picked on the map, a new board added from the card and
// switched on, the same picture offered instead of kept twice, and one taken
// out, which changes no route. A database without the library keeps the card
// as it was. Between the two: a board added but not switched on is said on the
// card, the focus and the map's taps go back to it, and Back steps through the
// library, but not while another map covers it, when its boards leave the map
// too. With another editor at work:
// their change to a signboard is kept, and their draft of the route switches
// nothing, on the card or in the library, and is not shown as the route's. With Edit route: Approve there
// publishes the boards switched. With no route open: the library from the map's
// corner and from New, and a signboard on every hintuan of an area. A read that fails later keeps what was typed.
import { createHash } from 'node:crypto';

import { chromium } from 'playwright';

import { BASE, bareStyle, comeBackTo, harness, waitFor, waitForSource } from './lib/harness.mjs';
import { saveSignboard } from './lib/fake-signboards.mjs';
import { fakeStudioDb } from './lib/fake-studio-db.mjs';
import { signInAsEditor } from './lib/studio-session.mjs';

const { check, tally } = harness();

const NOW = '2026-10-22T00:00:00+00:00';
const ROUTE_ID = 'cccccccc-0000-4000-8000-00000000000c';
const OUT_ID = 'dddddddd-0000-4000-8000-00000000000d';
const BACK_ID = 'dddddddd-0000-4000-8000-00000000000e';
const TALA = '11111111-0000-4000-8000-000000000001';
const FAIRVIEW = '11111111-0000-4000-8000-000000000002';
const BAYAN = '11111111-0000-4000-8000-000000000003';
const QUIAPO = '11111111-0000-4000-8000-000000000004';
const LINE = [
  [121.05, 14.7],
  [121.0505, 14.7035],
  [121.049, 14.707],
  [121.05, 14.71],
];
const MIDDLE = [(LINE[1][0] + LINE[2][0]) / 2, (LINE[1][1] + LINE[2][1]) / 2];
const AWAY = [121.056, 14.705];
const APPROVED_TABLES = ['route', 'route_variant', 'route_stop', 'stop'];

const svg = (word, fill = '#7CFC00') =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="98" height="40" viewBox="0 0 98 40"><rect width="98" height="40" fill="#111"/><text x="49" y="26" font-size="16" fill="${fill}">${word}</text></svg>`;

const hotspot = (id, name, kind, [x, y]) => ({
  id,
  name,
  informal: name,
  aliases: [],
  note: null,
  created_at: NOW,
  kind,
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
});

const direction = (id, reversed, signboards) => {
  const line = reversed ? [...LINE].reverse() : LINE;
  const shape = { type: 'LineString', coordinates: line };
  return {
    id,
    route_id: ROUTE_ID,
    owner_id: 'owner',
    direction_name: null,
    origin_terminal: null,
    destination_terminal: null,
    shape,
    overview: shape,
    control_points: [line[0], line.at(-1)],
    segments: [{ snap: 'snapped', coordinates: line, streets: [] }],
    reversed,
    confidence: 'drawn',
    borrowed_from: null,
    borrowed_part: null,
    borrowed_m: null,
    signboards,
    created_at: NOW,
    updated_at: NOW,
  };
};

/** The bucket: every file by its name. */
const BUCKET = {
  'fairview.svg': svg('FAIRVIEW'),
  'fairview-old.svg': svg('FAIRVIEW'),
  'tala.svg': svg('TALA'),
  'bayan.svg': svg('BAYAN'),
  'quiapo.svg': svg('QUIAPO'),
  'centris.svg': svg('CENTRIS'),
  'unknown.svg': svg('UNKNOWN'),
};
const board = (n, name, files) => ({
  id: `b0000000-0000-4000-8000-00000000000${n}`,
  name,
  file_name: files[0],
  other_file_names: files.slice(1),
  fingerprint: String(n).repeat(64),
  made_at: NOW,
  taken_out_at: null,
});
const BOARDS = [
  board(1, 'SM Fairview', ['fairview.svg', 'fairview-old.svg']),
  board(2, 'Tala Malaria', ['tala.svg']),
  board(3, 'Bayan Simbahan', ['bayan.svg']),
  board(4, 'Quiapo España', ['quiapo.svg']),
  board(5, 'Centris', ['centris.svg']),
];

/** The map: a route both ways, its way out listing one board by its older file and one unknown. */
const map = {
  stop: [
    hotspot(TALA, 'Tala', 'terminal', LINE[0]),
    hotspot(FAIRVIEW, 'Fairview', 'terminal', LINE.at(-1)),
    hotspot(BAYAN, 'Bayan', 'hintuan', LINE[1]),
    hotspot(QUIAPO, 'Quiapo', 'hintuan', AWAY),
  ],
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
      head_stop_id: TALA,
      tail_stop_id: FAIRVIEW,
      via: null,
      is_loop: false,
      status: 'approved',
      revision: 1,
      created_at: NOW,
      updated_at: NOW,
    },
  ],
  route_variant: [
    direction(OUT_ID, false, ['fairview-old.svg', 'unknown.svg']),
    direction(BACK_ID, true, []),
  ],
  route_stop: [OUT_ID, BACK_ID].flatMap((id) =>
    [TALA, BAYAN, FAIRVIEW].map((stop_id, stop_sequence) => ({
      route_variant_id: id,
      stop_id,
      stop_sequence,
    })),
  ),
};
const library = {
  signboard: BOARDS,
  signboard_stop: [
    { signboard_id: BOARDS[0].id, stop_id: FAIRVIEW },
    { signboard_id: BOARDS[1].id, stop_id: TALA },
    { signboard_id: BOARDS[2].id, stop_id: BAYAN },
    { signboard_id: BOARDS[3].id, stop_id: QUIAPO },
  ],
};

/** A draft's route, between the two terminals, with a line both ways that lists one board. */
const draftPayload = (outId, backId, out) => ({
  version: 1,
  route: {
    signboard: null,
    mode: 'jeepney',
    fare_note: null,
    via: null,
    head_stop_id: TALA,
    tail_stop_id: FAIRVIEW,
    is_loop: false,
  },
  directions: [outId, backId].map((id, i) => {
    const line = i === 1 ? [...out].reverse() : out;
    const shape = { type: 'LineString', coordinates: line };
    return {
      id,
      reversed: i === 1,
      control_points: line,
      segments: [{ snap: 'freehand', coordinates: line, streets: [] }],
      shape,
      overview: shape,
      signboards: ['bayan.svg'],
      links: [],
    };
  }),
});
const draftRow = (over) => ({
  id: 'eeeeeeee-0000-4000-8000-00000000000e',
  kind: 'route',
  subject_id: ROUTE_ID,
  is_new: false,
  base_revision: 1,
  revision: 1,
  status: 'draft',
  payload: draftPayload(OUT_ID, BACK_ID, LINE),
  note: null,
  editor_id: null,
  created_at: NOW,
  updated_at: NOW,
  submitted_at: null,
  ...over,
});
const ANOTHER_EDITOR = '22222222-2222-4222-8222-222222222222';

/** A route that is a draft only, both ways drawn, off to the east of the approved one. */
const DRAFTED_LINE = [
  [121.064, 14.7],
  [121.064, 14.71],
];
const draftedRoute = draftRow({
  subject_id: 'cccccccc-0000-4000-8000-0000000000dd',
  is_new: true,
  base_revision: null,
  payload: draftPayload(
    'dddddddd-0000-4000-8000-0000000000d1',
    'dddddddd-0000-4000-8000-0000000000d2',
    DRAFTED_LINE,
  ),
});

const browser = await chromium.launch();
const errors = [];

/** An editor's page on `seed`, its map and routes loaded, and the bucket it uploads to. */
async function studio(seed, viewport = { width: 1280, height: 800 }) {
  const page = await browser.newPage({ viewport, reducedMotion: 'reduce' });
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (msg) => {
    if (msg.type() === 'error' && !/Failed to load resource/.test(msg.text()))
      errors.push(msg.text().slice(0, 160));
  });
  await bareStyle(page);
  await signInAsEditor(page);
  const db = await fakeStudioDb(page, structuredClone(seed));
  const bucket = new Map(Object.entries(BUCKET));
  const uploads = [];
  await page.route(/\/storage\/v1\/object\//, (r) => {
    const req = r.request();
    const name = decodeURIComponent(new URL(req.url()).pathname.split('/').pop());
    if (req.method() === 'GET')
      return bucket.has(name)
        ? r.fulfill({ status: 200, contentType: 'image/svg+xml', body: bucket.get(name) })
        : r.fulfill({ status: 400, body: '{"error":"not_found"}' });
    uploads.push(`${req.method()} ${name}`);
    const sent = req.postDataBuffer()?.toString('utf8') ?? '';
    bucket.set(name, sent.match(/<svg[\s\S]*<\/svg>/)?.[0] ?? '');
    return r.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: { 'access-control-allow-origin': '*' },
      body: JSON.stringify({ Key: `signboards/${name}`, Id: name }),
    });
  });
  await page.goto(`${BASE}/studio/?e2e=1`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__map && window.__map.loaded(), null, { timeout: 30000 });
  if ((await waitForSource(page, 'saved-routes', 30000)).length === 0)
    throw new Error('the routes did not load in 30 s');
  return { page, db, bucket, uploads };
}

/** Refuses the reads `url` matches; not a failure, after which the client asks again for seconds. */
const refuse = (page, url) =>
  page.route(url, (r) =>
    r.fulfill({
      status: 400,
      contentType: 'application/json',
      headers: { 'access-control-allow-origin': '*' },
      body: JSON.stringify({ code: 'XX000', message: 'no', details: null, hint: null }),
    }),
  );

/** Taps the map at a [lng, lat], once it is drawn there. */
async function tapAt(page, ll) {
  const box = await page.locator('canvas.maplibregl-canvas').boundingBox();
  const [x, y] = await page.evaluate((c) => {
    const p = window.__map.project(c);
    return [p.x, p.y];
  }, ll);
  await page.mouse.click(box.x + x, box.y + y);
}

/** Opens a route's card by tapping its line at `ll`. */
async function tapRoute(page, ll = MIDDLE) {
  await page.evaluate((c) => {
    window.__map.jumpTo({ center: c, zoom: 15 });
  }, ll);
  await page.waitForFunction(
    (c) => window.__map.queryRenderedFeatures(window.__map.project(c)).length > 0,
    ll,
    { timeout: 15000 },
  );
  await tapAt(page, ll);
}

/** The route's detail on a computer, on its way out, whichever the tap took. */
async function openRoute(page) {
  await tapRoute(page);
  await page.getByTestId('route-line-detail').waitFor({ timeout: 10000 });
  await page.getByRole('tab', { name: 'Northbound' }).click();
}

const card = (page) => page.getByTestId('route-signboards');
/** What the library shows: the window its boards are listed in, or the panel of one or a new one. */
const panel = (page) =>
  page
    .getByTestId('signboard-collection')
    .or(page.getByTestId('signboard-library').getByTestId('card'))
    .filter({ visible: true });
/** A board's card in the window, by its name: the first, for one that fits the route stands twice. */
const boardCard = (page, name) =>
  panel(page).getByTestId('collection-card').filter({ hasText: name }).first();
/** Picks a city: its radio is hidden under the label drawn for it. */
const pickCity = (page, name) => panel(page).getByRole('radio', { name }).check({ force: true });
const rowsIn = (scope) => scope.getByTestId('signboard-row');
/** The card's rows as text: "SM Fairview on", in the order they stand. */
const boardsOf = (page) =>
  rowsIn(card(page)).evaluateAll((rows) =>
    rows.map((row) => {
      const toggle = row.querySelector('[role="switch"]');
      const name = document.getElementById(toggle.getAttribute('aria-labelledby')).textContent;
      return `${name} ${toggle.getAttribute('aria-checked') === 'true' ? 'on' : 'off'}`;
    }),
  );
const toggleOf = (page, name) => card(page).getByRole('switch', { name, exact: true });
/** The list a way has in the route's draft; null with no draft. */
const drafted = (db, id = OUT_ID) =>
  db.tables.draft
    .find((d) => d.subject_id === ROUTE_ID)
    ?.payload.directions.find((v) => v.id === id)?.signboards ?? null;
const isList = (list, expected) => JSON.stringify(list) === JSON.stringify(expected);
/** What `read` gives once it is `expected`, or after 5 s whatever it then is. */
async function settled(read, expected) {
  await waitFor(async () => isList(await read(), expected), 5000);
  return read();
}
const approvedWrites = (db) =>
  db.log.filter(
    (r) => r.method !== 'GET' && r.method !== 'HEAD' && APPROVED_TABLES.includes(r.table),
  );

// ---- The card.
const { page, db, bucket, uploads } = await studio({ ...map, ...library });
await openRoute(page);
const FIRST = ['SM Fairview on', 'Old board on', 'Tala Malaria off', 'Bayan Simbahan off'];
let rows = await settled(() => boardsOf(page), FIRST);
check(
  'the boards on come first, one of them unknown to the library, then those of the places passed',
  isList(rows, FIRST),
  rows.join(', '),
);
check(
  'the card says whom they are shown to',
  await card(page).getByText('Shown to commuters going northbound').isVisible(),
);

await rowsIn(card(page)).first().hover();
await page.getByTestId('signboard-mark').waitFor({ timeout: 5000 });
const markAt = await page.getByTestId('signboard-mark').boundingBox();
const fairviewAt = await page.evaluate((c) => {
  const p = window.__map.project(c);
  const box = window.__map.getCanvas().getBoundingClientRect();
  return [box.x + p.x, box.y + p.y];
}, LINE.at(-1));
check(
  'pointed at, a board stands over its hotspot',
  Math.abs(markAt.x + markAt.width / 2 - fairviewAt[0]) < 3 &&
    markAt.y + markAt.height < fairviewAt[1] - 10 &&
    markAt.y + markAt.height > fairviewAt[1] - 40,
);
await page.mouse.move(900, 780);
await toggleOf(page, 'Tala Malaria').focus();
check(
  'so does one with the focus',
  (await page.getByTestId('signboard-mark').count()) === 1 &&
    (await page.getByTestId('signboard-mark').locator('img').getAttribute('src')).endsWith(
      'tala.svg',
    ),
);

// Two quick presses, the first save still on its way at the second.
await toggleOf(page, 'Tala Malaria').click();
await toggleOf(page, 'Bayan Simbahan').click();
rows = await boardsOf(page);
check(
  'two quick switches both show at once',
  isList(rows, ['SM Fairview on', 'Old board on', 'Tala Malaria on', 'Bayan Simbahan on']),
  rows.join(', '),
);
const BOTH = ['fairview-old.svg', 'unknown.svg', 'tala.svg', 'bayan.svg'];
let list = await settled(() => drafted(db), BOTH);
check('and both are in the route’s draft', isList(list, BOTH), String(list));
check(
  'the focus follows the board to its new row',
  await toggleOf(page, 'Bayan Simbahan').evaluate((el) => el === document.activeElement),
);

await toggleOf(page, 'Old board').click();
const WITHOUT = ['fairview-old.svg', 'tala.svg', 'bayan.svg'];
list = await settled(() => drafted(db), WITHOUT);
check('a file the library does not know is switched off', isList(list, WITHOUT), String(list));

// The order, by the keyboard: both presses in one go, so the second comes before the first is drawn.
const MOVED = ['bayan.svg', 'fairview-old.svg', 'tala.svg'];
await card(page)
  .getByRole('button', { name: 'Move Bayan Simbahan' })
  .evaluate((handle) => {
    for (let press = 0; press < 2; press += 1)
      handle.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }));
  });
list = await settled(() => drafted(db), MOVED);
check('two presses too quick to be drawn both count', isList(list, MOVED), String(list));

// Then as a person presses them, down and back up.
await card(page).getByRole('button', { name: 'Move Bayan Simbahan' }).focus();
await page.keyboard.press('ArrowDown');
await page.keyboard.press('ArrowDown');
await settled(() => drafted(db), WITHOUT);
await page.keyboard.press('ArrowUp');
await page.keyboard.press('ArrowUp');
list = await settled(() => drafted(db), MOVED);
check('the arrow keys move a board earlier, twice', isList(list, MOVED), String(list));

// And by dragging.
const handle = card(page).getByRole('button', { name: 'Move Bayan Simbahan' });
const from = await handle.boundingBox();
const to = await rowsIn(card(page)).nth(2).boundingBox();
await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
await page.mouse.down();
await page.mouse.move(from.x + 4, from.y + 60, { steps: 4 });
await page.mouse.move(from.x + 4, to.y + to.height / 2, { steps: 4 });
await page.mouse.up();
const DRAGGED = ['fairview-old.svg', 'tala.svg', 'bayan.svg'];
list = await settled(() => drafted(db), DRAGGED);
check('dragged to the end, a board goes last', isList(list, DRAGGED), String(list));

// A refused one.
db.fault = (method, table) => method === 'POST' && table === 'save_draft';
await toggleOf(page, 'Tala Malaria').click();
await card(page).getByRole('alert').waitFor({ timeout: 5000 });
const said = await card(page).getByRole('alert').innerText();
check(
  'a refused switch goes back and says so',
  (await toggleOf(page, 'Tala Malaria').getAttribute('aria-checked')) === 'true' &&
    said.startsWith('It was not switched off.') &&
    isList(drafted(db), DRAGGED),
  said,
);

// Another editor's page stored a board meanwhile: the switch is made on top of it.
db.tables.draft
  .find((d) => d.subject_id === ROUTE_ID)
  .payload.directions.find((v) => v.id === OUT_ID).signboards = [...DRAGGED, 'quiapo.svg'];
await toggleOf(page, 'Tala Malaria').click();
const ON_TOP = ['fairview-old.svg', 'bayan.svg', 'quiapo.svg'];
list = await settled(() => drafted(db), ON_TOP);
check('a switch is made on what the draft holds by then', isList(list, ON_TOP), String(list));

// ---- The library.
await card(page).getByRole('button', { name: 'All signboards' }).click();
await panel(page).waitFor();
await panel(page).getByTestId('collection-card').first().waitFor({ timeout: 10000 });
const cardsIn = (groups) =>
  panel(page)
    .locator(groups)
    .getByTestId('collection-card')
    .evaluateAll((all) => all.map((one) => one.innerText.replace(/\s+/g, ' ').trim()));
/** Those under their cities, and those that fit the route, which stand there again. */
const listed = () => cardsIn('[data-collection-group]:not([data-collection-group="fits"])');
const fitting = () => cardsIn('[data-collection-group="fits"]');
let names = await listed();
check(
  'the library lists every board, those on a route first, with its places and routes',
  names.length === 5 && names[0] === 'SM Fairview Fairview · 1 route',
  names.join(' | '),
);
const headings = await panel(page).getByRole('heading', { level: 3 }).allInnerTexts();
check(
  'by city, after those of the places the way passes, and last the one with no city yet',
  isList(
    headings.map((heading) => heading.replace(/\s+/g, ' ')),
    ['Fits this route 3', 'Quezon City 4', 'No city yet 1'],
  ) &&
    isList(
      (await fitting()).map((one) => one.split(' ')[0]),
      ['Tala', 'Bayan', 'SM'],
    ),
  headings.join(' | '),
);

// Switched in the window, without opening it: in both the places it stands.
const talaHere = panel(page).getByRole('switch', { name: 'Tala Malaria On this route' });
await talaHere.first().click();
const WITH_TALA = [...ON_TOP, 'tala.svg'];
list = await settled(() => drafted(db), WITH_TALA);
check(
  'a switch in the window puts a board on the way, in both the places it stands',
  isList(list, WITH_TALA) &&
    isList(await talaHere.evaluateAll((all) => all.map((one) => one.ariaChecked)), [
      'true',
      'true',
    ]),
  String(list),
);
await talaHere.last().click();
list = await settled(() => drafted(db), ON_TOP);
check('and takes it off', isList(list, ON_TOP), String(list));
await panel(page).getByRole('searchbox').fill('quiapo');
names = await listed();
check(
  'searched by a hotspot',
  names.length === 1 && names[0].startsWith('Quiapo España'),
  names[0],
);
await panel(page).getByRole('searchbox').fill('');
await panel(page).getByRole('searchbox').fill('quezon');
names = await listed();
check('by a city', names.length === 4, names.join(' | '));
await panel(page).getByRole('searchbox').fill('');
await pickCity(page, /No city yet/);
names = await listed();
check(
  'and those with no city yet picked, alone',
  names.length === 1 && names[0].startsWith('Centris') && (await fitting()).length === 0,
  names.join(' | '),
);

// Centris passes nowhere on this route: switched on all the same, and given a hotspot on the map.
await boardCard(page, 'Centris').click();
await panel(page)
  .getByRole('switch', { name: /going northbound/ })
  .click();
const WITH_CENTRIS = [...ON_TOP, 'centris.svg'];
list = await settled(() => drafted(db), WITH_CENTRIS);
check(
  'any board can be switched on for the way, whatever it passes',
  isList(list, WITH_CENTRIS),
  String(list),
);
await page.evaluate((c) => {
  window.__map.jumpTo({ center: c, zoom: 16 });
}, AWAY);
await page.waitForFunction(() => window.__map.loaded());
await tapAt(page, AWAY);
await panel(page).getByTestId('chosen-place').waitFor({ timeout: 5000 });
check(
  'a hotspot tapped on the map is added, and no card opens',
  (await panel(page).getByTestId('chosen-place').innerText()).startsWith('Quiapo\nHintuan') &&
    (await page.getByTestId('signboard-mark').count()) === 1 &&
    (await panel(page).isVisible()),
);
await panel(page).getByRole('textbox', { name: 'Name' }).fill('Centris EDSA');
check(
  'the name says how many of its letters are used',
  await panel(page).getByText('12 of 80 letters').isVisible(),
);
await panel(page).getByRole('button', { name: 'Save signboard' }).click();
await panel(page).getByRole('searchbox').waitFor({ timeout: 5000 });
const centris = db.tables.signboard.find((s) => s.id === BOARDS[4].id);
check(
  'its name and hotspot are saved, and with no board left without a city, every city is listed',
  centris.name === 'Centris EDSA' &&
    db.tables.signboard_stop.some((l) => l.signboard_id === centris.id && l.stop_id === QUIAPO) &&
    (await panel(page).getByRole('radio', { name: /^All/ }).isChecked()) &&
    (await panel(page)
      .getByRole('radio', { name: /No city yet/ })
      .count()) === 0,
);

// Taken out: the ways that list it keep it.
await boardCard(page, 'SM Fairview').click();
await panel(page).getByRole('button', { name: 'More' }).click();
await page.getByRole('menuitem', { name: 'Take out of the library' }).click();
const dialog = page.getByRole('dialog', { name: /Take “SM Fairview” out/ });
await dialog.waitFor();
await dialog.getByRole('button', { name: 'Keep it' }).click();
check(
  'taking one out asks first, and Keep it keeps it',
  db.tables.signboard[0].taken_out_at === null && (await dialog.count()) === 0,
);
await panel(page).getByRole('button', { name: 'More' }).click();
await page.getByRole('menuitem', { name: 'Take out of the library' }).click();
await dialog.getByRole('button', { name: 'Take it out' }).click();
await panel(page).getByRole('searchbox').waitFor({ timeout: 5000 });
await waitFor(async () => (await listed()).length === 4, 5000);
names = await listed();
check(
  'taken out, it leaves the list',
  names.length === 4 && db.tables.signboard[0].taken_out_at !== null,
  names.join(' | '),
);
await page.keyboard.press('Escape');
await card(page).waitFor();
check(
  'Escape goes back to the card, where it is still on, to be switched off',
  (await toggleOf(page, 'SM Fairview').getAttribute('aria-checked')) === 'true' &&
    drafted(db).includes('fairview-old.svg'),
);

// ---- A new one, from the card.
await card(page).getByRole('button', { name: 'Add a signboard' }).click();
const pick = (name, text) =>
  panel(page)
    .getByTestId('new-signboard-file')
    .setInputFiles({ name, mimeType: 'image/svg+xml', buffer: Buffer.from(text) });
await panel(page)
  .getByTestId('new-signboard-file')
  .setInputFiles({ name: 'photo.png', mimeType: 'image/png', buffer: Buffer.from('x') });
await panel(page).getByRole('alert').waitFor();
check('a picture that is no SVG is refused, in words', uploads.length === 0);
await pick('new.svg', svg('NEW').replace('<rect', '<script>alert(1)</script><rect'));
await panel(page).getByRole('textbox', { name: 'Name' }).fill('Bayan Glori');
await panel(page).getByRole('combobox', { name: 'Add a hintuan area' }).fill('bay');
await page.keyboard.press('Enter');
await panel(page).getByRole('button', { name: 'Save signboard' }).click();
await card(page).waitFor({ timeout: 5000 });
const made = db.tables.signboard.find((s) => s.name === 'Bayan Glori');
list = await settled(() => drafted(db), [...WITH_CENTRIS, made?.file_name]);
check(
  'a new one is uploaded cleaned, kept with its hotspot, and switched on',
  made !== undefined &&
    bucket.get(made.file_name).includes('NEW') &&
    !bucket.get(made.file_name).includes('script') &&
    db.tables.signboard_stop.some((l) => l.signboard_id === made.id && l.stop_id === BAYAN) &&
    list.at(-1) === made.file_name,
  String(list),
);
await waitFor(async () => (await boardsOf(page)).includes('Bayan Glori on'), 5000);
check('and the card shows it on, by its name', (await boardsOf(page)).includes('Bayan Glori on'));

// The same drawing again, off the card first: offered, not kept twice.
await toggleOf(page, 'Bayan Glori').click();
await settled(() => drafted(db), WITH_CENTRIS);
await card(page).getByRole('button', { name: 'Add a signboard' }).click();
await pick('same.svg', svg('NEW'));
await panel(page).getByText('This picture is already in the library').waitFor({ timeout: 5000 });
await panel(page).getByRole('button', { name: 'Use Bayan Glori' }).click();
await card(page).waitFor({ timeout: 5000 });
list = await settled(() => drafted(db), [...WITH_CENTRIS, made?.file_name]);
check(
  'the same picture is that signboard: switched on, with nothing more kept',
  list.at(-1) === made?.file_name && uploads.length === 1 && db.tables.signboard.length === 6,
  `${uploads.length} uploads`,
);

check('no approved row was written', approvedWrites(db).length === 0);
check(
  'and the approved lists stand as they were',
  isList(db.tables.route_variant[0].signboards, ['fairview-old.svg', 'unknown.svg']),
);
await page.close();

// ---- The library that can't be read, then can.
{
  const { page, db } = await studio({ ...map, ...library });
  db.fault = (method, table) => table === 'signboard';
  await openRoute(page);
  await card(page).getByRole('alert').waitFor({ timeout: 10000 });
  check(
    'unread, nothing is there to switch',
    (await card(page).getByRole('switch').count()) === 0 &&
      (await card(page)
        .getByRole('button', { name: /signboard/i })
        .count()) === 0,
  );
  await card(page).getByRole('button', { name: 'Try again' }).click();
  rows = await settled(() => boardsOf(page), FIRST);
  check('Try again reads it', isList(rows, FIRST), rows.join(', '));
  await page.close();
}

// ---- A database without the library: the card and Edit route as they were.
{
  const { page } = await studio(map);
  await openRoute(page);
  const detail = page.getByTestId('route-line-detail');
  await detail.getByRole('img').first().waitFor({ timeout: 10000 });
  check(
    'without the library the card shows the way’s pictures, and no switch',
    (await detail.getByRole('switch').count()) === 0 &&
      (await detail.locator('img[src*="signboards"]').count()) === 2,
  );
  await detail.getByRole('button', { name: 'Edit route' }).click();
  await page.getByRole('button', { name: 'Next: details' }).click();
  const add = page.getByTestId('sidebar').getByRole('button', { name: /signboard/i });
  await add.first().waitFor({ timeout: 10000 });
  check('and Edit route adds them, as before', (await add.count()) >= 1);
  await page.close();
}

// ---- On a phone: the library as a sheet, and Back a step at a time.
{
  const { page } = await studio({ ...map, ...library }, { width: 390, height: 844 });
  await tapRoute(page);
  await card(page).getByRole('switch').first().waitFor({ timeout: 10000 });
  // The sheet opens low, its signboards under the edge: raised by the keys on its handle.
  const sheet = page.locator('[data-snap]', { has: card(page) });
  for (let i = 0; i < 4 && (await sheet.getAttribute('data-snap')) !== 'full'; i++) {
    await sheet.getByTestId('dock-handle').focus();
    await page.keyboard.press('Enter');
    await page.waitForTimeout(500);
  }
  await card(page).getByRole('button', { name: 'All signboards' }).click();
  await panel(page).getByTestId('collection-card').first().waitFor({ timeout: 10000 });
  /** Where the sheet stands, and whether anything in it is cut off at its side. */
  const sheetNow = async () => ({
    ...(await panel(page).boundingBox()),
    isWhole: await panel(page).evaluate((el) => el.scrollWidth <= el.clientWidth),
  });
  const list = await sheetNow();
  const firstRow = await panel(page)
    .getByTestId('collection-card')
    .evaluateAll((all) => {
      const tops = all.map((one) => Math.round(one.getBoundingClientRect().top));
      return tops.filter((top) => top === tops[0]).length;
    });
  check(
    'on a phone the library is a sheet to the foot of the screen, two boards to a row',
    list.width === 390 &&
      list.isWhole &&
      Math.round(list.y) === 56 &&
      Math.round(list.y + list.height) === 844 &&
      firstRow === 2,
    `${Math.round(list.y)} to ${Math.round(list.y + list.height)}, ${firstRow} in the first row`,
  );
  await panel(page).getByTestId('collection-card').first().click();
  await panel(page).getByRole('textbox', { name: 'Name' }).waitFor();
  await waitFor(async () => (await sheetNow()).y < 100, 3000);
  const form = await sheetNow();
  const save = await panel(page).getByRole('button', { name: 'Save signboard' }).boundingBox();
  check(
    'and a signboard one over all of it, its Save at the foot of the screen, with no map to pick on',
    form.y < 100 &&
      form.isWhole &&
      save.y + save.height <= 844 &&
      save.y > 750 &&
      (await panel(page)
        .getByText('Or click any hintuan on the map: its whole area comes with it.')
        .count()) === 0,
    `at ${Math.round(form.y)}, Save to ${Math.round(save.y + save.height)}`,
  );
  await page.evaluate(() => window.history.back());
  await panel(page).getByRole('searchbox').waitFor({ timeout: 5000 });
  check(
    'Back goes from a signboard to the list, the focus on its card',
    await waitFor(
      () =>
        panel(page)
          .getByTestId('collection-card')
          .first()
          .evaluate((el) => el === document.activeElement),
      3000,
    ),
  );
  await page.evaluate(() => window.history.back());
  await panel(page).waitFor({ state: 'detached', timeout: 5000 });
  check('then to the card, still open', await card(page).isVisible());
  await page.evaluate(() => window.history.back());
  await card(page).waitFor({ state: 'detached', timeout: 5000 });
  check('and then closes the card', (await card(page).count()) === 0);
  await page.close();
}

// ---- What the card and the library share: a refusal, the keyboard's place, the map, and Back.
{
  const { page, db } = await studio({ ...map, ...library });
  await openRoute(page);
  await settled(() => boardsOf(page), FIRST);
  const allSignboards = card(page).getByRole('button', { name: 'All signboards' });
  const add = card(page).getByRole('button', { name: 'Add a signboard' });
  const same = async () => {
    await add.click();
    await panel(page)
      .getByTestId('new-signboard-file')
      .setInputFiles({
        name: 'tala.svg',
        mimeType: 'image/svg+xml',
        buffer: Buffer.from(svg('TALA')),
      });
    await panel(page).getByRole('button', { name: 'Use Tala Malaria' }).waitFor({ timeout: 5000 });
  };
  /** What the card says went wrong, with its switches or, the draft unread, without them. */
  const detail = page.getByTestId('route-line-detail');
  const refused = async () => {
    const alert = detail.getByRole('alert').filter({ hasText: /^It (is|was) / });
    await alert.waitFor({ timeout: 5000 }).catch(() => {});
    return (await alert.count()) > 0 ? alert.innerText() : 'nothing';
  };
  await add.click();
  await panel(page)
    .getByTestId('new-signboard-file')
    .setInputFiles({
      name: 'made.svg',
      mimeType: 'image/svg+xml',
      buffer: Buffer.from(svg('MADE')),
    });
  await panel(page).getByRole('textbox', { name: 'Name' }).fill('Made here');
  db.fault = (method, table) => method === 'POST' && table === 'claim_draft';
  await panel(page).getByRole('button', { name: 'Save signboard' }).click();
  let text = await refused();
  check(
    'a new one kept but not switched on: the card it goes back to says so',
    text.startsWith('It was not switched on.') &&
      db.tables.signboard.some((s) => s.name === 'Made here'),
    text,
  );
  db.tables.signboard.find((s) => s.name === 'Tala Malaria').fingerprint = createHash('sha256')
    .update(svg('TALA'))
    .digest('hex');

  // The draft can't be read by the time the board is taken.
  await same();
  // The route's own draft, not the list of every one the map draws.
  const ownDraft = /\/rest\/v1\/draft\?.*subject_id=eq/;
  await refuse(page, ownDraft);
  const failed = page.waitForResponse((r) => ownDraft.test(r.url()));
  await page.evaluate(() => window.dispatchEvent(new Event('visibilitychange')));
  await failed;
  await page.waitForTimeout(300);
  await panel(page).getByRole('button', { name: 'Use Tala Malaria' }).click();
  text = await refused();
  check(
    'and so when the way’s boards were not read by then',
    text.includes('it was not switched on') && text.includes('All signboards'),
    text,
  );
  await page.unroute(ownDraft);
  await detail.getByRole('button', { name: 'Try again' }).click();
  await allSignboards.waitFor({ timeout: 5000 });

  const isFocused = (locator) =>
    waitFor(() => locator.evaluate((el) => el === document.activeElement), 3000);
  await allSignboards.click();
  await panel(page).getByTestId('collection-card').first().waitFor();
  await page.keyboard.press('Escape');
  await panel(page).waitFor({ state: 'detached' });
  check('closed, the library gives the focus back to its button', await isFocused(allSignboards));

  await allSignboards.click();
  await panel(page).getByTestId('collection-card').first().click();
  const name = panel(page).getByRole('textbox', { name: 'Name' });
  await name.waitFor();
  const empty = [AWAY[0] + 0.002, AWAY[1]];
  await page.evaluate((c) => {
    window.__map.jumpTo({ center: c, zoom: 16 });
  }, empty);
  await page.waitForFunction(() => window.__map.loaded());
  await tapAt(page, empty);
  await page.waitForTimeout(500);
  check('the empty map tapped leaves the library open', await name.isVisible());

  // Back while another map covers the library is that map's.
  const back = () => page.evaluate(() => window.history.back());
  const view = () => page.evaluate(() => new URLSearchParams(window.location.search).get('map'));
  await page.getByRole('radio', { name: 'Public' }).check({ force: true });
  await waitFor(async () => (await view()) === 'public', 5000);
  await panel(page).waitFor({ state: 'hidden', timeout: 5000 });
  await back();
  await panel(page).waitFor({ state: 'visible', timeout: 5000 });
  // A step of the library's own would be taken after the map's.
  await page.waitForTimeout(500);
  check(
    'Back off the Public map returns to the library as it was left',
    (await view()) !== 'public' && (await name.isVisible()),
  );
  await back();
  await panel(page).getByRole('searchbox').waitFor({ timeout: 5000 });
  check('then a step back in it, to the list', (await name.count()) === 0);
  await back();
  await panel(page).waitFor({ state: 'detached', timeout: 5000 });
  check('then to the card, still open', await card(page).isVisible());

  await tapAt(page, empty);
  check(
    'the library closed, the map answers taps again: an empty one leaves the route',
    await waitFor(async () => (await card(page).count()) === 0, 5000),
  );
  await page.close();
}

// ---- The Contributors map is drawn on the same map: the boards leave it, and come back.
{
  const { page } = await studio({ ...map, ...library });
  const count = (id) => page.getByTestId(id).count();
  const show = async (name) => {
    await page.getByRole('radio', { name }).check({ force: true });
    await panel(page).waitFor({ state: name === 'Playground' ? 'visible' : 'hidden' });
    await page.waitForTimeout(300);
  };
  await openRoute(page);
  await settled(() => boardsOf(page), FIRST);
  await toggleOf(page, 'SM Fairview').focus();
  await page.getByTestId('signboard-mark').waitFor({ timeout: 5000 });
  await page.getByRole('radio', { name: 'Contributors' }).check({ force: true });
  await card(page).waitFor({ state: 'hidden' });
  await page.waitForTimeout(300);
  check(
    'a board pointed at on the card leaves the Contributors map',
    (await count('signboard-mark')) === 0,
  );
  await page.getByRole('radio', { name: 'Playground' }).check({ force: true });
  await card(page).getByRole('button', { name: 'All signboards' }).click();
  await boardCard(page, 'Tala Malaria').click();
  await panel(page).getByRole('textbox', { name: 'Name' }).fill('Typed name');
  await page.evaluate((c) => {
    window.__map.jumpTo({ center: c, zoom: 16 });
  }, AWAY);
  await page.waitForFunction(() => window.__map.loaded());
  const chosen = await count('signboard-mark');
  await show('Contributors');
  const chosenBehind = await count('signboard-mark');
  await tapAt(page, AWAY);
  await page.waitForTimeout(500);
  await show('Playground');
  const typed = await panel(page).getByRole('textbox', { name: 'Name' }).inputValue();
  check(
    'so does an open signboard, back with the Playground, and a hotspot tapped meanwhile is not added',
    chosen > 0 &&
      chosenBehind === 0 &&
      (await count('signboard-mark')) === chosen &&
      typed === 'Typed name',
    `${chosenBehind}, then ${await count('signboard-mark')}, "${typed}"`,
  );
  await page.close();
}

// ---- Two editors.
{
  const { page, db } = await studio({ ...map, ...library });
  await openRoute(page);
  await settled(() => boardsOf(page), FIRST);
  await card(page).getByRole('button', { name: 'All signboards' }).click();
  const tala = boardCard(page, 'Tala Malaria');
  await tala.click();
  await panel(page).getByRole('combobox', { name: 'Add a hintuan area' }).fill('bay');
  await page.keyboard.press('Enter');
  // Another editor's save, since this page was opened.
  db.tables.signboard[1].name = 'Tala Malaria SM';
  db.tables.signboard_stop.push({ signboard_id: BOARDS[1].id, stop_id: QUIAPO });
  await panel(page).getByRole('button', { name: 'Save signboard' }).click();
  await panel(page).getByRole('searchbox').waitFor({ timeout: 5000 });
  const places = db.tables.signboard_stop
    .filter((l) => l.signboard_id === BOARDS[1].id)
    .map((l) => l.stop_id)
    .sort();
  check(
    'a save keeps the name and the hotspot another editor gave the signboard meanwhile',
    isList(places, [TALA, BAYAN, QUIAPO]) && db.tables.signboard[1].name === 'Tala Malaria SM',
    `${db.tables.signboard[1].name}: ${places.length} hotspots`,
  );

  // Another editor starts a draft of the route while this one has a signboard open.
  await tala.click();
  const toggle = panel(page).getByRole('switch', { name: /going northbound/ });
  await toggle.waitFor();
  db.tables.draft.push(draftRow({ editor_id: ANOTHER_EDITOR }));
  await toggle.click();
  const said = panel(page).getByRole('alert');
  await said.waitFor({ timeout: 5000 });
  check(
    'a switch refused by another editor’s draft says so, not to check the connection',
    /being changed by/.test(await said.innerText()),
    await said.innerText(),
  );
  check(
    'and from then on it is off, with the reason',
    (await waitFor(() => toggle.isDisabled(), 5000)) &&
      (await panel(page)
        .getByText(/^This route is being changed by another editor/)
        .isVisible()),
  );
  // Their draft lists Bayan Simbahan, which the route as published does not.
  await panel(page).getByRole('button', { name: 'Cancel' }).click();
  await boardCard(page, 'Bayan Simbahan').click();
  await waitFor(() => toggle.isDisabled(), 5000);
  check(
    'and a board only their draft shows reads as it is published: off',
    (await toggle.isDisabled()) && (await toggle.getAttribute('aria-checked')) === 'false',
  );
  await page.close();
}

// ---- Another editor's draft of the route, there before this one opened it.
{
  const { page } = await studio({
    ...map,
    ...library,
    draft: [draftRow({ editor_id: ANOTHER_EDITOR })],
  });
  await openRoute(page);
  const published = ['SM Fairview on', 'Old board on'];
  rows = await settled(() => boardsOf(page), published);
  const toggles = card(page).getByRole('switch');
  check(
    'a route another editor holds lists the boards it is published with, not to be switched, and why',
    isList(rows, published) &&
      (await toggles.nth(0).isDisabled()) &&
      (await toggles.nth(1).isDisabled()) &&
      (await card(page).getByRole('button', { name: 'Add a signboard' }).count()) === 0 &&
      (await card(page)
        .getByText(/^This route is being changed by another editor/)
        .isVisible()),
    rows.join(', '),
  );
  await card(page).getByRole('button', { name: 'All signboards' }).click();
  await panel(page).getByTestId('collection-card').first().waitFor({ timeout: 10000 });
  const inWindow = panel(page).getByRole('switch');
  check(
    'and the library still opens from it, its switches off to it too, and why',
    (await inWindow.count()) > 0 &&
      (await inWindow.evaluateAll((all) => all.every((one) => one.disabled))) &&
      (await panel(page)
        .getByText(/^This route is being changed by another editor/)
        .isVisible()),
  );
  await page.close();
}

// ---- A save whose answer is lost, though the database has it.
{
  const { page, db } = await studio({ ...map, ...library });
  await openRoute(page);
  await settled(() => boardsOf(page), FIRST);
  await card(page).getByRole('button', { name: 'All signboards' }).click();
  await boardCard(page, 'Centris').click();
  const name = panel(page).getByRole('textbox', { name: 'Name' });
  const save = panel(page).getByRole('button', { name: 'Save signboard' });
  const centris = () => [
    db.tables.signboard[4].name,
    ...db.tables.signboard_stop
      .filter((link) => link.signboard_id === BOARDS[4].id)
      .map((link) => link.stop_id),
  ];
  await name.fill('Wrong');
  await panel(page).getByRole('combobox', { name: 'Add a hintuan area' }).fill('bay');
  await page.keyboard.press('Enter');
  const saves = /\/rpc\/save_signboard/;
  await page.route(saves, (r) => {
    saveSignboard(db.tables, r.request().postDataJSON(), { now: NOW });
    return r.abort();
  });
  await save.click();
  await panel(page).getByRole('alert').waitFor({ timeout: 5000 });
  await page.unroute(saves);
  const stored = centris();
  await name.fill('Centris');
  await panel(page).getByTestId('chosen-place').getByRole('button').click();
  await save.click();
  await panel(page).getByRole('searchbox').waitFor({ timeout: 5000 });
  check(
    'after a save whose answer was lost, what is put back is put back in the library too',
    isList(stored, ['Wrong', BAYAN]) && isList(centris(), ['Centris']),
    `${stored.join(' ')}, then ${centris().join(' ')}`,
  );
  await page.close();
}

// ---- The switch and Edit route's form, on the one draft; and reads that fail later.
{
  const { page } = await studio({ ...map, ...library });
  await openRoute(page);
  await settled(() => boardsOf(page), FIRST);
  await card(page).getByRole('button', { name: 'All signboards' }).click();
  await panel(page).getByTestId('collection-card').first().click();
  const name = panel(page).getByRole('textbox', { name: 'Name' });
  await name.fill('Typed name');
  // The tab left and come back to: the draft and the library can't be read again. The draft is read
  // for the switch too, so its going says that the read failed.
  const reads = /\/rest\/v1\/(draft\?.*subject_id=eq|signboard\?)/;
  await refuse(page, reads);
  const toggle = panel(page).getByRole('switch', { name: /going northbound/ });
  let refusals = 0;
  page.on('response', (r) => {
    if (reads.test(r.url()) && r.status() === 400) refusals += 1;
  });
  await comeBackTo(page, () => refusals >= 2);
  const isUnread = await waitFor(async () => (await toggle.count()) === 0, 5000);
  check(
    'reads that fail on coming back to the tab leave what was typed of a signboard',
    isUnread && (await name.inputValue()) === 'Typed name',
  );
  await page.close();
}
{
  const { page, db } = await studio({ ...map, ...library });
  await openRoute(page);
  await settled(() => boardsOf(page), FIRST);
  await toggleOf(page, 'Tala Malaria').click();
  const switched = ['fairview-old.svg', 'unknown.svg', 'tala.svg'];
  await settled(async () => drafted(db), switched);
  await page.getByRole('button', { name: 'Edit route' }).click();
  const form = page.getByTestId('route-panel');
  await form.getByRole('button', { name: 'Next: details' }).click();
  await form.getByRole('button', { name: 'Approve', exact: true }).click({ timeout: 10000 });
  await waitFor(() => db.tables.draft.length === 0, 5000);
  check(
    'a board switched on is published by Approve in Edit route, with the line as it was',
    isList(db.tables.route_variant[0].signboards, switched) &&
      isList(db.tables.route_variant[0].shape.coordinates, LINE),
    JSON.stringify(db.tables.route_variant[0].signboards),
  );
  await page.close();
}

// ---- A route that is a draft only: the card and the library name its way alike.
{
  const { page } = await studio({ ...map, ...library, draft: [draftedRoute] });
  await tapRoute(page, [DRAFTED_LINE[0][0], 14.705]);
  const words = (scope) => scope.getByText(/^Shown to commuters/).innerText();
  await card(page).getByRole('switch').first().waitFor({ timeout: 10000 });
  const onCard = await words(card(page));
  await card(page).getByRole('button', { name: 'All signboards' }).click();
  const bayan = boardCard(page, 'Bayan Simbahan');
  await bayan.waitFor();
  const row = (await bayan.innerText()).replace(/\s+/g, ' ');
  await bayan.click();
  const inLibrary = await words(panel(page));
  check(
    'a drafted route’s way is named in the library as on its card, and counts as a route',
    /going \w/.test(onCard) && inLibrary === onCard && row.endsWith('1 route'),
    `${onCard} | ${inLibrary} | ${row}`,
  );
  await page.close();
}

// ---- With no route open: the library from the map's corner, on a whole area.
{
  const MIRANDA = '11111111-0000-4000-8000-000000000005';
  const quiapoToo = {
    ...hotspot(MIRANDA, 'Plaza Miranda', 'hintuan', [AWAY[0] + 0.0015, AWAY[1]]),
    informal: 'quiapo',
  };
  const { page, db } = await studio({ ...map, ...library, stop: [...map.stop, quiapoToo] });
  const corner = page.getByRole('button', { name: 'Signboards', exact: true });
  await waitFor(() => corner.isEnabled(), 10000);
  await corner.click();
  await panel(page).getByTestId('collection-card').first().waitFor({ timeout: 10000 });
  check(
    'Signboards opens the library with no route: each board once, and nothing to switch',
    (await panel(page).getByTestId('collection-card').count()) === 5 &&
      (await panel(page).getByRole('switch').count()) === 0,
  );
  await pickCity(page, /Quezon City/);
  const quiapo = boardCard(page, 'Quiapo España');
  await quiapo.click();
  const area = panel(page).getByTestId('chosen-place');
  const words = (await area.innerText()).replace(/\s+/g, ' ');
  await area.getByRole('button', { name: 'Show what is in Quiapo' }).click();
  const inside = await area.getByRole('listitem').allInnerTexts();
  check(
    'on one hintuan of an area, a signboard is on the whole of it, and nothing is there to switch',
    words.startsWith('Quiapo Whole area · 2 hintuans') &&
      inside.join() === 'Quiapo,Plaza Miranda' &&
      (await panel(page).getByRole('switch').count()) === 0,
    `${words} | ${inside.join()}`,
  );
  await waitForSource(page, 'signboard-areas');
  const rings = await page.evaluate(() => {
    const { geometry } = window.__map.getStyle().sources['signboard-areas'].data;
    return geometry.coordinates.map(([ring]) => ring);
  });
  const isRoundBoth =
    rings.length === 1 &&
    Math.min(...rings[0].map(([x]) => x)) < AWAY[0] - 0.0004 &&
    Math.max(...rings[0].map(([x]) => x)) > AWAY[0] + 0.0019;
  check('one outline goes round both its hintuans on the map', isRoundBoth);
  await page.evaluate((c) => {
    window.__map.jumpTo({ center: c, zoom: 15 });
  }, MIDDLE);
  await page.waitForFunction(() => window.__map.loaded());
  await tapAt(page, MIDDLE);
  check('a route tapped under the library stays closed', (await card(page).count()) === 0);
  await page.evaluate(() => window.history.back());
  await panel(page).getByRole('searchbox').waitFor({ timeout: 5000 });
  check(
    'back on the list, its city still picked, the outline is off the map',
    (await waitFor(() => page.evaluate(() => !window.__map.getSource('signboard-areas')), 3000)) &&
      (await panel(page)
        .getByRole('radio', { name: /Quezon City/ })
        .isChecked()),
  );
  await page.keyboard.press('Escape');
  await panel(page).waitFor({ state: 'detached', timeout: 5000 });
  check(
    'closed, New and Drafts are back, the focus on Signboards',
    await waitFor(() => corner.evaluate((el) => el === document.activeElement), 3000),
  );

  await page.getByRole('button', { name: 'New route, terminal or hintuan' }).click();
  await page.getByRole('menuitem', { name: /^Signboard/ }).click();
  await panel(page)
    .getByTestId('new-signboard-file')
    .setInputFiles({
      name: 'miranda.svg',
      mimeType: 'image/svg+xml',
      buffer: Buffer.from(svg('MIRANDA')),
    });
  await panel(page).getByRole('textbox', { name: 'Name' }).fill('Miranda');
  await panel(page).getByRole('combobox', { name: 'Add a hintuan area' }).fill('miranda');
  await page.keyboard.press('Enter');
  await panel(page).getByRole('button', { name: 'Save signboard' }).click();
  await panel(page).getByRole('searchbox').waitFor({ timeout: 5000 });
  const made = db.tables.signboard.find((s) => s.name === 'Miranda');
  const on = db.tables.signboard_stop.filter((l) => l.signboard_id === made?.id);
  check(
    'New makes a signboard on the whole area, back in the list, with no route changed',
    isList(on.map((l) => l.stop_id).sort(), [QUIAPO, MIRANDA].sort()) &&
      (await waitFor(async () => (await panel(page).innerText()).includes('Miranda'), 3000)) &&
      db.tables.draft.length === 0,
    JSON.stringify(on),
  );
  await page.close();
}

check('no page errors', errors.length === 0, errors.join(' | '));
await browser.close();
tally();

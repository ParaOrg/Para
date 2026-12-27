// A draft drawn from a recording whose contributor withdrew their consent since is not published
// (ADR 0004), signed in as an editor, against the stand-in for the database (lib/fake-studio-db.mjs);
// no router, no tiles, no account, nothing reaches the live project.
//
//   VITE_CONTRIBUTIONS=1 npm run dev     (in another terminal)
//   node tests/e2e/studio-recording-drafts-test.mjs     against http://localhost:5173
//
// What it checks, for a route begun with Use this line and a hintuan begun with Draw a hintuan here:
// the publish fails once the draft is stored, the contributor withdraws, and then Publish pressed
// again in the same form (a), the draft opened from the map and approved (b), opened and approved
// after a reload (c), or by another editor (d), and an ordinary Save as draft approved after the
// withdrawal (e) each publish nothing and say why, a route naming the direction; what was withdrawn
// leaves the list. With nothing withdrawn the same drafts publish. While the recordings cannot be
// read nothing is published, and Try again does it once they can. A drawing said not to be from the
// recording, and a draft discarded, leave it recorded as used by nothing. A direction drawn another way
// publishes; one on the map already, drawn from the recording, is still edited and published. A
// drawing whose ends are changed onto another route after a publish that failed leaves two drafts,
// both refused; so is the one left behind by a request that failed, once the other is published. A
// line turned round whose save failed is in its draft one way, with that way's use. A publish that
// was made and never answered has the map read again, and stores no second draft. A route from a
// recording that does not say its ride is not saved until its vehicle is chosen.
import { chromium } from 'playwright';

import { answerQuestion } from './lib/answer-question.mjs';
import { toBoxDetails } from './lib/box-form.mjs';
import { discardDrawing } from './lib/discard-drawing.mjs';
import { BASE, bareStyle, harness, waitFor, waitForMapSettled } from './lib/harness.mjs';
import { fakeStudioDb } from './lib/fake-studio-db.mjs';
import { openDetails } from './lib/open-details.mjs';
import { signInAsEditor } from './lib/studio-session.mjs';
import { pickEnd } from './lib/route-ends.mjs';

const { check, tally } = harness();

const PHONE = 'aaaaaa01-0000-4000-8000-000000000001';
const RIDE = 'c0000000-0000-4000-8000-000000000001';
const OTHER_EDITOR = 'bbbbbbbb-0000-4000-8000-00000000000b';
const START = [121.05, 14.7];
const END = [121.05, 14.71];
const LINE = [START, [121.0505, 14.7035], [121.049, 14.707], END];
/** Off the line, so a tap on one is never a tap on the other. */
const HINTO = [121.0522, 14.7035];
const MINUTE = 60_000;
const STARTED = Date.now() - 180 * MINUTE;
const iso = (ms) => new Date(ms).toISOString();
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
  status: 'approved',
  revision: 1,
  line: null,
});
const SEED = {
  contributor: [{ id: PHONE, name: null, blocked_at: null, block_note: null }],
  contribution: [
    {
      ...{ id: RIDE, contributor_id: PHONE, vehicle: 'jeep' },
      ...{ start_name: 'SM Fairview', end_name: 'Cubao', description: null },
      ...{ started_at: iso(STARTED), ended_at: iso(STARTED + 60 * MINUTE) },
      ...{ received_at: iso(STARTED + 90 * MINUTE), fare_php: 13, point_count: 4 },
      ...{ distance_m: 1100, moving_s: 900, standing_s: 240, lost_s: 0, events: [] },
      ...{ west: 121.049, south: 14.7, east: 121.0505, north: 14.71 },
      ...{ hidden_at: null, hidden_note: null, consent_withdrawn_at: null },
      line: { type: 'LineString', coordinates: LINE },
    },
  ],
  point_batch: [
    {
      ...{ contribution_id: RIDE, seq: 0, first_at: iso(STARTED) },
      ...{ first_lat: 14_700_000, first_lng: 121_050_000 },
      ...{ dt_ms: [0, MINUTE, MINUTE, MINUTE], accuracy_m: [6, 6, 6, 6] },
      ...{ dlat: [0, 3500, 3500, 3000], dlng: [0, 500, -1500, 1000] },
    },
  ],
  hinto: [
    {
      ...{ contribution_id: RIDE, seq: 0, started_at: iso(STARTED + MINUTE), seconds: 240 },
      ...{ lat: HINTO[1], lng: HINTO[0] },
    },
  ],
  stop: [
    terminal('55555555-0000-4000-8000-000000000001', 'Fairview Terminal', START),
    terminal('55555555-0000-4000-8000-000000000002', 'Cubao Terminal', END),
  ],
};

const b = await chromium.launch();
const errors = [];
let db = null;
/** An editor's page on the same database as the others. */
async function editorPage(who) {
  const context = await b.newContext({
    viewport: { width: 1280, height: 800 },
    reducedMotion: 'reduce',
  });
  const page = await context.newPage();
  // Between two cases the page is a blank one, where nothing may be stored.
  page.on('pageerror', (e) => page.url() !== 'about:blank' && errors.push(String(e)));
  await bareStyle(page);
  await signInAsEditor(page, who);
  db = await fakeStudioDb(page, SEED, db);
  await page.route(/router\.project-osrm\.org/, (route) =>
    route.fulfill({ json: { code: 'NoRoute', routes: [] } }),
  );
  return page;
}
const page = await editorPage();
page.setDefaultTimeout(15_000);

const ride = db.tables.contribution[0];
const withdraw = () => (ride.consent_withdrawn_at = iso(Date.now()));
const sidebar = (on = page) => on.getByTestId('sidebar');
const button = (name, on = page) => on.getByRole('button', { name, exact: true });
const text = async (on = page) => (await on.locator('body').innerText()).replace(/\s+/g, ' ');
const says = (words, on = page) => waitFor(async () => (await text(on)).includes(words));
const publishes = () => db.log.filter((r) => r.table === 'publish_draft').length;
const visit = async (on, search) => {
  await on.goto(`${BASE}/studio/?e2e=1${search}`, { waitUntil: 'load' });
  await on.waitForFunction(() => window.__map?.isStyleLoaded(), null, { timeout: 30_000 });
};
/** Nothing drawn but what `seed` adds, nothing withdrawn, and the Contributors list open. */
const startOver = async (seed) => {
  for (const table of ['draft', 'route', 'route_variant', 'route_stop', 'contribution_use'])
    db.tables[table] = [];
  db.tables.stop = [...SEED.stop];
  seed?.();
  Object.assign(db, { fault: null, meanwhile: null });
  ride.consent_withdrawn_at = null;
  await page.evaluate(() => localStorage.removeItem('para.draft.v1')).catch(() => {});
  await page.goto('about:blank');
  await visit(page, '&map=contributors');
};

/** Opens what the map draws at a point, and its form where it has a card first. */
const openAt = async (at, on) => {
  const edit = on.getByRole('button', { name: /^Edit / });
  const strip = on.getByTestId('draw-toolbar');
  const opened = button('Approve', on).or(edit).or(strip).first();
  // Pressed again until it is drawn there.
  const isOpen = await waitFor(async () => {
    const [x, y] = await on.evaluate((point) => {
      window.__map.jumpTo({ center: point, zoom: 15 });
      const { left, top } = window.__map.getContainer().getBoundingClientRect();
      const { x: across, y: down } = window.__map.project(point);
      return [across + left, down + top];
    }, at);
    await on.waitForTimeout(700);
    await on.mouse.click(x, y);
    await on.waitForTimeout(700);
    return opened.isVisible();
  }, 15_000);
  if (!isOpen) throw new Error(`nothing opened at ${at}: ${await text(on)}`);
  // Another editor's draft holds it at once; a route's line or a hintuan's box comes first.
  if (await button('Approve', on).count()) return;
  if (await edit.count()) await edit.click();
  await strip.waitFor({ timeout: 10_000 });
  await openDetails(on);
};
const drawing = () => page.getByTestId('draw-toolbar').waitFor({ timeout: 10_000 });

const KINDS = {
  route: {
    refusal:
      'Fairview Terminal → Cubao Terminal was drawn from a recording whose contributor withdrew their consent, so this route can’t be published. Draw all of that direction again before saving, keeping none of its points, or discard the draft.',
    /** The drawing begun from the ride, its form filled in. */
    begin: async () => {
      await page.getByRole('button', { name: /^Use this line/ }).click();
      await drawing();
      await openDetails(page);
      await pickEnd(page, 'save-head', 'Fairview Terminal');
      await pickEnd(page, 'save-tail', 'Cubao Terminal');
    },
    open: (on) => openAt(LINE[1], on),
    published: () => db.tables.route_variant.filter((v) => v.shape).length,
  },
  hintuan: {
    refusal:
      'This hintuan was drawn from a recording whose contributor withdrew their consent, so it can’t be published. Discard the draft, then draw it another way.',
    begin: async () => {
      await page
        .getByRole('region', { name: 'From start to end' })
        .getByRole('button', { name: /^Hinto, 4 min/ })
        .click();
      await page
        .getByTestId('place-card')
        .getByRole('button', { name: /^Draw a hintuan/ })
        .click();
      await drawing();
      await toBoxDetails(page);
      await page.getByPlaceholder('SM Fairview Ilalim').fill('Mid-route Hintuan');
    },
    open: (on) => openAt(HINTO, on),
    published: () => db.tables.stop.length - SEED.stop.length,
  },
};
const begin = async (kind, seed) => {
  await startOver(seed);
  const list = page.getByRole('list', { name: 'Recordings' });
  await list.getByRole('button', { name: /^SM Fairview to Cubao/ }).click();
  await page.getByRole('list', { name: 'Flags and hintos' }).waitFor({ timeout: 15_000 });
  await kind.begin();
};
/** Publish pressed: the draft is stored, its recording kept, and the last step fails. */
const publishFails = async (kind) => {
  await begin(kind);
  db.fault = (_method, table) => table === 'publish_draft';
  await button('Publish', sidebar()).click();
  await waitFor(() => db.fault === null);
  await sidebar().getByRole('alert').first().waitFor();
};
const approve = async (on = page) => {
  await waitFor(() => button('Approve', on).first().isEnabled());
  await button('Approve', on).first().click();
};
const isHeldBack = async (kind, on, before, refusal = kind.refusal) =>
  (await says(refusal, on)) &&
  kind.published() === 0 &&
  db.tables.draft.length === 1 &&
  publishes() === before;
const state = (kind) =>
  `${kind.published()} published, ${db.tables.draft.length} drafts, ${db.tables.contribution_use.length} uses`;

for (const [name, kind] of Object.entries(KINDS)) {
  // (a)
  await publishFails(kind);
  check(
    `a ${name}: a publish that failed leaves its draft, with the recording it came from`,
    db.tables.draft.length === 1 && db.tables.contribution_use.length === 1,
    state(kind),
  );
  withdraw();
  let before = publishes();
  await sidebar()
    .getByRole('button', { name: /^(Publish|Approve)$/ })
    .click();
  check(
    '  (a) pressed again in the same form once it is withdrawn, nothing is published, and it says why',
    (await waitFor(async () =>
      /recording this drawing began from is no longer available|contributor withdrew/.test(
        await text(),
      ),
    )) &&
      kind.published() === 0 &&
      publishes() === before,
    state(kind),
  );
  // (b)
  await discardDrawing(page);
  await kind.open(page);
  before = publishes();
  await approve();
  check(
    '  (b) closed, opened from the map and approved: refused, and says what can be done',
    await isHeldBack(kind, page, before),
    state(kind),
  );
  // (c)
  await publishFails(kind);
  withdraw();
  await page.reload({ waitUntil: 'load' });
  await drawing();
  await discardDrawing(page);
  await kind.open(page);
  before = publishes();
  await approve();
  check(
    '  (c) reloaded, the draft opened and approved: refused',
    await isHeldBack(kind, page, before),
    state(kind),
  );
  // (d)
  await publishFails(kind);
  withdraw();
  const other = await editorPage({ id: OTHER_EDITOR, email: 'b@example.com' });
  await visit(other, '');
  await kind.open(other);
  before = publishes();
  await approve(other);
  check(
    '  (d) another editor approves it: refused, and not told to discard what only its editor can',
    await isHeldBack(
      kind,
      other,
      before,
      kind.refusal
        .replace('Draw all', 'Its editor can draw all')
        .replace('Discard the', 'Its editor can discard the'),
    ),
    state(kind),
  );
  await other.context().close();
  // (e)
  await begin(kind);
  await button('Save as draft', sidebar()).click();
  await waitFor(() => db.tables.contribution_use.length === 1);
  // The save has ended: withdrawn before that, a hintuan's own form refuses it.
  await sidebar().waitFor({ state: 'detached' });
  withdraw();
  await kind.open(page);
  before = publishes();
  await approve();
  check(
    '  (e) saved as a draft, withdrawn, then approved: refused',
    await isHeldBack(kind, page, before),
    state(kind),
  );
  await discardDrawing(page);
  const listReads = /\/rest\/v1\/contribution\?.*received_at/;
  await page.route(listReads, (route) => route.abort());
  await page.getByText('Contributors', { exact: true }).click();
  await page.getByRole('button', { name: /^All \d/ }).click();
  check(
    '  what the refusal learned is kept: the recording is no longer available, the list not to be read',
    await waitFor(() =>
      page
        .getByRole('list', { name: 'Recordings' })
        .getByRole('button', { name: /^SM Fairview/ })
        .getByText('No longer available', { exact: true })
        .isVisible(),
    ),
  );
  if (process.env.PARA_SHOTS)
    await page.screenshot({ path: `${process.env.PARA_SHOTS}/withdrawn-${name}.png` });
  await page.unroute(listReads);

  // Nothing withdrawn.
  await begin(kind);
  await button('Save as draft', sidebar()).click();
  await waitFor(() => db.tables.contribution_use.length === 1);
  await sidebar().waitFor({ state: 'detached' });
  await kind.open(page);
  const readsUses = (method, table) => method === 'GET' && table === 'contribution_use';
  await page.route(/\/rest\/v1\/contribution_use\?/, (route) => route.abort());
  before = publishes();
  await approve();
  check(
    '  with its recordings not to be read, nothing is published, and it offers Try again',
    (await waitFor(() => button('Try again').isVisible(), 20_000)) &&
      (await says('Para could not check the recordings this was drawn from')) &&
      publishes() === before,
    state(kind),
  );
  await page.unroute(/\/rest\/v1\/contribution_use\?/);
  const asked = db.log.length;
  await button('Try again').click();
  check(
    '  Try again publishes it once they can, none being withdrawn, for one read more',
    (await waitFor(() => kind.published() === 1 && db.tables.draft.length === 0)) &&
      db.log.slice(asked).filter((r) => readsUses(r.method, r.table)).length === 1,
    state(kind),
  );

  // Not from the recording after all: a contributor is told how many routes theirs helped.
  await publishFails(kind);
  await button('Not from a recording').click();
  await sidebar()
    .getByRole('button', { name: /^(Publish|Approve)$/ })
    .click();
  check(
    '  said not to be from the recording after a publish that failed: published, and not as its use',
    (await waitFor(() => kind.published() === 1)) && db.tables.contribution_use.length === 0,
    state(kind),
  );
  for (const [whose, who] of [
    ['', undefined],
    [' by another editor, a week on', { id: OTHER_EDITOR, email: 'b@example.com' }],
  ]) {
    await begin(kind);
    await button('Save as draft', sidebar()).click();
    await waitFor(() => db.tables.contribution_use.length === 1);
    await sidebar().waitFor({ state: 'detached' });
    const on = who ? await editorPage(who) : page;
    if (who) {
      db.tables.draft[0].updated_at = iso(Date.now() - 8 * 24 * 60 * MINUTE);
      await visit(on, '');
    }
    await kind.open(on);
    // Its own editor's: "Discard draft" in a hotspot's form, whose box step has a Discard of its own.
    await on
      .getByRole('button', { name: who ? /^Discard…$/ : /^Discard( draft)?$/ })
      .first()
      .click();
    await answerQuestion(on, 'Discard draft');
    check(
      `  a draft discarded${whose} takes the recording’s use back with it`,
      (await waitFor(
        () => db.tables.draft.length === 0 && db.tables.contribution_use.length === 0,
      )) &&
        (who !== undefined || (await says('Draft discarded', on))),
      `${state(kind)} ${(await text(on)).slice(0, 300)}`,
    );
    if (who) await on.context().close();
  }
}

// ------------------------------------------------ drawn another way, and drawn already
const route = KINDS.route;
const pressMap = async (at) => {
  const [x, y] = await page.evaluate((point) => {
    const { left, top } = window.__map.getContainer().getBoundingClientRect();
    const { x: across, y: down } = window.__map.project(point);
    return [across + left, down + top];
  }, at);
  await page.mouse.click(x, y);
};
/** The line's points on the map, and whether each is the selected one. */
const points = () =>
  page.evaluate(async () =>
    ((await window.__src('draw-points'))?.features ?? []).map((f) => ({
      at: f.geometry.coordinates,
      isSelected: f.properties.selected === true,
    })),
  );
const isAt = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-5;
const publishForm = () =>
  sidebar()
    .getByRole('button', { name: /^(Publish|Approve)$/ })
    .click();
/** What the form says, if it still stands. */
const said = async () =>
  (await sidebar().count())
    ? (await sidebar().getByRole('alert').allInnerTexts()).join(' ')
    : 'closed';
await publishFails(route);
withdraw();
await discardDrawing(page);
await route.open(page);
await button('Back to the line').click();
await drawing();
await waitForMapSettled(page);
await page.evaluate((center) => {
  window.__map.jumpTo({ center, zoom: 14.5 });
}, LINE[1]);
await waitForMapSettled(page);
const old = await points();
const FRESH = [
  [121.0535, 14.7005],
  [121.0535, 14.7065],
];
const tool = (name) => page.getByTestId('draw-toolbar').getByRole('button', { name }).click();
await tool('Draw');
for (const at of FRESH) {
  const { length } = await points();
  await pressMap(at);
  await waitFor(async () => (await points()).length === length + 1);
}
await tool('Move');
for (const { at } of old) {
  // Pressed again if the press before is still being answered.
  await waitFor(async () => {
    await pressMap(at);
    await page.waitForTimeout(400);
    if ((await points()).some((p) => p.isSelected && isAt(p.at, at)))
      await page.keyboard.press('Delete');
    await page.waitForTimeout(200);
    return !(await points()).some((p) => isAt(p.at, at));
  });
}
const isRedrawn =
  (await points()).length === 2 &&
  !(await points()).some((p) => old.some(({ at }) => isAt(p.at, at)));
await openDetails(page);
await publishForm();
check(
  'the direction drawn another way in that draft is published, nothing of the recording kept with it',
  isRedrawn &&
    (await waitFor(() => route.published() === 1 && db.tables.draft.length === 0)) &&
    db.tables.contribution_use.length === 0,
  `${old.length} points before, redrawn ${isRedrawn}, ${JSON.stringify((await points()).map((p) => p.at))} ${state(route)}, ${await said()}`,
);

await begin(route);
await button('Publish', sidebar()).click();
await waitFor(() => route.published() === 1 && db.tables.draft.length === 0);
await sidebar().waitFor({ state: 'detached' });
withdraw();
await route.open(page);
await page.getByLabel('Via (if applicable)').fill('Quirino');
db.fault = (_method, table) => table === 'publish_draft';
await publishForm();
check(
  'a publish with no answer, of a route on the map: it names the button that is there, Approve',
  (await says('Check the map before you press Approve again')) &&
    (await button('Approve', sidebar()).isVisible()),
  await said(),
);
await publishForm();
check(
  'a route already on the map, drawn from the recording, is still edited and published',
  await waitFor(
    () =>
      db.tables.route[0].via === 'Quirino' &&
      db.tables.draft.length === 0 &&
      db.tables.contribution_use.length === 1,
  ),
  `${state(route)}, ${await said()}`,
);

// ------------------------------------------------ a recording that does not say its ride
const vehicle = page.getByLabel('Vehicle', { exact: true });
const CHOOSE = 'Choose the vehicle to save this route.';
const areSavesOff = async () =>
  (await vehicle.inputValue()) === '' &&
  (await text()).includes(CHOOSE) &&
  (await button('Save as draft').isDisabled()) &&
  (await button('Publish', sidebar()).isDisabled());
ride.vehicle = 'other';
await begin(route);
check(
  'from a recording that does not say its ride, no vehicle is taken for it, and nothing can be saved',
  (await areSavesOff()) &&
    (await text()).includes('The recording does not say. Choose the one you know.') &&
    db.tables.draft.length === 0,
  await text(),
);
await page.reload({ waitUntil: 'load' });
await drawing();
await openDetails(page);
check('  nor after a reload', await areSavesOff(), await text());
await vehicle.selectOption('uv_express');
await waitFor(() => button('Save as draft').isEnabled());
await button('Save as draft').click();
check(
  '  and the one chosen is the one saved',
  await waitFor(() => db.tables.draft[0]?.payload.route?.mode === 'uv_express'),
  `${JSON.stringify(db.tables.draft[0]?.payload.route)}, ${await said()}`,
);
ride.vehicle = 'jeep';

// ------------------------------------------------ ends changed onto another route between two presses
// Another route between the same ends, told apart by its via, with neither way drawn yet.
const OTHER = { id: 'dddddddd-0000-4000-8000-000000000001', via: 'Quirino' };
const addOther = () => {
  const [headId, tailId] = SEED.stop.map((s) => s.id);
  db.tables.route.push({
    ...{ ...OTHER, signboard: null, mode: 'jeepney', is_loop: false, fare_note: null },
    ...{ fare_as_of: null, head_stop_id: headId, tail_stop_id: tailId, route_code: null },
    ...{ short_name: null, long_name: null, owner_id: 'owner', status: 'approved', revision: 1 },
  });
  db.tables.route_variant.push(
    ...[false, true].map((reversed) => ({
      ...{ id: `dddddddd-0000-4000-8000-00000000000${reversed ? 3 : 2}`, route_id: OTHER.id },
      ...{ reversed, shape: null, overview: null, control_points: [], segments: null },
      ...{ signboards: [], confidence: 'drawn', updated_at: iso(STARTED) },
      ...{ direction_name: null, origin_terminal: null, destination_terminal: null },
      ...{ borrowed_from: null, borrowed_part: null, borrowed_m: null },
    })),
  );
};
const via = (name) => page.getByLabel('Via (if applicable)').fill(name);
await publishFails(route);
const [first] = db.tables.draft;
addOther();
const publishFailsAgain = async () => {
  db.fault = (_method, table) => table === 'publish_draft';
  await publishForm();
  await waitFor(() => db.fault === null);
  await sidebar().getByRole('alert').first().waitFor();
};
await via(OTHER.via);
await publishFailsAgain();
const both = [...db.tables.draft];
check(
  'ends changed onto another route after a publish that failed: two drafts, each keeping the recording',
  both.length === 2 && both[0].id === first.id && db.tables.contribution_use.length === 2,
  `${state(route)}, ${await said()}`,
);
await via('');
await publishFailsAgain();
check(
  '  and changed back, still both',
  db.tables.draft.length === 2 && db.tables.contribution_use.length === 2,
  `${state(route)}, ${await said()}`,
);
withdraw();
await discardDrawing(page);
for (const [which, draft] of [...db.tables.draft].entries()) {
  // One at a time: they are the same line on the map.
  db.tables.draft = [draft];
  await visit(page, '');
  await route.open(page);
  const before = publishes();
  await approve();
  check(
    `  withdrawn, the ${which === 0 ? 'first' : 'second'} is refused`,
    (await says('contributor withdrew their consent')) &&
      publishes() === before &&
      route.published() === 0,
    state(route),
  );
  await discardDrawing(page);
}

// ------------------------------------------------ what a request that failed leaves behind
/** The draft opened from the map and approved once its ride is withdrawn. */
const isRefusedLater = async () => {
  withdraw();
  // What was published is the same line on the map.
  Object.assign(db.tables, { route: [], route_variant: [], route_stop: [] });
  await visit(page, '');
  await route.open(page);
  const before = publishes();
  await approve();
  return (await says('contributor withdrew their consent')) && publishes() === before;
};
await begin(route, addOther);
db.fault = (method, table) => method === 'POST' && table === 'contribution_use';
const asked = publishes();
await publishForm();
await says('Para could not record which recording it came from');
check(
  'a draft stored whose recording could not be recorded: it says so, and nothing is published',
  db.tables.draft.length === 1 && db.tables.contribution_use.length === 0 && publishes() === asked,
  `${state(route)}, ${await said()}`,
);
await via(OTHER.via);
await publishForm();
check(
  '  its ends changed onto another route, that one is published, and the draft left has its recording too',
  (await waitFor(() => route.published() === 1)) &&
    db.tables.draft.length === 1 &&
    db.tables.contribution_use.length === 2,
  `${state(route)}, ${await said()}`,
);
await sidebar().waitFor({ state: 'detached' });
check('  withdrawn, that draft is refused', await isRefusedLater(), state(route));
await discardDrawing(page);

await begin(route, addOther);
await via(OTHER.via);
await publishFailsAgain();
const drawnWays = () =>
  db.tables.draft
    .flatMap((draft) => draft.payload.directions)
    .filter((way) => way.shape)
    .map((way) => way.id);
/** The line turned round, back on it, and its details again. */
const reverse = async () => {
  await button('Back to the line').click();
  await page.getByRole('button', { name: 'Reverse' }).click();
  await openDetails(page);
};
const usedWays = () => db.tables.contribution_use.map((use) => use.subject_id);
const [out] = drawnWays();
await reverse();
db.fault = (_method, table) => table === 'save_draft';
await publishForm();
await waitFor(() => db.fault === null);
await sidebar().getByRole('alert').first().waitFor();
check(
  'a line turned round whose save fails: the draft is as it was, with its recording',
  `${drawnWays()}` === out && `${usedWays()}` === out,
  `${drawnWays()} drawn, ${usedWays()} used, ${await said()}`,
);
await publishFailsAgain();
check(
  '  pressed again, the line and its recording are the other way’s alone',
  drawnWays().length === 1 && drawnWays()[0] !== out && `${usedWays()}` === `${drawnWays()}`,
  `${drawnWays()} drawn, ${usedWays()} used, ${await said()}`,
);
await reverse();
await publishFailsAgain();
check(
  '  and turned back, the first way’s again, not refused as drawn already',
  `${drawnWays()}` === out && `${usedWays()}` === out,
  `${drawnWays()} drawn, ${usedWays()} used, ${await said()}`,
);

// ------------------------------------------------ published, and the answer lost
await begin(route);
let publishedAt = Infinity;
await page.route(/\/rpc\/publish_draft/, async (request) => {
  db.approve(db.tables.draft[0].id);
  publishedAt = db.log.length;
  await request.abort();
});
await publishForm();
await says('Check the map before you press Publish again');
check(
  'a publish that was made and never answered: the map reads its routes and hotspots again',
  await waitFor(() =>
    ['route_variant', 'stop'].every((table) =>
      db.log.slice(publishedAt).some((r) => r.method === 'GET' && r.table === table),
    ),
  ),
  `${state(route)}, ${await said()}`,
);
await via(OTHER.via);
await publishForm();
check(
  '  pressed again, whatever its ends, it says that it is on the map already and stores no second draft',
  (await says('This is on the map already')) && db.tables.draft.length === 0,
  `${state(route)}, ${await said()}`,
);
await page.unroute(/\/rpc\/publish_draft/);

check('no page error', errors.length === 0, errors.join(' | '));
await b.close();
tally();

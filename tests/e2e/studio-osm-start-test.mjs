// "Start from OSM route" in the studio (.scratch/osm-route-start/plan.md), signed in, against the
// save suites' stand-in for the database (lib/save-studio.mjs): the + menu's "Route from OSM", the
// picker's search, the route's card, a drawing seeded from the route's line with its one gap to
// check, the drawing kept over a reload, and its save a draft that publishes nothing; then, once
// approved, the undrawn way's tab → Start from an OSM route filling the route's empty slot, the toast
// saying the line runs the same way as the drawn one, and its save, the link to the relation
// refused, saying so with the draft kept; then the OSM routes page's table of the same files, its
// search and mode in the address, Back, Map back to the map, a route's drawer, and a drawing
// started from it, saved last as a new route linked to the relation (osm_route_link). The OSM route
// files are the suite's own: one route from Philcoa to UP - Ikot, two published hotspots, with an
// 82 m gap in it. The router has no roads here (save-studio answers every request with no route),
// so the line between the seeded points is drawn straight; the seeding, the gap and the save do
// not depend on the streets.
//
//   node tests/e2e/studio-osm-start-test.mjs     against http://localhost:5173
import { BASE, waitFor, waitForMapSettled } from './lib/harness.mjs';
import {
  approveAll,
  body,
  check,
  clickAt,
  px,
  directionsOf,
  done,
  draftOf,
  drawnPoints,
  go,
  drafted,
  finish,
  idle,
  log,
  page,
  pointsShown,
  saveButton,
  tables,
  writesSince,
} from './lib/save-studio.mjs';
import { endValue } from './lib/route-ends.mjs';

const PHILCOA = [121.053065, 14.654165];
const IKOT = [121.06234, 14.657689];
const LINE = [
  PHILCOA,
  [121.056, 14.6552],
  [121.0585, 14.6561],
  [121.0592, 14.6564],
  [121.061, 14.6571],
  IKOT,
];
/** seedPoints (src/features/studio/osm-routes/seed-points.ts) keeps 5 of LINE's 6: the 2-point run east of the gap is thinned. */
const SEEDED = 5;
const ID = 999001;

const header = {
  schema: 1,
  license: 'ODbL-1.0',
  attribution: '© OpenStreetMap contributors',
  extract_at: '2026-11-23T21:21:17Z',
};
const INDEX = {
  ...header,
  routes: [
    [
      ID,
      'jeepney',
      'T999',
      'Philcoa → UP Ikot (test)',
      'Philcoa',
      'UP - Ikot',
      'LTFRB National Capital Region',
      4,
      '2026-07-30',
      1,
      2,
      '',
      false,
      [PHILCOA, IKOT],
    ],
  ],
};
const ROUTE = {
  ...header,
  id: ID,
  kind: 'jeepney',
  ref: 'T999',
  name: 'Philcoa → UP Ikot (test)',
  from: 'Philcoa',
  to: 'UP - Ikot',
  network: 'LTFRB National Capital Region',
  operator: '',
  version: 4,
  last_edit: '2026-07-30',
  clipped: false,
  provenance: { 'source:ref': 'LTFRB Memorandum Circular 2022-067' },
  gaps: [[2, 82]],
  stops: [
    ['stop', ...PHILCOA, 'Philcoa'],
    ['stop_exit_only', ...IKOT, 'UP - Ikot'],
  ],
  line: LINE,
};

const asked = [];
await page.route(/\/data\/osm-routes\/v1\//, (route) => {
  const name = new URL(route.request().url()).pathname.split('/').pop();
  asked.push(name);
  const body = name === 'index.json' ? INDEX : name === `r${ID}.json` ? ROUTE : null;
  return body
    ? route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) })
    : route.fulfill({ status: 404, body: '' });
});

// ---- 1. The picker
await page.getByRole('button', { name: 'New route, terminal or hintuan' }).click();
await page.getByRole('menuitem', { name: /Route from OSM/ }).click();
const picker = page.getByRole('dialog', { name: 'Start from an OSM route' });
await picker.waitFor();
check(
  '"Route from OSM" opens the picker, its search ready to type in',
  await picker
    .getByLabel('Ref, name or relation id')
    .evaluate((field) => field === document.activeElement),
);
check(
  '  the picker reads the index once it opens, not before',
  asked.filter((n) => n === 'index.json').length === 1,
);
await picker.getByLabel('Ref, name or relation id').fill('T999');
const result = picker.getByRole('list', { name: 'OSM routes' }).getByRole('button');
await result.first().waitFor();
check(
  '  the ref finds the route, with its kind and its gap',
  (await result.count()) === 1 && /Jeepney · T999 · 1 gap$/m.test(await result.first().innerText()),
);
await picker.getByLabel('Ref, name or relation id').fill(`r${ID}`);
check('  so does its relation id', (await result.count()) === 1);
const isLineShown = async () =>
  ((await page.evaluate(() => window.__src('line-preview')))?.geometry?.coordinates.flat().length ??
    0) > 1;
await page.waitForTimeout(300);
const wasLineShown = await isLineShown();
await result.first().hover();
await page.getByTestId('preview-end').first().waitFor();
check(
  '  pointing at it shows its line on the map, with its ends',
  !wasLineShown && (await isLineShown()) && (await page.getByTestId('preview-end').count()) === 2,
  `${wasLineShown} before, ${await isLineShown()} after`,
);

// ---- 2. The card
await result.first().click();
await picker.getByRole('button', { name: 'Start drawing' }).waitFor();
const card = await picker.innerText();
check('the card reads the route’s own file', asked.includes(`r${ID}.json`));
check('  the chosen route keeps its line on the map', await isLineShown());
check(
  '  and says where it comes from: relation, version, the mapper’s source tag, the credit',
  [
    `Relation ${ID}`,
    'version 4',
    'source:ref: LTFRB Memorandum Circular 2022-067',
    '© OpenStreetMap contributors, ODbL',
  ].every((text) => card.includes(text)),
  card.replace(/\s+/g, ' ').slice(0, 200),
);
check(
  '  its history is linked on OpenStreetMap',
  (await picker.getByRole('link', { name: `Relation ${ID}` }).getAttribute('href')) ===
    `https://www.openstreetmap.org/relation/${ID}/history`,
);

// ---- 3. The drawing
const beforeDrawing = log.length;
await picker.getByRole('button', { name: 'Start drawing' }).click();
const hint = page.getByRole('region', { name: 'From an OSM route' });
await hint.waitFor();
check(
  'Start drawing closes the picker and begins a drawing',
  !(await picker.isVisible()) && (await page.getByRole('button', { name: 'Snap' }).count()) > 0,
);
check('  the line shown before the start goes with the picker', !(await isLineShown()));
await page.waitForTimeout(800);
check(
  `  seeded with ${SEEDED} control points from the route’s line`,
  (await pointsShown()) === SEEDED,
  `${await pointsShown()} points`,
);
check(
  '  the hint lists one place to check: the gap the router bridged',
  (await hint.innerText()).includes('Places to check · 1') &&
    (await hint.innerText()).includes('A 82 m gap in OSM’s line'),
);
check(
  '  and a dot marks it on the map, numbered 1 as its row is',
  (await page.getByTestId('osm-check-spot').count()) === 1 &&
    (await page.getByTestId('osm-check-spot').innerText()).trim() === '1',
);
const endFlag = (end) => page.locator(`[data-testid="drawing-end"][data-end="${end}"]`);
check(
  '  a Start flag and an End flag stand on the line’s two ends',
  (await endFlag('start').count()) === 1 && (await endFlag('end').count()) === 1,
);
check(
  '  the Start flag is a toggletip a keyboard reaches, saying its name is only likely',
  /^Start.*, about this end$/.test(
    (await endFlag('start').getByRole('button').getAttribute('aria-label')) ?? '',
  ),
);
const likelyEnds = async () =>
  (
    await hint.getByRole('list', { name: 'Likely ends' }).getByRole('listitem').allTextContents()
  ).flatMap((end) => /^[AB](.+) Likely (?:start|end)$/.exec(end)?.slice(1) ?? []);
const asSeeded = await likelyEnds();
await page.getByRole('button', { name: 'Reverse' }).click();
await page.waitForTimeout(300);
const turned = await likelyEnds();
await page.getByRole('button', { name: 'Reverse' }).click();
await page.waitForTimeout(300);
check(
  '  Reverse turns its likely names round with the line, and back again',
  asSeeded.length === 2 &&
    asSeeded[0] !== asSeeded[1] &&
    turned.join() === [...asSeeded].reverse().join() &&
    (await likelyEnds()).join() === asSeeded.join(),
  JSON.stringify([asSeeded, turned]),
);
check(
  '  nothing is written while drawing',
  writesSince(beforeDrawing).length === 0,
  writesSince(beforeDrawing)
    .map((w) => `${w.method} ${w.table}`)
    .join(', '),
);

// ---- 4. A reload keeps the drawing (draft.ts), as any drawing is kept
await page.reload({ waitUntil: 'load' });
await page.waitForFunction(() => window.__map && window.__map.loaded(), null, { timeout: 30000 });
await page.waitForTimeout(1500);
check(
  'a reload keeps the drawing, its points as they were',
  (await pointsShown()) === SEEDED,
  `${await pointsShown()} points`,
);

// ---- 5. The save is a draft, and publishes nothing
await done();
check(
  'Done opens the save panel, its ends at Philcoa and UP - Ikot',
  (await endValue(page, 'save-head')) !== '' && (await endValue(page, 'save-tail')) !== '',
);
const before = log.length;
const routesBefore = tables.route.length;
await saveButton().click();
await drafted();
const writes = writesSince(before);
const draft = tables.draft.find((d) => d.kind === 'route' && d.is_new === true);
check(
  'the save writes a new route draft',
  !!draft,
  writes.map((w) => `${w.method} ${w.table}`).join(', '),
);
check(
  '  and nothing published: no route row, no publish call',
  tables.route.length === routesBefore && !writes.some((w) => /publish/.test(w.table)),
);
// The reload in step 4 left the drawing but not where it came from (useOsmRouteStart holds that
// only while the page lasts): the hint is gone, and the save has no relation to link.
check(
  '  a drawing reloaded has forgotten its OSM route: no hint, no link written',
  (await hint.count()) === 0 && tables.osm_route_link.length === 0,
  JSON.stringify(tables.osm_route_link),
);

// ---- 6. The public page never asks for the OSM route files
const publicPage = await page.context().newPage();
const publicAsked = [];
publicPage.on('request', (request) => {
  if (request.url().includes('/data/osm-routes/')) publicAsked.push(request.url());
});
await publicPage.goto(`${BASE}/`, { waitUntil: 'load' });
await publicPage.waitForTimeout(3000);
check(
  'the public page never asks for an OSM route file',
  publicAsked.length === 0,
  publicAsked.join(', '),
);
await publicPage.close();

// ---- 7. The undrawn way's tab fills the route's empty slot from an OSM route
await approveAll();
const osmRoute = tables.route.find((r) => r.id === draft?.subject_id);
const slotId = directionsOf(osmRoute?.id).find((v) => v.shape === null)?.id;
check(
  'approved, the OSM route is one route and two directions, one of them an empty slot',
  !!slotId && directionsOf(osmRoute?.id).length === 2,
);
await go(LINE[1], 16);
await clickAt([(LINE[1][0] + LINE[2][0]) / 2, (LINE[1][1] + LINE[2][1]) / 2], 700);
const detail = page.getByTestId('route-line-detail');
await detail.waitFor();

// A detail open on the Playground waits under the OSM routes page and takes none of its Backs:
// the page's Back closes the page and leaves the detail, the next Back closes the detail. Here,
// where step 7 has just opened it (no drawing in progress), and probed as step 7 probes it.
const tapAt = [(LINE[1][0] + LINE[2][0]) / 2, (LINE[1][1] + LINE[2][1]) / 2];
/** What a failure needs: the map's layers under the tap, the element there, and what is open. */
const whatIsOpen = async () =>
  JSON.stringify(
    await page.evaluate((ll) => {
      const q = window.__map.project(ll);
      const layers = window.__map.queryRenderedFeatures([q.x, q.y]).map((f) => f.layer.id);
      const count = (id) => document.querySelectorAll(`[data-testid="${id}"]`).length;
      return {
        layers: [...new Set(layers)].slice(0, 6),
        drawing: count('draw-toolbar') + count('snap-draw') > 0,
        lineDetail: count('route-line-detail'),
        card: count('card'),
        chooser: count('chooser'),
        sidebar: count('sidebar'),
        view: new URL(window.location.href).search,
      };
    }, tapAt),
  );
const isDetailOpenBefore = (await detail.count()) > 0;
const openBefore = await whatIsOpen();
const osmTable = page.getByRole('table', { name: 'OSM routes' });
await page.getByRole('radio', { name: 'OSM routes' }).click({ force: true });
await osmTable.waitFor();
await page.goBack();
await osmTable.waitFor({ state: 'detached' });
await page.waitForTimeout(600);
const isDetailOpenAfterBack = (await detail.count()) > 0;
const openAfterBack = await whatIsOpen();
await page.goBack();
await page.waitForTimeout(600);
check(
  'a route’s detail open under the OSM routes page: Back closes the page and leaves it, Back again closes it',
  isDetailOpenBefore && isDetailOpenAfterBack && (await detail.count()) === 0,
  `before ${openBefore}; after Back ${openAfterBack}; after a second Back ${await whatIsOpen()}`,
);
// The detail again, for its undrawn way's tab.
await go(LINE[1], 16);
await clickAt(tapAt, 700);
await detail.waitFor();
await detail.getByRole('tab', { name: /^To / }).click();
await detail.getByRole('button', { name: 'Start from an OSM route' }).click();
await picker.waitFor();
check(
  "the undrawn way's tab → Start from an OSM route opens the same picker, the detail closed",
  (await picker.isVisible()) && !(await detail.isVisible()),
);
await picker.getByLabel('Ref, name or relation id').fill('T999');
await result.first().click();
await picker.getByRole('button', { name: 'Start drawing' }).click();
await hint.waitFor();
await page.waitForTimeout(800);
check(
  '  Start drawing seeds the slot from the route’s line, the other way faint underneath',
  (await pointsShown()) === SEEDED &&
    (await page.evaluate(() => window.__src('draw-outbound')))?.features.length === 3,
  `${await pointsShown()} points`,
);
const sameWay = (await page.getByTestId('draw-same-way').allInnerTexts()).join(' ');
check(
  '  the line runs the same way as the drawn one: the panel says so, nothing reversed',
  /This line runs the same way as (.+?), and the empty slot is for the other way\./.test(sameWay),
  sameWay,
);
await done();
// Saved with the database refusing the link, as it would for an account that is no longer an
// editor: the draft is stored first, so only the link is missing, and the toast says so.
const REFUSED_LINK = /\/rest\/v1\/osm_route_link/;
await page.route(REFUSED_LINK, (route) =>
  route.fulfill({
    status: 403,
    contentType: 'application/json',
    body: JSON.stringify({
      code: '42501',
      message: 'new row violates row-level security policy for table "osm_route_link"',
      details: null,
      hint: null,
    }),
  }),
);
const slotWrites = log.length;
await saveButton().click();
const isRefusalSaid = await waitFor(async () =>
  (await body()).includes(
    'The route is saved, but not that it came from OSM (this account may not record links).',
  ),
);
await page.unroute(REFUSED_LINK);
const slotDraft = draftOf('route', osmRoute?.id);
const slotDirections = slotDraft?.payload.directions ?? [];
check(
  '  saved, it is a draft of the same route that fills the slot: no new route, both ways drawn',
  slotDraft?.is_new === false &&
    slotDirections.length === 2 &&
    slotDirections.every((v) => v.shape) &&
    slotDirections.some((v) => v.id === slotId && v.reversed === true),
  writesSince(slotWrites)
    .map((w) => `${w.method} ${w.table}`)
    .join(', '),
);
check(
  '  its link refused, the toast says so in words: the draft above is saved all the same',
  isRefusalSaid,
  (await page.getByTestId('toast').allInnerTexts()).join(' '),
);

// ---- 8. The OSM routes page (.scratch/osm-routes-page): the same files, as a table
// The switch's radio is held by React, so a click asks for the page; it opens under the Studio
// bar, which stays, its OSM routes checked and focused.
await page.getByRole('radio', { name: 'OSM routes' }).click({ force: true });
await page.getByRole('heading', { name: 'OSM routes', level: 1 }).waitFor();
const osmOption = page.getByRole('radio', { name: 'OSM routes' });
check(
  'the map switch’s OSM routes opens the page under the switch, checked and focused, as a map is',
  new URL(page.url()).search === '?map=playground&view=osm-routes' &&
    (await osmOption.isChecked()) &&
    (await osmOption.evaluate((el) => el === document.activeElement)) &&
    (await page.getByRole('radiogroup', { name: 'Studio view' }).getByRole('radio').count()) === 4,
);
// The approved route linked to the relation, as a save from it would have linked it (step 1's
// drawing forgot its OSM route over the reload; step 7's link was refused on purpose).
tables.osm_route_link.push({
  osm_relation_id: ID,
  route_id: osmRoute?.id,
  osm_version: 4,
  linked_by: null,
  linked_at: '2026-12-03T00:00:00Z',
});
await page.goto(`${BASE}/studio/?view=osm-routes&q=T999`, { waitUntil: 'load' });
const table = page.getByRole('table', { name: 'OSM routes' });
await table.getByText('Philcoa → UP Ikot (test)').waitFor({ timeout: 15000 });
check(
  '?view=osm-routes opens the OSM routes page over the map, its search read from the address',
  (await table.getByRole('row').count()) === 2 &&
    (await page.getByRole('searchbox', { name: 'Search OSM routes' }).inputValue()) === 'T999',
);
check(
  '  the row says its gap, its stops and its last edit as "30 Jul 2026"',
  (await table.getByText('1 gap', { exact: true }).isVisible()) &&
    (await table.getByText('30 Jul 2026').isVisible()),
);
const osmRow = table.getByRole('row').filter({ hasText: 'Philcoa → UP Ikot (test)' });
const isRowInPara = await waitFor(
  async () => (await osmRow.getByText('In Para', { exact: true }).count()) === 1,
);
check(
  '  and that it is in Para: the approved route drawn from it is linked',
  isRowInPara,
  await osmRow.innerText(),
);
await page.goto(`${BASE}/studio/?view=osm-routes&q=T999&in-para=no`, { waitUntil: 'load' });
await page.getByText('No routes match these filters').waitFor({ timeout: 15000 });
const inParaChip = page.getByRole('button', { name: /In Para/ }).first();
check(
  '  In Para: No, from the address, hides it, the chip saying No',
  /No/.test(await inParaChip.innerText()),
  await inParaChip.innerText(),
);
await page.goto(`${BASE}/studio/?view=osm-routes&q=T999&in-para=yes`, { waitUntil: 'load' });
await table.getByText('Philcoa → UP Ikot (test)').waitFor({ timeout: 15000 });
check('  In Para: Yes keeps it', (await table.getByRole('row').count()) === 2);
await page.goto(`${BASE}/studio/?view=osm-routes&q=T999`, { waitUntil: 'load' });
await table.getByText('Philcoa → UP Ikot (test)').waitFor({ timeout: 15000 });
await page.getByRole('radiogroup', { name: 'Mode' }).getByText('Bus').click();
await page.getByText('No routes match these filters').waitFor();
check(
  '  a mode tab with none of the search: the empty state, the mode in the address',
  new URL(page.url()).searchParams.get('mode') === 'bus',
);
await page.goBack();
await table.getByText('Philcoa → UP Ikot (test)').waitFor();
check('  Back steps back to All', new URL(page.url()).searchParams.get('mode') === null);
await page.getByRole('radio', { name: 'Playground' }).click({ force: true });
await table.waitFor({ state: 'detached' });
const playgroundOption = page.getByRole('radio', { name: 'Playground' });
// The map is "there" once it settles: while its chevrons flow, loaded() is true in almost no frame
// (harness.mjs). The address, the switch and the focus change with the page, so they are read once.
await waitForMapSettled(page);
const playgroundShown = {
  isMapInAddress: new URL(page.url()).searchParams.get('map') === 'playground',
  isChecked: await playgroundOption.isChecked(),
  isSwitchFocused: await playgroundOption.evaluate((el) => el === document.activeElement),
};
check(
  '  Playground on the switch leaves the page for the map, there under it all along, the focus on the map’s switch',
  Object.values(playgroundShown).every(Boolean),
  JSON.stringify(playgroundShown),
);
// Back and Forward between the map and the page: the focus, left nowhere by each move, goes to
// the switch of the band that shows.
const isFocused = (locator) => locator.evaluate((el) => el === document.activeElement);
await page.getByRole('radio', { name: 'OSM routes' }).click({ force: true });
await table.waitFor();
await page.goBack();
await table.waitFor({ state: 'detached' });
const isMapSwitchFocusedOnBack = await isFocused(playgroundOption);
await page.goForward();
await table.waitFor();
check(
  '  Back to the map puts the focus on its switch, Forward to the page on the page’s',
  isMapSwitchFocusedOnBack && (await isFocused(page.getByRole('radio', { name: 'OSM routes' }))),
);
await page.getByRole('radio', { name: 'Playground' }).click({ force: true });
await table.waitFor({ state: 'detached' });

// The page over another map: opened from Public it keeps Public under it, and Public leaves it.
await page.getByRole('radio', { name: 'Public' }).click({ force: true });
await page.getByRole('radio', { name: 'OSM routes' }).click({ force: true });
await table.waitFor();
const overPublic = new URL(page.url()).search;
await page.getByRole('radio', { name: 'Public' }).click({ force: true });
await table.waitFor({ state: 'detached' });
check(
  '  opened over Public, the page keeps Public under it, and Public on its switch leaves it',
  overPublic === '?map=public&view=osm-routes' &&
    new URL(page.url()).search === '?map=public' &&
    (await page.getByRole('radio', { name: 'Public' }).isChecked()),
  `${overPublic} then ${new URL(page.url()).search}`,
);

// ---- 9. The drawer, and a Para route started from it. The page is opened over the Playground,
// where the drawing begins, so step 9b's panel is the map's under the page too.
await page.getByRole('radio', { name: 'Playground' }).click({ force: true });
await page.getByRole('radio', { name: 'OSM routes' }).click({ force: true });
await table.waitFor();
const row = table.getByRole('button', { name: 'Philcoa → UP Ikot (test)' });
await row.click();
const drawer = page.getByRole('complementary', { name: 'Philcoa → UP Ikot (test)' });
await drawer.waitFor();
check(
  'a row opens its drawer, focused, its route in the address, its gap measured from its file',
  (await drawer.evaluate((el) => el === document.activeElement)) &&
    new URL(page.url()).searchParams.get('route') === String(ID) &&
    (await drawer.getByText('1, of 82 m').isVisible()),
);
check(
  '  its In Para row names the Para route it was drawn as',
  await drawer.getByText('Drawn as Philcoa – UP - Ikot').isVisible(),
  (await drawer.innerText()).replace(/\s+/g, ' ').slice(-300),
);
await page.keyboard.press('Escape');
await drawer.waitFor({ state: 'detached' });
check(
  '  Escape closes it, the focus back on its row',
  await row.evaluate((el) => el === document.activeElement),
);
await row.click();
await drawer.getByRole('button', { name: 'Start a Para route from it' }).click();
await table.waitFor({ state: 'detached' });
await page.waitForTimeout(800);
check(
  '  "Start a Para route from it" leaves for the Playground, drawing from the route',
  new URL(page.url()).searchParams.get('map') === 'playground' &&
    !new URL(page.url()).searchParams.has('osm-start') &&
    (await pointsShown()) === SEEDED,
  `${await pointsShown()} points`,
);

// ---- 9b. A drawing's panel stands over the map; on the page the switch stays put, the table
// takes the whole width, and the picture is kept for a look.
const hasPanel = await page.getByTestId('route-panel').isVisible();
const mapSwitchBox = await page.getByRole('radiogroup', { name: 'Studio view' }).boundingBox();
await page.goBack();
await table.waitFor();
const pageSwitchBox = await page.getByRole('radiogroup', { name: 'Studio view' }).boundingBox();
const tableBox = await table.boundingBox();
await page.screenshot({ path: 'studio-osm-start-test-sidebar-page.png' });
const sameBox = ['x', 'y', 'width', 'height'].every(
  (side) => Math.abs((mapSwitchBox?.[side] ?? -1) - (pageSwitchBox?.[side] ?? -2)) < 1,
);
check(
  'with a drawing under way, the page’s switch stands where the map’s does; the table the whole width',
  hasPanel && sameBox && (tableBox?.x ?? 999) < 64,
  JSON.stringify({ hasPanel, mapSwitchBox, pageSwitchBox, tableX: tableBox?.x }),
);
await page.goForward();
await table.waitFor({ state: 'detached' });

// ---- 10. The map's keys rest while the page covers it. Each key would act on the map: a point
// added gives Ctrl+Z an edit, a point selected gives Delete one, and Snap gives D a change.
const tool = (name) =>
  page.getByTestId('snap-draw').getByRole('button', { name }).getAttribute('aria-pressed');
const selectedPoints = async () =>
  JSON.stringify(
    await page.evaluate(async () =>
      (await window.__src('draw-points')).features
        .filter((f) => f.properties.selected)
        .map((f) => f.properties.index),
    ),
  );
// Added in Draw, so no router is asked, under the map's right half: the hint stands over the middle,
// and the camera fits the route with its last point near the edge, so a point past it could land off
// the map.
await page.getByTestId('snap-draw').getByRole('button', { name: 'Draw' }).click();
const canvasBox = await page.locator('canvas.maplibregl-canvas').boundingBox();
await page.mouse.click(canvasBox.x + canvasBox.width * 0.75, canvasBox.y + canvasBox.height * 0.8);
await page.waitForTimeout(600);
await idle();
await page.getByTestId('snap-draw').getByRole('button', { name: 'Snap' }).click();
const pointsBefore = await pointsShown();
// One that the hint over the map's left side leaves in sight.
const hintNow = await page.getByRole('region', { name: 'From an OSM route' }).boundingBox();
const toSelect = await (async () => {
  for (const [index, at] of (await drawnPoints()).entries()) {
    const [x, y] = await px(at);
    const isInMap = x < 1280 - 24 && y > 140 && y < 800 - 24;
    if (index > 0 && isInMap && x > hintNow.x + hintNow.width + 24) return { index, at };
  }
  throw new Error('no drawn point stands clear of the hint');
})();
await clickAt(toSelect.at, 400);
const selectedBefore = await selectedPoints();
check(
  'a point added and one selected, Snap picked: something for each key to change',
  pointsBefore === SEEDED + 1 &&
    selectedBefore === `[${toSelect.index}]` &&
    (await tool('Snap')) === 'true',
  `${pointsBefore} points, selected ${selectedBefore}`,
);
await page.setViewportSize({ width: 390, height: 844 });
await page.goBack();
// A phone lists the routes as cards, under the drawer the page reopens over the whole of it.
const cards = page.locator('ul[aria-label="OSM routes"]');
await cards.waitFor();
check(
  'on a phone the page lists its routes as cards, with no table',
  (await cards.getByText('Philcoa → UP Ikot (test)').count()) === 1 &&
    (await cards.getByText('Needs work · 1 gap').count()) === 1 &&
    (await page.locator('main table').count()) === 0,
);
// Back is the page again, the bar's views menu on OSM routes (a phone's width); the page reopens
// the route's drawer and the focus goes there (or, with no drawer, to the views menu), never to
// the map waiting under the page, out of reach.
const viewsOnBack = page.getByRole('button', { name: 'Studio view, OSM routes' });
const isOsmCheckedOnBack = (await viewsOnBack.count()) === 1;
const isFocusOffTheMap = await waitFor(() =>
  page.evaluate(() => {
    const el = document.activeElement;
    if (!el || el === document.body || el.closest('[inert]')) return false;
    return el.closest('[data-testid="studio-top-bar"]') !== null || el.closest('aside') !== null;
  }),
);
// Where the focus is, named, for the check's detail.
const focusOnBack = await page.evaluate(() => {
  const el = document.activeElement;
  if (!el || el === document.body) return 'body';
  const label = el.getAttribute('aria-label') ?? el.textContent?.trim().slice(0, 40) ?? '';
  return `${el.tagName.toLowerCase()} "${label}" inert:${el.closest('[inert]') !== null}`;
});
// The shortcuts pressed where Back left the focus. Space and Enter are left out: on the views
// menu's button they open its menu, as they should.
for (const key of ['Control+z', 'Delete', 'd']) {
  await page.keyboard.press(key);
}
await page.waitForTimeout(300);
await page.goForward();
await cards.waitFor({ state: 'detached' });
await page.waitForTimeout(800);
check(
  'back on the page, the focus off the map (the drawer or the bar), Ctrl+Z, Delete and D leave the map as it was',
  isOsmCheckedOnBack &&
    isFocusOffTheMap &&
    (await page.getByRole('heading', { name: 'New route' }).isVisible()) &&
    (await pointsShown()) === pointsBefore &&
    (await selectedPoints()) === selectedBefore &&
    (await tool('Snap')) === 'true' &&
    !(await saveButton().isVisible()) &&
    (await page.locator('dialog[open]').count()) === 0,
  `${await pointsShown()} points, selected ${await selectedPoints()}, focus off the map ${isFocusOffTheMap} (${focusOnBack})`,
);
// Forward leaves the focus on what stands at the top: a phone hides the bar while a line is drawn, so
// on the way out of the card in its place. The shortcuts work there at once.
const isOnCard = await isFocused(page.locator('[data-draw-close]'));
const focusOnForward = await page.evaluate(() => {
  const el = document.activeElement;
  return `${el?.tagName.toLowerCase()} "${el?.getAttribute('aria-label') ?? ''}"`;
});
await page.keyboard.press('Control+z');
await page.waitForTimeout(600);
check(
  '  on the map again, Ctrl+Z undoes the added point at once, the focus on the drawing’s card: the keys rested',
  isOnCard && (await pointsShown()) === pointsBefore - 1,
  `${await pointsShown()} points, focus on ${focusOnForward}`,
);
await page.setViewportSize({ width: 1280, height: 800 });
// The studio learns of the wider window a frame later (a media query's change): done() presses the
// computer's Next, not the phone's just as it goes.
await page.getByTestId('draw-facts').or(page.getByTestId('line-runs')).first().waitFor();

// ---- 11. The drawing begun from the drawer, saved: a new route, linked under its draft's id to
// the relation it was drawn from, at the version drawn. Its ends are the approved route's: a via
// makes it a route of its own.
const draftsBefore = tables.draft.length;
await done();
await page.getByLabel('Via (if applicable)').fill('Katipunan');
await saveButton().click();
await drafted();
const newDraft = tables.draft.slice(draftsBefore).find((d) => d.kind === 'route' && d.is_new);
const linkOf = () => tables.osm_route_link.find((l) => l.route_id === newDraft?.subject_id);
const isLinked = await waitFor(async () => !!linkOf());
const link = linkOf();
check(
  'the drawer’s drawing saved is a new route draft, linked to its relation under the draft’s id',
  !!newDraft && isLinked && link?.osm_relation_id === ID && link?.osm_version === 4,
  JSON.stringify(tables.osm_route_link),
);

await finish('studio-osm-start-test.png');

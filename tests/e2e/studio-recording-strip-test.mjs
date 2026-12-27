// An opened recording's strip on the Contributors map, and taking a part of its ride, signed in as
// an editor against a stand-in for the database (lib/fake-studio-db.mjs): by mouse, by touch and by
// the keyboard. No router, no tiles, no account; the recordings are made up.
//
//   VITE_CONTRIBUTIONS=1 npm run dev     (in another terminal)
//   node tests/e2e/studio-recording-strip-test.mjs     against http://localhost:5173
//
// What it checks: the strip has everything along the recording in order, with where the phone lost
// its place; a place pointed at on the strip or on the map is lit on both and opens its card, which
// says the place, the time and the contributor's note; the keyboard lights a place as it reaches it
// and opens its card at Enter; Draw a hintuan here is on a stop flagged while riding and not on one
// flagged on foot, and asks the database first; a part's two ends move on the strip, on the map and
// in the fields, never under 200 m apart, and what is in it is counted; the map never pans under a
// handle; Use this part holds both ends while it asks, and begins a direction with no names; what is lit or taken is drawn as it is by
// then once the map has its WebGL context back; and a withdrawn recording takes its strip, its card
// and a part being taken with it.
import { chromium } from 'playwright';

import { discardDrawing } from './lib/discard-drawing.mjs';
import { BASE, bareStyle, harness, waitFor } from './lib/harness.mjs';
import { fakeStudioDb } from './lib/fake-studio-db.mjs';
import { signInAsEditor } from './lib/studio-session.mjs';

const { check, tally } = harness();

// ------------------------------------------------------------- the tables
const MINUTE = 60_000;
const START = Date.now() - 3 * 60 * MINUTE;
const iso = (ms) => new Date(ms).toISOString();
const at = (minute) => iso(START + minute * MINUTE);
const PHONE = 'aaaaaa01-0000-4000-8000-000000000001';
const [RIDE, OTHER] = [1, 2].map((n) => `c0000000-0000-4000-8000-00000000000${n}`);
const LNG = 121.05;
/** Ten minutes walked, 0.55 km, then fifty ridden at an even pace, 10 km, all due north. */
const latAt = (minute) => (minute <= 10 ? 14.6 + minute * 0.0005 : 14.605 + (minute - 10) * 0.0018);
/** One fix a minute, but for the four minutes from the 43rd that the phone lost its place. */
const MINUTES = Array.from({ length: 61 }, (_, n) => n).filter((n) => n <= 43 || n >= 47);
const trail = MINUTES.map((n) => [LNG, latAt(n)]);
/** Metres along the ride, 10,007 m long, at a minute. */
const rideM = (minute) => (minute - 10) * 200.15;

const upload = (id, line, over) => ({
  id,
  contributor_id: PHONE,
  started_at: at(0),
  ended_at: at(60),
  received_at: at(65),
  vehicle: 'jeep',
  start_name: 'Bahay',
  end_name: 'Terminal',
  description: null,
  distance_m: 10_560,
  moving_s: 3000,
  standing_s: 300,
  lost_s: 240,
  point_count: 1200,
  line: { type: 'LineString', coordinates: line },
  west: Math.min(...line.map(([x]) => x)),
  south: Math.min(...line.map(([, y]) => y)),
  east: Math.max(...line.map(([x]) => x)),
  north: Math.max(...line.map(([, y]) => y)),
  hidden_at: null,
  hidden_note: null,
  consent_withdrawn_at: null,
  fare_php: null,
  events: [],
  ...over,
});
const micro = (degrees) => Math.round(degrees * 1e6);
const batch = {
  contribution_id: RIDE,
  seq: 0,
  first_at: at(0),
  first_lat: micro(trail[0][1]),
  first_lng: micro(LNG),
  dt_ms: MINUTES.map((n, i) => (i === 0 ? 0 : (n - MINUTES[i - 1]) * MINUTE)),
  dlat: trail.map(([, lat], i) => (i === 0 ? 0 : micro(lat) - micro(trail[i - 1][1]))),
  dlng: trail.map(() => 0),
  accuracy_m: trail.map(() => 6),
};
const hinto = (seq, minute, seconds) => ({
  contribution_id: RIDE,
  seq,
  started_at: at(minute),
  seconds,
  lat: latAt(minute),
  lng: LNG,
});
const [x, y, r] = [LNG, latAt(20), 0.0004];
const hintuan = {
  id: '55555555-0000-4000-8000-000000000001',
  name: 'Philcoa',
  informal: 'Philcoa',
  aliases: [],
  note: null,
  created_at: '2026-10-01T00:00:00+00:00',
  kind: 'terminal',
  point: { type: 'Point', coordinates: [x, y] },
  area: {
    type: 'Polygon',
    coordinates: [
      [
        [x - r, y - r],
        [x + r, y - r],
        [x + r, y + r],
        [x - r, y + r],
        [x - r, y - r],
      ],
    ],
  },
  owner_id: 'owner',
  line: null,
};
const tables = () => ({
  contributor: [{ id: PHONE, name: null, blocked_at: null, block_note: null }],
  contribution: [
    upload(RIDE, trail, {
      events: [
        { kind: 'mode', at: at(0), to: 'walk' },
        { kind: 'mode', at: at(10), to: 'ride' },
        { kind: 'mark', at: at(5), note: 'Tawid dito' },
        { kind: 'mark', at: at(20), note: 'Many get off here' },
        { kind: 'mark', at: at(40) },
      ],
    }),
    // Across the ride at its middle, to be pressed while a part of it is taken.
    upload(
      OTHER,
      [
        [LNG - 0.02, latAt(35)],
        [LNG + 0.02, latAt(35)],
      ],
      { start_name: 'Kaliwa', end_name: 'Kanan', received_at: at(90) },
    ),
  ],
  point_batch: [batch],
  hinto: [hinto(0, 30, 120), hinto(1, 50, 180)],
  stop: [hintuan],
});

const b = await chromium.launch();
const errors = [];
/** The Contributors map in a window of its own, its recording opened. */
const visit = async (options) => {
  const context = await b.newContext({ reducedMotion: 'reduce', ...options });
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (msg) => {
    if (msg.type() === 'error' && !/Failed to load resource/.test(msg.text()))
      errors.push(msg.text().slice(0, 160));
  });
  await bareStyle(page);
  await signInAsEditor(page);
  const db = await fakeStudioDb(page, tables());
  await page.route(/router\.project-osrm\.org/, (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ code: 'NoRoute', routes: [] }),
    }),
  );
  await page.goto(`${BASE}/studio/?map=contributors`, { waitUntil: 'load' });
  await openRide(page);
  return { page, db, context };
};
const openRide = async (page) => {
  const row = page
    .getByRole('list', { name: 'Recordings' })
    .getByRole('button', { name: /^Bahay to Terminal/ });
  await row.click({ timeout: 30000 });
  await page.getByRole('region', { name: 'From start to end' }).waitFor({ timeout: 15000 });
  await page.waitForTimeout(400);
};
const stripOf = (page) => page.getByRole('region', { name: 'From start to end' });
const markOf = (page, name) => stripOf(page).getByRole('button', { name });
const cardOf = (page) => page.getByTestId('place-card');
const textOf = async (locator) => (await locator.innerText()).replace(/\s+/g, ' ');
const hasFocus = (locator) => locator.evaluate((el) => el === document.activeElement);
/** Where a point of the map is on the page. */
const onPage = (page, point) =>
  page.evaluate((lngLat) => {
    const { left, top } = window.__map.getContainer().getBoundingClientRect();
    const p = window.__map.project(lngLat);
    return { x: p.x + left, y: p.y + top };
  }, point);
const centre = async (locator) => {
  const box = await locator.boundingBox();
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};
/** The latitude lit on the map, or null. */
const litLat = (page) =>
  page.evaluate(async () => {
    const data = await window.__src('studio-contribution-lit');
    return data?.features?.[0]?.geometry.coordinates[1] ?? null;
  });
const isLitAt = (page, minute) =>
  waitFor(async () => Math.abs(((await litLat(page)) ?? 0) - latAt(minute)) < 1e-4, 4000);
const draftOf = (page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem('para.draft.v1') ?? 'null'));
const shot = (page, name) =>
  process.env.PARA_SHOTS
    ? page.screenshot({ path: `${process.env.PARA_SHOTS}/${name}.png` })
    : null;

// -------------------------------------------------------------- the strip
const { page, db } = await visit({ viewport: { width: 1280, height: 860 } });
const strip = stripOf(page);
const names = await strip
  .getByRole('button')
  .evaluateAll((marks) => marks.map((mark) => mark.getAttribute('aria-label')));
check(
  'the strip has the start, every stop flagged, every hinto and the end, in order',
  names.length === 7 &&
    [/^Bahay,/, /“Tawid dito”/, /^Philcoa, .*“Many get off here”/, /^Hinto, 2 min/, /No note$/]
      .concat([/^Hinto, 3 min/, /^Terminal,/])
      .every((said, i) => said.test(names[i])),
  names.join(' | '),
);
check(
  '  and says how each stretch was gone, and where the phone lost its place',
  /3 flagged stops, 2 hintos/.test(await textOf(strip)) &&
    ['Lakad 10 min', 'Sakay 33 min', 'No signal 4 min', 'Sakay 13 min'].join() ===
      (await strip.locator('ul').first().getByRole('listitem').allInnerTexts()).join(),
  await textOf(strip),
);
const onStrip = await strip.boundingBox();
const controls = await page.getByTestId('basemap').boundingBox();
check(
  "  the map's own controls stand above it",
  controls.y + controls.height <= onStrip.y,
  JSON.stringify({ controls, onStrip }),
);
check(
  'the list beside it has no button on every row: a place’s card has it',
  (await page.getByRole('button', { name: /^Draw a hintuan here/ }).count()) === 0,
);

// By mouse, from the strip.
await markOf(page, /^Philcoa/).hover();
await cardOf(page).waitFor({ timeout: 4000 });
check(
  'a mouse resting on a stop lights it on the map and opens its card, the note under the place',
  (await isLitAt(page, 20)) &&
    /^Philcoa Flagged at \d+:\d\d [AP]M · 2\.6 km along “Many get off here” Draw a hintuan here$/.test(
      await textOf(cardOf(page)),
    ),
  await textOf(cardOf(page)),
);
const pin = await onPage(page, [LNG, latAt(20)]);
const card = await cardOf(page).boundingBox();
check(
  '  the card over its pin, clear of the strip and of the pin',
  card.y + card.height < pin.y && card.y > 0 && card.x < pin.x && card.x + card.width > pin.x,
  JSON.stringify({ card, pin }),
);
await shot(page, 'strip-card');
await page.mouse.move(card.x + 40, card.y + 20);
await page.waitForTimeout(400);
check('  and stays as the mouse goes into it', await cardOf(page).isVisible());
await markOf(page, /^Hinto, 2 min/).click();
check(
  'a hinto pressed opens its own, with no note to read',
  (await waitFor(async () => /Hinto, 2 min, at/.test(await textOf(cardOf(page))))) &&
    !/note/i.test(await textOf(cardOf(page))),
  await textOf(cardOf(page)),
);
await markOf(page, /“Tawid dito”/).click();
check(
  'a stop flagged on foot has its note, and no hintuan to draw',
  (await waitFor(async () => /“Tawid dito”/.test(await textOf(cardOf(page))))) &&
    (await cardOf(page).getByRole('button').count()) === 1,
  await textOf(cardOf(page)),
);
await cardOf(page).getByRole('button', { name: 'Close' }).click();
check('  and closes', (await cardOf(page).count()) === 0);

// By mouse, from the map.
const noNote = await onPage(page, [LNG, latAt(40)]);
await page.mouse.move(noNote.x + 60, noNote.y);
await page.mouse.move(noNote.x, noNote.y, { steps: 4 });
await cardOf(page).waitFor({ timeout: 4000 });
const band = await centre(page.getByTestId('strip-lit'));
const mark = await centre(markOf(page, /No note$/));
check(
  'a pin pointed at on the map lights its place on the strip, and opens the same card',
  Math.abs(band.x - mark.x) < 2 && /No note Draw a hintuan here$/.test(await textOf(cardOf(page))),
  await textOf(cardOf(page)),
);
const flagged = await onPage(page, [LNG, latAt(20)]);
await page.mouse.click(flagged.x, flagged.y);
check(
  '  and one pressed opens its own, the recording still open',
  (await waitFor(async () => /^Philcoa/.test(await textOf(cardOf(page))))) &&
    (await strip.count()) === 1,
);
await page.keyboard.press('Escape');
check('  which Escape closes', await waitFor(async () => (await cardOf(page).count()) === 0));

// By the keyboard.
await page.mouse.move(640, 5);
await markOf(page, /^Bahay/).focus();
await page.keyboard.press('Tab');
await page.keyboard.press('Tab');
await page.waitForTimeout(400);
check(
  'the keyboard lights a place as it reaches it, and opens nothing yet',
  (await hasFocus(markOf(page, /^Philcoa/))) &&
    (await isLitAt(page, 20)) &&
    (await cardOf(page).count()) === 0,
);
await page.keyboard.press('Enter');
await cardOf(page).waitFor({ timeout: 4000 });
await page.keyboard.press('Tab');
const isCardNext = await cardOf(page).evaluate((el) => el.contains(document.activeElement));
await page.keyboard.press('Escape');
check(
  '  Enter opens its card with the focus in it, and Escape gives the focus back',
  isCardNext &&
    (await waitFor(async () => (await cardOf(page).count()) === 0)) &&
    (await waitFor(() => hasFocus(markOf(page, /^Philcoa/)))),
);

// Draw a hintuan here, on a stop flagged while riding.
const asks = () => db.log.filter((q) => /consent_withdrawn_at/.test(q.query ?? '')).length;
const askedBefore = asks();
await markOf(page, /^Philcoa/).click();
await cardOf(page).getByRole('button', { name: 'Draw a hintuan here' }).click();
await page.getByTestId('draw-toolbar').waitFor({ timeout: 10000 });
const box = await draftOf(page);
check(
  'Draw a hintuan here on a flagged stop asks the database, and begins a box round the stop',
  asks() > askedBefore &&
    box?.area?.kind === 'hintuan' &&
    box.controlPoints.length === 4 &&
    box.controlPoints.every(([, lat]) => Math.abs(lat - latAt(20)) < 0.001),
  JSON.stringify(box?.controlPoints),
);
await discardDrawing(page);
await page.getByText('Contributors', { exact: true }).click();
await openRide(page);

// ------------------------------------------------------------ take a part
const from = page.getByRole('textbox', { name: 'From (km)' });
const to = page.getByRole('textbox', { name: 'To (km)' });
const kmIn = async (field) => Number(await field.inputValue());
const ends = async () => [await kmIn(from), await kmIn(to)];
const handle = (which, where) =>
  page.getByRole('slider', { name: new RegExp(`^${which} of the part, on the ${where}`) });
const count = async () => textOf(page.locator('dl'));
const mapCentre = () => page.evaluate(() => window.__map.getCenter().toArray().join());

await page.getByRole('button', { name: 'Take a part' }).click();
const partPanel = page.getByRole('region', { name: 'Take a part', exact: true });
await partPanel.waitFor({ timeout: 5000 });
const wholeKm = (await ends())[1];
check(
  'Take a part begins with the whole ride, the walking not in it',
  (await kmIn(from)) === 0 &&
    Math.abs(wholeKm - 10.01) < 0.02 &&
    /Length 10\.01 km Stops flagged 2 Hintos 2/.test(await count()),
  `${await ends()} ${await count()}`,
);
/** Drags from the middle of a handle by some pixels, in steps, as a hand does. */
const drag = async (locator, dx, dy = 0) => {
  const { x: left, y: top } = await centre(locator);
  await page.mouse.move(left, top);
  await page.mouse.down();
  await page.mouse.move(left + dx / 2, top + dy / 2, { steps: 5 });
  await page.mouse.move(left + dx, top + dy, { steps: 5 });
  await page.mouse.up();
};
const track = await strip.count();
const partStrip = await page.getByRole('region', { name: 'Take a part of the line' }).boundingBox();
/** Pixels on the strip for a kilometre: the line is 28 short of the strip. */
const kmPx = (partStrip.width - 28) / wholeKm;
await drag(handle('Start', 'strip'), 3 * kmPx);
const afterStrip = await ends();
check(
  'by mouse, the strip’s handle moves the start, resting on a 50 m, and the counts follow',
  track === 0 &&
    Math.abs(afterStrip[0] - 3) < 0.06 &&
    Math.abs((afterStrip[0] * 1000) % 50) < 1 &&
    /Length 7\.01 km Stop flagged 1 Hintos 2/.test(await count()),
  `${afterStrip} ${await count()}`,
);
const centreBefore = await mapCentre();
const endAt = await onPage(page, [LNG, latAt(60)]);
const half = await onPage(page, [LNG, latAt(45)]);
await drag(handle('End', 'map'), 40, half.y - endAt.y);
const afterMap = await ends();
check(
  'by mouse, the map’s handle follows the line though the mouse is beside it, and the map stays',
  Math.abs(afterMap[1] - rideM(45) / 1000) < 0.06 &&
    afterMap[0] === afterStrip[0] &&
    (await mapCentre()) === centreBefore &&
    /Length 4 km Stop flagged 1 Hinto 1$/.test(await count()),
  `${afterMap} ${await count()}`,
);
/** Whether the ride's own line is drawn as what a part leaves out. */
const isLineGray = () =>
  page.evaluate(
    () => window.__map.getPaintProperty('studio-contribution-line', 'line-color') === '#abab9c',
  );
const drawnOnMap = await page.evaluate(async () => {
  const data = await window.__src('studio-contribution-part');
  const line = (data?.features?.[0] ?? data)?.geometry?.coordinates ?? [];
  return [line[0]?.[1], line.at(-1)?.[1]];
});
check(
  '  the part drawn between them, the rest gray',
  Math.abs(drawnOnMap[0] - latAt(25)) < 0.001 &&
    Math.abs(drawnOnMap[1] - latAt(45)) < 0.001 &&
    (await isLineGray()),
  JSON.stringify(drawnOnMap),
);
await shot(page, 'take-part');

// Another recording's line, pressed while a part is taken.
const across = await onPage(page, [LNG + 0.012, latAt(35)]);
await page.mouse.click(across.x, across.y);
await page.waitForTimeout(300);
check('a press on another recording’s line leaves the part as it was', await partPanel.isVisible());

// By the keyboard.
await handle('Start', 'strip').focus();
await page.keyboard.press('ArrowRight');
await page.keyboard.press('ArrowRight');
await page.keyboard.press('ArrowLeft');
const byStripKey = await kmIn(from);
await handle('Start', 'map').focus();
await page.keyboard.press('ArrowRight');
const byMapKey = await kmIn(from);
check(
  'by the keyboard, an arrow moves an end 50 m, on the strip and on the map, and pans nothing',
  Math.abs(byStripKey - afterStrip[0] - 0.05) < 1e-6 &&
    Math.abs(byMapKey - byStripKey - 0.05) < 1e-6 &&
    (await mapCentre()) === centreBefore,
  `${afterStrip[0]} ${byStripKey} ${byMapKey}`,
);
await handle('Start', 'strip').focus();
await page.keyboard.press('End');
const shortest = await ends();
await page.keyboard.press('ArrowRight');
check(
  '  and stops 200 m from the other end',
  Math.abs(shortest[1] - shortest[0] - 0.2) < 0.011 && (await kmIn(from)) === shortest[0],
  `${shortest}`,
);
await drag(handle('End', 'strip'), -300);
check('  as a drag does', (await kmIn(to)) === shortest[1], `${await ends()}`);

await from.fill('2,6');
await from.press('Enter');
await to.fill('99');
await to.press('Enter');
check(
  'typed, a comma counts as a point, and too far is brought back and said',
  (await kmIn(from)) === 2.6 &&
    (await kmIn(to)) === wholeKm &&
    /Moved to 10\.01 km/.test(await textOf(partPanel)),
  `${await ends()}`,
);
await to.fill('dulo');
await to.press('Tab');
check(
  '  and what is no distance is asked again, the part unmoved',
  (await to.getAttribute('aria-invalid')) === 'true' &&
    (await handle('End', 'strip').getAttribute('aria-valuetext')) === '10.01 km',
);
const useButton = (page) => page.getByRole('button', { name: /^Use this part/ });
check(
  '  Use this part does not work meanwhile, and says why',
  (await useButton(page).isDisabled()) &&
    /To \(km\) is not a distance/.test(await textOf(partPanel)),
);
await handle('End', 'strip').focus();
await page.keyboard.press('ArrowLeft');
check(
  '  until its handle moves the end instead',
  (await useButton(page).isEnabled()) &&
    (await to.getAttribute('aria-invalid')) === null &&
    (await kmIn(to)) < wholeKm,
);
await to.fill('8');
await to.press('ArrowUp');
await to.press('ArrowDown');
await to.fill('8');
await to.press('Enter');

await page.getByRole('button', { name: 'Cancel' }).click();
check(
  'Cancel gives the recording back whole, with its strip',
  (await waitFor(async () => (await strip.count()) === 1)) &&
    (await hasFocus(page.getByRole('heading', { name: 'Bahay to Terminal' }))) &&
    (await page.evaluate(() => !window.__map.getSource('studio-contribution-part'))),
);
await page.getByRole('button', { name: 'Take a part' }).click();
await from.fill('2');
await from.press('Enter');
await to.fill('6');
await to.press('Enter');
/** Keeps the question whether the recording may still be drawn from unanswered, until let go. */
const holdAnswer = async () => {
  const held = Promise.withResolvers();
  const isAsked = Promise.withResolvers();
  const pattern = /\/rest\/v1\/contribution\?.*consent_withdrawn_at/;
  await page.route(pattern, async (route) => {
    isAsked.resolve();
    await held.promise;
    await route.fallback();
  });
  await page.getByRole('button', { name: 'Use this part · 4 km' }).click();
  await isAsked.promise;
  // The question can leave a moment before the page draws its lock (TanStack Query hands `isPending`
  // on in a batch), sooner than a hand could reach a handle: the checks start from the locked page.
  await waitFor(() => from.isDisabled());
  return async () => {
    held.resolve();
    await page.unroute(pattern);
  };
};
const letGoOfCancelled = await holdAnswer();
await page.getByRole('button', { name: 'Cancel' }).click();
await letGoOfCancelled();
await page.waitForTimeout(600);
check(
  'Use this part cancelled before it is answered begins nothing',
  (await page.getByTestId('draw-toolbar').count()) === 0 && (await strip.count()) === 1,
);
await page.getByRole('button', { name: 'Take a part' }).click();
await from.fill('2');
await from.press('Enter');
await to.fill('6');
await to.press('Enter');
const letGo = await holdAnswer();
await drag(handle('Start', 'strip'), kmPx);
await drag(handle('End', 'map'), 0, 60);
for (const where of ['strip', 'map']) {
  await handle('Start', where).focus();
  await page.keyboard.press('ArrowRight');
}
check(
  'while it asks, neither end moves, on the strip, on the map or in the fields',
  `${await ends()}` === '2,6' && (await from.isDisabled()) && (await to.isDisabled()),
  `${await ends()}`,
);
await letGo();
await page.getByTestId('draw-toolbar').waitFor({ timeout: 10000 });
const taken = await draftOf(page);
const [first, last] = [taken.controlPoints[0][1], taken.controlPoints.at(-1)[1]];
check(
  'Use this part begins a direction with that part of the line',
  Math.abs(first - latAt(20)) < 1e-4 && Math.abs(last - latAt(40)) < 1e-4 && !taken.area,
  `${first} ${last}`,
);
const hint = page.getByRole('region', { name: 'From the recording' });
check(
  '  and gives its ends no names, for they are not the recording’s',
  !/Bahay|Terminal/.test((await hint.count()) ? await hint.innerText() : ''),
);
await discardDrawing(page);

// ------------------------------------------------ the map's WebGL context lost, and given back
await page.getByText('Contributors', { exact: true }).click();
await openRide(page);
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
/** The part on the map, from which latitude to which, and whether the line under it is gray. */
const partOnMap = () =>
  page.evaluate(async () => {
    const data = await window.__src('studio-contribution-part');
    const line = (data?.features?.[0] ?? data)?.geometry?.coordinates ?? [];
    const under = window.__map.getPaintProperty('studio-contribution-line', 'line-color');
    return {
      from: line[0]?.[1] ?? null,
      to: line.at(-1)?.[1] ?? null,
      isGray: under === '#abab9c',
    };
  });
await markOf(page, /^Philcoa/).click();
await loseContext();
await markOf(page, /No note$/).click();
const saysNoNote = async () => /No note/.test(await textOf(cardOf(page)));
check(
  "with the map's context lost, a place's card still opens from the strip",
  await waitFor(saysNoNote),
);
await giveContextBack();
check('  and its place is the one lit once it is back', await isLitAt(page, 40));
await loseContext();
await page.getByRole('button', { name: 'Take a part' }).click();
await from.fill('2');
await from.press('Enter');
await to.fill('6');
await to.press('Enter');
await giveContextBack();
check(
  '  a part taken meanwhile is drawn as it is by then, over the line left gray, and nothing is lit',
  (await waitFor(async () => {
    const part = await partOnMap();
    return (
      Math.abs(part.from - latAt(20)) < 1e-4 && Math.abs(part.to - latAt(40)) < 1e-4 && part.isGray
    );
  })) && (await litLat(page)) === null,
  JSON.stringify(await partOnMap()),
);
await loseContext();
await giveContextBack();
check(
  '  nor is one drawn before lost with it: it is drawn again',
  await waitFor(async () => {
    const part = await partOnMap();
    return (
      Math.abs(part.from - latAt(20)) < 1e-4 && Math.abs(part.to - latAt(40)) < 1e-4 && part.isGray
    );
  }),
  JSON.stringify(await partOnMap()),
);
await loseContext();
await page.getByRole('button', { name: 'Cancel' }).click();
await giveContextBack();
check(
  '  and one left meanwhile does not come back with it',
  await waitFor(async () => {
    const part = await partOnMap();
    return part.from === null && !part.isGray;
  }),
  JSON.stringify(await partOnMap()),
);

// ---------------------------------- a place under the strip, or off the map, opened from it
/** Opens the stop at Philcoa from the strip, the map first moved to have it at a point of the page. */
const openFrom = async (spot) => {
  await page.evaluate(
    ([lngLat, { x, y }]) => {
      const { left, top } = window.__map.getContainer().getBoundingClientRect();
      window.__map.jumpTo({ center: lngLat, zoom: 15 });
      const now = window.__map.project(lngLat);
      window.__map.panBy([now.x + left - x, now.y + top - y], { animate: false });
    },
    [[LNG, latAt(20)], spot],
  );
  await markOf(page, /^Philcoa/).click();
  await cardOf(page).waitFor({ timeout: 4000 });
};
/** The place, its card, the strip under them and the panel beside them, on the page. */
const roomOf = async () => ({
  pin: await onPage(page, [LNG, latAt(20)]),
  card: await cardOf(page).boundingBox(),
  strip: await strip.boundingBox(),
});
const isWhole = ({ pin: spot, card: over, strip: under }) =>
  over.x >= under.x &&
  over.x + over.width <= 1280 &&
  over.y >= 0 &&
  over.y + over.height <= under.y &&
  spot.x > under.x &&
  spot.x < 1280 &&
  spot.y > 0 &&
  spot.y < under.y;
for (const [where, spot] of [
  ['under the strip', await centre(strip)],
  ['off the map', { x: 5000, y: -3000 }],
]) {
  await openFrom(spot);
  check(
    `a place ${where} opened from the strip is brought out, its card whole beside it`,
    await waitFor(async () => isWhole(await roomOf()), 6000),
    JSON.stringify(await roomOf()),
  );
  await cardOf(page).getByRole('button', { name: 'Close' }).click();
}

// ------------------------------------------------------ consent withdrawn
const ride = db.tables.contribution.find((c) => c.id === RIDE);
await markOf(page, /^Philcoa/).click();
await cardOf(page).waitFor({ timeout: 4000 });
ride.consent_withdrawn_at = iso(Date.now());
await cardOf(page).getByRole('button', { name: 'Draw a hintuan here' }).click();
check(
  'a hintuan from a recording withdrawn meanwhile begins nothing, and its strip and card go',
  (await waitFor(
    async () =>
      (await strip.count()) === 0 &&
      (await cardOf(page).count()) === 0 &&
      (await litLat(page)) === null,
  )) &&
    (await page.getByTestId('draw-toolbar').count()) === 0 &&
    /no longer available/.test(await textOf(page.locator('body'))),
);

// Again with a part being taken, in a page that remembers nothing.
ride.consent_withdrawn_at = null;
const LONG_NOTE = 'Dito bumababa ang marami, sa tapat ng malaking puno. '.repeat(60).trim();
ride.events[3].note = LONG_NOTE;
await page.reload({ waitUntil: 'load' });
await openRide(page);
const longMark = markOf(page, /^Philcoa/);
const longName = await longMark.getAttribute('aria-label');
await longMark.click();
await cardOf(page).waitFor({ timeout: 4000 });
check(
  'a long note is cut in its mark’s name on the strip, and whole on its card',
  /“Dito bumababa .*…”$/.test(longName) &&
    longName.length < 100 &&
    (await textOf(cardOf(page))).includes(LONG_NOTE),
  longName,
);
await cardOf(page).getByRole('button', { name: 'Close' }).click();
await page.getByRole('button', { name: 'Take a part' }).click();
await partPanel.waitFor({ timeout: 5000 });
ride.consent_withdrawn_at = iso(Date.now());
await page.getByRole('button', { name: /^Use this part/ }).click();
check(
  '  nor does a part of it: the handles, the part and the strip go, and nothing is drawn',
  (await waitFor(
    async () => (await partPanel.count()) === 0 && (await page.getByRole('slider').count()) === 0,
  )) &&
    (await strip.count()) === 0 &&
    (await partOnMap()).from === null &&
    (await page.getByTestId('draw-toolbar').count()) === 0 &&
    (await page.getByRole('heading', { name: 'Bahay to Terminal' }).isVisible()),
);
const other = await onPage(page, [LNG + 0.012, latAt(35)]);
await page.mouse.click(other.x, other.y);
check(
  '  and another recording is opened by a press on its line',
  await waitFor(() => page.getByRole('heading', { name: 'Kaliwa to Kanan' }).isVisible()),
);

// ---------------------------------------------------------- on a phone
const phone = await visit({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
});
const touch = await phone.context.newCDPSession(phone.page);
/** One finger from a handle's middle by some pixels. */
const swipe = async (locator, dx, dy = 0) => {
  const { x: left, y: top } = await centre(locator);
  const send = (type, points) =>
    touch.send('Input.dispatchTouchEvent', { type, touchPoints: points });
  await send('touchStart', [{ x: left, y: top }]);
  for (let step = 1; step <= 10; step++) {
    await send('touchMove', [{ x: left + (dx * step) / 10, y: top + (dy * step) / 10 }]);
    await phone.page.waitForTimeout(20);
  }
  await send('touchEnd', []);
};
const panel = phone.page.getByRole('complementary', { name: 'Contributors' });
check(
  'on a phone the strip is in the panel',
  (await panel.getByRole('region', { name: 'From start to end' }).count()) === 1,
);
await markOf(phone.page, /^Philcoa/).tap();
await cardOf(phone.page).waitFor({ timeout: 4000 });
const phoneCard = await cardOf(phone.page).boundingBox();
await phone.page.waitForTimeout(400);
const sheet = await panel.boundingBox();
const phonePin = await onPage(phone.page, [LNG, latAt(20)]);
check(
  '  a stop tapped takes the sheet’s place, whole on the screen, its pin on the map clear of it',
  phoneCard.y >= sheet.y &&
    phoneCard.y + phoneCard.height <= 844 &&
    phonePin.y > 0 &&
    phonePin.y < sheet.y,
  JSON.stringify({ phoneCard, sheet, phonePin }),
);
await shot(phone.page, 'strip-phone');
await cardOf(phone.page).getByRole('button', { name: 'Back to the recording' }).tap();
await phone.page.getByRole('button', { name: 'Take a part' }).tap();
const phoneFrom = phone.page.getByRole('textbox', { name: 'From (km)' });
const phoneTo = phone.page.getByRole('textbox', { name: 'To (km)' });
const slider = (which, where) =>
  phone.page.getByRole('slider', { name: new RegExp(`^${which} of the part, on the ${where}`) });
await slider('Start', 'strip').scrollIntoViewIfNeeded();
await phone.page.waitForTimeout(400);
const scrolled = () => panel.evaluate((el) => el.querySelector('.overflow-y-auto')?.scrollTop ?? 0);
const scrollBefore = await scrolled();
await swipe(slider('Start', 'strip'), 80, 30);
const phonePart = Number(await phoneFrom.inputValue());
check(
  'by touch, the strip’s handle moves the start, and the panel does not scroll under it',
  phonePart > 2 && phonePart < 3 && (await scrolled()) === scrollBefore,
  `${phonePart} km`,
);
const phoneCentre = () => phone.page.evaluate(() => window.__map.getCenter().toArray().join());
const stillAt = await phoneCentre();
const top = await onPage(phone.page, [LNG, latAt(60)]);
const lower = await onPage(phone.page, [LNG, latAt(45)]);
await swipe(slider('End', 'map'), 10, lower.y - top.y);
check(
  '  and the map’s handle the end, the map staying',
  Math.abs(Number(await phoneTo.inputValue()) - rideM(45) / 1000) < 0.15 &&
    (await phoneCentre()) === stillAt,
  `${await phoneTo.inputValue()} km`,
);
await shot(phone.page, 'take-part-phone');
await phoneTo.fill('dulo');
await phoneTo.press('Enter');
await slider('Start', 'strip').scrollIntoViewIfNeeded();
const whyNot = await phone.page
  .getByRole('alert')
  .filter({ hasText: /^To \(km\) is not a distance/ })
  .boundingBox();
const usePart = await useButton(phone.page).boundingBox();
check(
  '  a distance typed wrong is said right over the fixed buttons, wherever the panel is scrolled',
  (await useButton(phone.page).isDisabled()) &&
    whyNot.y + whyNot.height <= usePart.y &&
    usePart.y - (whyNot.y + whyNot.height) < 16 &&
    usePart.y + usePart.height <= 844,
  JSON.stringify({ whyNot, usePart }),
);

check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
await b.close();
tally();

// The browser's Back, and Android's, on the public map: it takes the card on
// show away, one card at a time, and only with no card open does it leave the
// page. The map file is a made-up one, served in place of the real index, so
// no database is read: a loop round a block near UP Diliman with two hintuan
// boxes on it, and for the route list a second loop on the same streets.
//
//   npm run dev                          (in another terminal)
//   node tests/e2e/back-test.mjs
//   PARA_NO_TILES=1 node tests/e2e/back-test.mjs   no basemap tiles (a sandbox)
//
// What it proves, on a phone, each time from a page opened after a blank one,
// so that Back with no card open has somewhere to leave to: a trip opened on
// its own closes on Back and the page stays; Back again leaves. A trip opened
// from a place's card steps back to the card, the card closes on the next
// Back, and the one after leaves (in a build with VITE_HOTSPOT_TAPS, where a
// box opens its card). The same from the route list. A card closed
// by its own ✕ leaves no Back behind it. The address never changes. And on an Android phone,
// the install prompt waits for the commuter: none while they type, hold a finger down or have a
// card open, and once let go, none before the page has been left alone a moment. On the same
// made-up map, the trip card's votes (ADR 0017): the route's confidence level from the published
// map's votes, "Is this route right?" leading to Account signed out, and signed in a vote sent
// with a renewed token, changed with another tap, and refused offline or by the Worker in words.
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
import { BASE, bareStyle, emptyMapPoint, harness, waitFor } from './lib/harness.mjs';
import { RENEWED, REFRESH_TOKEN, standInVotes, storedSession } from './lib/vote-stand-in.mjs';

const NO_TILES = !!process.env.PARA_NO_TILES;
const { check, tally } = harness();

// ------------------------------------------------------------------ the fixture
const published = JSON.parse(readFileSync('public/data/index.v6.json', 'utf8'));
const SCHEMA = Number(
  /MAP_FILE_SCHEMA = (\d+);/.exec(
    readFileSync('src/features/routes/published/map-file.ts', 'utf8'),
  )?.[1],
);

// The block, going round clockwise from its south-west corner.
const RING = [
  [121.07, 14.65],
  [121.07, 14.656],
  [121.078, 14.656],
  [121.078, 14.65],
  [121.07, 14.65],
];
const M_LAT = 111_000;
const M_LNG = 111_000 * Math.cos((14.654 * Math.PI) / 180);
const metresOf = (line) =>
  line
    .slice(1)
    .reduce(
      (sum, p, i) => sum + Math.hypot((p[0] - line[i][0]) * M_LNG, (p[1] - line[i][1]) * M_LAT),
      0,
    );

const PLACES = [
  { id: 'back-stop-1', name: 'Palma Hall', at: [121.07, 14.652] },
  { id: 'back-stop-2', name: 'Sunken Garden', at: [121.0765, 14.656] },
];
const [PALMA] = PLACES;

const box = ({ id, name, at }) => {
  const d = 0.0003;
  const [x, y] = at;
  return {
    id,
    name,
    informal: name,
    aliases: [],
    kind: 'hintuan',
    point: { type: 'Point', coordinates: at },
    area: {
      type: 'Polygon',
      coordinates: [
        [
          [x - d, y - d],
          [x + d, y - d],
          [x + d, y + d],
          [x - d, y + d],
          [x - d, y - d],
        ],
      ],
    },
    note: 'a made-up box for back-test',
    created_at: '2026-11-11T00:00:00+00:00',
  };
};

const loop = (id, signboard, line) => ({
  variant: {
    id,
    route_id: `${id}-route`,
    direction_name: signboard,
    origin_terminal: null,
    destination_terminal: null,
    reversed: false,
    confidence: 'drawn',
    overview: { type: 'LineString', coordinates: line },
    metres: Math.round(metresOf(line)),
    signboards: [],
    route: {
      id: `${id}-route`,
      signboard,
      long_name: null,
      mode: 'jeepney',
      fare_note: null,
      head_stop_id: null,
      tail_stop_id: null,
      via: null,
      name: signboard,
      is_loop: true,
    },
  },
  lineFile: { schema: 2, id, shape: { type: 'LineString', coordinates: line } },
});
const IKOT = loop('back-ikot', 'UP – Ikot', RING);
const TOKI = loop('back-toki', 'UP – Toki', [...RING].reverse());

/** The made-up map: these loops and the two boxes, each loop linked to both, and any votes. */
const fixtureOf = (loops, routeVotes) => ({
  ...published,
  schema: SCHEMA,
  route_votes: routeVotes,
  variants: loops.map((l) => l.variant),
  stops: PLACES.map(box),
  links: loops.flatMap((l) =>
    PLACES.map((p, i) => ({ route_variant_id: l.variant.id, stop_id: p.id, stop_sequence: i + 1 })),
  ),
});

// ---------------------------------------------------------------------- helpers
const browser = await chromium.launch();
const json = (body) => ({
  status: 200,
  contentType: 'application/json',
  body: JSON.stringify(body),
});

/** An Android phone's Chrome: the install prompt listens for an offer only there (install-offer.ts). */
const ANDROID =
  'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';

/** A phone on the made-up map, reached from a blank page: where Back leaves to. */
const phone = async (loops, { userAgent, routeVotes } = {}) => {
  const context = await browser.newContext({
    viewport: { width: 393, height: 852 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    ...(userAgent ? { userAgent } : {}),
  });
  await context.route(/\/data\/index\.v\d+\.json(\?.*)?$/, (route) =>
    route.fulfill(json(fixtureOf(loops, routeVotes))),
  );
  for (const l of loops)
    await context.route(new RegExp(`/data/lines/${l.variant.id}\\.json`), (route) =>
      route.fulfill(json(l.lineFile)),
    );
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  if (NO_TILES) await bareStyle(page);
  await page.goto('about:blank');
  await page.goto(`${BASE}/`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__map?.loaded(), null, { timeout: 30000 });
  await page.waitForFunction(
    () =>
      (document.querySelector('[data-directions]')?.getAttribute('data-directions') ?? '0') !== '0',
    null,
    { timeout: 30000 },
  );
  // The map's own first framing of the routes may still be settling: wait it out.
  await page.waitForTimeout(1500);
  await page.evaluate(() => {
    window.__map.jumpTo({ center: [121.074, 14.653], zoom: 14.3 });
  });
  await page.waitForFunction(() => !window.__map.isMoving(), null, { timeout: 15000 });
  await page.waitForTimeout(400);
  return { context, page, errors };
};

const screenOf = (page, [lng, lat]) =>
  page.evaluate(
    ([x, y]) => {
      const p = window.__map.project([x, y]);
      return { x: p.x, y: p.y };
    },
    [lng, lat],
  );
/** A tap on the block's west edge, away from its boxes. */
const tapLine = async (page) => {
  const at = await screenOf(page, [121.07, 14.654]);
  await page.touchscreen.tap(at.x, at.y);
};
/** A tap inside a box, once it is drawn: the boxes reach the map after the routes. */
const tapBox = async (page, place) => {
  const at = await screenOf(page, place.at);
  await page.waitForFunction(
    ([x, y]) =>
      window.__map.queryRenderedFeatures([x, y], { layers: ['saved-stops-fill'] }).length > 0,
    [at.x, at.y],
    { timeout: 15000 },
  );
  await page.touchscreen.tap(at.x, at.y);
};

const TRIP = '[data-testid="trip"]';
const PLACE = '[data-testid="card"]:not([hidden]) [data-testid="card-place"]';
const LIST = '[data-testid="chooser"]:not([hidden])';
const shown = (page, selector) => page.locator(selector).count();
const gone = (page, selector) =>
  page.waitForFunction((s) => !document.querySelector(s), selector, { timeout: 15000 });
/**
 * The card on show raised off Low, where a tap on a row only raises it. The handle's own handler,
 * as a tap would reach it: the route list draws no handle, and keeps the button for a keyboard.
 */
const raise = async (page, card) => {
  await page
    .locator(card)
    .first()
    .getByTestId('dock-handle')
    .evaluate((el) => el.click());
  await page.waitForTimeout(400);
};
/** Still Para's map, at the address it opened on. */
const onPara = async (page) =>
  page.url() === `${BASE}/` && (await page.locator('[data-directions]').count()) === 1;
/** Back, as the browser's button and Android's do it. */
const back = async (page) => {
  await page.goBack();
  await page.waitForTimeout(400);
};

// ------------------------------------------------------- 1. a trip opened on its own
{
  const { context, page, errors } = await phone([IKOT]);
  await tapLine(page);
  await page.locator(TRIP).waitFor({ timeout: 15000 });
  check('a trip opens with the address as it was', page.url() === `${BASE}/`, page.url());

  await back(page);
  await gone(page, TRIP);
  check('Back closes the trip', (await shown(page, TRIP)) === 0);
  check('  and the page is still the map, at the same address', await onPara(page), page.url());

  await back(page);
  check('with no card open, Back leaves the page', page.url() === 'about:blank', page.url());
  check('no page errors', errors.length === 0, errors.join('; '));
  await context.close();
}

// ----------------------------------------------- 2. a trip opened from a place's card
// The place's card is opened by a tap on its box, which a build without hotspot taps
// (VITE_HOTSPOT_TAPS) does not take.
{
  const { context, page, errors } = await phone([IKOT]);
  if ((await page.locator('[data-hotspot-taps="on"]').count()) === 0) {
    console.log(
      "SKIP  Back on a trip opened from a place's card, then on the card: hotspot taps are off in this build (VITE_HOTSPOT_TAPS)",
    );
  } else {
    await tapBox(page, PALMA);
    await page.locator(PLACE).waitFor({ timeout: 15000 });
    await raise(page, '[data-testid="card"]');
    await page.locator('[data-testid="card-item"]').first().tap();
    await page.locator(TRIP).waitFor({ timeout: 15000 });

    await back(page);
    await gone(page, TRIP);
    check(
      "Back on a trip opened from a place's card closes the trip",
      (await shown(page, TRIP)) === 0,
    );
    check("  and the place's card is back", (await shown(page, PLACE)) === 1);
    check('  on the map still', await onPara(page), page.url());

    await back(page);
    await gone(page, PLACE);
    check("Back again closes the place's card", (await shown(page, PLACE)) === 0);
    check('  on the map still', await onPara(page), page.url());

    await back(page);
    check('and the next Back leaves the page', page.url() === 'about:blank', page.url());
  }
  check('no page errors', errors.length === 0, errors.join('; '));
  await context.close();
}

// ------------------------------------------------- 3. a trip opened from the route list
{
  const { context, page, errors } = await phone([IKOT, TOKI]);
  await tapLine(page);
  await page.locator(LIST).waitFor({ timeout: 15000 });
  await raise(page, LIST);
  await page.locator('button[data-testid="chooser-item"]').first().tap();
  await page.locator(TRIP).waitFor({ timeout: 15000 });

  await back(page);
  await gone(page, TRIP);
  check(
    'Back on a trip opened from the route list closes the trip',
    (await shown(page, TRIP)) === 0,
  );
  check('  and the list is back', (await shown(page, LIST)) === 1);

  await back(page);
  await gone(page, LIST);
  check('Back again closes the list', (await shown(page, LIST)) === 0);
  check('  on the map still', await onPara(page), page.url());

  await back(page);
  check('and the next Back leaves the page', page.url() === 'about:blank', page.url());
  check('no page errors', errors.length === 0, errors.join('; '));
  await context.close();
}

// ------------------------------------- 4. a card closed by the page, not by Back
{
  const { context, page, errors } = await phone([IKOT]);
  await tapLine(page);
  await page.locator(TRIP).waitFor({ timeout: 15000 });
  // A trip has no ✕ (the owner, 2026-11-21): the empty map tapped closes one with nothing behind.
  const empty = await emptyMapPoint(page);
  if (!empty) throw new Error('no empty map in sight to tap');
  await page.touchscreen.tap(empty.x, empty.y);
  await gone(page, TRIP);
  await page.waitForTimeout(400);
  check('the empty map tapped closes the trip, on the map still', await onPara(page), page.url());

  await back(page);
  check(
    'and leaves no Back behind it: the first Back leaves the page',
    page.url() === 'about:blank',
    page.url(),
  );
  check('no page errors', errors.length === 0, errors.join('; '));
  await context.close();
}

// ------------------------- 5. the install prompt waits for the commuter to be idle
// The prompt opens once the map is drawn and no card is open, after the commuter has left the
// page alone for IDLE_BEFORE_PROMPT_MS (commuter-idle.ts): never while someone types, holds a
// finger down or has a card open. Chrome's offer (`beforeinstallprompt`) is sent by the test, as
// Chrome sends it to an installable page; an Android phone's page only listens for it.
const IDLE_MS = Number(
  /IDLE_BEFORE_PROMPT_MS = ([\d_]+);/
    .exec(readFileSync('src/features/published-map/commuter-idle.ts', 'utf8'))?.[1]
    .replaceAll('_', ''),
);
const PROMPT = '[data-testid="install-prompt"]';
/** Chrome's install offer, as it reaches the page. */
const offerInstall = (page) =>
  page.evaluate(() => {
    const offer = new Event('beforeinstallprompt', { cancelable: true });
    Object.assign(offer, {
      prompt: () => Promise.resolve(),
      userChoice: Promise.resolve({ outcome: 'dismissed' }),
    });
    window.dispatchEvent(offer);
  });
/** Whether the prompt shows at any moment in the next `ms`, looked for every 100 ms. */
const promptShownWithin = async (page, ms) => {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if ((await shown(page, PROMPT)) > 0) return true;
    await page.waitForTimeout(100);
  }
  return (await shown(page, PROMPT)) > 0;
};
/** The map's opening drawn, streets and routes: what the prompt waits for first. */
const mapSettled = (page) =>
  page.waitForFunction(() => window.__map.loaded() && !window.__map.isMoving(), null, {
    timeout: 15000,
  });

// 5a. Typing in a field, then the field still focused, then let go.
{
  const { context, page, errors } = await phone([IKOT], { userAgent: ANDROID });
  await mapSettled(page);
  // A text field as the page's place search is one; a build without it (VITE_PLACE_SEARCH) has
  // none of its own, so the test brings one.
  await page.evaluate(() => {
    const field = document.createElement('input');
    field.id = 'typed-into';
    field.setAttribute('aria-label', 'Search');
    field.style.cssText = 'position:fixed;top:8px;left:8px;z-index:1000';
    document.body.append(field);
  });
  await page.locator('#typed-into').tap();
  await offerInstall(page);
  let isShownWhileTyping = false;
  for (let i = 0; i < 12 && !isShownWhileTyping; i++) {
    await page.keyboard.type('a');
    isShownWhileTyping = await promptShownWithin(page, 500);
  }
  check('no install prompt while the commuter types in a focused field', !isShownWhileTyping);
  check(
    '  nor while the field keeps the focus, typing paused',
    !(await promptShownWithin(page, IDLE_MS + 2000)),
  );
  await page.evaluate(() => document.getElementById('typed-into')?.blur());
  const isEarly = await promptShownWithin(page, IDLE_MS - 1000);
  const isShown = !isEarly && (await promptShownWithin(page, 4000));
  check(
    `  the field let go, it opens once the page is left alone ${IDLE_MS / 1000} s`,
    !isEarly && isShown,
    `early ${isEarly}, shown ${isShown}`,
  );
  check('no page errors', errors.length === 0, errors.join('; '));
  await context.close();
}

// 5b. A card open: none while it is; the card closed, the wait starts again.
{
  const { context, page, errors } = await phone([IKOT], { userAgent: ANDROID });
  await mapSettled(page);
  await tapLine(page);
  await page.locator(TRIP).waitFor({ timeout: 15000 });
  await offerInstall(page);
  check(
    'no install prompt while a card is open, the commuter idle',
    !(await promptShownWithin(page, IDLE_MS + 3000)),
  );
  await back(page);
  await gone(page, TRIP);
  const isEarly = await promptShownWithin(page, IDLE_MS - 1000);
  const isShown = !isEarly && (await promptShownWithin(page, 4000));
  check(
    '  the card closed, it opens once the page is left alone',
    !isEarly && isShown,
    `early ${isEarly}, shown ${isShown}`,
  );
  check('no page errors', errors.length === 0, errors.join('; '));
  await context.close();
}

// 5c. A finger held down (a sheet or the map being dragged slowly): none until it lifts.
{
  const { context, page, errors } = await phone([IKOT], { userAgent: ANDROID });
  await mapSettled(page);
  await offerInstall(page);
  const empty = await emptyMapPoint(page);
  if (!empty) throw new Error('no empty map in sight to hold');
  await page.mouse.move(empty.x, empty.y);
  await page.mouse.down();
  check(
    'no install prompt while a finger is held down',
    !(await promptShownWithin(page, IDLE_MS + 3000)),
  );
  await page.mouse.up();
  const isEarly = await promptShownWithin(page, IDLE_MS - 1000);
  const isShown = !isEarly && (await promptShownWithin(page, 4000));
  check(
    '  lifted, it opens once the page is left alone, with its own words',
    !isEarly &&
      isShown &&
      (await page.locator(PROMPT).getByRole('heading', { name: 'Welcome to Para' }).count()) === 1,
    `early ${isEarly}, shown ${isShown}`,
  );
  check('no page errors', errors.length === 0, errors.join('; '));
  await context.close();
}

// ------------------------------- 6. the trip card's votes (ADR 0017), on the same made-up map
// The route's confidence level for everyone, from the published map's votes; "Is this route
// right?" signed out, then signed in against the Worker's stand-in (lib/vote-stand-in.mjs).
const VOTES = { [IKOT.variant.route_id]: { yes: 5, maybe: 1, no: 0 } };
const VOTES_ROW = '[data-testid="trip-votes"]';
/** The contributor page signing in or renewing in another tab: its session stored, and said. */
const signIn = (page, text) =>
  page.evaluate((stored) => {
    localStorage.setItem('para.contributor-auth', stored);
    window.dispatchEvent(new window.StorageEvent('storage', { key: 'para.contributor-auth' }));
  }, text);
/** The trip opened and raised whole, its votes at its foot in view. */
const openVotes = async (page) => {
  await tapLine(page);
  await page.locator(TRIP).waitFor({ timeout: 15000 });
  const card = page.locator('[data-testid="card"]').first();
  for (let i = 0; i < 3 && (await card.getAttribute('data-snap')) !== 'full'; i++) {
    await raise(page, '[data-testid="card"]');
  }
  const row = page.locator(VOTES_ROW);
  await row.waitFor({ timeout: 15000 });
  await row.scrollIntoViewIfNeeded();
  return row;
};
const statusOf = (row) => row.getByRole('status').innerText();
{
  const { context, page, errors } = await phone([IKOT], { routeVotes: VOTES });
  const worker = await standInVotes(context);
  const row = await openVotes(page);
  check(
    "the trip shows its route's confidence level to everyone, in words and with its votes",
    (await row.getByTestId('route-confidence').innerText()).includes(
      'Most riders say this route is right · 6 votes',
    ),
    await row.innerText(),
  );
  check(
    '  signed out, "Is this route right?" leads to Account, with no answers to tap',
    (await row.getByRole('link', { name: 'Sign in' }).getAttribute('href')) === '/contribute/' &&
      (await row.getByRole('button', { name: 'Yes' }).count()) === 0,
  );

  // Signed in on the contributor page, its token spent: renewed through the Worker, then sent.
  await signIn(page, storedSession({ seconds: 0 }));
  await row.getByRole('button', { name: 'Yes' }).waitFor({ timeout: 5000 });
  await row.getByRole('button', { name: 'Yes' }).click();
  await waitFor(async () => (await statusOf(row)).startsWith('Thanks'));
  const stored = await page.evaluate(() =>
    JSON.parse(localStorage.getItem('para.contributor-auth')),
  );
  check(
    'signed in, Yes is sent with a renewed token, the old one spent and the new one stored',
    worker.refreshes.join() === REFRESH_TOKEN &&
      worker.votes.length === 1 &&
      worker.votes[0].answer === 'yes' &&
      worker.votes[0].routeId === IKOT.variant.route_id &&
      worker.votes[0].token === RENEWED.access_token &&
      stored.refresh_token === RENEWED.refresh_token &&
      stored.user.email === RENEWED.user.email,
    JSON.stringify({ refreshes: worker.refreshes, votes: worker.votes }),
  );
  check(
    '  Yes shows pressed, and the row says how to change it',
    (await row.getByRole('button', { name: 'Yes' }).getAttribute('aria-pressed')) === 'true' &&
      (await statusOf(row)).includes('tap another answer to change it'),
    await statusOf(row),
  );
  await row.getByRole('button', { name: 'No' }).click();
  await waitFor(async () => worker.votes.length === 2);
  await waitFor(async () => (await statusOf(row)).includes('you said No'));
  check(
    '  tapping No changes it: sent once, No pressed and Yes not',
    worker.votes[1]?.answer === 'no' &&
      (await row.getByRole('button', { name: 'No' }).getAttribute('aria-pressed')) === 'true' &&
      (await row.getByRole('button', { name: 'Yes' }).getAttribute('aria-pressed')) === 'false',
  );

  await context.setOffline(true);
  await row.getByRole('button', { name: 'Maybe' }).click();
  await waitFor(async () => (await statusOf(row)).includes('offline'));
  check(
    'offline, Maybe is not sent: the row says so and what to do, and No stays the answer',
    worker.votes.length === 2 &&
      (await statusOf(row)).includes('Try again once') &&
      (await row.getByRole('button', { name: 'No' }).getAttribute('aria-pressed')) === 'true',
    await statusOf(row),
  );
  await context.setOffline(false);
  check('no page errors', errors.length === 0, errors.join('; '));
  await context.close();
}
{
  // The Worker cannot take votes (a Preview, or the database away): said plainly, nothing pressed.
  const { context, page, errors } = await phone([IKOT]);
  await standInVotes(context, { answer: () => 'unavailable' });
  await signIn(page, storedSession());
  const row = await openVotes(page);
  check(
    'with fewer than 5 votes in the published map, no confidence level shows',
    (await row.getByTestId('route-confidence').count()) === 0,
  );
  await row.getByRole('button', { name: 'Maybe' }).click();
  await waitFor(async () => (await statusOf(row)).includes("couldn't be sent"));
  check(
    'a vote the Worker cannot take says so and to try again, and shows no answer as taken',
    (await statusOf(row)).includes('Try again in a moment') &&
      (await row.getByRole('button', { name: 'Maybe' }).getAttribute('aria-pressed')) === 'false',
    await statusOf(row),
  );
  check('no page errors', errors.length === 0, errors.join('; '));
  await context.close();
}

await browser.close();
tally();

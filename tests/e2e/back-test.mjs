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
// box opens its card). The same from the route list. The trip's own back button goes where Back
// does and leaves no Back behind it, and a tap on the map while a trip is open, wherever it lands,
// changes neither the trip nor what it goes back to. A place opened over a trip by its End's name
// gives the trip back however its card is closed, and a route opened on that card goes back to the
// card first. The address never changes. And on an Android phone,
// the install prompt waits for the commuter: none while they type, hold a finger down or have a
// card open, and once let go, none before the page has been left alone a moment.
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
import { BASE, bareStyle, emptyMapPoint, harness, tripBack } from './lib/harness.mjs';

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

const loop = (id, signboard, line, places = PLACES) => ({
  places,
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
// A route of its own, off the block to the east: what a tap may land on while another's trip is open.
const ELSEWHERE_X = 121.0795;
const ELSEWHERE = loop(
  'back-elsewhere',
  'Katipunan – Ikot',
  [
    [ELSEWHERE_X, 14.65],
    [ELSEWHERE_X, 14.658],
    [121.084, 14.658],
    [121.084, 14.65],
    [ELSEWHERE_X, 14.65],
  ],
  [],
);

// A route of two ends on the block's west and north roads, Palma Hall to Sunken Garden, both ways:
// its ends' names on the map open their places.
const [, GARDEN] = PLACES;
const DIRECT_LINE = [PALMA.at, RING[1], GARDEN.at];
const directWay = (id, name, isReversed) => {
  const line = isReversed ? DIRECT_LINE.toReversed() : DIRECT_LINE;
  const way = loop(id, name, line, isReversed ? PLACES.toReversed() : PLACES);
  way.variant.route_id = 'back-direct-route';
  way.variant.reversed = isReversed;
  way.variant.route = {
    ...way.variant.route,
    id: 'back-direct-route',
    signboard: null,
    name: 'Palma Hall – Sunken Garden',
    head_stop_id: PALMA.id,
    tail_stop_id: GARDEN.id,
    is_loop: false,
  };
  return way;
};
const DIRECT = [
  directWay('back-direct', 'Palma Hall → Sunken Garden', false),
  directWay('back-direct-return', 'Sunken Garden → Palma Hall', true),
];

/** The made-up map: these loops and the two boxes, each loop linked to its own. */
const fixtureOf = (loops) => ({
  ...published,
  schema: SCHEMA,
  variants: loops.map((l) => l.variant),
  stops: PLACES.map(box),
  links: loops.flatMap((l) =>
    l.places.map((p, i) => ({
      route_variant_id: l.variant.id,
      stop_id: p.id,
      stop_sequence: i + 1,
    })),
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
const phone = async (loops, { userAgent } = {}) => {
  const context = await browser.newContext({
    viewport: { width: 393, height: 852 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    ...(userAgent ? { userAgent } : {}),
  });
  await context.route(/\/data\/index\.v\d+\.json(\?.*)?$/, (route) =>
    route.fulfill(json(fixtureOf(loops))),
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
/** What the open trip is and where its sheet stands; null with none. */
const tripNow = (page) =>
  page.evaluate((sel) => {
    const card = document.querySelector(sel)?.closest('[data-testid="card"]:not([hidden])');
    return card ? `${card.getAttribute('aria-label')} at ${card.getAttribute('data-snap')}` : null;
  }, TRIP);
/**
 * Fingers on the map where an open trip must take none: its own line, another route's hidden line
 * and the empty map. What each left of the trip, a tap that met something other than the map said
 * so.
 */
const strayTaps = async (page) => {
  const spots = {
    'its own line': await screenOf(page, [121.078, 14.6535]),
    "another route's place": await screenOf(page, [ELSEWHERE_X, 14.6555]),
    'the empty map': await emptyMapPoint(page),
  };
  const after = {};
  for (const [name, at] of Object.entries(spots)) {
    const isOnMap =
      !!at &&
      (await page.evaluate(
        ({ x, y }) => document.elementFromPoint(x, y) === window.__map.getCanvas(),
        at,
      ));
    if (isOnMap) await page.touchscreen.tap(at.x, at.y);
    await page.waitForTimeout(500);
    after[name] = isOnMap ? await tripNow(page) : 'the map not under the finger';
  }
  return after;
};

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

// ---------------------------- 4. the trip's own back button, and taps that are not it
// 4a. Opened from the route list: stray taps, the button to the list, and Back to the same place.
{
  const { context, page, errors } = await phone([IKOT, TOKI, ELSEWHERE]);
  await tapLine(page);
  await page.locator(LIST).waitFor({ timeout: 15000 });
  await raise(page, LIST);
  const listed = await page.locator(LIST).innerText();
  const openRow = async () => {
    await page.locator('button[data-testid="chooser-item"]').first().tap();
    await page.locator(TRIP).waitFor({ timeout: 15000 });
    await page.waitForTimeout(600);
  };
  await openRow();
  const opened = await tripNow(page);
  const strayed = await strayTaps(page);
  check(
    'a trip from the route list: a tap on its line, on another route and on the empty map leave it as it is',
    !!opened && Object.values(strayed).every((now) => now === opened),
    JSON.stringify({ opened, strayed }),
  );
  check(
    '  its back button says where it goes',
    (await tripBack(page).getAttribute('aria-label')) === 'Back to the route list',
    String(await tripBack(page).getAttribute('aria-label')),
  );
  await tripBack(page).tap();
  await gone(page, TRIP);
  check(
    '  and goes back to the list, as it was',
    (await shown(page, LIST)) === 1 && (await page.locator(LIST).innerText()) === listed,
  );
  check('  the button gone with the trip', (await tripBack(page).count()) === 0);

  await page.waitForTimeout(400);
  await openRow();
  await strayTaps(page);
  await back(page);
  await gone(page, TRIP);
  check(
    "after the same taps the phone's Back lands on that list too",
    (await shown(page, LIST)) === 1 && (await page.locator(LIST).innerText()) === listed,
  );
  check('no page errors', errors.length === 0, errors.join('; '));
  await context.close();
}

// 4b. Opened from its line: the plain map.
{
  const { context, page, errors } = await phone([IKOT, ELSEWHERE]);
  await tapLine(page);
  await page.locator(TRIP).waitFor({ timeout: 15000 });
  await page.waitForTimeout(600);
  const opened = await tripNow(page);
  const strayed = await strayTaps(page);
  check(
    'a trip opened from its line: the same taps leave it as it is',
    !!opened && Object.values(strayed).every((now) => now === opened),
    JSON.stringify({ opened, strayed }),
  );
  check(
    '  its back button says it goes to the map',
    (await tripBack(page).getAttribute('aria-label')) === 'Back to the map',
    String(await tripBack(page).getAttribute('aria-label')),
  );
  // A double tap: the second lands where the button was, which must open nothing. It
  // is sent from the page as soon as the first is answered, on what is then under the finger: a
  // second tap from here could come late on a busy runner, after the button's place is let go.
  await page.evaluate(() => {
    window.addEventListener(
      'click',
      (e) =>
        setTimeout(() => {
          const under = document.elementFromPoint(e.clientX, e.clientY);
          window.__secondTap = under?.closest('button')?.getAttribute('aria-label') ?? 'no button';
          under?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        }),
      { once: true },
    );
  });
  await tripBack(page).tap();
  await gone(page, TRIP);
  await page.waitForTimeout(600);
  check(
    '  pressed twice over, it closes the trip to the plain map: no list, and nothing else opened',
    (await onPara(page)) &&
      (await shown(page, LIST)) === 0 &&
      (await page.locator('[role="dialog"]:not([hidden])').count()) === 0 &&
      (await page.evaluate(() => window.__secondTap)) === 'no button',
    `${page.url()}, the second tap on ${await page.evaluate(() => window.__secondTap)}`,
  );

  await back(page);
  check(
    'and leaves no Back behind it: the first Back leaves the page',
    page.url() === 'about:blank',
    page.url(),
  );
  check('no page errors', errors.length === 0, errors.join('; '));
  await context.close();
}

// 4c. Its End's name tapped: the place's card over it, which gives the trip back however it is
// closed, turned round and at the height it was left; and a route opened on that card.
{
  const { context, page, errors } = await phone([IKOT, ...DIRECT]);
  const press = (locator) => locator.first().evaluate((el) => el.click());
  const settled = async () => {
    await page.waitForFunction(() => !window.__map.isMoving(), null, { timeout: 15000 });
    await page.waitForTimeout(500);
  };
  /** The trip on show, the way it goes and the top of its sheet; null with none. */
  const tripStands = () =>
    page.evaluate((sel) => {
      const card = document.querySelector(sel)?.closest('[data-testid="card"]:not([hidden])');
      return card
        ? `${card.getAttribute('aria-label')} at ${Math.round(card.getBoundingClientRect().top)}`
        : null;
    }, TRIP);
  const openPlace = async () => {
    await page
      .locator(`[data-testid="end-title"][data-name="${GARDEN.name}"] button [data-part="name"]`)
      .tap();
    await page.locator(PLACE).waitFor({ timeout: 15000 });
    await settled();
  };
  await tapLine(page);
  await page.locator(LIST).waitFor({ timeout: 15000 });
  await press(page.locator(`${LIST} [data-testid="chooser-item"][data-direction^="back-direct"]`));
  await page.locator(TRIP).waitFor({ timeout: 15000 });
  await press(page.getByTestId('trip-ends-switch'));
  await settled();
  const left = await tripStands();

  const tapMap = async (at) => {
    const isMap =
      !!at &&
      (await page.evaluate(
        ({ x, y }) => document.elementFromPoint(x, y) === window.__map.getCanvas(),
        at,
      ));
    if (!isMap) throw new Error(`the map is not under the finger at ${JSON.stringify(at)}`);
    await page.touchscreen.tap(at.x, at.y);
  };
  /**
   * Where a line is under the bare map: along the block's north road, clear of names and controls.
   * The camera leaves that road in the middle of the map a card at its opening height shows, which
   * the raised card then covers: the map is moved, as a finger would, until the road is just over
   * the card's top, and a point is one only once a line is drawn there.
   */
  const clearLinePoint = async () => {
    const found = await page
      .waitForFunction(
        ([[west, lat], [east]]) => {
          const m = window.__map;
          const card = document.querySelector('[data-testid="card"]:not([hidden])');
          const wantedY = card.getBoundingClientRect().top - 40;
          const roadY = m.project([west, lat]).y;
          if (Math.abs(roadY - wantedY) > 2) {
            m.panBy([0, roadY - wantedY], { animate: false });
            return null;
          }
          for (let lng = west; lng < east; lng += 0.0001) {
            const { x, y } = m.project([lng, lat]);
            const isBare = document.elementFromPoint(x, y) === m.getCanvas();
            const lines = isBare
              ? m.queryRenderedFeatures([x, y], { layers: ['saved-routes-hit'] })
              : [];
            if (lines.length > 0) return { x, y };
          }
          return null;
        },
        [RING[1], RING[2]],
        { timeout: 15000 },
      )
      .catch(() => null);
    return found ? found.jsonValue() : null;
  };
  const closes = {
    'the empty map': async () => tapMap(await emptyMapPoint(page)),
    "another route's line": async () => tapMap(await clearLinePoint()),
    '✕': () => press(page.locator('[data-testid="card"]').getByRole('button', { name: 'Close' })),
    Escape: () => page.keyboard.press('Escape'),
    Back: () => page.goBack(),
  };
  const stands = {};
  for (const [name, close] of Object.entries(closes)) {
    await openPlace();
    // At another height than the trip's, which the trip must not take.
    await raise(page, '[data-testid="card"]');
    await close();
    await page
      .locator(TRIP)
      .waitFor({ timeout: 5000 })
      .catch(() => {});
    await settled();
    stands[name] = await tripStands();
    if (stands[name] === null) break;
    // The place's name back in sight, and off its own sheet, for the next: the view from before the
    // sheet was raised, which the map went with (sheet-follow.ts), so its padding goes too.
    await page.evaluate(() => {
      const padding = { top: 0, bottom: 0, left: 0, right: 0 };
      window.__map.jumpTo({ center: [121.074, 14.653], zoom: 14.3, padding });
    });
    await settled();
  }
  check(
    "a place's card over a trip gives the trip back as it was left, however it is closed",
    !!left &&
      Object.keys(stands).length === Object.keys(closes).length &&
      Object.values(stands).every((now) => now === left),
    JSON.stringify({ left, stands }),
  );

  await openPlace();
  await press(page.locator('[data-testid="card-item"][data-direction="back-ikot"]'));
  await page.locator(TRIP).waitFor({ timeout: 15000 });
  check(
    "a route opened on that card: its back button says it goes to the place's card",
    (await tripBack(page).getAttribute('aria-label')) === 'Back to the place',
    String(await tripBack(page).getAttribute('aria-label')),
  );
  await tripBack(page).tap();
  await gone(page, TRIP);
  check('  and does', (await shown(page, PLACE)) === 1);
  await back(page);
  await settled();
  const first = await tripStands();
  check('  the card then goes back to the trip it was opened over', first === left, String(first));
  await tripBack(page).tap();
  await gone(page, TRIP);
  check('  and that one to the list it was picked from', (await shown(page, LIST)) === 1);
  await page.waitForTimeout(400);
  await back(page);
  await gone(page, LIST);
  check('  one Back then closes the list, the page still the map', await onPara(page), page.url());
  await back(page);
  check('  and the next leaves the page', page.url() === 'about:blank', page.url());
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

await browser.close();
tally();

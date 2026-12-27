// The studio's sheets pulled all the way down on a phone, on made-up tables: a bar is left of a
// sheet, never nothing, and what it held is kept under it. Touch only.
import { fakeStudioDb } from './fake-studio-db.mjs';
import { BASE, bareStyle, waitForSource } from './harness.mjs';
import { drawing } from './studio.mjs';
import { signInAsEditor } from './studio-session.mjs';

const NOW = '2026-12-01T00:00:00+00:00';
const idOf = (kind, n) => `${kind}0000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const [SOUTH, BEND, NORTH, EAST] = [
  [121.05, 14.7],
  [121.0525, 14.7035],
  [121.05, 14.71],
  [121.057, 14.705],
];
const LINE = [SOUTH, BEND, [121.049, 14.707], NORTH];
/** On the line, off every box. */
const ON_LINE = [(BEND[0] + 121.049) / 2, (BEND[1] + 14.707) / 2];

const stop = (n, name, kind, [x, y], r = 0.0004) => ({
  id: idOf('1', n),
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
        [x - r, y - r],
        [x + r, y - r],
        [x + r, y + r],
        [x - r, y + r],
        [x - r, y - r],
      ],
    ],
  },
  owner_id: 'owner',
  status: 'approved',
  revision: 1,
  line: null,
  bound: null,
});

const direction = (n, reversed) => {
  const coordinates = reversed ? LINE.toReversed() : LINE;
  const shape = { type: 'LineString', coordinates };
  return {
    id: idOf('d', n),
    route_id: idOf('c', 1),
    owner_id: 'owner',
    direction_name: null,
    origin_terminal: null,
    destination_terminal: null,
    shape,
    overview: shape,
    control_points: [coordinates[0], coordinates.at(-1)],
    segments: [{ snap: 'snapped', coordinates, streets: [] }],
    reversed,
    confidence: 'drawn',
    borrowed_from: null,
    borrowed_part: null,
    borrowed_m: null,
    signboards: [],
    created_at: NOW,
    updated_at: NOW,
  };
};

const seed = () => ({
  stop: [
    stop(1, 'Aurora Boulevard', 'terminal', SOUTH),
    stop(2, 'Liwasan', 'hintuan', BEND),
    stop(3, 'Terminal ng Kalayaan', 'terminal', NORTH),
    stop(4, 'Tulay ng Kalayaan', 'hintuan', EAST),
  ],
  route: [
    {
      id: idOf('c', 1),
      owner_id: 'owner',
      signboard: null,
      route_code: null,
      short_name: null,
      long_name: null,
      mode: 'jeepney',
      fare_note: null,
      fare_as_of: null,
      head_stop_id: idOf('1', 1),
      tail_stop_id: idOf('1', 3),
      via: null,
      is_loop: false,
      status: 'approved',
      revision: 1,
      created_at: NOW,
      updated_at: NOW,
    },
  ],
  route_variant: [direction(1, false), direction(2, true)],
  route_stop: [
    [1, [1, 2, 3]],
    [2, [3, 2, 1]],
  ].flatMap(([d, stops]) =>
    stops.map((s, i) => ({
      route_variant_id: idOf('d', d),
      stop_id: idOf('1', s),
      stop_sequence: i,
    })),
  ),
});

/** What a phone's sheet is pulled, measured and opened by. */
export function smallSheets(page, cdp) {
  const bar = page.locator('[data-sheet-small]');
  const arrow = bar.getByRole('button', { name: /^Open / });
  /** The sheet in sight: a card's, or a form's frame. */
  const top = () =>
    page.evaluate(() => {
      const shown = [...document.querySelectorAll('[data-floats]:not([hidden]), [data-fold-host]')]
        .filter((sheet) => sheet.offsetWidth === innerWidth)
        .map((sheet) => sheet.getBoundingClientRect().top);
      return Math.min(...shown);
    });
  const touch = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  /** `restMs`: held still that long before it lifts, for a sheet let go at speed coasts on. */
  const drag = async ([x, y], [toX, toY], restMs = 0) => {
    await touch('touchStart', [{ x, y, id: 0 }]);
    for (let i = 1; i <= 12; i++) {
      const at = { x: x + ((toX - x) * i) / 12, y: y + ((toY - y) * i) / 12, id: 0 };
      await touch('touchMove', [at]);
      await page.waitForTimeout(16);
    }
    await page.waitForTimeout(restMs);
    await touch('touchEnd', []);
    await page.waitForTimeout(800);
  };
  /** The sheet taken by its handle and moved by `dy`. */
  const pull = async (dy, restMs) => {
    const [x, y] = [page.viewportSize().width / 2, (await top()) + 10];
    await drag([x, y], [x, Math.min(page.viewportSize().height - 2, y + dy)], restMs);
  };
  const pullDown = () => pull(600);
  /** The bar pressed on its words, away from its arrow. */
  const pressBar = async () => {
    const box = await bar.boundingBox();
    await page.touchscreen.tap(box.x + 60, box.y + 24);
    await page.waitForTimeout(800);
  };
  const camera = () =>
    page.evaluate(() => {
      const { lng, lat } = window.__map.getCenter();
      return [lng, lat, window.__map.getZoom()].map((n) => n.toFixed(6)).join();
    });
  const isSmall = async () => (await bar.count()) === 1 && (await bar.isVisible());
  return { bar, arrow, top, drag, pull, pullDown, pressBar, camera, isSmall };
}

const isNear = (a, b) => Math.abs(a - b) < 2;

/** Every check of it: cards read over the map, then a route as it is drawn and named. */
export async function checkSmallSheets(browser, phone, check) {
  const context = await browser.newContext(phone);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await bareStyle(page, '#e8e4dc');
  await signInAsEditor(page);
  await fakeStudioDb(page, seed());
  await page.route(/routing\.openstreetmap\.de|route\/v1\/driving/, (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: '{"code":"NoRoute"}' }),
  );
  await page.goto(`${BASE}/studio/?e2e=1`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__map?.loaded(), null, { timeout: 30000 });
  await waitForSource(page, 'saved-routes', 30000);
  const cdp = await context.newCDPSession(page);
  const { proj } = drawing(page);
  const sheet = smallSheets(page, cdp);
  const { bar, arrow, top, drag, pullDown, pressBar, camera, isSmall } = sheet;
  const look = async (center, zoom) => {
    await page.evaluate(
      ([c, z]) => {
        window.__map.jumpTo({ center: c, zoom: z });
      },
      [center, zoom],
    );
    await page.waitForTimeout(500);
  };
  const tapMap = async (at) => {
    const canvas = await page.locator('canvas.maplibregl-canvas').boundingBox();
    const [x, y] = await proj(at);
    await page.touchscreen.tap(canvas.x + x, canvas.y + y);
    await page.waitForTimeout(800);
  };
  const tapButton = async (button) => {
    const r = await button.first().boundingBox();
    await page.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2);
    await page.waitForTimeout(400);
  };
  const isOutOfReach = (locator) =>
    locator.evaluate((e) => e.closest('[inert], [hidden]') !== null);

  // ------------------------------------------------------------ a card
  await look(ON_LINE, 15);
  await tapMap(ON_LINE);
  const half = await top();
  const still = await camera();
  await pullDown();
  const small = await top();
  const edit = page.getByRole('button', { name: 'Edit route', includeHidden: true });
  check(
    'a card pulled all the way down leaves its bar, 76 px of it, and the map holds still',
    (await isSmall()) && isNear(small, 844 - 76) && (await camera()) === still,
    `from ${half} to ${small}`,
  );
  check(
    '…which says what it is, with an arrow that opens it and nothing else in reach',
    (await arrow.getAttribute('aria-label')) === 'Open Aurora Boulevard to Terminal ng Kalayaan' &&
      (await arrow.getAttribute('aria-expanded')) === 'false' &&
      (await isOutOfReach(edit)),
    await bar.innerText(),
  );
  await drag([200, 420], [120, 360]);
  check(
    'the map moves under a small sheet, which stays small',
    (await camera()) !== still && (await isSmall()),
  );
  await pressBar();
  check(
    'a press on the bar opens the card at the height it had',
    !(await isSmall()) && isNear(await top(), half) && (await edit.isVisible()),
    `${await top()}, was ${half}`,
  );
  await pullDown();
  await sheet.pull(-150, 150);
  check('and so does a short pull up', !(await isSmall()) && isNear(await top(), half));
  await pullDown();
  await look(ON_LINE, 15);
  await tapMap(ON_LINE);
  check(
    'the same line tapped again opens its small card at half',
    !(await isSmall()) && isNear(await top(), half) && (await edit.isVisible()),
  );
  await page.keyboard.press('Escape');
  await look(EAST, 16);
  await tapMap(EAST);
  await pullDown();
  const hotspot = page.getByRole('heading', { name: 'Tulay ng Kalayaan' });
  const wasPutAway = !(await hotspot.isVisible());
  await look(EAST, 16);
  await tapMap(EAST);
  check(
    'and so does a hotspot tapped again',
    wasPutAway && !(await isSmall()) && isNear(await top(), half) && (await hotspot.isVisible()),
  );
  await pullDown();
  await look(ON_LINE, 15);
  await tapMap(ON_LINE);
  check(
    'a route tapped while a hotspot is small opens at half too',
    !(await isSmall()) && isNear(await top(), half) && (await edit.isVisible()),
  );
  await pullDown();
  await arrow.focus();
  await page.keyboard.press('Enter');
  await page.waitForTimeout(800);
  const isFocusInside = await page.evaluate(
    () => document.activeElement?.closest('[data-floats]') !== null,
  );
  check('the arrow opens it by the keyboard, and the focus stays in the sheet', isFocusInside);
  while (await page.locator('[data-floats]:not([hidden])').count()) {
    await page.keyboard.press('Escape');
    await page.waitForTimeout(600);
  }

  // ------------------------------------------------------------ a drawing
  await look([121.06, 14.7075], 15.5);
  await tapButton(page.getByRole('button', { name: 'New route, terminal or hintuan' }));
  await tapButton(page.getByRole('menuitem', { name: /^Route(?! from)/ }));
  const points = [
    [121.0578, 14.7095],
    [121.06, 14.71],
    [121.0618, 14.709],
  ];
  for (const at of points) await tapMap(at);
  const summary = await top();
  const next = page.getByRole('button', { name: 'Next: details', includeHidden: true });
  await pullDown();
  const strip = await page.getByRole('button', { name: 'Done', exact: true }).boundingBox();
  const gap = (await top()) - (strip.y + strip.height);
  check(
    'a drawing pulled down keeps its points, its tools just above the bar and its button away',
    (await isSmall()) &&
      (await arrow.getAttribute('aria-label')) === 'Open 3 points' &&
      gap > 0 &&
      gap < 40 &&
      (await isOutOfReach(next)),
    `${await bar.innerText()}, tools ${gap.toFixed(0)} px above it, from ${summary}`,
  );
  await tapMap([121.0605, 14.7075]);
  check(
    'a point goes down under it, and it stays small',
    (await isSmall()) && (await arrow.getAttribute('aria-label')) === 'Open 4 points',
    await bar.innerText(),
  );
  /** How far down the map the drawing's middle stands once Overview has fitted it. */
  const fittedAt = async () => {
    await tapButton(page.getByRole('button', { name: 'Overview' }));
    await page.waitForTimeout(1200);
    const ends = await Promise.all([points[0], points.at(-1)].map(proj));
    return (ends[0][1] + ends[1][1]) / 2;
  };
  const underBar = await fittedAt();
  await tapButton(arrow);
  check(
    'its arrow opens the drawing where it was',
    !(await isSmall()) && isNear(await top(), summary) && (await next.isVisible()),
    `${await top()}, was ${summary}`,
  );

  const underSummary = await fittedAt();
  check(
    'Overview fits the line in the room its small sheet leaves, which is more',
    underBar - underSummary > 20,
    `its middle at ${underSummary.toFixed(0)} px, and ${underBar.toFixed(0)} under the bar`,
  );

  // ------------------------------------------------------------ its details
  await tapButton(next);
  const via = page.getByLabel(/^Via/);
  await via.fill('Liwasan');
  const publish = page.getByRole('button', { name: 'Publish', exact: true, includeHidden: true });
  const details = await top();
  const formAt = await camera();
  await pullDown();
  check(
    'its details pulled down put Publish away and leave the map where it was',
    (await isSmall()) && (await isOutOfReach(publish)) && (await camera()) === formAt,
    await bar.innerText(),
  );
  await pressBar();
  check(
    'opened, they are where they were with what was typed',
    !(await isSmall()) &&
      isNear(await top(), details) &&
      (await via.inputValue()) === 'Liwasan' &&
      (await publish.isVisible()),
    `via ${await via.inputValue()}`,
  );
  check('no page errors under a small sheet', errors.length === 0, errors.slice(0, 3).join(' | '));
  await context.close();
}

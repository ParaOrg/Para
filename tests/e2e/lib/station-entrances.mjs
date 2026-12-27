// The stations' entrances on the public map (commuter-test, its last part), on made-up entry points
// put into the map file as the page reads it: the published map may hold none. What it drives: the
// layer's code fetched only once an entrance is to show, every station's at street zoom, a basemap
// switch, a tap that goes through a sign, a train's trip each way round, its card's words the same as
// its signs, and a road trip.
import { readFileSync } from 'node:fs';

import {
  BASE,
  cardsSettled,
  mapIdle,
  nodeFetch,
  tripBack,
  until,
  waitForSource,
} from './harness.mjs';
import { openCard, pick } from './location-labels.mjs';

const LAYER = 'entry-points-icon';
const TRIP = '[data-testid="card"]:not([hidden]) [data-testid="trip"]';
/** Between the LRT-2's Cubao and the MRT-3's, both in sight at street zoom. */
const CUBAO = [121.0518, 14.6211];
/** Past STREET_DETAIL_ZOOM (16.21), and between it and a trip's own zoom, 15. */
const STREET_ZOOM = 16.5;
const TRIP_ZOOM = 15.4;
/** The ways a line's entrances serve (model/entrance.ts). */
const WAYS = {
  'LRT-1': ['Northbound', 'Southbound', 'Both'],
  'LRT-2': ['Eastbound', 'Westbound', 'Both'],
  'MRT-3': ['Northbound', 'Southbound', 'Both'],
  PRFS: ['Both'],
};

/** The published map with an entrance for each way at every station, and one of the LRT-2's at `at`. */
function withEntrances(index, at) {
  const stops = index.stops.map((stop) => {
    const [lng, lat] = stop.point.coordinates;
    const points = (WAYS[stop.line] ?? []).map((bound, i) => ({
      bound,
      at: [lng + (i - 1) * 0.0008, lat + 0.0004],
    }));
    return points.length > 0 ? { ...stop, entry_points: points } : stop;
  });
  stops.find((stop) => stop.line === 'LRT-2').entry_points.push({ bound: 'Both', at });
  return { ...index, stops };
}

/** The signs drawn on the screen now, as "LRT-2 Both", each once; none while the map has no layer. */
const drawnNow = (page) =>
  page.evaluate((layer) => {
    const map = window.__map;
    if (!map.getLayer(layer)) return [];
    const signs = map.queryRenderedFeatures({ layers: [layer] });
    return [...new Set(signs.map((f) => `${f.properties.line} ${f.properties.way}`))].sort();
  }, LAYER);

/** The entrances the map holds now, drawn or not, as drawnNow says them. */
const heldNow = (page) =>
  page.evaluate(async () => {
    const data = await window.__map.getSource('entry-points')?.getData();
    const signs = (data?.features ?? []).map((f) => `${f.properties.line} ${f.properties.way}`);
    return [...new Set(signs)].sort();
  });

/** The entrances the open card says in words at the LRT-2's stations, as drawnNow says the signs. */
const saidOnCard = (page) =>
  page.evaluate(() => {
    const rows = document.querySelectorAll(
      '[data-testid="card"]:not([hidden]) [data-testid="station-entrances"] li',
    );
    const ways = [...rows].map((row) =>
      row.textContent.startsWith('Entrance for both ways')
        ? 'Both'
        : (/^(\w+bound) entrance, about \d+ m [a-z-]+ of the middle/.exec(row.textContent)?.[1] ??
          row.textContent),
    );
    return [...new Set(ways)].sort().map((way) => `LRT-2 ${way}`);
  });

const settle = async (page, center, zoom) => {
  await page.evaluate(
    (camera) => {
      window.__map.jumpTo(camera);
    },
    { center, zoom },
  );
  await mapIdle(page);
};

/** A tap on the middle of the map, `at` brought there, and the trip it opens. */
async function tapTrip(page, at) {
  await settle(page, at, 17);
  const box = await page.locator('canvas.maplibregl-canvas').boundingBox();
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  const isOpen = await page
    .locator(TRIP)
    .first()
    .waitFor({ timeout: 10000 })
    .then(
      () => true,
      () => false,
    );
  if (isOpen) await cardsSettled(page);
  return isOpen;
}

const same = (a, b) => a.join() === [...b].sort().join();
const said = (signs) => signs.join(', ') || 'none';
const EVERY_SIGN = Object.entries(WAYS).flatMap(([line, ways]) =>
  ways.map((way) => `${line} ${way}`),
);
/** The LRT-2's entrances a trip shows, by the direction its card names: Recto is its west end. */
const tripSigns = (label) => [
  `LRT-2 ${label.startsWith('Recto') ? 'Eastbound' : 'Westbound'}`,
  'LRT-2 Both',
];

/**
 * `trainAt` is a point on the LRT-2 and `roadAt` one on a road route, each where a tap means that
 * route alone. Page errors go into `errors`.
 */
export async function checkStationEntrances(browser, { check, errors, trainAt, roadAt }) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await nodeFetch(page);
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.addInitScript(() => {
    window.__src = async (id) => (await window.__map?.getSource(id)?.getData()) ?? null;
  });
  const index = JSON.parse(readFileSync('public/data/index.v6.json', 'utf8'));
  await page.route(/\/data\/index\.v6\.json/, (route) =>
    route.fulfill({ json: withEntrances(index, trainAt) }),
  );
  let asked = 0;
  page.on('request', (request) => {
    if (/entry-point-layer/.test(request.url())) asked += 1;
  });
  await page.goto(`${BASE}/`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__map?.loaded(), null, { timeout: 30000 });
  await waitForSource(page, 'saved-stops');
  await settle(page, CUBAO, TRIP_ZOOM);
  check(
    `entrances: with no trip open, their code is not asked for at zoom ${TRIP_ZOOM}`,
    asked === 0,
    `${asked} request(s)`,
  );

  await settle(page, CUBAO, STREET_ZOOM);
  const cubao = EVERY_SIGN.filter((sign) => /LRT-2|MRT-3/.test(sign));
  const isCubao = (signs) => same(signs, cubao);
  const atStreet = await until(() => drawnNow(page), isCubao, 10000);
  const order = await page.evaluate(() => window.__map.getLayersOrder());
  check(
    'entrances: at street zoom every way of both Cubao stations, over the routes and under the hotspots’ names, their code asked for once',
    isCubao(atStreet) &&
      asked === 1 &&
      order.indexOf(LAYER) > order.indexOf('saved-routes-hit') &&
      order.indexOf(LAYER) < order.indexOf('saved-stops-label-hintuan'),
    `${said(atStreet)}; ${asked} request(s)`,
  );

  for (const design of ['Coloured', 'Monochrome']) {
    await openCard(page);
    await pick(page, design);
    const kept = await until(() => drawnNow(page), isCubao, 10000);
    check(`entrances: a switch to ${design} keeps them`, isCubao(kept), said(kept));
  }
  await page.keyboard.press('Escape');

  await settle(page, trainAt, 17);
  const onLine = await until(
    () => drawnNow(page),
    (signs) => signs.includes('LRT-2 Both'),
    5000,
  );
  const isTrainOpen = await tapTrip(page, trainAt);
  check(
    'entrances: a tap on one over a train line opens the line’s trip, as without it',
    onLine.includes('LRT-2 Both') && isTrainOpen,
    `${said(onLine)}; trip ${isTrainOpen ? 'open' : 'not open'}`,
  );
  const label = async () =>
    (await page.locator('[data-testid="card"]:not([hidden])').first().getAttribute('aria-label')) ??
    '';
  const first = await label();
  const isFirstWay = (signs) => same(signs, tripSigns(first));
  await settle(page, CUBAO, TRIP_ZOOM);
  const onTrip = await until(() => drawnNow(page), isFirstWay, 10000);
  check(
    `entrances: with the LRT-2’s trip open, its own for that way and for both, from zoom 15`,
    isFirstWay(onTrip) && isFirstWay(await heldNow(page)),
    `"${first}": ${said(onTrip)}`,
  );
  await page.getByTestId('trip-ends-switch').first().click();
  const second = await until(label, (now) => now !== first, 5000);
  const isSecondWay = (signs) => same(signs, tripSigns(second));
  const turned = await until(() => heldNow(page), isSecondWay, 10000);
  check(
    'entrances: the trip turned round, the other way’s and both',
    second !== first && isSecondWay(turned),
    `"${second}": ${said(turned)}`,
  );

  const words = await until(() => saidOnCard(page), isSecondWay, 10000);
  check(
    'entrances: the trip’s card says in words the very ones the map shows',
    isSecondWay(words),
    said(words),
  );

  await tripBack(page).click();
  const isEvery = (signs) => same(signs, EVERY_SIGN);
  const afterTrain = await until(() => heldNow(page), isEvery, 10000);
  check('entrances: the trip left, every station’s again', isEvery(afterTrain), said(afterTrain));

  const isRoadOpen = await tapTrip(page, roadAt);
  const onRoad = await until(
    () => heldNow(page),
    (signs) => signs.length === 0,
    10000,
  );
  check(
    'entrances: with a road trip open, none',
    isRoadOpen && onRoad.length === 0,
    `trip ${isRoadOpen ? 'open' : 'not open'}; ${said(onRoad)}`,
  );
  await page.close();
}

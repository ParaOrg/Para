// The public map's mode stripes from street zoom (src/features/routes/map/mode-stripes.ts), checked
// on the map the page draws: none below 14.5; at 16, where a bus and a jeep share a road, each in
// its own lane's layer, packed towards the centre by the place its line file gives the stretch, the
// bus to the side its lane_side gives; Vice Versa on a list leaving them where they are; a route's
// two directions putting their stripe on the same side of the road; and at 18 a mouse click on an
// outer lane's stripe opening that route. The geometry is pure, so it can be
// tried against the published index without a browser.
import { createPropertyExpression, latest } from '@maplibre/maplibre-gl-style-spec';

import { pointInPolygon } from './geo.mjs';

/** Every stripe layer, as mode-stripes.ts names them. */
export const STRIPE_LAYER_IDS = [
  'mode-stripe-jeep',
  'mode-stripe-uv-express-casing',
  'mode-stripe-uv-express',
  'mode-stripe-bus',
  'mode-stripe-ejeep-casing',
  'mode-stripe-ejeep',
  'mode-stripe-edsa-carousel',
  'mode-stripe-edsa-carousel-dash',
  'mode-stripe-violet',
];

const RAD = Math.PI / 180;
/** Metres east and north of `origin`: flat over a few hundred metres. */
const local = (origin, [lng, lat]) => [
  (lng - origin[0]) * RAD * 6371000 * Math.cos(origin[1] * RAD),
  (lat - origin[1]) * RAD * 6371000,
];

/** The line's points every `step` metres. */
export function samples(coords, step = 20) {
  const out = [];
  for (let i = 1; i < coords.length; i++) {
    const [a, b] = [coords[i - 1], coords[i]];
    const [dx, dy] = local(a, b);
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / step));
    for (let k = 0; k < n; k++)
      out.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
  }
  return out;
}

/** The line's nearest segment to `point`: how far, and its heading as a unit [east, north]. */
export function nearest(coords, point) {
  let best = { metres: Infinity, heading: [0, 0] };
  for (let i = 1; i < coords.length; i++) {
    const [ax, ay] = local(point, coords[i - 1]);
    const [bx, by] = local(point, coords[i]);
    const [dx, dy] = [bx - ax, by - ay];
    const length = Math.hypot(dx, dy);
    if (length === 0) continue;
    const t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / (length * length)));
    const metres = Math.hypot(ax + t * dx, ay + t * dy);
    if (metres < best.metres) best = { metres, heading: [dx / length, dy / length] };
  }
  return best;
}

/** Which way a stripe of lane `lane` and side `side` sits off a line heading `heading`: a unit vector. */
export const offsetWay = ([dx, dy], lane, side) => [dy * lane * side, -dx * lane * side];

/** Whether `p` and the ground 40 m round it are clear of every hotspot's box. */
const isClear = (p, rings) =>
  [
    [0, 0],
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ]
    .map(([e, n]) => [p[0] + e * 0.00037, p[1] + n * 0.00036])
    .every((q) => !rings.some((ring) => pointInPolygon(q, ring)));

/** The first point of `a` with `b` within `metres` of it and clear of the boxes: null if none. */
export function sharedPoint(a, b, rings = [], metres = 10) {
  return samples(a).find((p) => nearest(b, p).metres < metres && isClear(p, rings)) ?? null;
}

/**
 * Each bus route's two directions along the road they run opposite ways (within 10 m, headings
 * within 30° of opposite): the metres of it, and the metres where the stripe of each, offset by its
 * lane_side, lands on the same side. Where they run the same way, at a terminal's loop, their sides
 * may split (ticket 01's split stretches), so those are left out.
 */
export function busWays(variants) {
  const buses = variants.filter((v) => v.route.mode === 'bus' && v.overview);
  return buses.flatMap((a) => {
    const b = buses.find((v) => v.route_id === a.route_id && v.id !== a.id);
    if (!b || a.id > b.id) return [];
    let [opposite, same] = [0, 0];
    for (const p of samples(a.overview.coordinates)) {
      const [na, nb] = [a, b].map((v) => nearest(v.overview.coordinates, p));
      if (nb.metres >= 10) continue;
      if (na.heading[0] * nb.heading[0] + na.heading[1] * nb.heading[1] > -0.87) continue;
      const wa = offsetWay(na.heading, -1, a.lane_side ?? 1);
      const wb = offsetWay(nb.heading, -1, b.lane_side ?? 1);
      opposite += 20;
      if (wa[0] * wb[0] + wa[1] * wb[1] > 0) same += 20;
    }
    return opposite > 0 ? [{ names: [a.direction_name, b.direction_name], opposite, same }] : [];
  });
}

/** The share of a route's opposite-way road its sides may split: ticket 01 left 2.1% overall. */
export const SPLIT_ALLOWED = 0.1;

/** A place's bits (scripts/publish/stripe-breaks.mjs): the Carousel 1, bus 2, jeep 4. */
const [CAROUSEL, BUS, JEEP] = [1, 2, 4];

/**
 * Whether a bus piece is packed as its place says, from its offset at 16 (`offset`) and its row's
 * lane_side: read from that side; alone, centred; beside a jeep with no Carousel left of it, on the
 * left of the road. A piece with no place (0) is in its fixed lane, the bus lane being −1.
 */
export function busPacked(place, offset, laneSide) {
  const bits = Math.abs(place);
  if (place === 0) return Math.sign(offset) === -laneSide;
  if (bits === BUS) return Math.abs(offset) < 1e-9;
  if (Math.sign(place) !== laneSide) return false;
  if (bits & CAROUSEL || !(bits & JEEP)) return true;
  return Math.sign(offset) === -laneSide;
}

/** A line layer's width at `zoom`, a number or an expression of the zoom, as MapLibre works it out. */
export function widthAt(width, zoom) {
  if (typeof width === 'number') return width;
  return createPropertyExpression(width, 'paint', latest.paint_line['line-width']).value.evaluate({
    zoom,
  });
}

/**
 * Half the routes' tap target's width on `page`'s map now, in px: wider from street zoom once the
 * stripes are in (stripe-reach.ts, HIT_WIDTH).
 */
export async function hitHalfPx(page) {
  const [width, zoom] = await page.evaluate(() => [
    window.__map.getPaintProperty('saved-routes-hit', 'line-width'),
    window.__map.getZoom(),
  ]);
  return widthAt(width, zoom) / 2;
}

/** The stripe layer's offset for a feature at `zoom`, as MapLibre works it out. */
export function offsetFor(expression, zoom, properties) {
  return createPropertyExpression(
    expression,
    'paint',
    latest.paint_line['line-offset'],
  ).value.evaluate({ zoom }, { properties });
}

/** The properties of what `layers` draw within `half` px of the middle of the view. */
const drawnMid = (page, layers, half = 40) =>
  page.evaluate(
    ([layers, half]) => {
      const m = window.__map;
      const c = m.project(m.getCenter());
      const box = [
        [c.x - half, c.y - half],
        [c.x + half, c.y + half],
      ];
      return Object.fromEntries(
        layers.map((id) => [
          id,
          m.queryRenderedFeatures(box, { layers: [id] }).map((f) => f.properties),
        ]),
      );
    },
    [layers, half],
  );

/** The map at rest at `zoom` over `at`, and what each stripe layer draws there. */
async function stripesAt(page, mapIdle, at, zoom) {
  await page.evaluate(
    ([center, zoom]) => {
      window.__map.jumpTo({ center, zoom });
    },
    [at, zoom],
  );
  await mapIdle(page);
  return drawnMid(page, STRIPE_LAYER_IDS);
}

/** The stripes' checks on `page`'s public map, at rest with every kind of ride drawn. */
export async function checkModeStripes({ page, check, mapIdle, closeCard, variants, rings }) {
  const has = await page
    .waitForFunction(() => !!window.__map.getLayer('mode-stripe-bus'), null, { timeout: 15000 })
    .then(
      () => true,
      () => false,
    );
  check('the stripes are on the public map', has);
  if (!has) return;
  const facing = new Set(
    await page.evaluate(() => window.__map.getFilter('saved-routes-line')?.[2]?.[2]?.[1] ?? []),
  );
  const drawn = variants.filter((v) => facing.has(v.id) && v.overview);
  const ofMode = (mode) => drawn.filter((v) => v.route.mode === mode);
  const pair = ofMode('bus')
    .flatMap((b) =>
      ofMode('jeepney').map((j) => ({
        b,
        at: sharedPoint(b.overview.coordinates, j.overview.coordinates, rings),
      })),
    )
    .find(({ at }) => at);
  check(
    'a road a drawn bus and a drawn jeep share, clear of the boxes',
    !!pair,
    `${ofMode('bus').length} buses, ${ofMode('jeepney').length} jeeps drawn`,
  );
  if (!pair) return;

  const far = await stripesAt(page, mapIdle, pair.at, 13);
  const farCount = Object.values(far).flat().length;
  check('at z13 no stripe is drawn', farCount === 0, `${farCount} found`);

  const near = await stripesAt(page, mapIdle, pair.at, 16);
  const modes = (id) => [...new Set(near[id].map((f) => f.mode))];
  check(
    `at z16 where ${pair.b.direction_name} meets a jeep: the bus in the bus lane, the jeep in the centre`,
    modes('mode-stripe-bus').join() === 'bus' && modes('mode-stripe-jeep').includes('jeepney'),
    JSON.stringify({ bus: modes('mode-stripe-bus'), jeep: modes('mode-stripe-jeep') }),
  );
  const offset = await page.evaluate(() =>
    window.__map.getPaintProperty('mode-stripe-bus', 'line-offset'),
  );
  const pieces = near['mode-stripe-bus'].map((f) => {
    const row = variants.find((v) => v.id === f.id);
    return { place: f.place, laneSide: row?.lane_side ?? 1, offset: offsetFor(offset, 16, f) };
  });
  check(
    "  the bus stripe is packed as its line file's place says, from its lane_side's side",
    pieces.length > 0 && pieces.every((s) => busPacked(s.place, s.offset, s.laneSide)),
    JSON.stringify(pieces),
  );
  // Where the bus's place names the jeep, a jeep there whose place names the bus sits off the
  // centre too: packed beside the bus, not under it.
  const jeeps = near['mode-stripe-jeep'].filter((f) => Math.abs(f.place) & BUS);
  check(
    '  a jeep packed with the bus is off the centre',
    jeeps.every((f) => Math.abs(offsetFor(offset, 16, f)) > 0.5),
    JSON.stringify(jeeps.map((f) => [f.id, f.place])),
  );

  // A mouse click where they share the road lists both; Vice Versa turns the list's lit routes,
  // drawn centred over the stripes, and the stripes stay as they were: the idle map's way round
  // is the commuter's place's (use-nearer-way.ts), whichever way a list is turned.
  const canvas = await page.locator('canvas.maplibregl-canvas').boundingBox();
  await page.mouse.click(canvas.x + canvas.width / 2, canvas.y + canvas.height / 2);
  const flip = page.locator('[data-testid="chooser-flip"]');
  const canFlip = await flip
    .waitFor({ timeout: 5000 })
    .then(() => flip.isEnabled())
    .catch(() => false);
  let after = null;
  if (canFlip) {
    const was = await flip.getAttribute('data-back');
    await flip.click();
    await page.waitForFunction(
      (was) => document.querySelector('[data-testid="chooser-flip"]')?.dataset.back !== was,
      was,
      { timeout: 3000 },
    );
    await mapIdle(page);
    after = (await drawnMid(page, ['mode-stripe-bus']))['mode-stripe-bus'];
  }
  const key = (features) => JSON.stringify(features.map((f) => [f.key, f.place]).sort());
  check(
    '  Vice Versa on the list there leaves the stripes where they were',
    canFlip && !!after && key(after) === key(near['mode-stripe-bus']),
    canFlip ? `${key(near['mode-stripe-bus'])} → ${after && key(after)}` : 'no list to turn',
  );
  await closeCard();

  // Whichever direction of a route the idle map draws, its stripe takes the same side of the
  // road, but where its directions' sides split (ticket 01's split stretches).
  const ways = busWays(variants);
  check(
    "each bus route's two directions put their stripe on the road's same side, but for split stretches",
    ways.length > 0 && ways.every((w) => w.same >= w.opposite * (1 - SPLIT_ALLOWED)),
    JSON.stringify(ways),
  );

  await checkOuterClick({ page, check, mapIdle, closeCard, variants, drawn, rings });
}

/** The stripe layer each outer lane's mode is drawn in. */
const OUTER_LAYERS = {
  e_jeepney: 'mode-stripe-ejeep',
  uv_express: 'mode-stripe-uv-express',
  bus: 'mode-stripe-bus',
};

/**
 * At 18, a mouse click on the outermost lane drawn, the E-Jeep's (or failing that UV Express's or
 * the bus's), where no other route runs within 60 m: on the stripe, at the offset its piece is
 * drawn at (alone on its road, packed to the centre), the card opened is that route's.
 */
async function checkOuterClick({ page, check, mapIdle, closeCard, variants, drawn, rings }) {
  const others = (v) => variants.filter((o) => o.route_id !== v.route_id && o.overview);
  const lonely = Object.keys(OUTER_LAYERS)
    .flatMap((mode) => drawn.filter((v) => v.route.mode === mode))
    .map((v) => ({
      v,
      at: samples(v.overview.coordinates).find(
        (p) =>
          isClear(p, rings) &&
          others(v).every((o) => nearest(o.overview.coordinates, p).metres > 60),
      ),
    }))
    .find(({ at }) => at);
  check('an outer lane drawn alone on its road, clear of the boxes', !!lonely);
  if (!lonely) return;
  const { v, at } = lonely;
  const layer = OUTER_LAYERS[v.route.mode];
  await page.evaluate(
    ([center]) => {
      window.__map.jumpTo({ center, zoom: 18 });
    },
    [at],
  );
  await mapIdle(page);
  // Its drawn line's nearest point to the middle of the view, and the way it runs there, on screen.
  const probe = await page.evaluate(
    ([layer, id]) => {
      const m = window.__map;
      const c = m.project(m.getCenter());
      const found = m
        .queryRenderedFeatures(
          [
            [c.x - 80, c.y - 80],
            [c.x + 80, c.y + 80],
          ],
          { layers: [layer] },
        )
        .filter((f) => f.properties.id === id);
      let best = null;
      for (const f of found) {
        const g = f.geometry;
        for (const line of g.type === 'LineString' ? [g.coordinates] : g.coordinates)
          for (let i = 1; i < line.length; i++) {
            const [a, b] = [m.project(line[i - 1]), m.project(line[i])];
            const [dx, dy] = [b.x - a.x, b.y - a.y];
            const length = Math.hypot(dx, dy);
            if (length === 0) continue;
            const t = Math.max(0, Math.min(1, ((c.x - a.x) * dx + (c.y - a.y) * dy) / length ** 2));
            const [x, y] = [a.x + t * dx, a.y + t * dy];
            const d = Math.hypot(c.x - x, c.y - y);
            if (!best || d < best.d)
              best = { d, x, y, ux: dx / length, uy: dy / length, properties: f.properties };
          }
      }
      return best && { ...best, paint: m.getPaintProperty(layer, 'line-offset') };
    },
    [layer, v.id],
  );
  check(`  ${v.direction_name}'s stripe drawn at z18`, !!probe);
  if (!probe) return;
  // Onto the stripe: its offset to the right of the way the line runs on the screen (y down).
  const o = offsetFor(probe.paint, 18, probe.properties);
  const canvas = await page.locator('canvas.maplibregl-canvas').boundingBox();
  await page.mouse.click(canvas.x + probe.x - probe.uy * o, canvas.y + probe.y + probe.ux * o);
  const opened = await page
    .locator('[data-testid="card"]:not([hidden]) [data-testid="trip"]')
    .first()
    .waitFor({ timeout: 5000 })
    .then(
      () => true,
      () => false,
    );
  const lit = (await page.evaluate(() => window.__lit('saved-routes'))) ?? [];
  const ofRoute = new Set(variants.filter((w) => w.route_id === v.route_id).map((w) => w.id));
  check(
    `  a mouse click on it, ${Math.abs(o).toFixed(1)} px off its centreline, opens ${v.direction_name}'s route`,
    opened && lit.length > 0 && lit.every((id) => ofRoute.has(id)),
    `card ${opened ? 'open' : 'not open'}, lit ${JSON.stringify(lit)}`,
  );
  await closeCard();
}

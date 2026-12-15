// The public map's mode stripes from street zoom (src/features/routes/map/mode-stripes.ts), checked
// on the map the page draws: none below 14.5; at 16, where a bus and a jeep share a road, each in
// its own lane's layer, the bus off to the side its lane_side gives; and a route's two directions,
// one or the other drawn as Vice Versa turns them, putting their stripe on the same side of the road.
// The geometry is pure, so it can be tried against the published index without a browser.
import { createPropertyExpression, latest } from '@maplibre/maplibre-gl-style-spec';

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
  'mode-stripe-ferry',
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

/** Where a stripe of lane `lane` and side `side` sits off a line heading `heading`: a unit vector. */
export const offsetWay = ([dx, dy], lane, side) => [dy * lane * side, -dx * lane * side];

/** The first point of `a` with `b` within `metres` of it: null where they share no road. */
export function sharedPoint(a, b, metres = 10) {
  return samples(a).find((p) => nearest(b, p).metres < metres) ?? null;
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

/** The stripe layer's offset for a feature at `zoom`, as MapLibre works it out. */
export function offsetFor(expression, zoom, properties) {
  return createPropertyExpression(
    expression,
    'paint',
    latest.paint_line['line-offset'],
  ).value.evaluate({ zoom }, { properties });
}

/** The stripes' checks on `page`'s public map, at rest with every kind of ride drawn. */
export async function checkModeStripes({ page, check, mapIdle, variants }) {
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
  const bus = drawn.filter((v) => v.route.mode === 'bus');
  const jeeps = drawn.filter((v) => v.route.mode === 'jeepney');
  const pair = bus
    .flatMap((b) =>
      jeeps.map((j) => ({ b, at: sharedPoint(b.overview.coordinates, j.overview.coordinates) })),
    )
    .find(({ at }) => at);
  check(
    'a road a drawn bus and a drawn jeep share',
    !!pair,
    `${bus.length} buses, ${jeeps.length} jeeps drawn`,
  );
  if (!pair) return;

  // What each stripe layer draws within 40 px of the shared point, the map at rest at `zoom`.
  const query = async (zoom) => {
    await page.evaluate(
      ([center, zoom]) => {
        window.__map.jumpTo({ center, zoom });
      },
      [pair.at, zoom],
    );
    await mapIdle(page);
    return page.evaluate(
      ([center, layers]) => {
        const m = window.__map;
        const p = m.project(center);
        const box = [
          [p.x - 40, p.y - 40],
          [p.x + 40, p.y + 40],
        ];
        return Object.fromEntries(
          layers.map((id) => [
            id,
            m.queryRenderedFeatures(box, { layers: [id] }).map((f) => f.properties),
          ]),
        );
      },
      [pair.at, STRIPE_LAYER_IDS],
    );
  };
  const far = await query(13);
  const farCount = Object.values(far).flat().length;
  check('at z13 no stripe is drawn', farCount === 0, `${farCount} found`);

  const near = await query(16);
  const modes = (id) => [...new Set(near[id].map((f) => f.mode))];
  check(
    `at z16 where ${pair.b.direction_name} meets a jeep: the bus in the bus lane, the jeep in the centre`,
    modes('mode-stripe-bus').join() === 'bus' && modes('mode-stripe-jeep').includes('jeepney'),
    JSON.stringify({ bus: modes('mode-stripe-bus'), jeep: modes('mode-stripe-jeep') }),
  );
  const offset = await page.evaluate(() =>
    window.__map.getPaintProperty('mode-stripe-bus', 'line-offset'),
  );
  const sides = near['mode-stripe-bus'].map((f) => {
    const row = variants.find((v) => v.id === f.id);
    return { side: f.side, laneSide: row?.lane_side ?? 1, offset: offsetFor(offset, 16, f) };
  });
  check(
    "  the bus stripe's offset has its lane_side's sign, the bus lane being −1",
    sides.length > 0 &&
      sides.every((s) => s.side === s.laneSide && Math.sign(s.offset) === -s.laneSide),
    JSON.stringify(sides),
  );
  // The way round each route is drawn turns with Vice Versa; either way, its stripe stays put.
  const ways = busWays(variants);
  check(
    "each bus route and its other way round (Vice Versa) put their stripe on the road's same side",
    ways.length > 0 && ways.every((w) => w.same === w.opposite),
    JSON.stringify(ways),
  );
}

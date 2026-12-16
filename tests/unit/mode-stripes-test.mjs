// The public map's road routes from street zoom (src/features/routes/map/mode-stripes.ts): a
// stripe per road mode in its card's colour, each piece at its own offset (packed:
// stripe-pieces-test), or in its fixed lane where its line brought no breaks; the violet line gone,
// the ferry's kept. Read from the layer specs, evaluated as MapLibre evaluates them.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/mode-stripes-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPropertyExpression, featureFilter, latest } from '@maplibre/maplibre-gl-style-spec';
import {
  STRIPE_LAYERS,
  STRIPE_TWINS,
  showModeStripes,
} from '../../src/features/routes/map/mode-stripes.ts';
import {
  ACROSS,
  LANE_MODES,
  STRIPE_OFFSET,
  laneCentre,
} from '../../src/features/routes/map/stripe-paint.ts';
import { HIT_WIDTH } from '../../src/features/routes/map/stripe-reach.ts';
import { LIVERY_LINE } from '../../src/features/routes/map/livery-line.ts';
import { MAP_COLOURS } from '../../src/design-system/foundation/map-colours.ts';
import { RESTING_LAYERS } from '../../src/features/routes/map/rail-rest-layers.ts';
import { LANE, laneOf } from '../../src/features/routes/model/lanes.ts';
import { transportModeSchema } from '../../src/features/routes/model/direction-schema.ts';

const layer = (id) => STRIPE_LAYERS.find((l) => l.id === id);
const at = (spec, name, zoom, properties = {}) =>
  createPropertyExpression(spec.paint[name], 'paint', latest.paint_line[name]).value.evaluate(
    { zoom },
    { properties },
  );
/** A feature on the routes' source, as routesData lays it out. Sample data. */
const feature = (mode, line = '', side = 1) => ({
  type: 2,
  properties: { id: `${mode}-out`, mode, line, side },
});
const takes = (spec, f) => featureFilter(spec.filter, 'filter').filter({ zoom: 16 }, f);

const LIVERIES = ['jeep', 'uv-express', 'bus', 'ejeep', 'edsa-carousel'];

/** Equal to well under a thousandth of a pixel: the offsets are sums of decimals. */
const near = (actual, expected, message) =>
  assert.ok(Math.abs(actual - expected) < 1e-9, `${message}: ${actual}, not ${expected}`);

/** Each stop: zoom, a stripe's width, the gap, and each fixed lane's centre for side +1. */
const STOPS = [
  {
    zoom: 15,
    width: 2.75,
    gap: 0.9,
    centre: { jeep: 0, 'uv-express': 4.65, bus: -3.65, ejeep: 10.3, 'edsa-carousel': -7.3 },
  },
  {
    zoom: 16,
    width: 3.85,
    gap: 1.25,
    centre: { jeep: 0, 'uv-express': 6.1, bus: -5.1, ejeep: 13.2, 'edsa-carousel': -10.2 },
  },
  {
    zoom: 18,
    width: 5.5,
    gap: 1.8,
    centre: { jeep: 0, 'uv-express': 8.3, bus: -7.3, ejeep: 17.6, 'edsa-carousel': -14.6 },
  },
];

test('one stripe layer a lane: 2.75, 3.85 and 5.5 px wide, each piece at its own offset', () => {
  for (const livery of LIVERIES) {
    const stripe = layer(`mode-stripe-${livery}`);
    assert.ok(stripe, `a stripe for ${livery}`);
    assert.equal(stripe.source, 'mode-stripes', 'drawn from its pieces');
    for (const { zoom, width } of STOPS)
      near(at(stripe, 'line-width', zoom), width, `${livery}'s width at ${zoom}`);
    near(at(stripe, 'line-width', 20), 5.5, `${livery} past 18`);
    assert.deepEqual(stripe.paint['line-offset'], STRIPE_OFFSET);
    near(at(stripe, 'line-offset', 16, { o15: 1, o16: -2.5, o18: 4 }), -2.5, `${livery} at 16`);
  }
});

test("the fixed lanes, a stripe's where its line brought no breaks: centre out, a gap apart", () => {
  for (const { width, gap, centre } of STOPS)
    for (const livery of LIVERIES)
      near(laneCentre(livery, width, gap), centre[livery], `${livery} at ${width}`);
});

test('the lanes, fixed across the road, Carousel and bus left of the jeep, UV Express and E-Jeep right', () => {
  assert.deepEqual(
    ACROSS.map((l) => LANE[l]),
    [-2, -1, 0, 1, 2],
  );
});

test('the gap shows between every two neighbouring lanes, a casing never covering one', () => {
  const cased = new Set(['uv-express', 'ejeep']);
  for (const { zoom, width, gap } of STOPS) {
    // Each fixed lane's left and right edge, its casing's where it has one.
    const edges = ACROSS.map((livery) => {
      const centre = laneCentre(livery, width, gap);
      const half = (width + (cased.has(livery) ? 2 : 0)) / 2;
      return [centre - half, centre + half];
    });
    for (let i = 1; i < edges.length; i++)
      near(
        edges[i][0] - edges[i - 1][1],
        gap,
        `between ${ACROSS[i - 1]} and ${ACROSS[i]} at ${zoom}`,
      );
    // The whole bundle, the five lanes edge to edge: 5 widths, 4 gaps and the two casings.
    near(edges[4][1] - edges[0][0], 5 * width + 4 * gap + 4, `the bundle at ${zoom}`);
  }
  // About 1–1.5 px of basemap between stripes at 16, the owner's ask.
  assert.ok(STOPS[1].gap >= 1 && STOPS[1].gap <= 1.5);
});

test("each stripe wears its lit line's colour", () => {
  for (const livery of LIVERIES)
    assert.equal(layer(`mode-stripe-${livery}`).paint['line-color'], LIVERY_LINE[livery].line);
});

test('casings for UV Express and E-Jeep alone, under their stripe; the dash for the Carousel alone', () => {
  const ids = STRIPE_LAYERS.map((l) => l.id);
  assert.deepEqual(
    ids.filter((id) => id.endsWith('-casing')),
    ['mode-stripe-uv-express-casing', 'mode-stripe-ejeep-casing'],
  );
  for (const livery of ['uv-express', 'ejeep']) {
    const casing = layer(`mode-stripe-${livery}-casing`);
    assert.equal(ids.indexOf(casing.id) + 1, ids.indexOf(`mode-stripe-${livery}`));
    assert.equal(casing.paint['line-color'], MAP_COLOURS['Map/RouteLine/casing']);
    near(at(casing, 'line-width', 16), 3.85 + 2, 'a pixel either side');
    assert.deepEqual(
      casing.paint['line-offset'],
      layer(`mode-stripe-${livery}`).paint['line-offset'],
    );
    assert.deepEqual(casing.filter, layer(`mode-stripe-${livery}`).filter);
  }
  assert.deepEqual(
    ids.filter((id) => id.endsWith('-dash')),
    ['mode-stripe-edsa-carousel-dash'],
  );
  const dash = layer('mode-stripe-edsa-carousel-dash');
  const carousel = layer('mode-stripe-edsa-carousel');
  assert.ok(ids.indexOf(dash.id) > ids.indexOf(carousel.id), 'over its stripe');
  assert.equal(dash.paint['line-color'], MAP_COLOURS['Map/RouteLine/Arrow/Rest']);
  near(at(dash, 'line-width', 18), 5.5 * 0.4, 'the dash, 0.4 of the stripe');
  assert.deepEqual(dash.paint['line-dasharray'], [4, 5]);
  assert.deepEqual(dash.paint['line-offset'], carousel.paint['line-offset']);
});

test('the lanes draw the modes laneOf gives them; no stripe takes a train or the ferry', () => {
  // A train whose mode says jeep has no pieces to draw (stripe-pieces-test): a stripe's filter
  // goes by the mode alone.
  for (const mode of transportModeSchema.options) {
    const lane = laneOf({ id: mode, routeId: mode, route: { id: mode, mode } });
    const stripes = STRIPE_LAYERS.filter(
      (l) =>
        l.id !== 'mode-stripe-violet' && !/-(casing|dash)$/.test(l.id) && takes(l, feature(mode)),
    ).map((l) => l.id);
    if (lane === null) assert.deepEqual(stripes, [], `${mode} has no stripe`);
    else {
      const [livery] = Object.entries(LANE_MODES).find(([, modes]) => modes.includes(mode));
      assert.equal(LANE[livery], lane, `${mode}'s lane`);
      assert.deepEqual(stripes, [`mode-stripe-${livery}`], `${mode} in one stripe`);
    }
  }
});

test('the ferry, and a train whose line is not named, keep the violet line from street zoom', () => {
  const violet = layer('mode-stripe-violet');
  assert.equal(violet.paint['line-color'], MAP_COLOURS['Map/RouteLine/surface-default']);
  // A ferry, and a train row whose routeCode names no line (`line` ''), still drawn from 15.
  for (const mode of ['ferry', 'lrt', 'mrt'])
    assert.equal(takes(violet, feature(mode)), true, mode);
  // Every striped mode is a stripe's, and a named train its pale line's.
  for (const mode of ['jeepney', 'tricycle', 'bus', 'busway', 'uv_express', 'p2p', 'e_jeepney'])
    assert.equal(takes(violet, feature(mode)), false, mode);
  assert.equal(takes(violet, feature('lrt', 'LRT-1')), false, 'a named train');
  // Every mode is drawn from 15 by one layer or another: a stripe, or the violet.
  for (const mode of transportModeSchema.options)
    assert.equal(
      STRIPE_LAYERS.filter((l) => !/-(casing|dash)$/.test(l.id) && takes(l, feature(mode))).length,
      1,
      mode,
    );
});

test('from 14.5: the stripes fade in as the violet line fades out', () => {
  for (const l of STRIPE_LAYERS)
    assert.equal(l.minzoom, 14.5, `${l.id} is not laid out below 14.5`);
  const stripe = layer('mode-stripe-bus');
  assert.equal(at(stripe, 'line-opacity', 14.5), 0);
  assert.equal(at(stripe, 'line-opacity', 15), 1);
  assert.equal(at(stripe, 'line-opacity', 17), 1);
});

/** A map holding the routes' layers, as addSavedRoutes leaves them. */
function routesMap() {
  const order = ['saved-routes-line', 'saved-routes-selected-casing', 'saved-routes-selected'];
  const filters = new Map();
  const paints = [];
  const sources = [];
  return {
    order,
    filters,
    paints,
    sources,
    getLayer: (id) => (order.includes(id) ? { id } : undefined),
    getSource: (id) => (sources.includes(id) ? { id } : undefined),
    addSource: (id) => sources.push(id),
    on: () => {},
    addLayer: (spec, before) => {
      order.splice(order.indexOf(before), 0, spec.id);
      filters.set(spec.id, spec.filter);
    },
    setFilter: (id, filter) => filters.set(id, filter),
    setPaintProperty: (...args) => paints.push(args),
  };
}

test('showModeStripes adds the stripes once, under the lit lines, each keeping the facing directions', () => {
  const map = routesMap();
  const facing = ['in', ['get', 'id'], ['literal', ['bus-out']]];
  showModeStripes(map, facing);
  const stripes = STRIPE_LAYERS.map((l) => l.id);
  assert.deepEqual(map.sources, ['mode-stripes'], 'their source, once');
  assert.deepEqual(map.order, [
    'saved-routes-line',
    ...stripes,
    'saved-routes-selected-casing',
    'saved-routes-selected',
  ]);
  // The violet line fades out from 14.5, gone at 15; the tap target is widened over the lanes.
  assert.deepEqual(
    map.paints.map(([id, name]) => [id, name]),
    [
      ['saved-routes-line', 'line-opacity'],
      ['saved-routes-hit', 'line-width'],
    ],
  );
  assert.equal(map.paints[1][2], HIT_WIDTH);
  const [, , fade] = map.paints[0];
  assert.equal(at({ paint: { 'line-opacity': fade } }, 'line-opacity', 14.5), 1);
  assert.equal(at({ paint: { 'line-opacity': fade } }, 'line-opacity', 15), 0);
  // The facing filter reaches every stripe: the bus facing is drawn, the other way is not.
  const bus = layer('mode-stripe-bus');
  const busFilter = () => featureFilter(map.filters.get(bus.id), 'filter');
  assert.equal(busFilter().filter({ zoom: 16 }, feature('bus')), true);
  const back = { type: 2, properties: { id: 'bus-back', mode: 'bus', line: '', side: -1 } };
  assert.equal(busFilter().filter({ zoom: 16 }, back), false);
  for (const s of stripes) assert.deepEqual(map.filters.get(s)[2], facing, s);
  // Again with a new facing: the filters change, nothing is added, no paint is set again.
  const turned = ['in', ['get', 'id'], ['literal', ['bus-back']]];
  showModeStripes(map, turned);
  assert.equal(map.order.length, stripes.length + 3);
  assert.equal(map.sources.length, 1);
  assert.equal(map.paints.length, 2);
  assert.equal(busFilter().filter({ zoom: 16 }, back), true);
});

test('the stripes are never resting layers, which the studio hides by', () => {
  for (const l of STRIPE_LAYERS) assert.equal(RESTING_LAYERS.includes(l.id), false, l.id);
});

test('the twins are clear and drawn, for the stripe and the dash', () => {
  assert.equal(STRIPE_TWINS.length, 2);
  for (const twin of STRIPE_TWINS) {
    assert.equal(twin.paint['line-color'], 'transparent');
    assert.equal(
      twin.paint['line-opacity'],
      1,
      'an opacity of 0 is not drawn, so compiles nothing',
    );
  }
});

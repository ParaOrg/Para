// The public map's road routes from street zoom (src/features/routes/map/mode-stripes.ts): a
// stripe per road mode in its fixed lane, in its card's colour; the violet line gone, the ferry's
// kept. Read from the layer specs, evaluated as MapLibre evaluates them.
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
import { LANE_MODES } from '../../src/features/routes/map/stripe-paint.ts';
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

test('one stripe layer a lane, its offset lane × width × the side, at 2.5, 3.5 and 5 px', () => {
  for (const livery of LIVERIES) {
    const stripe = layer(`mode-stripe-${livery}`);
    assert.ok(stripe, `a stripe for ${livery}`);
    for (const [zoom, width] of [
      [15, 2.5],
      [16, 3.5],
      [18, 5],
    ]) {
      assert.equal(at(stripe, 'line-width', zoom), width, `${livery} at ${zoom}`);
      for (const side of [1, -1])
        assert.equal(
          at(stripe, 'line-offset', zoom, { side }) + 0,
          LANE[livery] * width * side + 0,
          `${livery} at ${zoom}, side ${side}`,
        );
    }
    // Flat outside the stops; a feature with no side reads +1.
    assert.equal(at(stripe, 'line-width', 20), 5);
    assert.equal(at(stripe, 'line-offset', 16, {}) + 0, LANE[livery] * 3.5 + 0);
  }
  // Bus and UV Express either side of the jeep, E-Jeep and the Carousel outside them.
  assert.deepEqual(
    LIVERIES.map((l) => at(layer(`mode-stripe-${l}`), 'line-offset', 15) + 0),
    [0, 2.5, -2.5, 5, -5],
  );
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
    assert.equal(at(casing, 'line-width', 16), 3.5 + 2, 'a pixel either side');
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
  assert.equal(at(dash, 'line-width', 18), 5 * 0.4);
  assert.deepEqual(dash.paint['line-dasharray'], [4, 5]);
  assert.deepEqual(dash.paint['line-offset'], carousel.paint['line-offset']);
});

test('the lanes draw the modes laneOf gives them; no stripe takes a train or the ferry', () => {
  for (const mode of transportModeSchema.options) {
    const lane = laneOf({ id: mode, routeId: mode, route: { id: mode, mode } });
    const stripes = STRIPE_LAYERS.filter(
      (l) =>
        l.id !== 'mode-stripe-ferry' && !/-(casing|dash)$/.test(l.id) && takes(l, feature(mode)),
    ).map((l) => l.id);
    if (lane === null) assert.deepEqual(stripes, [], `${mode} has no stripe`);
    else {
      const [livery] = Object.entries(LANE_MODES).find(([, modes]) => modes.includes(mode));
      assert.equal(LANE[livery], lane, `${mode}'s lane`);
      assert.deepEqual(stripes, [`mode-stripe-${livery}`], `${mode} in one stripe`);
    }
  }
  // A train is never in a lane, whatever its mode says.
  for (const l of STRIPE_LAYERS.filter((l) => l.id !== 'mode-stripe-ferry'))
    assert.equal(takes(l, feature('jeepney', 'LRT-1')), false, l.id);
});

test('the ferry keeps the violet line from street zoom, in a layer of its own', () => {
  const ferry = layer('mode-stripe-ferry');
  assert.equal(ferry.paint['line-color'], MAP_COLOURS['Map/RouteLine/surface-default']);
  assert.equal(takes(ferry, feature('ferry')), true);
  for (const mode of ['jeepney', 'bus', 'busway', 'lrt'])
    assert.equal(takes(ferry, feature(mode)), false, mode);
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
  return {
    order,
    filters,
    paints,
    getLayer: (id) => (order.includes(id) ? { id } : undefined),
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
  assert.deepEqual(map.order, [
    'saved-routes-line',
    ...stripes,
    'saved-routes-selected-casing',
    'saved-routes-selected',
  ]);
  // The violet line fades out from 14.5, gone at 15.
  assert.equal(map.paints.length, 1);
  const [id, name, fade] = map.paints[0];
  assert.deepEqual([id, name], ['saved-routes-line', 'line-opacity']);
  assert.equal(at({ paint: { 'line-opacity': fade } }, 'line-opacity', 14.5), 1);
  assert.equal(at({ paint: { 'line-opacity': fade } }, 'line-opacity', 15), 0);
  // The facing filter reaches every stripe: the bus facing is drawn, the other way is not.
  const bus = layer('mode-stripe-bus');
  const busFilter = () => featureFilter(map.filters.get(bus.id), 'filter');
  assert.equal(busFilter().filter({ zoom: 16 }, feature('bus')), true);
  const back = { type: 2, properties: { id: 'bus-back', mode: 'bus', line: '', side: -1 } };
  assert.equal(busFilter().filter({ zoom: 16 }, back), false);
  for (const s of stripes) assert.deepEqual(map.filters.get(s)[2], facing, s);
  // Again with a new facing: the filters change, nothing is added, the fade is not set again.
  const turned = ['in', ['get', 'id'], ['literal', ['bus-back']]];
  showModeStripes(map, turned);
  assert.equal(map.order.length, stripes.length + 3);
  assert.equal(map.paints.length, 1);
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

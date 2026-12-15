// Where a tap finds the public map's stripes (src/features/routes/map/stripe-reach.ts): each
// feature's stripe off its centreline at a zoom, the tap target wide enough for every lane, and a
// tap measured to the stripe it lands on (clearly-nearest.ts, setDrawnOffset).
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/stripe-reach-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPropertyExpression, featureFilter, latest } from '@maplibre/maplibre-gl-style-spec';
import { HIT_WIDTH, stopsAt, stripeOffsetAt } from '../../src/features/routes/map/stripe-reach.ts';
import { STRIPE_LAYERS } from '../../src/features/routes/map/mode-stripes.ts';
import { HIT_EXTRA, roadWidth } from '../../src/features/routes/map/line-style.ts';
import { clearlyNearest, setDrawnOffset } from '../../src/features/routes/map/clearly-nearest.ts';

const near = (actual, expected, message) =>
  assert.ok(Math.abs(actual - expected) < 1e-9, `${message}: ${actual}, not ${expected}`);
const widthAt = (expression, zoom) =>
  createPropertyExpression(expression, 'paint', latest.paint_line['line-width']).value.evaluate({
    zoom,
  });
const paintAt = (layer, name, zoom, properties) =>
  createPropertyExpression(layer.paint[name], 'paint', latest.paint_line[name]).value.evaluate(
    { zoom },
    { properties },
  );
/** A route's feature as routesData lays it out. Sample data. */
const props = (mode, side = 1, line = '') => ({
  id: `${mode}-out`,
  routeId: mode,
  mode,
  line,
  side,
});

test('the width and gap between the stops, as the layers interpolate them', () => {
  assert.deepEqual(stopsAt(15), { width: 2.75, gap: 0.9 });
  assert.deepEqual(stopsAt(14), { width: 2.75, gap: 0.9 }, 'flat below');
  assert.deepEqual(stopsAt(20), { width: 5.5, gap: 1.8 }, 'flat above');
  const at17 = stopsAt(17);
  near(at17.width, (3.85 + 5.5) / 2, 'width at 17');
  near(at17.gap, (1.25 + 1.8) / 2, 'gap at 17');
});

test("a feature's offset is its stripe layer's, from 14.5; 0 below, and for what has no lane", () => {
  for (const zoom of [14.5, 15, 15.5, 16, 17, 18, 19])
    for (const mode of ['jeepney', 'bus', 'uv_express', 'e_jeepney', 'busway', 'p2p', 'tricycle'])
      for (const side of [1, -1]) {
        const layer = STRIPE_LAYERS.find(
          (l) =>
            !/-(casing|dash)$/.test(l.id) &&
            featureFilter(l.filter, 'filter').filter(
              { zoom },
              { type: 2, properties: props(mode, side) },
            ),
        );
        near(
          stripeOffsetAt(props(mode, side), zoom),
          paintAt(layer, 'line-offset', zoom, props(mode, side)),
          `${mode} at ${zoom}, side ${side}`,
        );
      }
  assert.equal(stripeOffsetAt(props('e_jeepney'), 14), 0, 'below the stripes');
  assert.equal(stripeOffsetAt(props('ferry'), 16), 0, 'the ferry');
  assert.equal(stripeOffsetAt(props('lrt', 1, 'LRT-1'), 16), 0, 'a named train');
  near(stripeOffsetAt({ ...props('e_jeepney'), side: undefined }, 16), 13.2, 'no side is +1');
});

test("the tap target is the line's own below 14.5, and covers every stripe's edge, padded, from 15", () => {
  for (const zoom of [10, 11, 12, 13, 14, 14.5])
    assert.ok(
      Math.abs(widthAt(HIT_WIDTH, zoom) - widthAt(roadWidth(HIT_EXTRA), zoom)) < 1e-6,
      `as before at ${zoom}`,
    );
  for (let zoom = 15; zoom <= 20; zoom += 0.1) {
    // Every stripe's and casing's outer edge, either side, as MapLibre evaluates the layers.
    const edge = Math.max(
      ...STRIPE_LAYERS.filter((l) => l.id !== 'mode-stripe-violet').flatMap((l) =>
        [1, -1].map(
          (side) =>
            Math.abs(paintAt(l, 'line-offset', zoom, { side })) +
            paintAt(l, 'line-width', zoom, { side }) / 2,
        ),
      ),
    );
    const half = widthAt(HIT_WIDTH, zoom) / 2;
    assert.ok(half >= edge + 2, `at ${zoom.toFixed(1)}: reaches ${half}, the edge is at ${edge}`);
    assert.ok(
      half <= edge + 4,
      `at ${zoom.toFixed(1)}: no wider than it needs, ${half} for ${edge}`,
    );
  }
});

test("the tap target's width is the zoom's alone: one value for the layer, its program kept", () => {
  const kind = createPropertyExpression(HIT_WIDTH, 'paint', latest.paint_line['line-width']).value
    .kind;
  assert.equal(kind, 'camera');
});

/** A stand-in map whose screen is its coordinates, at `zoom`. */
const mapAt = (zoom) => ({ project: ([x, y]) => ({ x, y }), getZoom: () => zoom });
/** A direction drawn eastwards, level at height `y`: on the screen, its right is below it. */
const east = (properties, y) => ({
  properties,
  geometry: {
    type: 'LineString',
    coordinates: [
      [0, y],
      [200, y],
    ],
  },
});
const routesOf = (features) => [...new Set(features.map((f) => f.properties.routeId))];

test('a tap on a stripe is measured to the stripe, where the stripes set their offset', () => {
  // An E-Jeep along y 0, its stripe 17.6 px below at 18; a jeep (the centre lane) 32 px below.
  const ejeep = east(props('e_jeepney'), 0);
  const jeep = east({ ...props('jeepney'), routeId: 'jeep' }, 32);
  const plain = mapAt(18);
  const striped = mapAt(18);
  setDrawnOffset(striped, stripeOffsetAt);
  // On the E-Jeep's stripe: the E-Jeep's alone; measured to centrelines, it was a question.
  const onStripe = { x: 100, y: 17.6 };
  assert.deepEqual(routesOf(clearlyNearest(striped, onStripe, [ejeep, jeep])), ['e_jeepney']);
  assert.equal(clearlyNearest(plain, onStripe, [ejeep, jeep]).length, 2);
  // On the stripe's outer edge: a question, never the jeep alone as centrelines would have it.
  const onEdge = { x: 100, y: 21 };
  assert.deepEqual(routesOf(clearlyNearest(plain, onEdge, [ejeep, jeep])), ['jeep']);
  assert.equal(clearlyNearest(striped, onEdge, [ejeep, jeep]).length, 2);
  // Turned round, the side −1 puts the stripe on the same side of the road.
  const back = {
    ...ejeep,
    properties: { ...ejeep.properties, side: -1 },
    geometry: {
      type: 'LineString',
      coordinates: [
        [200, 0],
        [0, 0],
      ],
    },
  };
  assert.deepEqual(routesOf(clearlyNearest(striped, onStripe, [back, jeep])), ['e_jeepney']);
});

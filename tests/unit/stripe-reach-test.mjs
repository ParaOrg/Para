// Where a tap finds the public map's stripes (src/features/routes/map/stripe-reach.ts): the tap
// target wide enough for every lane, fixed or packed. A tap measured to the piece of stripe it lands
// on is stripe-pieces-test's.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/stripe-reach-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPropertyExpression, latest } from '@maplibre/maplibre-gl-style-spec';
import { HIT_WIDTH, stopsAt } from '../../src/features/routes/map/stripe-reach.ts';
import { STRIPE_LAYERS } from '../../src/features/routes/map/mode-stripes.ts';
import { ACROSS, footprint, laneCentre } from '../../src/features/routes/map/stripe-paint.ts';
import { packedCentre } from '../../src/features/routes/map/packing.ts';
import { HIT_EXTRA, roadWidth } from '../../src/features/routes/map/line-style.ts';

const near = (actual, expected, message) =>
  assert.ok(Math.abs(actual - expected) < 1e-9, `${message}: ${actual}, not ${expected}`);
const widthAt = (expression, zoom) =>
  createPropertyExpression(expression, 'paint', latest.paint_line['line-width']).value.evaluate({
    zoom,
  });

test('the width and gap between the stops, as the layers interpolate them', () => {
  assert.deepEqual(stopsAt(15), { width: 2.75, gap: 0.9 });
  assert.deepEqual(stopsAt(14), { width: 2.75, gap: 0.9 }, 'flat below');
  assert.deepEqual(stopsAt(20), { width: 5.5, gap: 1.8 }, 'flat above');
  const at17 = stopsAt(17);
  near(at17.width, (3.85 + 5.5) / 2, 'width at 17');
  near(at17.gap, (1.25 + 1.8) / 2, 'gap at 17');
});

test("the tap target is the line's own below 14.5, and covers every stripe's edge, padded, from 15", () => {
  for (const zoom of [10, 11, 12, 13, 14, 14.5])
    assert.ok(
      Math.abs(widthAt(HIT_WIDTH, zoom) - widthAt(roadWidth(HIT_EXTRA), zoom)) < 1e-6,
      `as before at ${zoom}`,
    );
  for (let zoom = 15; zoom <= 20; zoom += 0.1) {
    // Every stripe's and casing's outer edge, in its fixed lane or packed with every other mode,
    // the widest set: the stripes' widths as MapLibre evaluates the layers.
    const width = widthAt(
      STRIPE_LAYERS.find((l) => l.id === 'mode-stripe-jeep').paint['line-width'],
      zoom,
    );
    const { gap } = stopsAt(zoom);
    near(width, stopsAt(zoom).width, `the stripes' width at ${zoom}`);
    const edge = Math.max(
      ...ACROSS.flatMap((l) => [
        Math.abs(laneCentre(l, width, gap)) + footprint(l, width) / 2,
        Math.abs(packedCentre(31, l, width, gap)) + footprint(l, width) / 2,
      ]),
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

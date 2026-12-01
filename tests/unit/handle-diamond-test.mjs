// A curve's handle held is drawn as a diamond (src/features/studio/drawing/handle-diamond.ts):
// the image the map draws for it, and the two layers' fixed filters, which pick the held handle by
// its feature's `held`.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/handle-diamond-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { featureFilter } from '@maplibre/maplibre-gl-style-spec';

import { HANDLE_FILTERS, diamondImage } from '../../src/features/studio/drawing/handle-diamond.ts';
test("the dot layer draws every handle's dot but the held one; the held layer, that one alone", () => {
  // As the map hands a filter a feature: 1 a point, 2 a line.
  const feature = (type, properties) => ({ type, properties });
  const draws = (filter, f) => featureFilter(filter, 'filter').filter({ zoom: 16 }, f);
  const dot = feature(1, { seg: 0, end: 1 });
  const held = feature(1, { seg: 0, end: 1, held: true });
  // The pen's handles, written as it drags (draw-pen.ts), carry no `held`.
  const placing = feature(1, { seg: -1, end: 0 });
  const arm = feature(2, { seg: 0, end: 1, held: true });
  assert.deepEqual(
    [dot, held, placing, arm].map((f) => [
      draws(HANDLE_FILTERS.dot, f),
      draws(HANDLE_FILTERS.held, f),
    ]),
    [
      [true, false],
      [false, true],
      [true, false],
      [false, false],
    ],
  );
});

const FILL = '#e7000b';
const RIM = '#ffffff';
const at = (img, x, y) =>
  Array.from(img.data.slice((y * img.width + x) * 4, (y * img.width + x) * 4 + 4));

test('a square image, twice as many pixels on a dense screen', () => {
  const one = diamondImage(FILL, RIM, 1);
  const two = diamondImage(FILL, RIM, 2);
  assert.equal(one.width, one.height);
  assert.equal(two.width, one.width * 2);
  assert.equal(two.data.length, two.width * two.height * 4);
});

test('its middle is the fill, solid', () => {
  const img = diamondImage(FILL, RIM, 2);
  const c = img.width / 2;
  assert.deepEqual(at(img, c, c), [0xe7, 0x00, 0x0b, 255]);
});

test('a diamond, not a square: its corners are empty, its points on the middle lines', () => {
  const img = diamondImage(FILL, RIM, 2);
  const last = img.width - 1;
  for (const [x, y] of [
    [0, 0],
    [last, 0],
    [0, last],
    [last, last],
  ])
    assert.equal(at(img, x, y)[3], 0);
  const c = img.width / 2;
  assert.ok(at(img, c, 1)[3] > 0, 'its top point');
  assert.ok(at(img, 1, c)[3] > 0, 'its left point');
});

test('the rim at its edge is white', () => {
  const img = diamondImage(FILL, RIM, 2);
  const c = img.width / 2;
  const [r, g, b, a] = at(img, c, 1);
  assert.ok(r > 240 && g > 200 && b > 200 && a > 0, JSON.stringify([r, g, b, a]));
});

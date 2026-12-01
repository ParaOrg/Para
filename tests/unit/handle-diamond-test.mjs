// A curve's handle held is drawn as a diamond (src/features/studio/drawing/handle-diamond.ts):
// the image the map draws for it; the two layers' filters, which pick the held handle by its
// feature's `held` and never change; and the handle source's data, written again with the held
// handle marked as a press takes hold and as it lets go.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/handle-diamond-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { featureFilter } from '@maplibre/maplibre-gl-style-spec';

import {
  HANDLE_FILTERS,
  diamondImage,
  drawHandles,
  holdHandle,
} from '../../src/features/studio/drawing/handle-diamond.ts';

test("the dot layer draws every handle's dot but the held one; the held layer, that one alone", () => {
  // As the map hands a filter a feature: 1 a point, 2 a line.
  const feature = (type, properties) => ({ type, properties });
  const draws = (filter, f) => featureFilter(filter, 'filter').filter({ zoom: 16 }, f);
  const dot = feature(1, { seg: 0, end: 1, held: false });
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

/** A stretch's handle as the handle source holds it: its arm from its point, and its dot. */
const handleAt = (seg, end, dot) => [
  {
    type: 'Feature',
    properties: { seg, end },
    geometry: { type: 'LineString', coordinates: [[121, 14.7], dot] },
  },
  { type: 'Feature', properties: { seg, end }, geometry: { type: 'Point', coordinates: dot } },
];
/** The handle source's data: two handles across one point. */
const handlesAt = (dot) => ({
  type: 'FeatureCollection',
  features: [...handleAt(0, 1, dot), ...handleAt(1, 0, [121.002, 14.701])],
});
/** A GeoJSON source keeping what it is given. */
const recordingSource = () => {
  const written = [];
  return { written, setData: (data) => written.push(data) };
};
/** Which handles a write marks held, and where it puts the held one's dot. */
const heldIn = (data) =>
  data.features
    .filter((f) => f.properties.held && f.geometry.type === 'Point')
    .map((f) => [f.properties.seg, f.properties.end, ...f.geometry.coordinates]);

test('a press marks its handle held in the data, moves keep it so, and the let-go writes the last move unmarked', () => {
  const source = recordingSource();
  drawHandles(source, handlesAt([121.001, 14.7]));
  holdHandle(source, { seg: 0, end: 1 });
  drawHandles(source, handlesAt([121.0015, 14.7005]));
  holdHandle(source, null);
  assert.deepEqual(source.written.map(heldIn), [
    [],
    [[0, 1, 121.001, 14.7]],
    [[0, 1, 121.0015, 14.7005]],
    [],
  ]);
  const lastDot = source.written.at(-1).features.find((f) => f.geometry.type === 'Point');
  assert.deepEqual(lastDot.geometry.coordinates, [121.0015, 14.7005], 'let go where it was moved');
});

test('a hold before any handles are drawn writes nothing, and the next drawing marks it', () => {
  const source = recordingSource();
  holdHandle(source, { seg: 1, end: 0 });
  assert.equal(source.written.length, 0);
  drawHandles(source, handlesAt([121.001, 14.7]));
  assert.deepEqual(heldIn(source.written[0]), [[1, 0, 121.002, 14.701]]);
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

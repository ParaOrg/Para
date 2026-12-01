// Which curve handle a press holds (src/features/studio/drawing/held-handle.ts): marked in the
// handle source's data, written again as a press takes hold and as it lets go, to whichever handle
// source the map has at the time.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/held-handle-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { drawHandles, holdHandle } from '../../src/features/studio/drawing/held-handle.ts';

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
  return { type: 'geojson', written, setData: (data) => written.push(data) };
};
/** A map whose handle source is `source.now`, swapped as a basemap's setStyle builds it again. */
const mapWith = (source) => ({
  getSource: (id) => (id === 'draw-handles' ? source.now : undefined),
});
/** Which handles a write marks held, and where it puts the held one's dot. */
const heldIn = (data) =>
  data.features
    .filter((f) => f.properties.held && f.geometry.type === 'Point')
    .map((f) => [f.properties.seg, f.properties.end, ...f.geometry.coordinates]);

test('a press marks its handle held in the data, moves keep it so, and the let-go writes the last move unmarked', () => {
  const source = { now: recordingSource() };
  const map = mapWith(source);
  drawHandles(map, handlesAt([121.001, 14.7]));
  holdHandle(map, { seg: 0, end: 1 });
  drawHandles(map, handlesAt([121.0015, 14.7005]));
  holdHandle(map, null);
  const { written } = source.now;
  assert.deepEqual(written.map(heldIn), [
    [],
    [[0, 1, 121.001, 14.7]],
    [[0, 1, 121.0015, 14.7005]],
    [],
  ]);
  const lastDot = written.at(-1).features.find((f) => f.geometry.type === 'Point');
  assert.deepEqual(lastDot.geometry.coordinates, [121.0015, 14.7005], 'let go where it was moved');
});

test('a hold before any handles are drawn writes nothing, and the next drawing marks it', () => {
  const source = { now: recordingSource() };
  const map = mapWith(source);
  holdHandle(map, { seg: 1, end: 0 });
  assert.equal(source.now.written.length, 0);
  drawHandles(map, handlesAt([121.001, 14.7]));
  assert.deepEqual(heldIn(source.now.written[0]), [[1, 0, 121.002, 14.701]]);
});

test('a handle source built again mid-press is the one the let-go writes, unmarked', () => {
  const source = { now: recordingSource() };
  const map = mapWith(source);
  drawHandles(map, handlesAt([121.001, 14.7]));
  holdHandle(map, { seg: 0, end: 1 });
  const before = source.now;
  // A basemap's setStyle: a new source, carrying the data the old one had, the handle marked.
  source.now = recordingSource();
  holdHandle(map, null);
  assert.equal(before.written.length, 2, 'nothing more to the old source');
  assert.deepEqual(source.now.written.map(heldIn), [[]], 'the new one told: none held');
  // And a press after the swap marks it on the new source.
  holdHandle(map, { seg: 1, end: 0 });
  assert.deepEqual(heldIn(source.now.written.at(-1)), [[1, 0, 121.002, 14.701]]);
});

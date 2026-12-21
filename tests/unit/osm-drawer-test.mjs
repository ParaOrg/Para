// The OSM routes page's drawer (src/features/studio/osm-routes/, .scratch/osm-routes-page): the
// line's sketch fitted to its box, and the address that starts a Para route from it.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/osm-drawer-test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { sketchOf } from '../../src/features/studio/osm-routes/osm-sketch-geometry.ts';
import {
  OSM_START_PARAM,
  osmStartAddress,
} from '../../src/features/studio/osm-routes/use-osm-start-from-address.ts';

const BOX = { width: 432, height: 190, padding: 28 };
const inBox = ([x, y]) =>
  x >= BOX.padding - 0.1 &&
  x <= BOX.width - BOX.padding + 0.1 &&
  y >= BOX.padding - 0.1 &&
  y <= BOX.height - BOX.padding + 0.1;

test('the sketch fits the whole line in its box, north up, and splits it at its gaps', () => {
  const line = [
    [121.0, 14.7],
    [121.01, 14.69],
    [121.02, 14.68],
    [121.03, 14.67],
    [121.04, 14.66],
  ];
  const sketch = sketchOf(line, [1, 3], [line[0], line[2]], BOX);
  assert.equal(sketch.runs.length, 3, 'two gaps make three runs');
  assert.deepEqual(
    sketch.runs.map((run) => run.length),
    [2, 2, 1],
  );
  assert.equal(sketch.gaps.length, 2);
  assert.deepEqual(sketch.gaps[0], [sketch.runs[0][1], sketch.runs[1][0]], 'a gap joins its runs');
  assert.ok(
    [...sketch.runs.flat(), ...sketch.stops].every(inBox),
    'every point inside the padding',
  );
  assert.ok(sketch.start[1] < sketch.end[1], 'north is up: the start, further north, is higher');
  assert.ok(sketch.start[0] < sketch.end[0], 'west is left');
  assert.deepEqual(sketch.stops[0], sketch.start);
});

test('a gap index past the line, and a one-point line, draw without failing', () => {
  const sketch = sketchOf([[121, 14.6]], [5], [], BOX);
  assert.deepEqual(sketch.gaps, []);
  assert.equal(sketch.runs.length, 1);
  assert.ok(inBox(sketch.start));
});

test('"Start a Para route from it" goes to the Playground, naming the relation', () => {
  assert.equal(OSM_START_PARAM, 'osm-start');
  assert.equal(osmStartAddress(14820931), '?map=playground&osm-start=14820931');
});

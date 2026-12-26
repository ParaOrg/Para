// The numbers on a drawn line's points (src/features/studio/drawing/point-numbers.ts): as the
// points list counts them, and only the selected ones' once there are too many to read.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/point-numbers-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { NUMBERED_POINTS } from '../../src/features/studio/drawing/draw-point-layers.ts';
import { pointNumbers } from '../../src/features/studio/drawing/point-numbers.ts';

const line = (count) => Array.from({ length: count }, (_, i) => [121 + i / 1000, 14.7]);
/** A line's facts, in the jeeps' order: `isTurned` when they run against the drawing. */
const factsOf = (count, isTurned = false) =>
  Array.from({ length: count }, (_, i) => ({
    index: isTurned ? count - 1 - i : i,
    number: i + 1,
  }));
const said = (options) =>
  pointNumbers(options).features.map(({ properties, geometry }) => [
    properties.number,
    geometry.coordinates[0],
  ]);

test('each point has its number in the jeeps’ order, and one with a letter has none', () => {
  const points = line(4);
  assert.deepEqual(said({ facts: factsOf(4), points, selected: [], lettered: [0, 3] }), [
    ['2', points[1][0]],
    ['3', points[2][0]],
  ]);
  assert.deepEqual(said({ facts: factsOf(4, true), points, selected: [], lettered: [3] }), [
    ['2', points[2][0]],
    ['3', points[1][0]],
    ['4', points[0][0]],
  ]);
});

test('past the most that can be read, only the points selected are numbered', () => {
  const count = NUMBERED_POINTS + 1;
  const points = line(count);
  assert.deepEqual(said({ facts: factsOf(count), points, selected: [6], lettered: [0] }), [
    ['7', points[6][0]],
  ]);
});

test('a fact of a point just taken away numbers nothing', () => {
  assert.equal(said({ facts: factsOf(3), points: line(2), selected: [], lettered: [] }).length, 2);
});

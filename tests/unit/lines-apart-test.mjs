// Where the name of each of two lines stands, when a published line is shown beside a draft of it.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { farthestFrom } from '../../src/features/studio/panels/lines-apart.ts';

const [y0, y1] = [14.6, 14.61];
const STRAIGHT = [0, 0.005, 0.01, 0.015, 0.02].map((dx) => [121 + dx, y0]);
const DETOUR = STRAIGHT.map(([x], i) => [x, i === 2 ? y1 : y0]);

test('each line is named where it is farthest from the other', () => {
  assert.deepEqual(farthestFrom(DETOUR, STRAIGHT), DETOUR[2]);
  const at = farthestFrom(STRAIGHT, DETOUR);
  assert.ok(at && at[1] === y0 && at !== STRAIGHT[0] && at !== STRAIGHT[4]);
});

test('a line that runs with the other all the way, or has nothing to run beside, has no such spot', () => {
  assert.equal(farthestFrom(STRAIGHT, [STRAIGHT[0], STRAIGHT[4]]), null);
  assert.equal(farthestFrom(STRAIGHT, []), null);
});

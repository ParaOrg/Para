// The drawing's point or stretch under the cursor, from the index the map drew it with
// (src/features/studio/drawing/drawn-index.ts). The map draws a change a frame or more late, so
// just after an undo or a delete its index can name a point that is gone or has moved.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/drawn-index-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  DRAWN_POINT_REACH_PX,
  drawnGap,
  drawnPoint,
  liveGapIndex,
  livePointIndex,
} from '../../src/features/studio/drawing/drawn-index.ts';
import { CLOSING } from '../../src/features/studio/drawing/draw-layers.ts';

// Coordinates are pixels here: the map's projection is the identity.
const project = ([x, y]) => ({ x, y });
const at = (x, y) => ({ x, y });

test('a drawn point counts while the drawing has it there', () => {
  const points = [
    [0, 0],
    [100, 0],
    [100, 100],
  ];
  assert.equal(livePointIndex(2, points, at(102, 98), project), 2);
  assert.equal(livePointIndex(0, points, at(0, DRAWN_POINT_REACH_PX), project), 0);
  assert.equal(livePointIndex(0, points, at(0, DRAWN_POINT_REACH_PX + 1), project), null);
});

test('a drawn point that undo took away is no point', () => {
  // Corner 3 was undone; the map still draws it at (100, 100) for a frame.
  const points = [
    [0, 0],
    [100, 0],
  ];
  assert.equal(livePointIndex(2, points, at(100, 100), project), null);
});

test('a drawn index that now names another point, far away, is no point', () => {
  // Corner 2 was deleted: the map's index 1 is still drawn at (100, 0), but the drawing's
  // point 1 is now the old corner 3, at (100, 100).
  const points = [
    [0, 0],
    [100, 100],
  ];
  assert.equal(livePointIndex(1, points, at(100, 0), project), null);
});

test('anything but a whole number is no point', () => {
  const points = [[0, 0]];
  for (const drawn of [undefined, null, '0', 0.5, -1, Number.NaN]) {
    assert.equal(livePointIndex(drawn, points, at(0, 0), project), null, String(drawn));
  }
});

test('a drawn stretch counts while its line is under the cursor, the line as it bends', () => {
  const points = [
    [0, 0],
    [200, 0],
  ];
  const bent = [
    {
      snap: 'snapped',
      coordinates: [
        [0, 0],
        [100, 80],
        [200, 0],
      ],
    },
  ];
  // Near the chord's middle but far from the road the stretch follows: not on it.
  assert.equal(liveGapIndex(0, points, bent, false, at(100, 0), project), null);
  assert.equal(liveGapIndex(0, points, bent, false, at(100, 75), project), 0);
  // With no coordinates of its own (still waiting for the router), the straight chord.
  assert.equal(liveGapIndex(0, points, [], false, at(100, 0), project), 0);
});

test('a drawn stretch whose end point is gone is no stretch', () => {
  const points = [
    [0, 0],
    [100, 0],
  ];
  assert.equal(liveGapIndex(1, points, [], false, at(100, 50), project), null);
});

test("a hotspot's closing edge counts for an outline of three corners or more, near it", () => {
  const three = [
    [0, 0],
    [100, 0],
    [100, 100],
  ];
  assert.equal(liveGapIndex(CLOSING, three, [], true, at(50, 50), project), CLOSING);
  assert.equal(liveGapIndex(CLOSING, three, [], true, at(100, 50), project), null);
  assert.equal(liveGapIndex(CLOSING, three, [], false, at(50, 50), project), null);
  assert.equal(liveGapIndex(CLOSING, three.slice(0, 2), [], true, at(50, 0), project), null);
});

test('the lookups read the feature the map drew and the drawing as it is now', () => {
  const ctx = {
    map: { project },
    refs: {
      points: {
        current: [
          [0, 0],
          [100, 0],
        ],
      },
      segments: { current: [] },
      area: { current: null },
    },
  };
  assert.equal(drawnPoint(ctx, at(100, 0), { properties: { index: 1 } }), 1);
  assert.equal(drawnPoint(ctx, at(100, 100), { properties: { index: 2 } }), null);
  assert.equal(drawnPoint(ctx, at(0, 0), undefined), null);
  assert.equal(drawnGap(ctx, at(50, 2), { properties: { index: 0 } }), 0);
  assert.equal(drawnGap(ctx, at(50, 2), { properties: null }), null);
});

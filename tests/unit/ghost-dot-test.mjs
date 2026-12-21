// The hint that a click on the line adds a point there (src/features/studio/drawing/ghost-dot.ts):
// shown only where a click would insert one, at the spot it would, drawn as a hollow dot with a
// plus. use-ghost-dot.ts reads the map; regression-gestures hovers the line.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/ghost-dot-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { CLOSING } from '../../src/features/studio/drawing/draw-layers.ts';
import {
  ghostImage,
  ghostSpot,
  isGhostShown,
} from '../../src/features/studio/drawing/ghost-dot.ts';
import { insertInGap } from '../../src/features/studio/drawing/drawing-edits.ts';

/** The mouse over stretch 1, nothing else going on: change what a case needs. */
const hover = (over = {}) =>
  isGhostShown({
    gap: 1,
    isOnPoint: false,
    isNearClose: false,
    isPressed: false,
    isModified: false,
    isMoving: false,
    isPicking: false,
    hasSelection: false,
    ...over,
  });

test('over the line, where a click inserts a point, the ghost shows', () => {
  assert.equal(hover(), true);
  assert.equal(hover({ gap: CLOSING }), true, "a hotspot's closing edge takes a corner too");
});

test('it hides wherever a click would not insert', () => {
  assert.equal(hover({ gap: null }), false, 'off the line');
  assert.equal(hover({ isOnPoint: true }), false, 'over a point, which a click selects');
  assert.equal(hover({ isPressed: true }), false, 'while dragging');
  assert.equal(hover({ isMoving: true }), false, 'in Move');
  assert.equal(hover({ isPicking: true }), false, 'while picking');
  assert.equal(hover({ isNearClose: true }), false, 'where a click closes the line');
  assert.equal(hover({ hasSelection: true }), false, 'with the bar open, which a click closes');
  assert.equal(hover({ isModified: true }), false, 'with Shift or Ctrl/⌘ held');
});

const a = [121, 14.7];
const b = [121.01, 14.7];

test('on a straight or routed stretch it is where the click lands', () => {
  const segments = [{ snap: 'snapped', coordinates: [a, [121.005, 14.701], b] }];
  const placed = [121.004, 14.7004];
  assert.equal(ghostSpot(segments, 0, placed), placed);
  assert.equal(ghostSpot(segments, CLOSING, placed), placed);
});

test('on a Draw curve it is the vertex a click would insert at, as insertInGap does', () => {
  const coordinates = Array.from({ length: 11 }, (_, i) => [121 + i / 1000, 14.7 + i / 10000]);
  const segment = {
    snap: 'freehand',
    coordinates,
    handles: [
      [121.002, 14.71],
      [121.008, 14.71],
    ],
  };
  const placed = [121.0031, 14.7003];
  const spot = ghostSpot([segment], 0, placed);
  const inserted = insertInGap([a, b], [segment], 0, placed).points[1];
  assert.deepEqual(spot, inserted);
  assert.notDeepEqual(spot, placed);
});

test('its picture: a ring and a plus in the ink, a fill inside, clear outside', () => {
  const ink = '#4900be';
  const fill = '#ffffff';
  const img = ghostImage(ink, fill, 1);
  assert.equal(img.width, 14);
  assert.equal(img.height, 14);
  const at = (x, y) => [...img.data.slice((y * img.width + x) * 4, (y * img.width + x) * 4 + 4)];
  assert.deepEqual(at(0, 0), [0, 0, 0, 0], 'a corner is clear');
  assert.deepEqual(at(7, 7), [0x49, 0x00, 0xbe, 255], 'the middle is the plus');
  assert.deepEqual(at(7, 0), [0x49, 0x00, 0xbe, 255], 'the top of the ring');
  assert.deepEqual(at(4, 4), [255, 255, 255, 255], 'between the plus and the ring, the fill');
  assert.equal(ghostImage(ink, fill, 2).width, 28, 'sharp on a dense screen');
});

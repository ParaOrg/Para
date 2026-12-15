// Several points selected at once (src/features/studio/drawing/selection.ts): Shift+click or
// Ctrl/⌘+click adds a point or takes it out, a Shift or Ctrl/⌘+drag box adds the points inside it,
// and which key does it. The
// handlers that read the map are draw-clicks.ts and draw-select-box.ts; regression-gestures
// clicks and drags them.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/selection-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  isBoxPress,
  isKeyedPress,
  isModifiedPress,
  isToggleKey,
  pointsInBox,
  toggled,
  withAdded,
} from '../../src/features/studio/drawing/selection.ts';

test('Ctrl is the key that adds to the selection; on a Mac, ⌘ alone', () => {
  const keys = (ctrlKey, metaKey) => ({ ctrlKey, metaKey });
  assert.equal(isToggleKey(keys(true, false), false), true);
  assert.equal(isToggleKey(keys(false, true), false), false);
  assert.equal(isToggleKey(keys(false, true), true), true);
  // A Mac's Ctrl+click is its right-click, a point's delete: never a toggle.
  assert.equal(isToggleKey(keys(true, false), true), false);
  assert.equal(isToggleKey(keys(false, false), false), false);
});

test("a press with Ctrl or ⌘ is never a drag, on any keyboard: a selection, or a Mac's right-click", () => {
  assert.equal(isKeyedPress({ ctrlKey: true, metaKey: false }), true);
  assert.equal(isKeyedPress({ ctrlKey: false, metaKey: true }), true);
  assert.equal(isKeyedPress({ ctrlKey: false, metaKey: false }), false);
});

test("Shift, Ctrl or ⌘ held, a press is never a pen's point or a bend", () => {
  const keys = (shiftKey, ctrlKey, metaKey) => ({ shiftKey, ctrlKey, metaKey });
  assert.equal(isModifiedPress(keys(true, false, false)), true);
  assert.equal(isModifiedPress(keys(false, true, false)), true);
  assert.equal(isModifiedPress(keys(false, false, true)), true);
  assert.equal(isModifiedPress(keys(false, false, false)), false);
});

test('a box is drawn with Shift alone, as in Figma, or with the key that adds to the selection', () => {
  const keys = (shiftKey, ctrlKey, metaKey) => ({ shiftKey, ctrlKey, metaKey });
  // Shift alone, on either keyboard.
  assert.equal(isBoxPress(keys(true, false, false), false), true);
  assert.equal(isBoxPress(keys(true, false, false), true), true);
  // Ctrl, or ⌘ on a Mac, with Shift or without.
  assert.equal(isBoxPress(keys(false, true, false), false), true);
  assert.equal(isBoxPress(keys(true, true, false), false), true);
  assert.equal(isBoxPress(keys(false, false, true), true), true);
  assert.equal(isBoxPress(keys(true, false, true), true), true);
  // A Mac's Ctrl, Shift with it or not, is its right-click; no key, the pen's or the pan's.
  assert.equal(isBoxPress(keys(false, true, false), true), false);
  assert.equal(isBoxPress(keys(true, true, false), true), false);
  assert.equal(isBoxPress(keys(false, false, false), false), false);
});

test('a toggle adds a point in order, and takes out one already in', () => {
  assert.deepEqual(toggled([], 3), [3]);
  assert.deepEqual(toggled([1, 5], 3), [1, 3, 5]);
  assert.deepEqual(toggled([1, 3, 5], 3), [1, 5]);
  assert.deepEqual(toggled([3], 3), []);
});

test("a box's points join the selection, each once, in order", () => {
  assert.deepEqual(withAdded([], [4, 2]), [2, 4]);
  assert.deepEqual(withAdded([1, 4], [4, 2]), [1, 2, 4]);
  assert.deepEqual(withAdded([1], []), [1]);
});

/** Six points in a zig-zag, as the map would project them. */
const pixels = [
  { x: 100, y: 100 },
  { x: 200, y: 50 },
  { x: 300, y: 100 },
  { x: 400, y: 50 },
  { x: 500, y: 100 },
  { x: 600, y: 50 },
];

test('the box picks the points inside it, drawn either way round', () => {
  assert.deepEqual(pointsInBox(pixels, { x: 150, y: 20 }, { x: 450, y: 120 }), [1, 2, 3]);
  // From its bottom right to its top left, the same box.
  assert.deepEqual(pointsInBox(pixels, { x: 450, y: 120 }, { x: 150, y: 20 }), [1, 2, 3]);
  // Only the high points: a box over the top row.
  assert.deepEqual(pointsInBox(pixels, { x: 0, y: 0 }, { x: 700, y: 75 }), [1, 3, 5]);
});

test("a point on the box's edge is inside; a box with none inside picks none", () => {
  assert.deepEqual(pointsInBox(pixels, { x: 100, y: 100 }, { x: 200, y: 50 }), [0, 1]);
  assert.deepEqual(pointsInBox(pixels, { x: 110, y: 60 }, { x: 190, y: 90 }), []);
  assert.deepEqual(pointsInBox([], { x: 0, y: 0 }, { x: 10, y: 10 }), []);
});

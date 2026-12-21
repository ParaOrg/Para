// What a click on the map means while drawing (src/features/studio/drawing/map-click.ts): a mouse's
// click on a point selects it, by the closing point closes the line, after a drag is the drag's,
// elsewhere adds a point; any other click or tap with the point bar open only closes it; Move and
// picking keep their meanings; a mouse's Shift+click or Ctrl/⌘+click on a point adds it to the
// selection or takes it out; elsewhere a Ctrl/⌘+click does nothing, and so does a Shift+click with
// points selected, keeping them; without, a Shift+click is a plain click's but for closing the line
// and selecting. The handler that reads the map and acts on the answer is draw-clicks.ts;
// regression-gestures clicks it.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/map-click-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { mapClickAction } from '../../src/features/studio/drawing/map-click.ts';

/** A mouse's plain click on empty map, nothing selected: change what a case needs. */
const click = (over = {}) =>
  mapClickAction({
    point: null,
    isOnLineOrHandle: false,
    isNearClose: false,
    isFinger: false,
    isShift: false,
    isToggle: false,
    isMoving: false,
    isPicking: false,
    hasSelection: false,
    hasDragged: false,
    ...over,
  });
const add = (deselects = false) => ({ kind: 'add', deselects });
const none = (deselects = false) => ({ kind: 'none', deselects });
const close = (deselects = false) => ({ kind: 'close', deselects });
const select = (point) => ({ kind: 'select', point });
const toggle = (point) => ({ kind: 'toggle', point });

test('a click on empty map adds a point, by mouse or by finger', () => {
  assert.deepEqual(click(), add());
  assert.deepEqual(click({ isFinger: true }), add());
});

test("a mouse's click on a point selects it, the line under it too, a selection open or not", () => {
  assert.deepEqual(click({ point: 2 }), select(2));
  assert.deepEqual(click({ point: 2, isOnLineOrHandle: true }), select(2));
  assert.deepEqual(click({ point: 0, hasSelection: true }), select(0));
});

test("a mouse's click elsewhere with the bar open only closes it, adding nothing", () => {
  assert.deepEqual(click({ hasSelection: true }), none(true));
  assert.deepEqual(click({ hasSelection: true, isOnLineOrHandle: true }), none(true));
  assert.deepEqual(click({ hasSelection: true, isMoving: true }), none(true));
});

test('by the closing point a click closes the line, even on the first point or with the bar open', () => {
  assert.deepEqual(click({ isNearClose: true }), close());
  assert.deepEqual(click({ isNearClose: true, point: 0 }), close());
  assert.deepEqual(click({ isNearClose: true, point: 0, hasSelection: true }), close(true));
});

test('a press that dragged a point was a drag: nothing selected, the bar left as it was', () => {
  assert.deepEqual(click({ point: 1, hasDragged: true }), none());
  assert.deepEqual(click({ point: 1, hasDragged: true, hasSelection: true }), none());
});

test('the line or a handle under the click is their own handlers', () => {
  assert.deepEqual(click({ isOnLineOrHandle: true }), none());
});

test("a mouse's Shift+click on a point adds it to the selection or takes it out, as Ctrl/⌘ does", () => {
  assert.deepEqual(click({ isShift: true, point: 1 }), toggle(1));
  // With a selection open it is kept, not let go: the toggle adds to it.
  assert.deepEqual(click({ isShift: true, point: 1, hasSelection: true }), toggle(1));
  // By the closing point it toggles, never closes; on the line under it too, which inserts nothing.
  assert.deepEqual(click({ isShift: true, isNearClose: true, point: 0 }), toggle(0));
  assert.deepEqual(click({ isShift: true, point: 2, isOnLineOrHandle: true }), toggle(2));
  // In Move too.
  assert.deepEqual(click({ isShift: true, point: 3, isMoving: true }), toggle(3));
  // A press that dragged the point was the drag.
  assert.deepEqual(click({ isShift: true, point: 1, hasDragged: true }), none());
});

test('nothing selected, a Shift+click off a point adds a point, or leaves the line its own', () => {
  assert.deepEqual(click({ isShift: true }), add());
  // The line straightens its stretch (onLineClick); nothing added here.
  assert.deepEqual(click({ isShift: true, isOnLineOrHandle: true }), none());
  // By the closing point, off a point, it does not close.
  assert.deepEqual(click({ isShift: true, isNearClose: true }), add());
  assert.deepEqual(click({ isShift: true, isMoving: true }), none());
});

test('points selected, a Shift+click that misses every point keeps them, as Figma does', () => {
  // On empty map, on the line (onLineClick straightens nothing), by the closing point, in Move.
  assert.deepEqual(click({ isShift: true, hasSelection: true }), none());
  assert.deepEqual(click({ isShift: true, hasSelection: true, isOnLineOrHandle: true }), none());
  assert.deepEqual(click({ isShift: true, hasSelection: true, isNearClose: true }), none());
  assert.deepEqual(click({ isShift: true, hasSelection: true, isMoving: true }), none());
  // A plain miss still lets the selection go.
  assert.deepEqual(click({ hasSelection: true }), none(true));
});

test("a finger's tap neither selects nor closes; with the bar open it only closes the bar", () => {
  assert.deepEqual(click({ isFinger: true, point: 1 }), none());
  // A finger has no Shift: were one reported, nothing changes.
  assert.deepEqual(click({ isFinger: true, isShift: true, point: 1 }), none());
  assert.deepEqual(click({ isFinger: true, isNearClose: true }), add());
  assert.deepEqual(click({ isFinger: true, hasSelection: true }), none(true));
  assert.deepEqual(click({ isFinger: true, hasSelection: true, isPicking: true }), none(true));
});

test('Move adds nothing and closes nothing, and its click on a point selects it', () => {
  assert.deepEqual(click({ isMoving: true }), none());
  assert.deepEqual(click({ isMoving: true, isNearClose: true }), none());
  assert.deepEqual(click({ isMoving: true, point: 3 }), select(3));
});

test('while picking, a click only picks, or first closes the bar', () => {
  assert.deepEqual(click({ isPicking: true, point: 1, isNearClose: true }), {
    kind: 'pick',
    deselects: false,
  });
  assert.deepEqual(click({ isPicking: true, hasSelection: true }), {
    kind: 'none',
    deselects: true,
  });
});

test("a mouse's Ctrl/⌘+click on a point adds it to the selection or takes it out", () => {
  assert.deepEqual(click({ isToggle: true, point: 2 }), toggle(2));
  // With a selection open it is kept, not let go: the toggle adds to it.
  assert.deepEqual(click({ isToggle: true, point: 2, hasSelection: true }), toggle(2));
  // In Move too, and with Shift as well.
  assert.deepEqual(click({ isToggle: true, point: 0, isMoving: true }), toggle(0));
  assert.deepEqual(click({ isToggle: true, point: 0, isShift: true }), toggle(0));
});

test('a Ctrl/⌘+click anywhere but a point is no edit: no point added, none closed, the selection kept', () => {
  assert.deepEqual(click({ isToggle: true }), none());
  assert.deepEqual(click({ isToggle: true, hasSelection: true }), none());
  assert.deepEqual(click({ isToggle: true, isNearClose: true }), none());
  assert.deepEqual(click({ isToggle: true, isOnLineOrHandle: true }), none());
  // A press that dragged was a drag, not a click on the point.
  assert.deepEqual(click({ isToggle: true, point: 1, hasDragged: true }), none());
});

test("Ctrl/⌘ and Shift change neither picking nor a finger's tap", () => {
  assert.deepEqual(click({ isToggle: true, isPicking: true }), { kind: 'pick', deselects: false });
  assert.deepEqual(click({ isShift: true, isPicking: true, point: 1 }), {
    kind: 'pick',
    deselects: false,
  });
  assert.deepEqual(click({ isToggle: true, isFinger: true }), add());
});

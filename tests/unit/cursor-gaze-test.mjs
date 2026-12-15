// The dot's eyes after a mouse (src/features/locator/cursor-gaze.ts): which way they turn
// toward the cursor on the screen, through the map's bearing and tilt, and how far.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/cursor-gaze-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cursorDeg, cursorOffset } from '../../src/features/locator/cursor-gaze.ts';
import { GAZE_PX } from '../../src/features/locator/dot-gaze.ts';

const dot = { x: 200, y: 300 };
/** The grown dot's radius at street level, ring and all: 28 px in 4.67 of white, halved. */
const R = (32 * (28 / 24)) / 2;

test('on a flat map, north up: the way on the screen, clockwise from up', () => {
  assert.equal(cursorDeg(dot, { x: 200, y: 100 }, 0, 0, R), 0);
  assert.equal(cursorDeg(dot, { x: 400, y: 300 }, 0, 0, R), 90);
  assert.equal(cursorDeg(dot, { x: 200, y: 500 }, 0, 0, R), 180);
  assert.equal(cursorDeg(dot, { x: 0, y: 300 }, 0, 0, R), 270);
  assert.equal(cursorDeg(dot, { x: 300, y: 200 }, 0, 0, R), 45);
});

test('the map turned: the dot turns with it, so the way is turned by the bearing', () => {
  // Bearing 90: east is up the screen, so a cursor straight up is east of the dot.
  assert.equal(cursorDeg(dot, { x: 200, y: 100 }, 90, 0, R), 90);
  assert.equal(cursorDeg(dot, { x: 0, y: 300 }, 90, 0, R), 0);
  assert.equal(cursorDeg(dot, { x: 200, y: 100 }, -30, 0, R), 330);
});

test('the map tilted: up the screen is stretched up the ground, so the eyes still point at the cursor', () => {
  // At 60° the ground is foreshortened by half: 100 right, 50 up on the screen is 45° on the ground.
  assert.equal(cursorDeg(dot, { x: 300, y: 250 }, 0, 60, R), 45);
  // Straight up, down and across are the same tilted or not.
  assert.equal(cursorDeg(dot, { x: 200, y: 100 }, 0, 60, R), 0);
  assert.equal(cursorDeg(dot, { x: 400, y: 300 }, 0, 60, R), 90);
});

test('the cursor on the dot or its ring: the eyes look straight out', () => {
  assert.equal(cursorDeg(dot, { x: 205, y: 305 }, 0, 0, R), null);
  // 15 px out is on the grown dot's ring at street level, off the smaller dot zoomed out.
  assert.equal(cursorDeg(dot, { x: 215, y: 300 }, 0, 0, R), null);
  assert.equal(cursorDeg(dot, { x: 215, y: 300 }, 0, 0, R * 0.54), 90);
  assert.deepEqual(cursorOffset(null), { x: 0, y: 0 });
});

test('the eyes go GAZE_PX out toward the cursor, as far as a gaze, never out of the dot', () => {
  assert.deepEqual(cursorOffset(90), { x: GAZE_PX, y: 0 });
  assert.deepEqual(cursorOffset(0), { x: 0, y: -GAZE_PX });
  for (let deg = 0; deg < 360; deg += 7) {
    const { x, y } = cursorOffset(deg);
    assert.ok(Math.abs(Math.hypot(x, y) - GAZE_PX) < 0.1, `${deg}: ${x}, ${y}`);
  }
});

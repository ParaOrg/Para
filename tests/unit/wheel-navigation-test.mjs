// What a wheel asks of a map (src/features/routes/map/wheel-navigation.ts). The studio's wheel
// pans as Figma's canvas; the public map's tells a mouse from a trackpad: a trackpad's swipe pans,
// its pinch zooms, a mouse's wheel zooms. Neither glides.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/wheel-navigation-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  isZoomWheel,
  pinchZoom,
  wheelDevice,
  wheelPan,
} from '../../src/features/routes/map/wheel-navigation.ts';

const wheel = (over = {}) => ({
  deltaX: 0,
  deltaY: 0,
  deltaMode: 0,
  ctrlKey: false,
  metaKey: false,
  shiftKey: false,
  timeStamp: 1000,
  ...over,
});

test('Ctrl or ⌘ (and a pinch, which arrives with Ctrl) is a zoom', () => {
  assert.equal(isZoomWheel(wheel({ deltaY: -100, ctrlKey: true })), true);
  assert.equal(isZoomWheel(wheel({ deltaY: 100, metaKey: true })), true);
  assert.equal(isZoomWheel(wheel({ deltaY: 100 })), false);
  assert.equal(isZoomWheel(wheel({ deltaY: 100, shiftKey: true })), false);
});

test('the wheel pans up and down, by the pixels it turned', () => {
  assert.deepEqual(wheelPan(wheel({ deltaY: 100 }), 800), { x: 0, y: 100 });
  assert.deepEqual(wheelPan(wheel({ deltaY: -40 }), 800), { x: 0, y: -40 });
});

test("a trackpad's sideways scroll pans sideways, by exactly its deltas", () => {
  assert.deepEqual(wheelPan(wheel({ deltaX: 30, deltaY: 5 }), 800), { x: 30, y: 5 });
  assert.deepEqual(wheelPan(wheel({ deltaX: -2.5, deltaY: 0.75 }), 800), { x: -2.5, y: 0.75 });
});

test('Shift turns the wheel sideways, or keeps the sideways a browser already made', () => {
  assert.deepEqual(wheelPan(wheel({ deltaY: 100, shiftKey: true }), 800), { x: 100, y: 0 });
  assert.deepEqual(wheelPan(wheel({ deltaX: 60, shiftKey: true }), 800), { x: 60, y: 0 });
});

test('lines and pages are counted in pixels', () => {
  assert.deepEqual(wheelPan(wheel({ deltaY: 3, deltaMode: 1 }), 800), { x: 0, y: 48 });
  assert.deepEqual(wheelPan(wheel({ deltaY: 1, deltaMode: 2 }), 800), { x: 0, y: 800 });
});

test("a pinch zooms as far as the fingers spread: Chrome's deltaY is −100 × ln(scale)", () => {
  // Fingers spread to twice as far apart: the map twice as big, one zoom level in.
  const twice = wheel({ deltaY: -100 * Math.log(2), ctrlKey: true });
  assert.ok(Math.abs(pinchZoom(twice, 800) - 1) < 1e-9, `${pinchZoom(twice, 800)}`);
  const half = wheel({ deltaY: 100 * Math.log(2), ctrlKey: true });
  assert.ok(Math.abs(pinchZoom(half, 800) + 1) < 1e-9, `${pinchZoom(half, 800)}`);
  // Small steps add up to the same: no rate of its own, no easing.
  const steps = Array.from({ length: 10 }, () =>
    wheel({ deltaY: -10 * Math.log(2), ctrlKey: true }),
  );
  const total = steps.reduce((sum, step) => sum + pinchZoom(step, 800), 0);
  assert.ok(Math.abs(total - 1) < 1e-9, `${total}`);
  // Shift does not turn a pinch sideways into nothing.
  assert.ok(pinchZoom(wheel({ deltaY: -10, ctrlKey: true, shiftKey: true }), 800) > 0);
});

test('a mouse: lines, a Mac notch, a notch of 120, a big whole step', () => {
  assert.equal(wheelDevice(wheel({ deltaY: 3, deltaMode: 1 }), null), 'mouse'); // Firefox
  assert.equal(wheelDevice(wheel({ deltaY: 4.000244140625 }), null), 'mouse'); // Chrome, Mac
  assert.equal(wheelDevice(wheel({ deltaY: -4.000244140625 * 3 }), null), 'mouse'); // three at once
  assert.equal(wheelDevice(wheel({ deltaY: 100, wheelDeltaY: -120 }), null), 'mouse'); // Windows
  // The browser zoomed to 110%: deltaY no longer whole, wheelDeltaY still a notch.
  assert.equal(wheelDevice(wheel({ deltaY: 90.90908813, wheelDeltaY: -120 }), null), 'mouse');
  assert.equal(wheelDevice(wheel({ deltaY: -300 }), null), 'mouse'); // no wheelDeltaY
  assert.equal(
    wheelDevice(wheel({ deltaY: 100, ctrlKey: true, wheelDeltaY: -120 }), null),
    'mouse',
  );
});

test('a trackpad: sideways, −3 × deltaY on a Mac, fractional, small', () => {
  assert.equal(wheelDevice(wheel({ deltaX: 4, deltaY: 30 }), null), 'trackpad');
  assert.equal(wheelDevice(wheel({ deltaX: -12 }), null), 'trackpad');
  // A Mac's trackpad in Chrome: 40 px is wheelDeltaY −120, yet a trackpad.
  assert.equal(wheelDevice(wheel({ deltaY: 40, wheelDeltaY: -120 }), null), 'trackpad');
  assert.equal(wheelDevice(wheel({ deltaY: 3.5, wheelDeltaY: -10 }), null), 'trackpad');
  assert.equal(wheelDevice(wheel({ deltaY: 2.25 }), null), 'trackpad'); // Windows, precise
  assert.equal(wheelDevice(wheel({ deltaY: 12 }), null), 'trackpad');
  // A pinch.
  assert.equal(wheelDevice(wheel({ deltaY: -1.7, ctrlKey: true }), null), 'trackpad');
});

test('a run that began as a trackpad stays one, its big flicks too, until a pause', () => {
  const last = { device: 'trackpad', timeStamp: 1000 };
  assert.equal(wheelDevice(wheel({ deltaY: 120, timeStamp: 1016 }), last), 'trackpad');
  assert.equal(wheelDevice(wheel({ deltaY: 120, timeStamp: 1299 }), last), 'trackpad');
  assert.equal(wheelDevice(wheel({ deltaY: 120, timeStamp: 1300 }), last), 'mouse');
  // A mouse's run is read wheel by wheel: one fine step is a trackpad's.
  const mouse = { device: 'mouse', timeStamp: 1000 };
  assert.equal(wheelDevice(wheel({ deltaY: 100, timeStamp: 1016 }), mouse), 'mouse');
  assert.equal(wheelDevice(wheel({ deltaY: 2.5, timeStamp: 1032 }), mouse), 'trackpad');
});

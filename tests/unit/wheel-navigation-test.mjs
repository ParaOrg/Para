// What a wheel asks of a map (src/features/routes/map/wheel-navigation.ts) and, on the public
// map, whether a mouse or a trackpad turned it (wheel-device.ts): the studio's wheel pans as
// Figma's canvas; the public map's trackpad swipe pans, its pinch zooms, a mouse's wheel zooms.
// The deltas are Chrome's, from its source (wheel-device.ts says where).
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/wheel-navigation-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { pinchZoom, wheelDevice } from '../../src/features/routes/map/wheel-device.ts';
import { isZoomWheel, wheelPan } from '../../src/features/routes/map/wheel-navigation.ts';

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

/** A Windows mouse's notch at a browser zoom: deltaY 100 / z, wheelDeltaY −120 / z cut whole. */
const notchAt = (zoom, sign = 1) =>
  wheel({ deltaY: (sign * 100) / zoom, wheelDeltaY: Math.trunc((-sign * 120) / zoom) });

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
  const twice = wheel({ deltaY: -100 * Math.log(2), wheelDeltaY: 120, ctrlKey: true });
  assert.ok(Math.abs(pinchZoom(twice, 800) - 1) < 1e-9, `${pinchZoom(twice, 800)}`);
  const half = wheel({ deltaY: 100 * Math.log(2), wheelDeltaY: -120, ctrlKey: true });
  assert.ok(Math.abs(pinchZoom(half, 800) + 1) < 1e-9, `${pinchZoom(half, 800)}`);
  // Small steps add up to the same: no rate of its own, no easing.
  const step = wheel({ deltaY: -10 * Math.log(2), wheelDeltaY: 120, ctrlKey: true });
  const total = Array.from({ length: 10 }, () => pinchZoom(step, 800)).reduce((a, b) => a + b);
  assert.ok(Math.abs(total - 1) < 1e-9, `${total}`);
  // Shift does not turn a pinch sideways into nothing.
  assert.ok(pinchZoom(wheel({ deltaY: -10, ctrlKey: true, shiftKey: true }), 800) > 0);
});

test("a Windows mouse's notch is a mouse at every browser zoom: r stays about 1.2", () => {
  for (const zoom of [0.25, 0.5, 0.8, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2, 3, 5]) {
    assert.equal(wheelDevice(notchAt(zoom), null), 'mouse', `down at ${zoom * 100}%`);
    assert.equal(wheelDevice(notchAt(zoom, -1), null), 'mouse', `up at ${zoom * 100}%`);
  }
  // 110%, 90% and 150% by their own numbers.
  assert.equal(wheelDevice(wheel({ deltaY: 90.909, wheelDeltaY: -109 }), null), 'mouse');
  assert.equal(wheelDevice(wheel({ deltaY: 111.111, wheelDeltaY: -133 }), null), 'mouse');
  assert.equal(wheelDevice(wheel({ deltaY: 66.667, wheelDeltaY: -80 }), null), 'mouse');
  // Windows set to four lines a notch: deltaY 133.333, wheelDeltaY −120, r 0.9, no touchpad's 1.
  assert.equal(wheelDevice(wheel({ deltaY: 133.333, wheelDeltaY: -120 }), null), 'mouse');
  // Two notches at once, and a notch with Ctrl held: a mouse's still, MapLibre's zoom.
  assert.equal(wheelDevice(wheel({ deltaY: 200, wheelDeltaY: -240 }), null), 'mouse');
  assert.equal(
    wheelDevice(wheel({ deltaY: 100, wheelDeltaY: -120, ctrlKey: true }), null),
    'mouse',
  );
  assert.equal(wheelDevice(wheel({ deltaY: 40, wheelDeltaY: -48, ctrlKey: true }), null), 'mouse');
});

test('other mice: lines, a Mac notch, a big whole step with no wheelDeltaY', () => {
  assert.equal(wheelDevice(wheel({ deltaY: 3, deltaMode: 1 }), null), 'mouse'); // Firefox
  assert.equal(wheelDevice(wheel({ deltaY: 4.000244140625 }), null), 'mouse'); // Chrome, Mac
  assert.equal(wheelDevice(wheel({ deltaY: -4.000244140625 * 3 }), null), 'mouse');
  assert.equal(wheelDevice(wheel({ deltaY: -300 }), null), 'mouse');
});

test('a Windows precision touchpad: wheelDeltaY is −deltaY, r = 1, its quick flicks too', () => {
  assert.equal(wheelDevice(wheel({ deltaY: 60, wheelDeltaY: -60 }), null), 'trackpad');
  assert.equal(wheelDevice(wheel({ deltaY: -120, wheelDeltaY: 120 }), null), 'trackpad');
  assert.equal(wheelDevice(wheel({ deltaY: 100, wheelDeltaY: -100 }), null), 'trackpad');
  assert.equal(wheelDevice(wheel({ deltaY: 3, wheelDeltaY: -3 }), null), 'trackpad');
});

test('a Mac trackpad: wheelDeltaY is −3 × deltaY, r = 3; sideways, fractional, small', () => {
  assert.equal(wheelDevice(wheel({ deltaY: 40, wheelDeltaY: -120 }), null), 'trackpad');
  assert.equal(wheelDevice(wheel({ deltaY: 3.5, wheelDeltaY: -10 }), null), 'trackpad');
  assert.equal(wheelDevice(wheel({ deltaX: 4, deltaY: 30 }), null), 'trackpad');
  assert.equal(wheelDevice(wheel({ deltaX: -12 }), null), 'trackpad');
  assert.equal(wheelDevice(wheel({ deltaY: 2.25 }), null), 'trackpad');
  assert.equal(wheelDevice(wheel({ deltaY: 12 }), null), 'trackpad');
});

test("Chrome's pinch: Ctrl held, wheelDeltaY ±120, deltaY small: a trackpad's, zoomed here", () => {
  // Chrome sends ±120 whatever the spread, so r runs far past a mouse's 1.2.
  assert.equal(
    wheelDevice(wheel({ deltaY: -2.7, wheelDeltaY: 120, ctrlKey: true }), null),
    'trackpad',
  );
  assert.equal(
    wheelDevice(wheel({ deltaY: 1.05, wheelDeltaY: -120, ctrlKey: true }), null),
    'trackpad',
  );
  // A quick pinch, r under 4, deltaY under 50 and no mouse's r.
  assert.equal(
    wheelDevice(wheel({ deltaY: -35, wheelDeltaY: 120, ctrlKey: true }), null),
    'trackpad',
  );
  // The same deltas without Ctrl are no pinch: r of 48 is no trackpad's, so a mouse.
  assert.equal(wheelDevice(wheel({ deltaY: -2.5, wheelDeltaY: 120 }), null), 'mouse');
  const pinch = wheel({ deltaY: -2.7, wheelDeltaY: 120, ctrlKey: true });
  assert.ok(Math.abs(pinchZoom(pinch, 800) - 2.7 / (100 * Math.LN2)) < 1e-12);
});

test('r overrides the run; a run holds only the wheels r cannot be read from', () => {
  const trackpad = { device: 'trackpad', timeStamp: 1000 };
  const mouse = { device: 'mouse', timeStamp: 1000 };
  // A smooth-scrolling mouse after a swipe: raw 25 is deltaY 20.833 and wheelDeltaY −25, r 1.2.
  assert.equal(
    wheelDevice(wheel({ deltaY: 20.833, wheelDeltaY: -25, timeStamp: 1016 }), trackpad),
    'mouse',
  );
  // A touchpad's flick after a notch: r 1.
  assert.equal(
    wheelDevice(wheel({ deltaY: 60, wheelDeltaY: -60, timeStamp: 1016 }), mouse),
    'trackpad',
  );
  // No wheelDeltaY, or too small to read: the run's device until a pause.
  assert.equal(wheelDevice(wheel({ deltaY: 120, timeStamp: 1299 }), trackpad), 'trackpad');
  assert.equal(wheelDevice(wheel({ deltaY: 120, timeStamp: 1300 }), trackpad), 'mouse');
  assert.equal(wheelDevice(wheel({ deltaY: 5, wheelDeltaY: -6, timeStamp: 1016 }), mouse), 'mouse');
  assert.equal(
    wheelDevice(wheel({ deltaY: 5, wheelDeltaY: -6, timeStamp: 1400 }), mouse),
    'trackpad',
  );
});

test("a real WheelEvent's pinch zooms: its deltas are prototype getters, not own fields", () => {
  // As a browser's WheelEvent: deltaY and deltaMode live on the prototype, so a spread drops them.
  const proto = {
    get deltaY() {
      return -69.3;
    },
    get deltaMode() {
      return 0;
    },
  };
  const event = Object.assign(Object.create(proto), {
    deltaX: 0,
    ctrlKey: true,
    metaKey: false,
    shiftKey: false,
  });
  const zoom = pinchZoom(event, 800);
  assert.ok(Number.isFinite(zoom), `${zoom}`);
  assert.ok(Math.abs(zoom - 69.3 / (100 * Math.LN2)) < 1e-12, `${zoom}`);
});

// How sharp the map draws (src/features/routes/map/drawing-sharpness.ts): the screen's pixel
// ratio, at most 2×, so a 3× phone's drawing surface holds 4 pixels per CSS pixel, not 9; and the
// cap followed as a browser zoom changes the ratio, until the map is removed.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/drawing-sharpness-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  MAX_DRAWING_PIXEL_RATIO,
  drawingPixelRatio,
  followDrawingPixelRatio,
} from '../../src/features/routes/map/drawing-sharpness.ts';

test('the screen ratio up to 2×, and 2× above it', () => {
  assert.equal(MAX_DRAWING_PIXEL_RATIO, 2);
  assert.equal(drawingPixelRatio(1), 1);
  assert.equal(drawingPixelRatio(1.5), 1.5);
  assert.equal(drawingPixelRatio(2), 2);
  assert.equal(drawingPixelRatio(2.625), 2);
  assert.equal(drawingPixelRatio(3), 2);
});

test('a missing or broken ratio draws at 1×', () => {
  assert.equal(drawingPixelRatio(0), 1);
  assert.equal(drawingPixelRatio(Number.NaN), 1);
  assert.equal(drawingPixelRatio(Number.POSITIVE_INFINITY), 1);
});

/** A window and a map with just what followDrawingPixelRatio reads, recording the ratios set. */
function stage(devicePixelRatio, opened) {
  const listeners = new Map();
  const window = {
    devicePixelRatio,
    addEventListener: (type, fn) => listeners.set(type, fn),
    removeEventListener: (type, fn) => listeners.get(type) === fn && listeners.delete(type),
  };
  let ratio = opened;
  const set = [];
  const once = new Map();
  const map = {
    getPixelRatio: () => ratio,
    setPixelRatio: (r) => {
      ratio = r;
      set.push(r);
    },
    once: (type, fn) => once.set(type, fn),
  };
  const resize = () => listeners.get('resize')?.();
  return { window, map, set, resize, remove: () => once.get('remove')?.(), listeners };
}

test('a browser zoom moves the cap with it, and only when the ratio changes', () => {
  const s = stage(1, 1);
  globalThis.window = s.window;
  try {
    followDrawingPixelRatio(s.map);
    s.resize();
    assert.deepEqual(s.set, [], 'no change, nothing set');
    s.window.devicePixelRatio = 1.5;
    s.resize();
    s.window.devicePixelRatio = 3;
    s.resize();
    s.resize();
    assert.deepEqual(s.set, [1.5, 2]);
    s.remove();
    assert.equal(s.listeners.size, 0, 'the window listener goes with the map');
  } finally {
    delete globalThis.window;
  }
});

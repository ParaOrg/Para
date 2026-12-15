// The map's loader and its timings (Figma 5158:2708, its notes column): the words from the first
// paint, "Still loading" at 8 s with nothing drawn, the failure at once on a real error or at 30 s
// with nothing drawn, never once the routes are drawn, and the slow toast when the routes are
// drawn but the map's 'load' has not come by the load clock.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/map-load-state-test.mjs
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';

import {
  FAIL_AFTER_MS,
  SLOW_AFTER_MS,
  followMapLoad,
  mapLoadState,
} from '../../src/features/routes/map/map-load-state.ts';
import { showLoadState } from '../../src/features/routes/map/page-loader.ts';

const NOTHING = {
  elapsedMs: 0,
  isDrawn: false,
  isLoaded: false,
  hasClockRunOut: false,
  hasFailed: false,
  isOffline: false,
};
const state = (facts) => mapLoadState({ ...NOTHING, ...facts });

test('the design: 8 s to "Still loading", 30 s to the failure', () => {
  assert.equal(SLOW_AFTER_MS, 8_000);
  assert.equal(FAIL_AFTER_MS, 30_000);
});

test('nothing drawn: loading, then slow at 8 s, then failed at 30 s', () => {
  assert.equal(state({ elapsedMs: 0 }), 'loading');
  assert.equal(state({ elapsedMs: SLOW_AFTER_MS - 1 }), 'loading');
  assert.equal(state({ elapsedMs: SLOW_AFTER_MS }), 'slow');
  assert.equal(state({ elapsedMs: FAIL_AFTER_MS - 1 }), 'slow');
  assert.equal(state({ elapsedMs: FAIL_AFTER_MS }), 'failed');
  // The load clock alone is no failure: the map still has until 30 s.
  assert.equal(state({ elapsedMs: 12_000, hasClockRunOut: true }), 'slow');
});

test('a real error with nothing drawn fails at once; offline, the offline words', () => {
  assert.equal(state({ elapsedMs: 100, hasFailed: true }), 'failed');
  assert.equal(state({ elapsedMs: 100, hasFailed: true, isOffline: true }), 'offline');
  assert.equal(state({ elapsedMs: FAIL_AFTER_MS, isOffline: true }), 'offline');
  // Offline alone, before an error or 30 s: the app may still have the map kept.
  assert.equal(state({ elapsedMs: 100, isOffline: true }), 'loading');
});

test('never a failure once the routes are drawn: the loader goes, or the slow toast', () => {
  for (const facts of [
    { hasFailed: true },
    { elapsedMs: FAIL_AFTER_MS * 2 },
    { isOffline: true, hasFailed: true },
  ]) {
    assert.equal(state({ ...facts, isDrawn: true }), 'drawn');
    assert.equal(state({ ...facts, isDrawn: true, hasClockRunOut: true }), 'drawn-slow');
  }
  assert.equal(state({ isDrawn: true, hasClockRunOut: true, isLoaded: true }), 'loaded');
  assert.equal(state({ isLoaded: true, hasFailed: true }), 'loaded');
});

/** followMapLoad on a clock of our own, with the browser `isOnline` or not. */
const follow = (t, { startedAt = 0, now: startNow = startedAt, isOnline = true } = {}) => {
  let now = startNow;
  t.mock.method(performance, 'now', () => now);
  // Node's navigator is a getter with no onLine; put a plain one in its place for the test.
  const navigatorWas = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  Object.defineProperty(globalThis, 'navigator', {
    value: { onLine: isOnline },
    configurable: true,
  });
  t.after(() => Object.defineProperty(globalThis, 'navigator', navigatorWas));
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const states = [];
  const follower = followMapLoad(startedAt, (s) => states.push(s));
  const tick = (ms) => {
    now += ms;
    t.mock.timers.tick(ms);
  };
  return { states, follower, tick };
};

test('followed: loading at once, slow at 8 s, failed at 30 s, each said once', (t) => {
  const { states, tick } = follow(t);
  assert.deepEqual(states, ['loading']);
  tick(SLOW_AFTER_MS - 1);
  assert.deepEqual(states, ['loading']);
  tick(1);
  assert.deepEqual(states, ['loading', 'slow']);
  tick(FAIL_AFTER_MS - SLOW_AFTER_MS);
  assert.deepEqual(states, ['loading', 'slow', 'failed']);
  tick(60_000);
  assert.equal(states.length, 3);
});

test("followed: timed from the page's first paint, not from when MapView starts", (t) => {
  // The public map's loader: MapView starts 9 s after the navigation, already past 8 s.
  const { states, tick } = follow(t, { startedAt: 0, now: 9_000 });
  assert.deepEqual(states, ['slow']);
  tick(FAIL_AFTER_MS - 9_000);
  assert.deepEqual(states, ['slow', 'failed']);
});

test('followed: drawn before 8 s, the slow words never come; the clock then brings the toast', (t) => {
  const { states, follower, tick } = follow(t);
  tick(2_000);
  follower.note('isDrawn');
  tick(40_000);
  assert.deepEqual(states, ['loading', 'drawn']);
  follower.note('hasClockRunOut');
  follower.note('isLoaded');
  assert.deepEqual(states, ['loading', 'drawn', 'drawn-slow', 'loaded']);
});

test('followed: an error offline says the offline words', (t) => {
  const { states, follower } = follow(t, { isOnline: false });
  follower.note('hasFailed');
  assert.deepEqual(states, ['loading', 'offline']);
});

test('followed: stopped (the map gone), it says nothing more', (t) => {
  const { states, follower, tick } = follow(t);
  follower.stop();
  follower.note('isLoaded');
  tick(FAIL_AFTER_MS);
  assert.deepEqual(states, ['loading']);
});

/** A loader as showLoadState meets it: its data-state and its one line. */
const fakeLoader = () => {
  const line = {
    dataset: { slow: 'Still loading — your connection seems slow' },
    textContent: 'Loading the map…',
  };
  const loader = {
    dataset: {},
    isRemoved: false,
    querySelector: () => line,
    remove() {
      this.isRemoved = true;
    },
  };
  return { loader, line };
};

test("shown: the slow words in the line's place, the failure as a state, gone faded then removed", () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  try {
    const { loader, line } = fakeLoader();
    showLoadState(loader, 'loading');
    assert.equal(loader.dataset.state, 'loading');
    assert.equal(line.textContent, 'Loading the map…');
    showLoadState(loader, 'slow');
    assert.equal(loader.dataset.state, 'slow');
    assert.equal(line.textContent, 'Still loading — your connection seems slow');
    showLoadState(loader, 'offline');
    assert.equal(loader.dataset.state, 'offline');
    for (const drawn of ['drawn', 'drawn-slow', 'loaded']) {
      const gone = fakeLoader().loader;
      showLoadState(gone, drawn);
      assert.equal(gone.dataset.state, 'gone');
      assert.equal(gone.isRemoved, false, 'faded out first');
      mock.timers.tick(200);
      assert.equal(gone.isRemoved, true);
    }
  } finally {
    mock.timers.reset();
  }
});

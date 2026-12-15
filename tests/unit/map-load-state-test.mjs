// The map's loader and its timings (Figma 5158:2708, its notes column): the words from the first
// paint, "Still loading" at 8 s with nothing drawn, the failure at once when the style fails or at
// 30 s with nothing drawn (and 15 s since the map's making, for a script that came late), never
// once the routes are drawn, and the slow toast when the routes are
// drawn but the map's 'load' has not come by the load clock.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/map-load-state-test.mjs
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';

import {
  FAIL_AFTER_MAKING_MS,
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
  isSlowDue: false,
  isFailDue: false,
};
// The studio's: the map's making and the loader's showing on one clock, unless a test says not.
const state = (facts) =>
  mapLoadState({ ...NOTHING, sinceMakingMs: facts.elapsedMs ?? 0, ...facts });

test('the design: 8 s to "Still loading", 30 s to the failure', () => {
  assert.equal(SLOW_AFTER_MS, 8_000);
  assert.equal(FAIL_AFTER_MS, 30_000);
  assert.ok(FAIL_AFTER_MAKING_MS >= 10_000 && FAIL_AFTER_MAKING_MS <= FAIL_AFTER_MS);
});

test("the app's script late: past 30 s from the first paint, the map still gets its 15 s", () => {
  assert.equal(state({ elapsedMs: 40_000, sinceMakingMs: 0 }), 'slow');
  assert.equal(state({ elapsedMs: 40_000, sinceMakingMs: FAIL_AFTER_MAKING_MS - 1 }), 'slow');
  assert.equal(state({ elapsedMs: 40_000, sinceMakingMs: FAIL_AFTER_MAKING_MS }), 'failed');
  // Made early, the 30 s from the first paint still decide.
  assert.equal(state({ elapsedMs: FAIL_AFTER_MS - 1, sinceMakingMs: 25_000 }), 'slow');
  // A style that failed fails at once, however new the map.
  assert.equal(state({ elapsedMs: 40_000, sinceMakingMs: 10, hasFailed: true }), 'failed');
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
  // The clock may read `clockShortBy` short of the time the timers have run to: theirs is rounded.
  const tick = (ms, { clockShortBy = 0 } = {}) => {
    now += ms - clockShortBy;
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

test('followed: the script 35 s late, slow at once, failed only 15 s after it began the map', (t) => {
  const { states, tick } = follow(t, { startedAt: 0, now: 35_000 });
  assert.deepEqual(states, ['slow'], 'past 30 s from the first paint, but no failure yet');
  tick(FAIL_AFTER_MAKING_MS - 1);
  assert.deepEqual(states, ['slow']);
  tick(1);
  assert.deepEqual(states, ['slow', 'failed']);
});

test('followed: a timer that fires with the clock 0.5 ms short still brings its state', (t) => {
  const { states, tick } = follow(t);
  tick(SLOW_AFTER_MS, { clockShortBy: 0.5 });
  assert.deepEqual(
    states,
    ['loading', 'slow'],
    'the slow words, though the clock reads 7,999.5 ms',
  );
  tick(FAIL_AFTER_MS - SLOW_AFTER_MS, { clockShortBy: 0.5 });
  assert.deepEqual(states, ['loading', 'slow', 'failed'], 'and Try again, never stuck on slow');
  // The same in the pure rule: a timer's word counts, whatever the clock says.
  assert.equal(state({ elapsedMs: SLOW_AFTER_MS - 0.5, isSlowDue: true }), 'slow');
  assert.equal(state({ elapsedMs: FAIL_AFTER_MS - 0.5, isFailDue: true }), 'failed');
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

const SLOW_WORDS = 'Still loading — your connection seems slow';

/** A loader as showLoadState meets it: its data-state, its status line, what holds focus in it. */
const fakeLoader = (focusedInside = null) => {
  const line = {
    textContent: `Loading the map…${SLOW_WORDS}`,
    querySelector: (selector) =>
      selector === '.map-loader-slow' ? { textContent: SLOW_WORDS } : null,
  };
  const loader = {
    dataset: {},
    line,
    querySelector: (selector) => (selector === '.map-loader-line' ? line : null),
    isRemoved: false,
    contains: (element) => element !== null && element === focusedInside,
    remove() {
      this.isRemoved = true;
    },
  };
  return loader;
};

test('shown: each state marked for the stylesheet (its slow words, its failure), gone faded then removed', () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  try {
    const loader = fakeLoader();
    for (const shown of ['loading', 'slow', 'failed', 'offline']) {
      showLoadState(loader, shown);
      assert.equal(loader.dataset.state, shown);
    }
    // Slow, the status line's own text becomes its slow words, which a screen reader reads out.
    assert.equal(loader.line.textContent, SLOW_WORDS);
    for (const drawn of ['drawn', 'drawn-slow', 'loaded']) {
      const gone = fakeLoader();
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

test('recovered with Try again focused: focus moves to the map, never dropped to the body', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const tryAgain = { name: 'Try again' };
  const search = { name: 'Search' };
  const documentWas = Object.getOwnPropertyDescriptor(globalThis, 'document');
  const page = { activeElement: tryAgain };
  Object.defineProperty(globalThis, 'document', { value: page, configurable: true });
  t.after(() => {
    if (documentWas) Object.defineProperty(globalThis, 'document', documentWas);
    else delete globalThis.document;
  });
  const canvas = (tabIndex) => ({
    tabIndex,
    focus() {
      page.activeElement = this;
    },
  });

  const map = canvas(0);
  showLoadState(fakeLoader(tryAgain), 'drawn', map);
  assert.equal(page.activeElement, map);

  // Focus elsewhere on the page stays where it is.
  page.activeElement = search;
  showLoadState(fakeLoader(tryAgain), 'drawn', canvas(0));
  assert.equal(page.activeElement, search);

  // A map that takes no focus: left as it is, nothing better to give it to.
  page.activeElement = tryAgain;
  showLoadState(fakeLoader(tryAgain), 'loaded', canvas(-1));
  assert.equal(page.activeElement, tryAgain);
});

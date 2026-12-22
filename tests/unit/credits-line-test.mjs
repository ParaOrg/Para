// The line of credits the public map opens with (src/app/public-map/credits-line.ts): its words,
// from the one place the credits are kept, and what ends it: five seconds in sight, or the
// commuter's own move of the map, never the app's camera.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/credits-line-test.mjs
import { mock, test } from 'node:test';
import assert from 'node:assert/strict';

import {
  CREDITS_LINE_MS,
  creditsLine,
  creditsLineTime,
  isCreditsLineShown,
  isUnderFirstSheet,
  watchCreditsLine,
} from '../../src/app/public-map/credits-line.ts';
import { mapCredits } from '../../src/features/routes/map/map-attribution.ts';
import { OPENFREEMAP_HOST } from '../../src/shared/config/basemap-host.ts';

const OURS = 'https://tiles.para.ph';

test("on Para's own tiles: OpenStreetMap, OpenMapTiles, then Para, with no licence names", () => {
  assert.equal(
    creditsLine(OURS).join(' · '),
    '© OpenStreetMap contributors · © OpenMapTiles.org · © Para contributors',
  );
});

test("on OpenFreeMap's tiles the line names OpenFreeMap and OpenMapTiles, as the sheet does", () => {
  assert.equal(
    creditsLine(OPENFREEMAP_HOST).join(' · '),
    '© OpenStreetMap contributors · OpenFreeMap · © OpenMapTiles.org · © Para contributors',
  );
});

test("the line's words are the sheet's credits: a title without its licence, or with its address", () => {
  for (const host of [OURS, OPENFREEMAP_HOST]) {
    for (const { title, isCredit, onOpeningLine } of mapCredits(host)) {
      if (!onOpeningLine) continue;
      assert.equal(isCredit, true);
      assert.equal(onOpeningLine.replace(/\.org$/, ''), title.replace(/ · .*/, ''));
    }
  }
});

/** The page with the map loaded and nothing over it. */
const CLEAR = { mapLoad: 'loaded', isMapLoaded: true, isCovered: false, isCardOpen: false };
/** The routes drawn, the basemap's tiles still on their way. */
const EARLY = { ...CLEAR, mapLoad: 'drawn', isMapLoaded: false };
/** The line's time after the page has been through each of `pages`, and whether it shows there. */
const after = (...pages) => {
  const time = pages.reduce(creditsLineTime, 'not-begun');
  return [time, isCreditsLineShown(time, pages.at(-1))];
};

test("the line shows with the map's first sight, and its time begins at the map's 'load'", () => {
  assert.deepEqual(after({ ...EARLY, mapLoad: 'loading' }), ['not-begun', false]);
  assert.deepEqual(after(EARLY), ['not-begun', true]);
  assert.deepEqual(after(EARLY, CLEAR), ['counting', true]);
});

test("a card opened before 'load' holds the line back: its whole time comes once the card closes", () => {
  const card = { isCardOpen: true };
  assert.deepEqual(after({ ...EARLY, ...card }), ['not-begun', false]);
  assert.deepEqual(after({ ...EARLY, ...card }, { ...CLEAR, ...card }), ['not-begun', false]);
  assert.deepEqual(after({ ...EARLY, ...card }, { ...CLEAR, ...card }, CLEAR), ['counting', true]);
  assert.deepEqual(after({ ...EARLY, ...card }, EARLY, CLEAR), ['counting', true]);
});

test("with no 'load' at all the line is there whenever no card is", () => {
  const slow = { ...EARLY, mapLoad: 'drawn-slow' };
  assert.deepEqual(after(slow, { ...slow, isCardOpen: true }, slow), ['not-begun', true]);
  assert.deepEqual(after(slow, { ...slow, isCovered: true }, slow), ['not-begun', true]);
});

test('covered, its time waits and counts afresh after; a card then ends it for good', () => {
  const covered = { ...CLEAR, isCovered: true };
  const card = { ...CLEAR, isCardOpen: true };
  assert.deepEqual(after(covered), ['not-begun', true]);
  assert.deepEqual(after(CLEAR, covered), ['waiting', true]);
  assert.deepEqual(after(CLEAR, covered, CLEAR), ['counting', true]);
  assert.deepEqual(after(CLEAR, card), ['over', false]);
  assert.deepEqual(after(CLEAR, covered, card, CLEAR), ['over', false]);
});

test('routes near cover the line above the middle, the explore cards once they leave it no room', () => {
  const near = (snap) => isUnderFirstSheet({ snap, isDocked: true, mapPx: 700 });
  assert.deepEqual(['low', 0.5, 0.55, 0.6, 'full'].map(near), [false, false, false, true, true]);
  const explore = (px, mapPx) => isUnderFirstSheet({ snap: px / mapPx, isDocked: false, mapPx });
  assert.equal(explore(360, 700), false);
  assert.equal(explore(360, 460), false, 'a small phone in its browser: the line is at the top');
  assert.equal(explore(300, 320), true, 'a phone on its side, the cards over all of the map');
});

/** Listeners by type, as the map and the page hold them. */
const hub = () => {
  const listeners = new Map();
  const heard = (type) => listeners.get(type) ?? [];
  return {
    add: (type, f) => listeners.set(type, [...heard(type), f]),
    remove: (type, f) =>
      listeners.set(
        type,
        heard(type).filter((g) => g !== f),
      ),
    send: (type, event) => heard(type).forEach((f) => f(event)),
    count: () => [...listeners.values()].reduce((n, fs) => n + fs.length, 0),
  };
};

/** The line watched on a map and a page in sight, with the clock held. */
const watched = (body) => {
  mock.timers.enable({ apis: ['setTimeout'] });
  try {
    const moves = hub();
    const sight = hub();
    const page = {
      hidden: false,
      addEventListener: sight.add,
      removeEventListener: sight.remove,
    };
    const over = mock.fn();
    const stop = watchCreditsLine(over, { map: { on: moves.add, off: moves.remove }, page });
    body({
      over,
      stop,
      tick: (ms) => mock.timers.tick(ms),
      move: (event) => moves.send('movestart', event),
      setHidden: (isHidden) => {
        page.hidden = isHidden;
        sight.send('visibilitychange');
      },
      listening: () => moves.count() + sight.count(),
    });
  } finally {
    mock.timers.reset();
  }
};

test('it is over after five seconds, once, and stops listening', () =>
  watched(({ over, tick, move, listening }) => {
    tick(CREDITS_LINE_MS - 1);
    assert.equal(over.mock.callCount(), 0);
    tick(1);
    assert.equal(over.mock.callCount(), 1);
    assert.equal(listening(), 0);
    move({ originalEvent: {} });
    assert.equal(over.mock.callCount(), 1);
  }));

test("the commuter's own move ends it at once; the app's camera never does", () =>
  watched(({ over, tick, move }) => {
    move({});
    tick(1000);
    move({ originalEvent: undefined });
    assert.equal(over.mock.callCount(), 0);
    move({ originalEvent: {} });
    assert.equal(over.mock.callCount(), 1);
    tick(CREDITS_LINE_MS);
    assert.equal(over.mock.callCount(), 1);
  }));

test('a page hidden meanwhile holds the clock, and has five seconds again as it comes back', () =>
  watched(({ over, tick, setHidden }) => {
    tick(4000);
    setHidden(true);
    tick(60_000);
    assert.equal(over.mock.callCount(), 0);
    setHidden(false);
    tick(CREDITS_LINE_MS - 1);
    assert.equal(over.mock.callCount(), 0);
    tick(1);
    assert.equal(over.mock.callCount(), 1);
  }));

test('called off, it ends nothing', () =>
  watched(({ over, stop, tick, listening }) => {
    stop();
    assert.equal(listening(), 0);
    tick(CREDITS_LINE_MS);
    assert.equal(over.mock.callCount(), 0);
  }));

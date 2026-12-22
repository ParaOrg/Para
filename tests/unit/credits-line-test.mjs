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
  watchCreditsLine,
} from '../../src/app/public-map/credits-line.ts';
import { mapCredits } from '../../src/features/routes/map/map-attribution.ts';
import { OPENFREEMAP_HOST } from '../../src/shared/config/basemap-host.ts';

const OURS = 'https://tiles.para.ph';

test("on Para's own tiles: OpenStreetMap, OpenMapTiles, then Para, with no licence names", () => {
  assert.equal(
    creditsLine(OURS).join(' · '),
    '© OpenStreetMap contributors · © OpenMapTiles · © Para contributors',
  );
});

test("on OpenFreeMap's tiles the line names OpenFreeMap, as the sheet does", () => {
  assert.equal(
    creditsLine(OPENFREEMAP_HOST).join(' · '),
    '© OpenStreetMap contributors · OpenFreeMap · © Para contributors',
  );
});

test("every one of the line's words is a credit of the sheet's", () => {
  const titles = mapCredits(OURS)
    .filter((credit) => credit.isCredit)
    .map(({ title }) => title);
  for (const words of creditsLine(OURS)) {
    assert.ok(
      titles.some((title) => title.startsWith(words)),
      words,
    );
  }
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

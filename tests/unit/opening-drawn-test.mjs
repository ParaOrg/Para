// The public map's opening drawn, streets and routes: its first 'idle' with the routes on it
// (src/features/routes/map/use-opening-drawn.ts), which the install prompt waits for so it never
// covers the map while it loads (D1 in .scratch/commuter-load/report.md).
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/opening-drawn-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { whenOpeningDrawn } from '../../src/features/routes/map/use-opening-drawn.ts';

/** A map with or without its routes drawn (routesDrawn's four questions), that fires 'idle'. */
const fakeMap = () => {
  let handlers = [];
  const map = {
    hasRoutes: false,
    getSource: () => (map.hasRoutes ? {} : undefined),
    getLayer: () => (map.hasRoutes ? {} : undefined),
    isSourceLoaded: () => map.hasRoutes,
    querySourceFeatures: () => (map.hasRoutes ? [{}] : []),
    on: (type, f) => {
      if (type === 'idle') handlers.push(f);
    },
    off: (type, f) => {
      if (type === 'idle') handlers = handlers.filter((g) => g !== f);
    },
    idle: () => [...handlers].forEach((f) => f()),
    listening: () => handlers.length,
  };
  return map;
};

test("an 'idle' before the routes are drawn does not count; the first with them does, once", () => {
  const map = fakeMap();
  let drawn = 0;
  whenOpeningDrawn(map, () => drawn++);
  map.idle();
  assert.equal(drawn, 0, 'the streets alone, the map file still on its way');
  map.hasRoutes = true;
  map.idle();
  assert.equal(drawn, 1);
  map.idle();
  assert.equal(drawn, 1, 'not again');
  assert.equal(map.listening(), 0, 'and no longer listening');
});

test('cancelled before the map is drawn, it never says so', () => {
  const map = fakeMap();
  let drawn = 0;
  const cancel = whenOpeningDrawn(map, () => drawn++);
  cancel();
  map.hasRoutes = true;
  map.idle();
  assert.equal(drawn, 0);
  assert.equal(map.listening(), 0);
});

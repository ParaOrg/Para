// A route picked in search, opened under the map's filter (useSavedRoutes' openList, as
// src/app/public-map/commuter-search.tsx calls it): the filter stays where it lets the route
// through, as for one found by typing, and goes to All where it hides it (one from Recents), so
// the route's cards never open empty. Real React in Node, as use-nearer-way-test.mjs renders it.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/picked-route-filter-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { act, createElement as h } from 'react';

import { useSavedRoutes } from '../../src/features/routes/map/use-saved-routes.ts';

// ------------------------------------------------------------ React in Node
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
globalThis.window ??= globalThis;
globalThis.HTMLIFrameElement ??= class {};
const noop = () => {};
const container = {
  nodeType: 1,
  nodeName: 'DIV',
  tagName: 'DIV',
  namespaceURI: 'http://www.w3.org/1999/xhtml',
  addEventListener: noop,
  removeEventListener: noop,
};
const doc = {
  nodeType: 9,
  addEventListener: noop,
  removeEventListener: noop,
  getElementById: () => null,
  defaultView: globalThis,
  documentElement: container,
  body: container,
  activeElement: null,
};
container.ownerDocument = doc;
globalThis.document ??= doc;
const { createRoot } = await import('react-dom/client');

const direction = (id, routeId, mode) => ({
  id,
  routeId,
  name: 'Cubao → Divisoria',
  shape: {
    type: 'LineString',
    coordinates: [
      [121, 14.6],
      [121.1, 14.7],
    ],
  },
  reversed: false,
  route: { id: routeId, name: 'Cubao – Divisoria', mode, signboard: null, via: null },
});
const JEEP = direction('d1', 'r1', 'jeepney');
const BUS = direction('d2', 'r2', 'bus');
const load = () => Promise.resolve([JEEP, BUS]);
const OPTS = { shouldKeepPicks: true };

/** The filter after `picked` is opened both ways, the filter on Bus. */
async function filterAfter(picked, listing) {
  let latest = null;
  function Probe() {
    latest = useSavedRoutes(null, load, OPTS);
    return null;
  }
  const root = createRoot({ ...container });
  await act(async () => root.render(h(Probe)));
  await act(async () => latest.filterModes(['bus']));
  await act(async () => latest.openList([picked], picked, listing));
  const { modePicks } = latest;
  await act(async () => root.unmount());
  return modePicks;
}

test('a route the filter lets through opens with the filter kept, as one found by typing', async () => {
  assert.deepEqual(await filterAfter(BUS, 'both-ways'), ['bus']);
});

test('a route the filter hides, from Recents, opens at All, not empty', async () => {
  assert.deepEqual(await filterAfter(JEEP, 'both-ways'), []);
});

test('the ‹ of a trip opened on its own lists at All, as before', async () => {
  assert.deepEqual(await filterAfter(BUS, 'way-round'), []);
});

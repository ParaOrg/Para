// The public map's held way round for its route list (src/app/public-map/use-nearer-way.ts, read
// by useSavedRoutes as heldWay): a fix of the commuter's place is kept, not applied, so an open
// list never turns a card under the finger; the next list built takes it. Real React in Node, as
// commit-turn-test.mjs renders it.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/use-nearer-way-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { act, createElement as h } from 'react';
import { useNearerWay } from '../../src/app/public-map/use-nearer-way.ts';
import { HEAD_FIRST_HELD } from '../../src/features/routes/model/held-way.ts';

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
  defaultView: globalThis,
  documentElement: container,
  body: container,
  activeElement: null,
};
container.ownerDocument = doc;
globalThis.document ??= doc;
const { createRoot } = await import('react-dom/client');

/** Renders useNearerWay, and hands back a getter for its latest result. */
async function mountNearerWay() {
  let latest = null;
  function Probe() {
    latest = useNearerWay();
    return null;
  }
  const root = createRoot({ ...container });
  await act(async () => root.render(h(Probe)));
  return () => latest;
}

// PITX – S. Palay, drawn from PITX in the south: by the compass, S. Palay → PITX.
const PITX = [120.99193, 14.51216];
const PALAY = [121.05759, 14.8586];
const pitxPalay = [false, true].map((reversed) => ({
  id: reversed ? 'back' : 'out',
  routeId: 'pitx',
  name: reversed ? 'S. Palay → PITX' : 'PITX → S. Palay',
  reversed,
  shape: { type: 'LineString', coordinates: reversed ? [PALAY, PITX] : [PITX, PALAY] },
  route: { id: 'pitx', name: 'PITX – S. Palay', mode: 'bus' },
}));
const [out] = pitxPalay;
const BY_PITX = [120.995, 14.515];

test('a fix is kept for the next list; the list open keeps its rule', async () => {
  const nearer = await mountNearerWay();
  const before = nearer().way;
  assert.equal(
    before(out, pitxPalay),
    true,
    'no place yet: by the compass, PITX → S. Palay turned',
  );
  await act(async () => nearer().locate(BY_PITX, false));
  assert.equal(nearer().way, before, 'the open list holds its rule');
  let rule = null;
  await act(async () => {
    rule = nearer().startList();
  });
  assert.equal(rule(out, pitxPalay), false, 'the new list starts by PITX');
  assert.equal(nearer().way, rule, 'and holds it');
});

test('while the map is idle, a fix re-faces it, but only once the commuter has moved 500 m', async () => {
  const nearer = await mountNearerWay();
  await act(async () => nearer().locate(BY_PITX, true));
  const byPitx = nearer().way;
  assert.equal(byPitx(out, pitxPalay), false, 'idle: the routes face from PITX at once');
  // About 300 m on: the held place stays, and with it the rule (the same one, nothing renders).
  await act(async () => nearer().locate([BY_PITX[0], BY_PITX[1] + 0.0027], true));
  assert.equal(nearer().way, byPitx);
  let rule = null;
  await act(async () => {
    rule = nearer().startList();
  });
  assert.equal(rule, byPitx, 'a list built there holds the same rule as the idle map');
  // Location off: back to the compass.
  await act(async () => nearer().locate(null, true));
  assert.equal(nearer().way(out, pitxPalay), true);
});

test('a page with no rule of its own lists each route as it was drawn', () => {
  const { way, startList } = HEAD_FIRST_HELD;
  assert.equal(way(out, pitxPalay), false, 'PITX → S. Palay, as drawn');
  assert.equal(startList()(pitxPalay[1], pitxPalay), true, 'S. Palay → PITX, turned');
});

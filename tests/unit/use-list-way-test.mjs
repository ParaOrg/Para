// The route list's held way round (src/features/routes/map/use-list-way.ts): a fix of the
// commuter's place is kept, not applied, so an open list never turns a card under the finger; the
// next list built takes it. Real React in Node, as commit-turn-test.mjs renders it.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/use-list-way-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { act, createElement as h } from 'react';
import { useListWay } from '../../src/features/routes/map/use-list-way.ts';
import { compassWay } from '../../src/features/routes/model/compass-way.ts';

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

/** Renders useListWay(wayFrom), and hands back a getter for its latest result. */
async function mountListWay(wayFrom) {
  let latest = null;
  function Probe() {
    latest = useListWay(wayFrom);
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
  const listWay = await mountListWay(compassWay);
  const before = listWay().way;
  assert.equal(
    before(out, pitxPalay),
    true,
    'no place yet: by the compass, PITX → S. Palay turned',
  );
  await act(async () => listWay().locate(BY_PITX));
  assert.equal(listWay().way, before, 'the open list holds its rule');
  assert.equal(listWay().wayNow()(out, pitxPalay), false, 'a lone tap reads the latest place');
  let rule = null;
  await act(async () => {
    rule = listWay().startList();
  });
  assert.equal(rule(out, pitxPalay), false, 'the new list starts by PITX');
  assert.equal(listWay().way(out, pitxPalay), false, 'and holds it');
});

test('a page with no rule of its own lists each route as it was drawn', async () => {
  const listWay = await mountListWay(undefined);
  let rule = null;
  await act(async () => {
    rule = listWay().startList();
  });
  assert.equal(rule(out, pitxPalay), false, 'PITX → S. Palay, as drawn, not by the compass');
  assert.equal(rule(pitxPalay[1], pitxPalay), true);
});

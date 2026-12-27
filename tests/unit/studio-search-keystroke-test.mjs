// What a keystroke costs the studio search (src/features/routes/search/use-search-rows.ts and
// src/features/studio/maps/use-studio-search-results.ts): each source is asked once a key, for the
// new query from where it was typed, never for the last query again from the new place; and a
// render that changes neither the rows nor the chip keeps the same groups, so the
// grouping over thousands of rows does not run again.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/studio-search-keystroke-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { act, createElement as h } from 'react';

import { useStudioSearchResults } from '../../src/features/studio/maps/use-studio-search-results.ts';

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

// ------------------------------------------------------------ The search's sources
// Each source's search records what it was asked: the query, and where from.
function searchSources() {
  const asked = { areas: [], spots: [] };
  const store = { id: 'osm:1', label: 'Store', detail: 'Shop · OpenStreetMap', point: [121, 14.6] };
  const sources = {
    hotspots: [],
    directionsAt: () => [],
    noteOf: () => null,
    loadLandmarks: () => new Promise(noop),
    areas: {
      status: 'ready',
      ask: noop,
      retry: noop,
      search: (query, from) => {
        asked.areas.push([query, from]);
        return [];
      },
      attribution: '',
      ids: new Set(),
      onPick: noop,
    },
    spots: {
      status: 'ready',
      name: 'stores',
      ask: noop,
      retry: noop,
      search: (query, from) => {
        asked.spots.push([query, from]);
        return [{ spot: store, distanceM: 0 }];
      },
      credit: () => null,
      onPick: noop,
    },
  };
  return { asked, sources };
}

async function searching(sources) {
  const seen = [];
  function Probe({ query, from }) {
    seen.push(useStudioSearchResults(query, 'all', from, sources));
    return null;
  }
  const root = createRoot({ ...container });
  return {
    seen,
    show: (query, from, extra = {}) =>
      act(async () => root.render(h(Probe, { query, from, ...extra }))),
    unmount: () => act(async () => root.unmount()),
  };
}

const HERE = [121.0, 14.6];
const MOVED = [121.01, 14.61];

test('a key asks each source once, for the new query from where it was typed', async () => {
  const { asked, sources } = searchSources();
  const search = await searching(sources);
  await search.show('s', HERE);
  // The map's centre is read again with each key (useStudioPlaceSearch), a new pair each time.
  await search.show('st', [...MOVED]);
  await search.show('sto', [...MOVED]);
  for (const name of ['areas', 'spots']) {
    assert.deepEqual(
      asked[name],
      [
        ['s', HERE],
        ['st', MOVED],
        ['sto', MOVED],
      ],
      `${name}: never the last query from the new place`,
    );
  }
  assert.deepEqual(
    search.seen.at(-1).rows.map(({ match }) => match.spot.id),
    ['osm:1'],
  );
  await search.unmount();
});

test('a render that changes no part of the rows keeps the same groups', async () => {
  const { asked, sources } = searchSources();
  const search = await searching(sources);
  await search.show('store', HERE);
  const before = search.seen.at(-1);
  // As an arrow key or the focus re-renders the search: the same query, from the same place.
  await search.show('store', HERE, { activeIndex: 1 });
  const after = search.seen.at(-1);
  assert.notEqual(search.seen.length, 1);
  assert.equal(after.groups, before.groups);
  assert.equal(asked.spots.length, 1);
  await search.unmount();
});

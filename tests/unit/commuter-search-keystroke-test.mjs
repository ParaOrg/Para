// The commuter's search behind its field (src/features/routes/search/use-place-search.ts and
// use-commuter-results.ts), as the page renders it, every object handed to it a new one: an arrow
// key, or a render of the page for something else, groups nothing again; and a pick lets the
// landmark picked before it go. Real React in Node, as studio-search-keystroke-test.mjs renders it.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/commuter-search-keystroke-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { act, createElement as h } from 'react';

import { useCommuterResults } from '../../src/features/routes/search/use-commuter-results.ts';
import { usePlaceSearch } from '../../src/features/routes/search/use-place-search.ts';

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

// ------------------------------------------------------------ The map, and the page's search
const POINT = [121.05, 14.62];
const HOTSPOT = {
  id: 'h1',
  name: 'Cubao Farmers',
  informal: null,
  aliases: [],
  kind: 'hintuan',
  point: { type: 'Point', coordinates: POINT },
  area: null,
  note: null,
  createdAt: '2026-01-01T00:00:00Z',
  line: null,
};
const MALL = {
  id: 'w1',
  name: 'Cubao Mall',
  kind: 'mall',
  point: POINT,
  reach: [POINT],
  aliases: [],
};
const DIRECTIONS = [
  {
    id: 'd1',
    routeId: 'r1',
    name: 'Cubao → Divisoria',
    shape: { type: 'LineString', coordinates: [POINT, [120.97, 14.6]] },
    reversed: false,
    route: { id: 'r1', name: 'Cubao – Divisoria', mode: 'jeepney', signboard: null, via: null },
  },
];
const LINKS = [{ hotspotId: 'h1', directionId: 'd1', sequence: 1 }];
const HOTSPOTS = [HOTSPOT];
const NO_PICKS = [];
const loadLandmarks = () => Promise.resolve({ attribution: '', landmarks: [MALL] });
const findsNothing = () => [];
const NO_IDS = new Set();
const source = () => ({
  status: 'ready',
  name: '',
  ask: noop,
  retry: noop,
  search: findsNothing,
  attribution: '',
  list: [],
  ids: NO_IDS,
  credit: () => null,
  onPick: noop,
});

async function searching() {
  const seen = [];
  function Page({ query, setQuery }) {
    const found = usePlaceSearch({
      field: { query, onQueryChange: setQuery },
      hotspots: HOTSPOTS,
      directions: DIRECTIONS,
      links: LINKS,
      whereNow: () => null,
      areas: source(),
      spots: source(),
      onPick: noop,
      onLookAt: noop,
      onSearchRestart: noop,
      onGoHere: noop,
      loadLandmarks,
    });
    const results = useCommuterResults({
      query,
      rows: found.rows,
      isStillLooking: found.isStillLooking,
      hasFailedFor: found.hasFailedFor,
      directions: DIRECTIONS,
      hotspots: HOTSPOTS,
      modePicks: NO_PICKS,
      onPick: noop,
      onEscape: noop,
    });
    seen.push({ found, results });
    return null;
  }
  const root = createRoot({ ...container });
  let query = '';
  const render = () => act(async () => root.render(h(Page, { query, setQuery })));
  const setQuery = (text) => {
    query = text;
  };
  await render();
  return {
    now: () => seen.at(-1),
    render,
    type: async (text) => {
      await act(async () => seen.at(-1).found.handleQueryChange(text));
      await render();
    },
    does: async (step) => {
      await act(async () => step(seen.at(-1)));
      await render();
    },
    unmount: () => act(async () => root.unmount()),
  };
}

test('an arrow key, or the page rendered for something else, groups nothing again', async () => {
  const search = await searching();
  await search.type('cubao');
  const { rows } = search.now().found;
  const { groups } = search.now().results;
  assert.deepEqual(
    groups.map(({ kind }) => kind),
    ['routes', 'transit', 'places'],
  );
  await search.render();
  assert.equal(search.now().found.rows, rows, 'the same rows');
  assert.equal(search.now().results.groups, groups, 'the same groups');
  const arrow = { key: 'ArrowDown', preventDefault: noop };
  await search.does(({ results }) => results.keyDown(arrow));
  assert.equal(search.now().results.activeIndex, 0);
  assert.equal(search.now().results.groups, groups, 'the same groups after an arrow');
  await search.unmount();
});

test('a pick lets the landmark picked before it go', async () => {
  const search = await searching();
  await search.type('cubao');
  const row = (type) => search.now().found.rows.find((one) => one.type === type);
  const [mall, hintuan] = [row('landmark'), row('place')];
  await search.does(({ found }) => found.handlePick(mall));
  assert.equal(search.now().found.landmark.id, 'w1');
  // From Recents, with nothing typed: no letter typed lets the landmark go first.
  await search.does(({ found }) => found.handlePick(hintuan));
  assert.equal(search.now().found.landmark, null);
  await search.unmount();
});

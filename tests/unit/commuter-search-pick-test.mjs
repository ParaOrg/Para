// Commuter search, ticket 08: a place picked in search, its card's ways back to the results (✕,
// Escape and Back, the field's keys on a wide map), and the chip it was picked from kept for them.
// Real React in Node, as commuter-search-keystroke-test.mjs renders it.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/commuter-search-pick-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { act, createElement as h } from 'react';

import { usePickBack } from '../../src/app/public-map/use-pick-back.ts';
import { useSearchPick } from '../../src/app/public-map/use-search-pick.ts';
import { useBeforeTyping } from '../../src/features/routes/search/use-before-typing.ts';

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

/** A hook rendered with props that change: every value it gave, the last one, and a new render. */
async function rendered(hook, first) {
  const seen = [];
  const Probe = (props) => {
    seen.push(hook(props));
    return null;
  };
  const root = createRoot({ ...container });
  const render = (props) => act(async () => root.render(h(Probe, props)));
  await render(first);
  return {
    props: first,
    seen,
    now: () => seen.at(-1),
    render,
    unmount: () => act(async () => root.unmount()),
  };
}

// ------------------------------------------------------------ The pick, and the way back
const PLACE = { row: { type: 'place' }, name: 'Cubao Farmers' };

async function picking() {
  const log = [];
  const hook = await rendered(() => {
    const pick = useSearchPick();
    const goBack = usePickBack(pick, {
      openList: () => log.push('list'),
      rowId: 'row-2',
      goBack: (rowId, isFromKeyboard) => log.push([rowId, isFromKeyboard]),
      onCloseCards: () => log.push('cards'),
    });
    return { pick, goBack };
  });
  return { ...hook, log, does: (step) => act(async () => step(hook.now())) };
}

const key = (name) => {
  const event = { key: name, isPrevented: false };
  return { ...event, preventDefault: () => (event.isPrevented = true), event };
};

test('back closes the card and shows the results on the row it was picked from', async () => {
  const search = await picking();
  await search.does(({ pick }) => pick.open(PLACE));
  assert.equal(search.now().pick.picked, PLACE);
  await search.does(({ pick }) => pick.back());
  assert.equal(search.now().pick.picked, null);
  assert.deepEqual(search.log, ['list', ['row-2', false]]);
  await search.unmount();
});

test('the empty map tapped, or another card opened, lets the card go and shows no results', async () => {
  const search = await picking();
  await search.does(({ pick }) => pick.open(PLACE));
  await search.does(({ pick }) => pick.letGo());
  assert.equal(search.now().pick.picked, null);
  assert.deepEqual(search.log, []);
  await search.unmount();
});

test('the field’s keys go back while a place is picked; a letter is the search’s', async () => {
  const search = await picking();
  await search.does(({ goBack }) => assert.equal(goBack.keyDown(key('ArrowDown')), false));
  await search.does(({ pick }) => pick.open(PLACE));
  await search.does(({ goBack }) => assert.equal(goBack.keyDown(key('a')), false));
  assert.equal(search.now().pick.picked, PLACE);
  const escape = key('Escape');
  await search.does(({ goBack }) => assert.equal(goBack.keyDown(escape), true));
  assert.equal(escape.event.isPrevented, true);
  assert.equal(search.now().pick.picked, null);
  assert.deepEqual(search.log, ['list', ['row-2', true]]);
  await search.unmount();
});

test('"‹ Results" closes a route’s cards on the way back', async () => {
  const search = await picking();
  await search.does(({ goBack }) => goBack.leaveCards(false));
  assert.deepEqual(search.log, ['cards', 'list', ['row-2', false]]);
  await search.unmount();
});

// ------------------------------------------------------------ A chip's place, and back to the chip
const terminal = (id, name, lng) => ({
  id,
  name,
  informal: null,
  aliases: [],
  kind: 'terminal',
  point: { type: 'Point', coordinates: [lng, 14.62] },
  area: null,
  note: null,
  createdAt: '2026-01-01T00:00:00Z',
  line: null,
});

async function onTheTerminalsChip() {
  const typing = await rendered(useBeforeTyping, {
    query: '',
    isEngaged: true,
    wakes: 0,
    returns: 0,
    isCardOpen: false,
    isFloating: false,
    hotspots: [terminal('t1', 'Araneta', 121.05), terminal('t2', 'Five Star', 121.06)],
    recents: { listed: [], notice: '', forget: noop, clear: noop },
    landmarks: { state: { status: 'idle' }, ask: noop, retry: noop },
    whereNow: () => null,
    centreNow: () => [121.05, 14.62],
    whereFix: null,
    canListNear: true,
    onPick: noop,
    focusField: noop,
  });
  await act(async () => typing.now().toggleChip('terminals'));
  const { places } = typing.now();
  assert.equal(places.length, 2);
  // The second, as its row picks it.
  const event = { key: 'ArrowDown', preventDefault: noop };
  await act(async () => typing.now().keyDown(event));
  await act(async () => typing.now().keyDown(event));
  await act(async () => typing.now().keyDown({ ...event, key: 'Enter' }));
  assert.equal(typing.now().isShown, false, 'put away for the card');
  const next = async (changed) => {
    typing.props = { ...typing.props, ...changed };
    await typing.render(typing.props);
  };
  await next({ isCardOpen: true });
  return { ...typing, next };
}

test('back from a chip’s place, the chip is still picked and its row the one to go to', async () => {
  const typing = await onTheTerminalsChip();
  assert.equal(typing.now().pickedIndex, 1);
  await typing.next({ returns: 1, isCardOpen: false });
  assert.equal(typing.now().isShown, true);
  assert.equal(typing.now().picked, 'terminals');
  assert.equal(typing.now().activeIndex, 1);
  await typing.unmount();
});

test('a route opened from the place keeps the chip, though its card gave the field the focus', async () => {
  const typing = await onTheTerminalsChip();
  // The place's card closes for the route's: the focus is given back to the field, then taken.
  await typing.next({ wakes: 1 });
  await typing.next({ wakes: 2, returns: 1, isCardOpen: false });
  assert.equal(typing.now().isShown, true);
  assert.equal(typing.now().picked, 'terminals');
  assert.equal(typing.now().activeIndex, 1);
  await typing.unmount();
});

test('the card closed for good, the field come back to by hand starts over at Recents', async () => {
  const typing = await onTheTerminalsChip();
  await typing.next({ isCardOpen: false });
  assert.equal(typing.now().isShown, false);
  await typing.next({ wakes: 1 });
  assert.equal(typing.now().isShown, true);
  assert.equal(typing.now().picked, null);
  await typing.unmount();
});

// ------------------------------------------------------------ An area's outline
// The camera reads one constant of the map's view, which is JSX: Node can't, so it is stood in for.
registerHooks({
  resolve: (specifier, context, next) =>
    specifier === './map-view'
      ? { url: 'data:text/javascript,export const APP_MOVE = {};', shortCircuit: true }
      : next(specifier, context),
});
const { useAreaBoundary } = await import('../../src/features/routes/search/use-area-boundary.ts');
const TUMANA = { id: 'r1', name: 'Tumana', kind: 'barangay', bbox: [1, 2, 3, 4], label: [2, 3] };
const MARIKINA = { ...TUMANA, id: 'r2', name: 'Marikina', kind: 'city' };
const OUTLINE = { type: 'MultiPolygon', coordinates: [] };

async function outlining(outline) {
  const asked = [];
  const load = {
    index: () => new Promise(noop),
    outline: (id) => {
      asked.push(id);
      return outline();
    },
  };
  const hook = await rendered(useAreaBoundary, { map: null, load });
  return { ...hook, asked, does: (step) => act(async () => step(hook.now())) };
}

test('a barangay picked on the public map has its one outline read, and nothing drawn or said', async () => {
  const area = await outlining(() => Promise.resolve(OUTLINE));
  await area.does(({ show }) => show(TUMANA));
  assert.deepEqual(area.asked, ['r1']);
  assert.deepEqual(area.now().boundary, { area: TUMANA, outline: OUTLINE });
  assert.equal(area.now().control.boundary, null);
  assert.equal(area.now().control.announcement, '');
  await area.does(({ show }) => show(MARIKINA));
  assert.deepEqual(area.now().control.boundary, { area: MARIKINA, outline: OUTLINE });
  // In the studio a barangay has no card to list from, so its outline is not read.
  await area.does(({ areas }) => areas.onPick(TUMANA));
  assert.deepEqual(area.asked, ['r1', 'r2']);
  assert.equal(area.now().boundary, null);
  await area.unmount();
});

test('a barangay’s outline that failed is asked for again, and the map says nothing of it', async (t) => {
  t.mock.method(console, 'warn', noop);
  let isOffline = true;
  const area = await outlining(() =>
    isOffline ? Promise.reject(new Error('offline')) : Promise.resolve(OUTLINE),
  );
  await area.does(({ show }) => show(TUMANA));
  assert.equal(area.now().boundary.outline, 'failed');
  assert.equal(area.now().control.boundary, null);
  assert.equal(area.now().control.announcement, '');
  isOffline = false;
  await area.does(({ control }) => control.onRetry());
  assert.equal(area.now().boundary.outline, OUTLINE);
  await area.unmount();
});

test('an earlier outline that fails late leaves the later one, and says nothing on its card', async (t) => {
  t.mock.method(console, 'warn', noop);
  const failing = [];
  let isSlow = true;
  const area = await outlining(() =>
    isSlow ? new Promise((_, reject) => failing.push(reject)) : Promise.resolve(OUTLINE),
  );
  const failLate = () => area.does(() => failing.shift()(new Error('timed out')));
  // Two slow asks for Marikina, then one that answers at once, before either has failed.
  await area.does(({ show }) => show(MARIKINA));
  await area.does(({ show }) => show(MARIKINA));
  isSlow = false;
  await area.does(({ show }) => show(MARIKINA));
  await failLate();
  assert.deepEqual(area.now().boundary, { area: MARIKINA, outline: OUTLINE });
  assert.equal(area.now().control.announcement, 'Showing Marikina’s boundary.');
  await area.does(({ show }) => show(TUMANA));
  await failLate();
  assert.deepEqual(area.now().boundary, { area: TUMANA, outline: OUTLINE });
  assert.equal(area.now().control.announcement, '');
  // Hidden while on its way: it stays hidden.
  isSlow = true;
  await area.does(({ show }) => show(MARIKINA));
  await area.does(({ control }) => control.onHide());
  await failLate();
  assert.equal(area.now().boundary, null);
  assert.equal(area.now().control.announcement, 'Boundary hidden.');
  await area.unmount();
});

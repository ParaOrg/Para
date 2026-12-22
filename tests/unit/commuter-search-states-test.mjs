// Commuter search, ticket 07: what the results say while a source is on its way, has failed, or
// nothing matched, and the "Location is off" pill, once a visit. Real React in Node, as
// commuter-search-keystroke-test.mjs renders it.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/commuter-search-states-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { act, createElement as h } from 'react';

import { useLocationOffPill } from '../../src/app/public-map/use-location-off-pill.ts';
import { announce } from '../../src/features/routes/search/search-announcement.ts';
import { searchOutcome } from '../../src/features/routes/search/search-outcome.ts';
import { useCommuterResults } from '../../src/features/routes/search/use-commuter-results.ts';
import { useSaidOnce } from '../../src/features/routes/search/use-said-once.ts';
import { useBeforeTyping } from '../../src/features/routes/search/use-before-typing.ts';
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

// ------------------------------------------------------------ The search, its sources held by hand
const POINT = [121.05, 14.62];
const HOTSPOTS = [
  {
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
  },
];
const MALL = {
  id: 'w1',
  name: 'Cubao Mall',
  kind: 'mall',
  point: POINT,
  reach: [POINT],
  aliases: [],
};
const NONE = [];
const NO_IDS = new Set();
const findsNothing = () => NONE;
const source = (extra = {}) => ({
  status: 'ready',
  name: '',
  ask: noop,
  retry: noop,
  search: findsNothing,
  attribution: '',
  list: NONE,
  ids: NO_IDS,
  credit: () => null,
  onPick: noop,
  ...extra,
});

/** The landmark file, each read answered when the test says so. */
function heldFile() {
  const reads = [];
  return {
    reads,
    load: () => new Promise((resolve, reject) => reads.push({ resolve, reject })),
    arrive: () => act(async () => reads.at(-1).resolve({ attribution: '', landmarks: [MALL] })),
    fail: () => act(async () => reads.at(-1).reject(new Error('offline'))),
  };
}

async function searching({ load, areas = {}, spots = {} }) {
  const warn = console.warn;
  console.warn = noop; // Each failed read says so, as it should.
  let query = '';
  const search = await rendered(
    ({ text }) => {
      const found = usePlaceSearch({
        field: { query: text, onQueryChange: (next) => (query = next) },
        hotspots: HOTSPOTS,
        directions: NONE,
        links: NONE,
        whereNow: () => null,
        areas: source(areas),
        spots: source(spots),
        onPick: noop,
        onLookAt: noop,
        onSearchRestart: noop,
        onGoHere: noop,
        loadLandmarks: load,
      });
      const results = useCommuterResults({
        query: text,
        rows: found.rows,
        isStillLooking: found.isStillLooking,
        hasFailedFor: found.hasFailedFor,
        directions: NONE,
        hotspots: HOTSPOTS,
        modePicks: NONE,
        onPick: noop,
        onEscape: noop,
      });
      return { found, results };
    },
    { text: query },
  );
  return {
    ...search,
    type: async (text) => {
      await act(async () => search.now().found.handleQueryChange(text));
      await search.render({ text: query });
    },
    unmount: async () => {
      await search.unmount();
      console.warn = warn;
    },
  };
}

const kindsOf = ({ results }) => results.groups.map(({ kind }) => kind);

// ------------------------------------------------------------ What the results say
test('nothing matched only once every source has answered', () => {
  const outcome = (facts) =>
    searchOutcome({
      typed: 'xyz',
      foundCount: 0,
      isStillLooking: false,
      hasFailed: false,
      ...facts,
    });
  assert.equal(outcome({}), 'no-match');
  assert.equal(outcome({ isStillLooking: true }), 'loading');
  assert.equal(outcome({ hasFailed: true }), 'failed');
  assert.equal(outcome({ hasFailed: true, isStillLooking: true }), 'failed');
  assert.equal(outcome({ foundCount: 2 }), 'answered');
  assert.equal(outcome({ foundCount: 2, isStillLooking: true }), 'loading');
  assert.equal(outcome({ typed: '  ' }), 'answered');
});

test('Para’s own show while the landmark file is on its way, then its groups', async () => {
  const file = heldFile();
  const search = await searching({ load: file.load });
  await search.type('cubao');
  assert.deepEqual(kindsOf(search.now()), ['transit']);
  assert.equal(search.now().results.outcome, 'loading');
  assert.equal(search.now().results.isBusy, true);
  await file.arrive();
  assert.deepEqual(kindsOf(search.now()), ['transit', 'places']);
  assert.equal(search.now().results.outcome, 'answered');
  assert.equal(search.now().results.isBusy, false);
  await search.unmount();
});

test('while nothing is in yet, the field’s list is up, busy; with no match there is none', async () => {
  const file = heldFile();
  const search = await searching({ load: file.load });
  await search.type(' xyz ');
  assert.equal(search.now().results.hasList, true);
  assert.equal(search.now().results.unmatched, '');
  await file.arrive();
  assert.equal(search.now().results.hasList, false);
  assert.equal(search.now().results.unmatched, 'xyz', 'as typed, trimmed');
  await search.unmount();
});

test('a letter typed never calls it empty before it has been looked for', async () => {
  const file = heldFile();
  const search = await searching({ load: file.load });
  await search.type('xyz');
  await file.arrive();
  const before = search.seen.length;
  await search.type('cubao');
  // The render that shows the letter still holds the last answer: "xyz", never "cubao".
  assert.deepEqual(
    [...new Set(search.seen.slice(before).map(({ results }) => results.unmatched))],
    ['xyz', ''],
  );
  assert.equal(search.now().results.unmatched, '');
  await search.unmount();
});

test('a file that failed keeps the others’ groups, and Try again asks every failed one', async () => {
  const file = heldFile();
  const asked = [];
  const search = await searching({
    load: file.load,
    areas: { status: 'failed', retry: () => asked.push('areas') },
    spots: { statusFor: (query) => (query === 'cubao' ? 'failed' : 'ready') },
  });
  await search.type('cubao');
  await file.fail();
  assert.deepEqual(kindsOf(search.now()), ['transit']);
  assert.equal(search.now().results.outcome, 'failed');
  await act(async () => search.now().found.retryFailed());
  assert.deepEqual(asked, ['areas']);
  assert.equal(file.reads.length, 2, 'the landmark file asked for again');
  await search.unmount();
});

test('a street file that failed fails only the queries that need it', async () => {
  const search = await searching({
    load: () => Promise.resolve({ attribution: '', landmarks: [MALL] }),
    spots: { statusFor: (query) => (query === 'xyz' ? 'failed' : 'ready') },
  });
  await search.type('xyz');
  assert.equal(search.now().results.outcome, 'failed');
  await search.type('xyzz');
  assert.equal(search.now().results.outcome, 'no-match');
  await search.unmount();
});

test('a group open alone says so only when it lists from the file that failed', async () => {
  const search = await searching({
    load: () => Promise.resolve({ attribution: '', landmarks: [MALL] }),
    areas: { status: 'failed' },
  });
  await search.type('cubao');
  const outcomeIn = async (kind) => {
    await act(async () => search.now().results.view(kind));
    return search.now().results.outcome;
  };
  assert.equal(await outcomeIn('areas'), 'failed');
  assert.equal(await outcomeIn('places'), 'answered', 'Places come from the landmark file');
  assert.equal(await outcomeIn('transit'), 'answered', 'Para’s own come from no file');
  assert.equal(search.now().results.hasFailed, true, 'failed all the same');
  assert.equal(await outcomeIn(null), 'failed');
  await search.unmount();
});

// ------------------------------------------------------------ A chip under "No place called…"
test('a chip tapped with nothing matched shows its places as the text goes', async () => {
  const typing = await rendered(useBeforeTyping, {
    query: '',
    isEngaged: true,
    wakes: 0,
    isFloating: true,
    hotspots: HOTSPOTS,
    recents: { listed: [], notice: '', forget: noop, clear: noop },
    landmarks: { state: { status: 'idle' }, ask: noop, retry: noop },
    whereNow: () => null,
    centreNow: () => POINT,
    whereFix: null,
    canListNear: true,
    onPick: noop,
    focusField: noop,
  });
  const inputs = typing.props;
  await typing.render({ ...inputs, query: 'xyz' });
  await act(async () => typing.now().toggleChip('terminals'));
  await typing.render({ ...inputs, query: '' });
  assert.equal(typing.now().isShown, true, 'a wide map too, where an emptied field shows the card');
  assert.equal(typing.now().picked, 'terminals');
  await typing.render({ ...inputs, query: 'xyz' });
  await typing.render({ ...inputs, query: '' });
  assert.equal(typing.now().isShown, false, 'emptied by hand, the card comes back');
  await typing.unmount();
});

// ------------------------------------------------------------ What a screen reader hears
test('a screen reader hears that nothing matched, or that places could not load', () => {
  const said = (facts) =>
    announce({
      isOpen: true,
      unmatched: '',
      count: 0,
      activePlace: '',
      isFailureSaid: false,
      landmark: null,
      nearCount: 0,
      ...facts,
    });
  assert.equal(said({ unmatched: 'xyz' }), 'No place called xyz yet.');
  const failed = 'Places couldn’t load. Check your connection.';
  assert.equal(said({ isFailureSaid: true }), failed);
  assert.equal(said({ isFailureSaid: true, count: 2 }), `2 results. ${failed}`);
  assert.equal(
    said({ isFailureSaid: true, count: 2, activePlace: 'Routes, 1 of 2' }),
    `Routes, 1 of 2. ${failed}`,
  );
});

test('a failure is said once: not again as the count or the row on changes', async () => {
  const hook = await rendered(({ hasFailed, beside }) => useSaidOnce(hasFailed, beside), {
    hasFailed: false,
    beside: '2 results',
  });
  assert.equal(hook.now(), false);
  await hook.render({ hasFailed: true, beside: '2 results' });
  assert.equal(hook.now(), true);
  await hook.render({ hasFailed: true, beside: '3 results' });
  assert.equal(hook.now(), false);
  await hook.render({ hasFailed: true, beside: '2 results' });
  assert.equal(hook.now(), false, 'back at the same count, still said already');
  await hook.render({ hasFailed: false, beside: '2 results' });
  await hook.render({ hasFailed: true, beside: '2 results' });
  assert.equal(hook.now(), true, 'tried again and failed again: said again');
  await hook.unmount();
});

test('a failure the page does not show waits to be said, and is still said once', async () => {
  const hook = await rendered(
    ({ hasFailed, isShown }) => useSaidOnce(hasFailed, '2 results', isShown),
    { hasFailed: true, isShown: false },
  );
  assert.equal(hook.now(), false, 'a group that lists nothing from it is open alone');
  await hook.render({ hasFailed: true, isShown: true });
  assert.equal(hook.now(), true, 'back at every group');
  await hook.render({ hasFailed: true, isShown: false });
  await hook.render({ hasFailed: true, isShown: true });
  assert.equal(hook.now(), false, 'back again: said already');
  await hook.unmount();
});

// ------------------------------------------------------------ "Location is off"
const isRefused = () => Promise.resolve(false);
const isGranted = () => Promise.resolve(true);
const pillOf = (first) =>
  rendered(({ isBeforeTyping, hasFix, ask }) => useLocationOffPill(isBeforeTyping, hasFix, ask), {
    isBeforeTyping: true,
    hasFix: false,
    ask: isRefused,
    ...first,
  });

test('the pill shows with location off, and goes for the visit once the commuter types', async () => {
  const pill = await pillOf();
  assert.equal(pill.now(), true);
  await pill.render({ isBeforeTyping: false, hasFix: false, ask: isRefused });
  assert.equal(pill.now(), false);
  await pill.render({ isBeforeTyping: true, hasFix: false, ask: isRefused });
  assert.equal(pill.now(), false, 'the field emptied: not again this visit');
  await pill.unmount();
});

test('the pill goes as location comes on, and stays away', async () => {
  const pill = await pillOf();
  await pill.render({ isBeforeTyping: true, hasFix: true, ask: isRefused });
  assert.equal(pill.now(), false);
  await pill.render({ isBeforeTyping: true, hasFix: false, ask: isRefused });
  assert.equal(pill.now(), false);
  await pill.unmount();
});

test('no pill while a browser that already allows location is finding it', async () => {
  const pill = await pillOf({ ask: isGranted });
  assert.deepEqual([...new Set(pill.seen)], [false]);
  await pill.unmount();
});

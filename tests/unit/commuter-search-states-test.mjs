// Commuter search, ticket 07: what the results say while a source is on its way, has failed, or
// nothing matched, and the "Location is off" pill, once a visit. And with location off, where Go
// here starts from and the search for a start (go-here, ticket 10). Real React in Node, as
// commuter-search-keystroke-test.mjs renders it.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/commuter-search-states-test.mjs
import { mock, test } from 'node:test';
import assert from 'node:assert/strict';
import { act, createElement as h, useState } from 'react';

import { useLocationOffPill } from '../../src/app/public-map/use-location-off-pill.ts';
import { useCommuterWhere } from '../../src/app/public-map/use-commuter-where.ts';
import { useGoHereStart } from '../../src/app/public-map/use-go-here-start.ts';
import { createWentAway } from '../../src/app/public-map/went-away.ts';
import { useSearchGoHere } from '../../src/app/public-map/use-search-go-here.ts';
import { useStreetWalksOf } from '../../src/app/public-map/use-street-walks-of.ts';
import { useSearchPick } from '../../src/app/public-map/use-search-pick.ts';
import { useGoHere } from '../../src/features/routes/cards/use-go-here.ts';
import { useGoHereEnds } from '../../src/features/routes/cards/use-go-here-ends.ts';
import { useSharedHeight } from '../../src/features/routes/map/use-shared-height.ts';
import { searchableLandmarks } from '../../src/features/routes/model/landmark-search.ts';
import { RECENT_PICKS_KEY, recentPickOf } from '../../src/features/routes/search/recent-picks.ts';
import { planEndOf } from '../../src/features/routes/search/plan-end.ts';
import { useStartSearch } from '../../src/features/routes/search/use-start-search.ts';
import { noteFor } from '../../src/features/locator/locator-note.ts';
import { FIX_WAIT_MS } from '../../src/features/locator/locator-rules.ts';
import { useLocator } from '../../src/features/locator/use-locator.ts';
import { useTellPage } from '../../src/features/locator/use-tell-page.ts';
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
    returns: 0,
    isCardOpen: false,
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

// ------------------------------------------------------------ Go here's start, with location off
const FIX = [121.06, 14.65];
/** A fix there, as the page has it: sharp, unless said otherwise. */
const fixAt = (at, accuracyM = 10) => ({ at, accuracyM, correction: null });
const REFUSED = { note: noteFor({ status: 'denied', noFix: false }), saying: 1 };
const SLOW = { note: noteFor({ status: 'asking', noFix: true }), saying: 2 };

async function starting(where = {}) {
  const log = [];
  const start = await rendered(
    ({ isOpen, note: told = null, fix = null }) => {
      const [went] = useState(createWentAway);
      const [again, setAgain] = useState(null);
      const note = again?.of === told && told ? again : told;
      // The locator hushes a "No fix yet" that stands in the tap itself, and says no more until its end.
      const look = () => {
        log.push('on');
        if (note?.note.isStillLooking)
          setAgain({
            note: noteFor({ status: 'asking', noFix: true, isHushed: true }),
            saying: note.saying + 1,
            of: told,
          });
      };
      const where = { fix, note, look, turnOn: noop, now: () => fix, went };
      return useGoHereStart(where, isOpen, () => log.push('raised'));
    },
    { isOpen: false, ...where },
  );
  const open = async (at, told) => {
    await act(async () => start.now().begin(at && fixAt(at)));
    await start.render({ isOpen: true, ...told });
  };
  const does = (step) => act(async () => step(start.now()));
  const at = () => [start.now().step, start.now().from];
  return { ...start, log, open, does, at };
}

test('Go here starts from where the commuter is; with location off it asks first', async () => {
  const start = await starting();
  await start.open(FIX);
  assert.deepEqual(start.at(), ['known', FIX]);
  await start.open(null);
  assert.deepEqual(start.at(), ['ask', null]);
  await start.unmount();
});

test('"Turn on location" waits for the fix, and only a refusal said after it picks a start instead', async () => {
  const start = await starting();
  await start.open(null, { note: REFUSED });
  await start.does(({ onTurnOn }) => onTurnOn());
  assert.deepEqual(start.log, ['raised', 'on']);
  assert.deepEqual(start.at(), ['ask', null], 'the refusal of before is no answer');
  await start.render({ isOpen: true, note: SLOW });
  assert.deepEqual(start.at(), ['ask', null], 'a slow fix may still come');
  await start.render({ isOpen: true, note: SLOW, fix: fixAt(FIX) });
  assert.deepEqual(start.at(), ['known', FIX]);
  await start.unmount();

  const refused = await starting();
  await refused.open(null, { note: REFUSED });
  await refused.does(({ onTurnOn }) => onTurnOn());
  await refused.render({ isOpen: true, note: { ...REFUSED, saying: 2 } });
  assert.deepEqual(refused.at(), ['search', null]);
  await refused.unmount();
});

test('they are being found from the tap to its first answer, and asked for once', async () => {
  const start = await starting();
  await start.open(null, { note: REFUSED });
  const isFinding = () => start.now().isFinding;
  const turnsOn = () => start.does(({ onTurnOn }) => onTurnOn());
  const asks = () => start.log.filter((word) => word === 'on').length;
  assert.equal(isFinding(), false);
  await turnsOn();
  assert.equal(isFinding(), true, 'the refusal of before is no answer');
  await turnsOn();
  assert.equal(asks(), 1, 'a second tap asks for nothing more');
  // Closed and opened again before it answers.
  await start.render({ isOpen: false, note: REFUSED });
  await start.open(null, { note: REFUSED });
  assert.equal(isFinding(), true);
  await start.render({ isOpen: true, note: SLOW });
  assert.deepEqual([isFinding(), ...start.at()], [false, 'ask', null], 'No fix yet');
  await turnsOn();
  assert.deepEqual([isFinding(), asks()], [true, 2], 'and it can be asked for again');
  await start.render({ isOpen: true, note: SLOW, fix: fixAt(FIX) });
  assert.deepEqual([isFinding(), ...start.at()], [false, 'known', FIX]);
  await start.unmount();

  const refused = await starting();
  await refused.open(null);
  await refused.does(({ onTurnOn }) => onTurnOn());
  await refused.render({ isOpen: true, note: REFUSED });
  assert.deepEqual([refused.now().isFinding, ...refused.at()], [false, 'search', null]);
  await refused.unmount();
});

test('asked for again after "No fix yet", they are being found until the browser has looked again', async () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  try {
    const start = await starting();
    await start.open(null);
    const turnsOn = () => start.does(({ onTurnOn }) => onTurnOn());
    const waits = (ms) => act(async () => mock.timers.tick(ms));
    const state = () => [start.now().isFinding, ...start.at()];
    await turnsOn();
    await waits(FIX_WAIT_MS * 2);
    assert.equal(start.now().isFinding, true, 'the first time, the locator says when');
    await start.render({ isOpen: true, note: SLOW });
    for (const time of ['second', 'third']) {
      await turnsOn();
      await waits(FIX_WAIT_MS - 1);
      assert.deepEqual(state(), [true, 'ask', null], `the ${time} time, for all of the wait`);
      await waits(1);
      assert.deepEqual(state(), [false, 'ask', null], 'and the button is back');
    }
    // Its toast is back before the wait is out: the browser has looked, and the button is back too.
    await turnsOn();
    await start.render({ isOpen: true, note: { ...SLOW, saying: 4 } });
    assert.deepEqual(state(), [false, 'ask', null]);
    // Refused in its turn, it is an answer as ever.
    await turnsOn();
    await start.render({ isOpen: true, note: { ...REFUSED, saying: 5 } });
    assert.deepEqual(state(), [false, 'search', null]);
    // Asked for in the search: a fix after the wait is still the start.
    await start.render({ isOpen: true, note: SLOW });
    await turnsOn();
    await waits(FIX_WAIT_MS);
    assert.deepEqual(state(), [false, 'search', null]);
    await start.render({ isOpen: true, note: SLOW, fix: fixAt(FIX) });
    assert.deepEqual(state(), [false, 'known', FIX]);
    await start.unmount();
  } finally {
    mock.timers.reset();
  }
});

test('a wait given up for a start to pick does not end the next one early', async () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  try {
    const start = await starting();
    await start.open(null);
    const turnsOn = () => start.does(({ onTurnOn }) => onTurnOn());
    const waits = (ms) => act(async () => mock.timers.tick(ms));
    await turnsOn();
    await start.render({ isOpen: true, note: SLOW });
    await turnsOn();
    await waits(FIX_WAIT_MS / 2);
    await start.does(({ onPickStart }) => onPickStart());
    assert.equal(start.now().isFinding, false);
    // "Use my location", in the start's search.
    await turnsOn();
    await waits(FIX_WAIT_MS * 0.75);
    assert.equal(start.now().isFinding, true, 'past the end of the first wait');
    await waits(FIX_WAIT_MS * 0.25);
    assert.equal(start.now().isFinding, false);
    await start.unmount();
  } finally {
    mock.timers.reset();
  }
});

/** The locator itself, over a browser that is told by hand what it says of a fix. */
async function locatingOn(steps) {
  const watches = [];
  const geolocation = {
    watchPosition: (_, onError) => watches.push(onError),
    clearWatch: noop,
  };
  const before = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  Object.defineProperty(globalThis, 'navigator', { value: { geolocation }, configurable: true });
  mock.timers.enable({ apis: ['Date', 'setTimeout'] });
  try {
    const options = { offset: () => [0, 0], snap: 'low', compass: false };
    const locator = await rendered(() => useLocator(null, options), {});
    const does = (step) => act(async () => step(locator.now()));
    const waits = (ms) => act(async () => mock.timers.tick(ms));
    /** The browser's error: 1 refused, 2 unavailable, 3 timed out. */
    const fails = (code) => act(async () => watches.at(-1)({ code, PERMISSION_DENIED: 1 }));
    const saysNoFix = () => {
      const note = noteFor(locator.now());
      return note?.isStillLooking === true && !note.isHushed;
    };
    await steps({ locator, watches, does, waits, fails, saysNoFix });
    await locator.unmount();
  } finally {
    mock.timers.reset();
    Object.defineProperty(globalThis, 'navigator', before);
  }
}

test('asked again by Go here, the locator hushes its "No fix yet" until the browser has looked; its own button never does', () =>
  locatingOn(async ({ watches, does, waits, fails, saysNoFix }) => {
    await does(({ look }) => look());
    await waits(FIX_WAIT_MS - 1);
    await fails(3);
    assert.equal(saysNoFix(), true, 'the first time, it is news');
    await does(({ look }) => look());
    assert.deepEqual([saysNoFix(), watches.length], [false, 2], 'hushed, and looking again');
    await waits(FIX_WAIT_MS - 1);
    await fails(3);
    assert.equal(saysNoFix(), true);
    await does(({ look }) => look());
    await does(({ tap }) => tap());
    assert.equal(saysNoFix(), true, 'the button says it at once, as ever');
  }));

test('a hush the browser never ends, as no new watch was started, ends by itself', () =>
  locatingOn(async ({ locator, watches, does, waits, fails, saysNoFix }) => {
    await does(({ look }) => look());
    await waits(1000);
    await fails(2);
    await waits(3000);
    await does(({ look }) => look());
    assert.deepEqual([saysNoFix(), watches.length], [false, 1]);
    // Asked once more on the way: the wait is that one's.
    await waits(FIX_WAIT_MS / 4);
    await does(({ look }) => look());
    await waits(FIX_WAIT_MS - 1);
    assert.equal(saysNoFix(), false);
    await waits(1);
    assert.equal(saysNoFix(), true);
    // Refused meanwhile: said the once, with no hush whose end would say it again.
    await does(({ look }) => look());
    await fails(1);
    assert.deepEqual([locator.now().status, locator.now().isHushed], ['denied', false]);
  }));

test('a start picked instead, or typed for, is not taken over by the fix that comes later', async () => {
  const start = await starting();
  await start.open(null);
  await start.does(({ onTurnOn }) => onTurnOn());
  await start.does(({ onPickStart }) => onPickStart());
  await start.render({ isOpen: true, fix: fixAt(FIX) });
  assert.deepEqual([start.now().isFinding, ...start.at()], [false, 'search', null]);
  // Their location is on by now: it is the start as soon as it is asked for, with no request.
  assert.deepEqual(start.now().at, FIX);
  await start.does(({ onTurnOn }) => onTurnOn());
  assert.deepEqual(start.at(), ['known', FIX]);
  assert.equal(start.log.filter((word) => word === 'on').length, 1);
  await start.unmount();

  // Asked for in the search itself: the fix is the start, unless they went on to type.
  for (const [isTyped, step] of [
    [false, 'known'],
    [true, 'search'],
  ]) {
    const search = await starting();
    await search.open(null);
    await search.does(({ onPickStart }) => onPickStart());
    await search.does(({ onTurnOn }) => onTurnOn());
    assert.equal(search.now().isFinding, true);
    if (isTyped) await search.does(({ onForgo }) => onForgo());
    await search.render({ isOpen: true, fix: fixAt(FIX) });
    assert.equal(search.now().step, step);
    await search.unmount();
  }
});

test('a start is asked about once a visit: answered, the next Go here opens on the search', async () => {
  const start = await starting();
  await start.open(null);
  await start.does(({ onPickStart }) => onPickStart());
  assert.deepEqual(start.at(), ['search', null]);
  await start.render({ isOpen: false });
  await start.open(null);
  assert.deepEqual(start.at(), ['search', null]);
  await start.unmount();
});

test('"Re-plan from here" starts from where the commuter is by now, and with location off asks each time', async () => {
  const start = await starting();
  await start.open(null);
  await start.does(({ onPickStart }) => onPickStart());
  await start.does(({ replan }) => replan({ at: FIX, accuracyM: 10 }));
  assert.deepEqual(start.at(), ['known', FIX], 'the start picked is let go');
  await start.does(({ replan }) => replan(null));
  assert.deepEqual(start.at(), ['ask', null], 'never from the position of before');
  assert.deepEqual(start.now().leftAt, FIX, 'kept only as somewhere to go back to');
  assert.equal(start.now().replans, 2);
  await start.does(({ onPickStart }) => onPickStart());
  assert.deepEqual(start.at(), ['search', null]);
  await start.unmount();
});

test('a re-plan goes where the plan was going, and lets its start and the swap go', async () => {
  const end = (name) => ({ name, at: POINT, hotspotId: name });
  const from = { from: FIX, leftAt: null, isSure: true, hasLeft: false };
  const ends = await rendered((start) => useGoHereEnds(end('Asked for'), start), {
    ...from,
    replans: 3,
  });
  const does = (step) => act(async () => step(ends.now()));
  const held = ({ there, start, isSwapped } = ends.now()) => [there, start, isSwapped];
  assert.deepEqual(held(), [end('Asked for'), null, false]);
  await does(({ planTo }) => planTo(end('Nearest')));
  await does(({ planFrom }) => planFrom(end('Picked')));
  const before = ends.now().count;
  await ends.render({ ...from, from: FAR_FIX, replans: 4, leftAt: FIX });
  assert.deepEqual(held(), [end('Nearest'), null, false]);
  assert.equal(ends.now().count, before + 1, 'a new plan, said aloud');
  // On the way back to a start they picked, that is where they are going.
  await does(({ planFrom }) => planFrom(end('Picked')));
  await does(({ swap }) => swap());
  assert.deepEqual(held(), [end('Nearest'), end('Picked'), true]);
  await ends.render({ ...from, replans: 5 });
  assert.deepEqual(held(), [end('Picked'), null, false]);
  await ends.unmount();
});

test('a re-plan on the way back to where the commuter was goes to "Where you started"', async () => {
  const place = { name: 'Asked for', at: POINT };
  const sure = { isSure: true, hasLeft: false };
  const started = (at) => ({ name: 'Where you started', inWords: 'where you started', at });
  const ends = await rendered((start) => useGoHereEnds(place, start), {
    ...sure,
    from: FIX,
    replans: 0,
    leftAt: null,
  });
  const does = (step) => act(async () => step(ends.now()));
  const held = ({ there, start, isSwapped } = ends.now()) => [there, start, isSwapped];
  // A start picked before location came on is where the plan no longer goes.
  await does(({ planFrom }) => planFrom({ name: 'Picked', at: POINT }));
  await does(({ swap }) => swap());
  const { count } = ends.now();
  // Not gone from there yet: the same plan, made again.
  await ends.render({ ...sure, from: FIX, replans: 1, leftAt: FIX });
  assert.deepEqual(held(), [place, null, true]);
  assert.equal(ends.now().count, count + 1);
  const metresOff = (m) => [FIX[0], FIX[1] + m / 111_195];
  await ends.render({ ...sure, from: metresOff(150), replans: 1, leftAt: FIX });
  assert.deepEqual([...held(), ends.now().count], [place, null, true, count + 1], 'near enough');
  await ends.render({ ...sure, from: metresOff(250), replans: 1, leftAt: FIX });
  assert.deepEqual(held(), [started(FIX), null, false]);
  assert.equal(ends.now().count, count + 2, 'both ends change: a new plan, said aloud');
  // Gone, as a correction says; and with location off by then, where they are is not known.
  await ends.render({ ...sure, from: FAR_FIX, replans: 1, leftAt: FIX });
  const { there } = ends.now();
  assert.deepEqual(held(), [started(FIX), null, false]);
  await ends.render({ ...sure, from: FAR_FIX, replans: 1, leftAt: FIX });
  assert.equal(ends.now().there, there, 'the same end, so its ways are not looked for again');
  assert.equal(ends.now().count, count + 2);
  await ends.render({ ...sure, isSure: false, from: null, replans: 1, leftAt: FIX });
  assert.deepEqual(held(), [started(FIX), null, false]);
  // Planned again on the way there: still where they first were.
  const twice = ends.now().count;
  await ends.render({ ...sure, from: POINT, replans: 2, leftAt: FAR_FIX });
  assert.equal(ends.now().count, twice + 1, 'one plan, said once');
  assert.deepEqual(held(), [started(FIX), null, false]);
  // Swapped, the plan is from there, to where they are now: the next goes back to that.
  await does(({ swap }) => swap());
  assert.deepEqual(held(), [started(FIX), null, true]);
  assert.equal(ends.now().count, twice + 2);
  await ends.render({ ...sure, from: FIX, replans: 3, leftAt: POINT });
  assert.deepEqual(held(), [started(POINT), null, false]);
  // Another place in its stead is a plan like any other.
  await does(({ planTo }) => planTo(place));
  assert.deepEqual(held(), [place, null, false]);
  await ends.unmount();
});

test('planned again nearly there, having left: the walk, not the ride they just finished', async () => {
  const place = { name: 'Asked for', at: POINT };
  const off = (at, m) => [at[0], at[1] + m / 111_195];
  const first = { from: FIX, isSure: true, replans: 0, leftAt: null, hasLeft: false };
  const planning = async (steps) => {
    const ends = await rendered((commuter) => useGoHereEnds(place, commuter), first);
    const does = (step) => act(async () => step(ends.now()));
    const sees = () => [ends.now().there.name, ends.now().isSwapped, ends.now().isNearlyThere];
    let commuter = first;
    const goes = (change) => {
      commuter = { ...commuter, ...change };
      return ends.render(commuter);
    };
    await steps({ ends, does, sees, goes });
    await ends.unmount();
  };
  const nearHome = { from: off(FIX, 150), leftAt: FIX, replans: 1 };
  // On the way back, all of it under the open trip: only what the page heard on the way tells.
  await planning(async ({ does, sees, goes }) => {
    await does(({ swap }) => swap());
    await goes({ ...nearHome, hasLeft: true });
    assert.deepEqual(sees(), ['Where you started', false, true]);
    // The way back from there is still theirs to ask for, and to undo.
    await does(({ swap }) => swap());
    assert.deepEqual(sees(), ['Where you started', true, false]);
    await does(({ swap }) => swap());
    assert.deepEqual(sees(), ['Where you started', false, true]);
  });
  // Not gone yet: the ways as they were. A vague fix says no more than that.
  await planning(async ({ does, sees, goes }) => {
    await does(({ swap }) => swap());
    await goes(nearHome);
    assert.deepEqual(sees(), ['Asked for', true, false]);
    await goes({ from: FAR_FIX, isSure: false });
    assert.deepEqual(sees(), ['Where you started', false, false]);
    await goes({ from: FIX, isSure: true });
    assert.deepEqual(sees(), ['Asked for', true, false], 'a vague fix out there is no leaving');
  });
  // Nearly back by a vague fix: too little to say so, and still not the ride they just finished.
  await planning(async ({ does, sees, goes }) => {
    await does(({ swap }) => swap());
    await goes({ ...nearHome, isSure: false, hasLeft: true });
    assert.deepEqual(sees(), ['Where you started', false, false]);
    await goes({ isSure: true });
    assert.deepEqual(sees(), ['Where you started', false, true]);
  });
  await planning(async ({ does, sees, goes }) => {
    await does(({ swap }) => swap());
    await goes({ ...nearHome, isSure: false });
    assert.deepEqual(sees(), ['Asked for', true, false], 'not gone, by a vague fix too');
  });
  // Still not gone, each time a little to another side of it.
  await planning(async ({ does, sees, goes }) => {
    await does(({ swap }) => swap());
    await goes(nearHome);
    await goes({ from: off(FIX, -150), leftAt: off(FIX, 150), replans: 2 });
    assert.deepEqual(sees(), ['Asked for', true, false]);
  });
  // Turned round on the way there: the way back is to where they are, which they have not left.
  await planning(async ({ does, sees, goes }) => {
    await goes({ from: FAR_FIX, leftAt: FIX, replans: 1 });
    await does(({ swap }) => swap());
    await goes({ from: off(FAR_FIX, 50), leftAt: FAR_FIX, replans: 2 });
    assert.deepEqual(sees(), ['Asked for', true, false]);
  });
  // Planned again on the way, then put right near home with the list on show: a plan of its own.
  await planning(async ({ ends, does, sees, goes }) => {
    await does(({ swap }) => swap());
    await goes({ ...nearHome, from: FAR_FIX });
    assert.deepEqual(sees(), ['Where you started', false, false]);
    const { count } = ends.now();
    await goes({ from: off(FIX, 150), isSure: false });
    assert.equal(sees()[2], false, 'by a vague fix, nobody is nearly there');
    await goes({ from: off(FIX, 150), isSure: true });
    assert.deepEqual(
      [...sees(), ends.now().count > count],
      ['Where you started', false, true, true],
    );
    // Pressed again: they have left all the same.
    await goes({ from: off(FIX, 100), leftAt: off(FIX, 150), replans: 2 });
    assert.deepEqual(sees(), ['Where you started', false, true]);
  });
  // To the place itself, too; but one opened from beside it has its ways, as they have not set out.
  await planning(async ({ does, sees, goes }) => {
    await goes({ from: off(POINT, 150), leftAt: FIX, replans: 1 });
    assert.deepEqual(sees(), ['Asked for', false, true]);
    await does(({ planTo }) => planTo({ name: 'Another', at: off(POINT, 100) }));
    assert.deepEqual(sees(), ['Another', false, false], 'a plan of its own');
  });
  await planning(async ({ sees, goes }) => {
    await goes({ from: off(POINT, 150), leftAt: off(POINT, 180), replans: 1 });
    assert.deepEqual(sees(), ['Asked for', false, false]);
  });
  // From a start they picked: they are away from it, as far as Para can tell.
  await planning(async ({ does, sees, goes }) => {
    await goes({ from: null, isSure: false });
    await does(({ planFrom }) => planFrom({ name: 'Picked', at: FIX }));
    await goes({ from: null, replans: 1 });
    await goes({ from: off(POINT, 150), isSure: true });
    assert.deepEqual(sees(), ['Asked for', false, true]);
  });
});

test('the page remembers that they left where Go here had them, back by now or not', () => {
  const at = (m, accuracyM = 10) => ({ at: [FIX[0], FIX[1] + m / 111_195], accuracyM });
  const went = createWentAway();
  went.mark(at(0));
  went.told(at(150));
  went.told(at(900, 900));
  assert.equal(went.hasLeft(), false, 'not by 150 m, nor by a vague fix');
  went.told(at(250));
  went.told(at(20));
  assert.equal(went.hasLeft(), true, 'back, and it is remembered');
  went.mark(at(900, 900));
  went.told(at(0));
  assert.equal(went.hasLeft(), false, 'from a vague place, the first sure one counts');
  went.told(at(250));
  assert.equal(went.hasLeft(), true);
  // A phone lying still indoors: each fix as far out as it says it may be.
  went.mark(at(0, 150));
  went.told(at(230, 150));
  went.told(at(-490, 150));
  assert.equal(went.hasLeft(), false);
  went.told(at(510, 150));
  assert.equal(went.hasLeft(), true);
});

/** Go here's start with the page's own ears for where the commuter is, each fix told by hand. */
async function locating() {
  const start = await rendered(() => {
    const { where, goHere, handleWhere } = useCommuterWhere();
    const held = useGoHereStart({ ...goHere, note: null, turnOn: noop, look: noop }, true, noop);
    return {
      ...held,
      handleWhere,
      press: () => held.begin(where.current),
      again: () => held.replan(where.current),
    };
  }, {});
  const does = (step) => act(async () => step(start.now()));
  return {
    ...start,
    does,
    told: (at, accuracyM, quiet = '') =>
      does(({ handleWhere }) => handleWhere(at && { at, accuracyM, isAfterQuiet: quiet !== '' })),
  };
}
const NEAR_FIX = [121.061, 14.652];

test('the walks found along the streets are held for the trip they were found for', async () => {
  const [way, other] = [{ title: 'one' }, { title: 'other' }];
  const [board, stop] = [{ metres: 240 }, { metres: 160 }];
  const held = await rendered(({ open }) => useStreetWalksOf(open), { open: way });
  const finds = (...found) => act(async () => held.now().onStreetWalk(...found));
  const { onStreetWalk, streetWalks: none } = held.now();
  assert.deepEqual(none, {});
  await finds(way, 'to-board', board);
  await finds(way, 'from-stop', stop);
  assert.deepEqual(held.now().streetWalks, { 'to-board': board, 'from-stop': stop });
  assert.equal(held.now().onStreetWalk, onStreetWalk, 'the same function each render');
  await held.render({ open: other });
  assert.equal(held.now().streetWalks, none, 'the other trip has none of them');
  await finds(other, 'from-stop', board);
  assert.deepEqual(held.now().streetWalks, { 'from-stop': board });
  await held.render({ open: null });
  assert.equal(held.now().streetWalks, none);
  await held.unmount();
});

test('a start from a vague fix is planned from again once, where it sharpens', async () => {
  const start = await locating();
  // "Turn on location" is asked, and the first fix is a phone's guess before its GPS.
  await start.told(FIX, 800);
  assert.deepEqual([start.now().step, start.now().from], ['known', FIX], 'a vague start is one');
  await start.told([121.07, 14.66], 700);
  assert.deepEqual(start.now().from, FIX, 'no sharper');
  await start.told(NEAR_FIX, 200);
  assert.deepEqual(start.now().from, NEAR_FIX);
  await start.told([121.08, 14.67], 900);
  await start.told([121.09, 14.68], 10);
  assert.deepEqual(start.now().from, NEAR_FIX, 'once');
  // Pressed again from a vague fix: only what sharpens after it counts, not what did before.
  await start.told([121.1, 14.69], 900);
  await start.does(({ press }) => press());
  assert.deepEqual(start.now().from, [121.1, 14.69]);
  await start.told(FIX, 10);
  assert.deepEqual(start.now().from, FIX);
  await start.unmount();
});

test('a way opened, or a sharp start, stays where it was planned from', async () => {
  const opened = await locating();
  await opened.told(FIX, 800);
  await opened.does(({ settle }) => settle());
  await opened.told(NEAR_FIX, 10);
  assert.deepEqual(opened.now().from, FIX);
  // Until it is planned again from there: a vague place then is sharpened as any other is.
  await opened.told([121.1, 14.69], 900);
  await opened.does(({ again }) => again());
  assert.deepEqual(opened.now().from, [121.1, 14.69]);
  await opened.told(FIX, 10);
  assert.deepEqual(opened.now().from, FIX);
  await opened.unmount();

  const sharp = await locating();
  await sharp.told(FIX, 10);
  await sharp.told([121.07, 14.66], 800);
  await sharp.told(NEAR_FIX, 10);
  assert.deepEqual(sharp.now().from, FIX);
  await sharp.unmount();
});

const [FAR_FIX, FARTHER_FIX] = [
  [121.03, 14.6],
  [121, 14.55],
];

test('a start from before the phone was locked is planned from again once, where the commuter is now', async () => {
  const start = await locating();
  await start.told(FIX, 10);
  // Ridden on with the phone awake: "Go here" from there, and neither ways nor list move again.
  await start.does(({ press }) => press());
  await start.told(FAR_FIX, 10);
  assert.deepEqual(start.now().from, FIX, "a ride's own moves are none");
  // Locked for a while, then pressed before the phone has a new fix: vague at first, then sharp.
  await start.does(({ again }) => again());
  assert.deepEqual(start.now().from, FAR_FIX);
  await start.told([121.01, 14.56], 900, 'after a quiet while');
  assert.deepEqual(start.now().from, FAR_FIX, 'the vague one is not the once');
  await start.told(FARTHER_FIX, 10);
  assert.deepEqual(start.now().from, FARTHER_FIX);
  await start.told(FIX, 10, 'after a quiet while');
  assert.deepEqual(start.now().from, FARTHER_FIX, 'once');
  // Quiet, but hardly moved: the ways stand.
  await start.does(({ press }) => press());
  await start.told([FIX[0], FIX[1] + 150 / 111_195], 10, 'after a quiet while');
  assert.deepEqual(start.now().from, FIX);
  await start.unmount();
});

test('a phone that only gives vague fixes is put right by one, and an open trip by none', async () => {
  const vague = await locating();
  await vague.told(FIX, 800);
  await vague.does(({ again }) => again());
  assert.equal(vague.now().isSure, false);
  await vague.told(FAR_FIX, 800, 'after a quiet while');
  assert.deepEqual(vague.now().from, FAR_FIX);
  await vague.unmount();

  const opened = await locating();
  await opened.told(FIX, 10);
  await opened.does(({ again }) => again());
  await opened.does(({ settle }) => settle());
  await opened.told(FAR_FIX, 10, 'after a quiet while');
  assert.deepEqual(opened.now().from, FIX);
  await opened.unmount();
});

test('the page hears that the phone was quiet by its fixes’ own times', async () => {
  const fixAtTime = (at, time) => ({ at, accuracy: 10, speed: 0, time });
  const page = await rendered(
    ({ fix }) => {
      const told = useCommuterWhere();
      useTellPage(fix, false, { onWhere: told.handleWhere });
      return told.fix?.correction ?? null;
    },
    { fix: fixAtTime(FIX, 1000) },
  );
  await page.render({ fix: fixAtTime(FAR_FIX, 2000) });
  assert.equal(page.now(), null, 'a second later');
  await page.render({ fix: fixAtTime(FAR_FIX, 3000) });
  // Unlocked ten minutes on, the phone first hands back the fix it kept.
  await page.render({ fix: fixAtTime(FAR_FIX, 3000) });
  assert.equal(page.now(), null);
  await page.render({ fix: fixAtTime(FARTHER_FIX, 603_000) });
  assert.deepEqual(page.now(), { at: FARTHER_FIX, accuracyM: 10, isOutOfDate: true });
  // Quiet again, and location off before a sharp fix came. On again far away, a first fix corrects
  // nothing.
  await page.render({ fix: { ...fixAtTime(FAR_FIX, 800_000), accuracy: 900 } });
  await page.render({ fix: null });
  await page.render({ fix: fixAtTime(FIX, 900_000) });
  assert.equal(page.now(), null);
  await page.unmount();
});

/** The page's ears over the locator's own fixes: each a point, a time and how sure it is. */
async function hearing(first) {
  const marks = [];
  const page = await rendered(({ fix }) => {
    const told = useCommuterWhere();
    const onWhere = (where) => {
      marks.push(where?.isAfterQuiet);
      told.handleWhere(where);
    };
    useTellPage(fix, false, { onWhere });
    return told.fix?.correction ?? null;
  }, first);
  return { ...page, marks };
}
const heardFix = (northM, time, accuracy = 10) => {
  const at = [FIX[0], FIX[1] + northM / 111_195];
  return { fix: { at, accuracy, speed: 0, time } };
};

test('a ride with the phone awake corrects nothing, however long', async () => {
  const page = await hearing(heardFix(0, 0));
  for (let second = 1; second <= 60; second++) {
    await page.render(heardFix(second * 5, second * 1000));
    assert.equal(page.now(), null);
  }
  assert.deepEqual(page.marks, [false, false, false, false, false, false], 'told each 55 m');
  await page.unmount();
});

test('a phone quiet for a while still was, when its first fix after it is where the last one stood', async () => {
  // The one it kept, or a vague one, neither told; then where they are by now.
  for (const accuracy of [10, 900]) {
    const page = await hearing(heardFix(0, 0));
    await page.render(heardFix(20, 600_000, accuracy));
    assert.equal(page.marks.length, 1);
    await page.render(heardFix(3000, 601_000));
    assert.deepEqual(page.now(), {
      at: heardFix(3000).fix.at,
      accuracyM: 10,
      isOutOfDate: true,
    });
    // Told of once: the ride on from there is only a ride.
    await page.render(heardFix(3300, 602_000));
    assert.deepEqual(page.marks, [false, true, false]);
    await page.unmount();
  }
  // Location off in between: what came before it is let go.
  const page = await hearing(heardFix(0, 0));
  await page.render(heardFix(20, 600_000));
  await page.render({ fix: null });
  await page.render(heardFix(3000, 601_000));
  assert.deepEqual(page.marks, [false, undefined, false]);
  await page.unmount();
});

/** Go here as the page wires it (useSearchGoHere), its cards and camera only noted in `log`. */
async function goHerePage() {
  const log = [];
  // As much of a map 800 high as its sheets' raised height is read from (raisedSnapOn).
  const styles = { getPropertyValue: () => '', fontSize: '16px' };
  const stands = {
    getComputedStyle: () => styles,
    ResizeObserver: class {
      observe() {}
      disconnect() {}
    },
  };
  const before = Object.fromEntries(Object.keys(stands).map((name) => [name, globalThis[name]]));
  Object.assign(globalThis, stands);
  doc.createElement = () => ({ style: {}, remove: noop });
  const host = { clientHeight: 800, clientWidth: 393, appendChild: noop };
  const page = await rendered(() => {
    const searchPick = useSearchPick();
    const { goHere: commuter, handleWhere } = useCommuterWhere();
    const camera = {
      root: { current: host },
      tripDock: { current: null },
      overviewButton: { go: noop },
      openTrip: ({ id }) => log.push(`trip ${id}`),
      ride: { resume: noop },
    };
    const cards = { snap: 0.45, setIdleSnap: (snap) => log.push(`height ${snap.toFixed(2)}`) };
    const leaveTrip = () => {
      log.push('trip left');
      searchPick.setWay(null);
    };
    const goHere = useSearchGoHere({
      saved: { directions: [{ id: 'd' }] },
      hotspots: { hotspots: [], links: [{ hotspotId: 'h', directionId: 'd', sequence: 0 }] },
      routeCards: { cards, camera, searchPick, leaveTrip },
      where: { ...commuter, note: null, turnOn: noop, look: noop },
      notices: { isUnderUpdate: false, isUnderOfflinePill: false },
    });
    return { goHere, handleWhere, way: searchPick.way };
  }, {});
  const does = (step) => act(async () => step(page.now()));
  return {
    ...page,
    does,
    log,
    told: (at, accuracyM, isAfterQuiet = false) =>
      does(({ handleWhere }) => handleWhere(at && { at, accuracyM, isAfterQuiet })),
    opensWay: () =>
      does(({ goHere }) => goHere.page.onOpenWay({ option: { direction: { id: 'd' } } })),
    start: () => page.now().goHere.start,
    unmount: async () => {
      await page.unmount();
      Object.assign(globalThis, before);
      delete doc.createElement;
    },
  };
}

test('the list behind a trip stays planned from where it was as the GPS sharpens', async () => {
  const page = await goHerePage();
  await page.told(FIX, 800);
  await page.does(({ goHere }) => goHere.onOpen());
  assert.deepEqual(page.start().from, FIX);
  await page.opensWay();
  assert.equal(page.log.at(-1), 'trip d');
  await page.told(NEAR_FIX, 10);
  assert.deepEqual(page.start().from, FIX);
  await page.unmount();
});

test('the page tells a re-plan that they left, though the trip was open all the way there and back', async () => {
  const page = await goHerePage();
  await page.told(FIX, 10);
  await page.does(({ goHere }) => goHere.onOpen());
  await page.opensWay();
  await page.does(({ goHere }) => goHere.trip.onReplan());
  assert.deepEqual([page.start().hasLeft, page.start().isSure], [false, true]);
  await page.opensWay();
  await page.told(FAR_FIX, 10);
  await page.told([FIX[0], FIX[1] + 100 / 111_195], 10);
  await page.does(({ goHere }) => goHere.trip.onReplan());
  assert.equal(page.start().hasLeft, true);
  await page.does(({ goHere }) => goHere.trip.onReplan());
  assert.equal(page.start().hasLeft, false, 'from here on, since here');
  await page.unmount();
});

test('"Re-plan from here" leaves the trip for the list, raised, from where the commuter is by now', async () => {
  const page = await goHerePage();
  await page.told(FIX, 10);
  await page.does(({ goHere }) => goHere.onOpen());
  await page.opensWay();
  await page.told(FAR_FIX, 10);
  page.log.length = 0;
  await page.does(({ goHere }) => goHere.trip.onReplan());
  assert.deepEqual([page.start().from, page.start().replans], [FAR_FIX, 1]);
  assert.equal(page.now().way, null);
  // 56 under the top of its 800, as the search is raised.
  assert.deepEqual(page.log.toSorted(), ['height 0.93', 'trip left']);
  // Its fix was an old one: put right once, the list in sight.
  await page.told(FARTHER_FIX, 10, true);
  assert.deepEqual(page.start().from, FARTHER_FIX);
  await page.told(null);
  await page.does(({ goHere }) => goHere.trip.onReplan());
  assert.deepEqual([page.start().step, page.start().from], ['ask', null]);
  await page.unmount();
});

test('a way of Go here’s opens at its whole height, any other trip at the middle', async () => {
  const heightOf = async (tripOpensAt) => {
    const nothingUp = { trip: false, place: false, choosing: false, lineTaps: 0, tripOpensAt };
    const height = await rendered(useSharedHeight, nothingUp);
    await height.render({ ...nothingUp, trip: true });
    const { snap } = height.now();
    await height.unmount();
    return snap;
  };
  assert.equal(await heightOf('full'), 'full');
  assert.equal(await heightOf(undefined), 0.45);
});

// ------------------------------------------------------------ What a plan in Go here finds
test('swapped, the ways and the nearest places are those from the place to the commuter', async () => {
  const north = (metres) => [121, 14.6 + metres / 111_195];
  // One route, north only: past Aplaya, Bayan 3 km on and Kanto 6 km on.
  const stops = [
    ['Aplaya', 0],
    ['Bayan', 3000],
    ['Kanto', 6000],
  ].map(([name, metres]) => ({
    ...HOTSPOTS[0],
    id: name,
    name,
    point: { type: 'Point', coordinates: north(metres) },
  }));
  const index = {
    hotspots: stops,
    directions: [
      {
        id: 'd',
        name: 'Aplaya → Kanto',
        route: { mode: 'jeepney', via: null, isLoop: false },
        shape: { type: 'LineString', coordinates: stops.map(({ point }) => point.coordinates) },
      },
    ],
    links: stops.map(({ id }, sequence) => ({ hotspotId: id, directionId: 'd', sequence })),
  };
  const you = {
    name: 'Your location',
    inWords: 'your location',
    at: north(6000),
    isYou: true,
  };
  const planned = async (thereM, isSwapped, here = you, inWords = undefined) => {
    const there = { name: 'Asked for', inWords, at: north(thereM) };
    const found = await rendered(() => useGoHere({ here, there, isSwapped, count: 0 }, index), {});
    const { shown, nearest, ends } = found.now();
    await found.unmount();
    return { ways: shown.length, nearest: nearest.map(({ name }) => name), ends };
  };
  const there = { start: north(6000), end: north(0), endName: 'Asked for' };
  assert.deepEqual(await planned(0, false), { ways: 0, nearest: [], ends: there });
  const back = { start: north(0), end: north(6000), endName: 'your location' };
  assert.deepEqual(await planned(0, true), { ways: 1, nearest: [], ends: back });
  // A start they picked has a name, said as it is; where they were is said within the sentence.
  const picked = { name: 'Kanto', at: you.at, isYou: false };
  const toPicked = { ...back, endName: 'Kanto' };
  const toStarted = await planned(0, false, you, 'where you started');
  assert.equal(toStarted.ends.endName, 'where you started');
  assert.deepEqual((await planned(0, true, picked)).ends, toPicked);
  assert.deepEqual((await planned(-2000, false)).nearest, []);
  assert.deepEqual((await planned(-2000, true)).nearest, ['Aplaya', 'Bayan']);
});

const ROUTES = [
  {
    id: 'd1',
    routeId: 'r1',
    name: 'Cubao → Divisoria',
    shape: { type: 'LineString', coordinates: [POINT, [120.97, 14.6]] },
    reversed: false,
    route: { id: 'r1', name: 'Cubao – Divisoria', mode: 'jeepney', signboard: null, via: null },
  },
];
const rowOfBox = (hotspot) => {
  const place = { key: hotspot.id, label: hotspot.name, hotspots: [hotspot], terms: [] };
  const match = { place, matchedTerm: hotspot.name, quality: 'whole', distanceM: null };
  return { type: 'place', match, vehicles: [], note: null };
};
const FAIRVIEW = { ...HOTSPOTS[0], id: 'h2', name: 'SM Fairview' };
/** The same place across the road: a second box of it. */
const FAIRVIEW_ACROSS = {
  ...FAIRVIEW,
  id: 'h3',
  point: { type: 'Point', coordinates: [121.0502, 14.62] },
};
const GOAL = rowOfBox(FAIRVIEW);

const LOCATION_OFF = { at: null, isFinding: false };
/** The start's search, with Recents of a route, the place planned to and Cubao Farmers. */
async function pickingStart(goal = GOAL, malls = [MALL], located = LOCATION_OFF) {
  const route = { routeId: 'r1', name: 'Cubao – Divisoria', vehicle: 'jeepney', directionCount: 1 };
  const recents = [
    { type: 'route', match: { ...route, quality: 'whole', matchedTerm: '' } },
    GOAL,
    rowOfBox(HOTSPOTS[0]),
  ].map(recentPickOf);
  const kept = new Map([[RECENT_PICKS_KEY, JSON.stringify(recents)]]);
  const real = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key) => kept.get(key) ?? null,
      setItem: (key, text) => kept.set(key, text),
      removeItem: (key) => kept.delete(key),
    },
  });
  const landmarks = {
    state: {
      status: 'ready',
      landmarks: { attribution: '', landmarks: searchableLandmarks(malls) },
    },
    ask: noop,
    retry: noop,
  };
  const sources = {
    hotspots: [...HOTSPOTS, FAIRVIEW, FAIRVIEW_ACROSS],
    directions: ROUTES,
    links: [{ hotspotId: 'h1', directionId: 'd1', sequence: 1 }],
    areas: source(),
    spots: source(),
    landmarks,
  };
  const picked = [];
  const asked = [];
  const location = {
    ...located,
    onTurnOn: () => asked.push('located'),
    onForgo: () => asked.push('forgone'),
  };
  const there = planEndOf(goal);
  const before = kept.get(RECENT_PICKS_KEY);
  const search = await rendered(
    () => useStartSearch(sources, there, location, (row) => picked.push(row)),
    {},
  );
  const does = (step) => act(async () => step(search.now()));
  return {
    ...search,
    picked,
    asked,
    does,
    presses: (key) => does(({ keyDown }) => keyDown({ key, preventDefault: noop })),
    isKeptAsBefore: () => kept.get(RECENT_PICKS_KEY) === before,
    unmount: async () => {
      await search.unmount();
      if (real) Object.defineProperty(globalThis, 'localStorage', real);
      else delete globalThis.localStorage;
    },
  };
}

test('before typing, a start is picked from Recents, less the routes and the place planned to', async () => {
  const start = await pickingStart();
  assert.deepEqual(
    start.now().recents.map(({ recent }) => recent.name),
    ['Cubao Farmers'],
  );
  await start.presses('Enter');
  assert.equal(start.picked.length, 0, 'no row is on yet');
  await start.presses('ArrowDown');
  assert.deepEqual([start.now().activeStart, start.now().firstRecent], [0, 1]);
  await start.presses('Enter');
  assert.deepEqual([start.picked.length, start.asked], [0, ['located']], 'their location is first');
  await start.presses('ArrowDown');
  await start.presses('Enter');
  assert.deepEqual(start.asked, ['located', 'forgone'], 'and forgone for another start');
  assert.deepEqual(
    start.picked.map(({ type, match }) => [type, match.place.label]),
    [['place', 'Cubao Farmers']],
  );
  assert.ok(start.isKeptAsBefore());
  await start.unmount();
});

test('their location is no start to a place they are at; typing forgoes its answer', async () => {
  const north = (metres) => [POINT[0], POINT[1] + metres / 111_195];
  const at = (metres) => pickingStart(GOAL, [MALL], { at: north(metres), isFinding: false });
  const there = await at(190);
  assert.equal(there.now().location, null);
  await there.presses('ArrowDown');
  await there.presses('Enter');
  assert.deepEqual([there.asked, there.picked.length], [['forgone'], 1], 'Recents come first');
  await there.unmount();

  const near = await at(210);
  assert.ok(near.now().location);
  await near.does(({ change }) => change('c'));
  assert.deepEqual(near.asked, ['forgone']);
  await near.unmount();
});

test('a start typed for finds places and landmarks, never a route, and is not remembered', async () => {
  const start = await pickingStart();
  await start.does(({ change }) => change('cubao'));
  assert.deepEqual(kindsOf(start.now()), ['transit', 'places']);
  await start.presses('ArrowDown');
  await start.presses('Enter');
  assert.deepEqual(
    start.picked.map(({ type }) => type),
    ['place'],
  );
  assert.ok(start.isKeptAsBefore());
  await start.unmount();
});

test('a start typed for is never the place planned to, by any of its boxes, nor a landmark it is', async () => {
  const labels = ({ results }) =>
    results.groups.flatMap(({ results: rows }) => rows.map((row) => planEndOf(row).name));
  // Planned to by one box, as from the nearest places, and found in search by the other.
  const start = await pickingStart(rowOfBox(FAIRVIEW_ACROSS));
  await start.does(({ change }) => change('fairview'));
  assert.deepEqual(labels(start.now()), []);
  await start.unmount();

  // Two landmarks, neither with a box: one is planned to, and the other is still a start.
  const arcade = { ...MALL, id: 'w2', name: 'Cubao Arcade', point: [121.055, 14.62] };
  const goal = { type: 'landmark', match: { landmark: MALL } };
  const mall = await pickingStart(goal, [MALL, arcade]);
  await mall.does(({ change }) => change('cubao'));
  assert.deepEqual(labels(mall.now()), ['Cubao Farmers', 'Cubao Arcade']);
  await mall.unmount();
});

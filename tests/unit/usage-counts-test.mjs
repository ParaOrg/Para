// The public map's usage counts (src/app/public-map/usage-counts/): what a visit counts, each way of
// being off, and the notes it sends, every one held to the Worker's own schema.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/usage-counts-test.mjs
import assert from 'node:assert/strict';
import { afterEach, mock, test } from 'node:test';

import { createSearchTally } from '../../src/app/public-map/usage-counts/search-tally.ts';
import { createTripTally } from '../../src/app/public-map/usage-counts/trip-tally.ts';
import { usageNoteSchema } from '../../src/shared/lib/usage-note-schema.ts';

import { settled, standInPage } from './error-page-stand-in.mjs';

const KEY = 'para.usage-counts';
const FOLDER = '../../src/app/public-map/usage-counts';
globalThis.__PARA_BUILD__ = '0123456789';

let visits = 0;

/** What a phone keeps, and every write to it. */
function standInStorage(kept = {}) {
  const writes = [];
  const store = {
    getItem: (key) => kept[key] ?? null,
    setItem: (key, value) => {
      writes.push([key, value]);
      kept[key] = value;
    },
    removeItem: (key) => delete kept[key],
  };
  Object.defineProperty(globalThis, 'localStorage', { value: store, configurable: true });
  return { kept, writes };
}

/** One loading of the page: its modules are its own, its sender fetched once it is idle. */
async function visit({
  host,
  address = '/',
  kept,
  isRefused = false,
  hasSender = true,
  isHiddenFirst,
} = {}) {
  const page = standInPage({ ...(host && { host }), address });
  page.document.readyState = 'complete';
  if (isHiddenFirst) page.document.visibilityState = 'hidden';
  const storage = standInStorage(kept);
  if (isRefused) globalThis.navigator.globalPrivacyControl = true;
  visits += 1;
  const counts = await import(`${FOLDER}/usage-counts.ts?visit=${visits}.ts`);
  const sender = await import(`${FOLDER}/usage-count-sender.ts?visit=${visits}.ts`);
  const asked = { times: 0 };
  counts.startUsageCounts(() => {
    asked.times += 1;
    return hasSender ? Promise.resolve(sender) : Promise.reject(new Error('gone'));
  });
  const arrive = async () => {
    page.fire('load', {});
    page.beIdle();
    await settled();
  };
  const show = (state) => {
    page.document.visibilityState = state;
    page.fire('visibilitychange', {});
  };
  return {
    ...counts,
    page,
    asked,
    arrive,
    writes: storage.writes,
    kept: storage.kept,
    hide: () => show('hidden'),
    comeBack: () => show('visible'),
    close: () => page.fire('pagehide', {}),
    notes: () =>
      page.sent.map(({ by, to, body }) => {
        assert.deepEqual([by, to], ['beacon', '/api/counts']);
        const note = JSON.parse(body);
        assert.deepEqual(usageNoteSchema.parse(note), note, 'a note the Worker keeps whole');
        return note;
      }),
  };
}

/** The visit's clock since the page began, in seconds. */
const clockAt = (seconds) => mock.method(performance, 'now', () => seconds * 1000);

afterEach(() => {
  mock.restoreAll();
  mock.timers.reset();
});

test('a visit sends one note as it is left, of these fields and no others', async () => {
  mock.timers.enable({ apis: ['Date'], now: Date.parse('2027-02-03T04:00:00Z') });
  const at = await visit();
  clockAt(3.5);
  at.countMapDrawn();
  at.countTrip(); // Before the sender is here: kept as a number.
  await at.arrive();
  at.countTripShort();
  at.countSearch(true);
  at.countSearch(false);
  at.countNearEmpty();
  assert.equal(at.page.sent.length, 0, 'nothing while the page is looked at');
  at.hide();
  at.close();
  assert.deepEqual(at.notes(), [
    {
      schema: 1,
      source: 'website',
      day: '2027-02-03',
      version: '0123456789',
      opens: 1,
      trips: 1,
      tripsShort: 1,
      searches: 2,
      searchesNone: 1,
      nearEmpty: 1,
      mapLoad: '4',
    },
  ]);
  assert.deepEqual(at.writes, [], 'nothing is stored');
});

test('a later note holds only what is new, and says no second open', async () => {
  const at = await visit();
  await at.arrive();
  clockAt(1);
  at.countMapDrawn();
  at.countTrip();
  at.hide();
  at.comeBack();
  at.hide(); // Nothing new: no note.
  at.comeBack();
  at.countTrip();
  at.hide();
  const [first, second, ...more] = at.notes();
  assert.deepEqual([first.opens, first.trips, first.mapLoad], [1, 1, '2']);
  assert.deepEqual([second.opens, second.trips, second.mapLoad], [0, 1, undefined]);
  assert.deepEqual(more, []);
});

test('ten notes a visit, and twenty of anything, a search and its share stopping together', async () => {
  const many = await visit();
  await many.arrive();
  for (let i = 0; i < 25; i += 1) many.countSearch(i >= 15);
  for (let i = 0; i < 25; i += 1) many.countTrip();
  many.hide();
  const [note] = many.notes();
  assert.deepEqual([note.searches, note.searchesNone, note.trips], [20, 15, 20]);

  const long = await visit();
  await long.arrive();
  for (let i = 0; i < 12; i += 1) {
    long.countTrip();
    long.hide();
    long.comeBack();
  }
  assert.equal(long.notes().length, 10);
});

test('a page open past midnight in Manila sends the day it is sent', async () => {
  mock.timers.enable({ apis: ['Date'], now: Date.parse('2027-02-03T15:59:00Z') });
  const at = await visit();
  await at.arrive();
  at.countTrip();
  at.hide();
  at.comeBack();
  mock.timers.setTime(Date.parse('2027-02-03T16:01:00Z'));
  at.countTrip();
  at.hide();
  assert.deepEqual(
    at.notes().map(({ day }) => day),
    ['2027-02-03', '2027-02-04'],
  );
});

test('nothing is counted, fetched or sent where counting is off', async () => {
  const ways = {
    'a local server': { host: 'localhost' },
    'the old address': { host: 'www.para-commute.org' },
    'production, until its policy is published': { host: 'para.ph' },
    "the studio's Public map panel": { address: '/?studio-public=1' },
    'Global Privacy Control': { isRefused: true },
    'turned off': { kept: { [KEY]: 'off' } },
  };
  for (const [way, options] of Object.entries(ways)) {
    const at = await visit(options);
    await at.arrive();
    at.countTrip();
    at.hide();
    at.close();
    assert.equal(at.asked.times, 0, way);
    assert.deepEqual(at.page.sent, [], way);
    assert.deepEqual(at.writes, [], way);
  }
});

test('turned off, what waits is dropped and "off" alone is stored; on again starts from nothing', async () => {
  const at = await visit();
  await at.arrive();
  at.countTrip();
  at.chooseUsageCounts('off');
  at.countTrip();
  at.hide();
  at.comeBack();
  assert.deepEqual(at.page.sent, []);
  assert.deepEqual(at.writes, [[KEY, 'off']]);
  at.chooseUsageCounts('on');
  assert.deepEqual(at.kept, {}, 'nothing stays on the phone');
  at.countTrip();
  at.hide();
  const [note] = at.notes();
  assert.deepEqual([note.opens, note.trips], [1, 1]);
});

test('"off" said in another tab stops this one, and a visit that began off can be turned on', async () => {
  const at = await visit();
  await at.arrive();
  at.countTrip();
  at.kept[KEY] = 'off';
  at.hide();
  assert.deepEqual(at.page.sent, []);
  at.comeBack();
  delete at.kept[KEY];
  at.hide();
  assert.equal(at.notes()[0].trips, 0, 'what waited went with the "off"');

  const began = await visit({ kept: { [KEY]: 'off' } });
  await began.arrive();
  began.chooseUsageCounts('on');
  await settled();
  began.countTrip();
  began.hide();
  assert.equal(began.notes().length, 1);
});

test('a phone whose storage is blocked still turns off, for the visit', async () => {
  const at = await visit();
  await at.arrive();
  const blocked = () => {
    throw new Error('blocked');
  };
  const value = { getItem: blocked, setItem: blocked, removeItem: blocked };
  Object.defineProperty(globalThis, 'localStorage', { value, configurable: true });
  at.countTrip();
  at.chooseUsageCounts('off');
  at.hide();
  assert.deepEqual(at.page.sent, []);
  at.chooseUsageCounts('on'); // Kept by the module, which every visit here shares.
});

test('a sender that is lost is kept from the error reports, and no other chunk is', async () => {
  const at = await visit();
  const stopped = [];
  for (const message of [
    'Failed: /assets/usage-count-sender-x.js',
    'Failed: /assets/page-toasts-x.js',
  ])
    at.page.fire('vite:preloadError', {
      payload: new Error(message),
      stopImmediatePropagation: () => stopped.push(message),
    });
  assert.deepEqual(stopped, ['Failed: /assets/usage-count-sender-x.js']);
});

test('a sender that never comes, or one that throws, is silent; one that comes late sends at once', async () => {
  const lost = await visit({ hasSender: false });
  await lost.arrive();
  lost.countTrip();
  lost.hide();
  assert.deepEqual(lost.page.sent, []);

  const noBeacon = await visit();
  await noBeacon.arrive();
  delete globalThis.navigator.sendBeacon;
  noBeacon.hide();

  const late = await visit();
  late.countTrip();
  late.hide();
  assert.deepEqual(late.page.sent, []);
  await late.arrive();
  assert.equal(late.notes()[0].trips, 1);
});

test('how long the map took: six sizes, nothing if left before 4 seconds or opened out of sight', async () => {
  const drawnAt = { 2: '2', 2.1: '4', 8: '8', 8.1: '15', 30: '30', 30.1: 'none' };
  for (const [seconds, size] of Object.entries(drawnAt)) {
    const at = await visit();
    await at.arrive();
    clockAt(Number(seconds));
    at.countMapDrawn();
    at.hide();
    assert.equal(at.notes()[0].mapLoad, size, `${seconds} s`);
  }
  for (const [seconds, size] of [
    [3.9, undefined],
    [4, 'none'],
  ]) {
    const at = await visit();
    await at.arrive();
    clockAt(seconds);
    at.hide();
    at.comeBack();
    at.countMapDrawn();
    at.hide();
    assert.deepEqual(
      at.notes().map(({ mapLoad }) => mapLoad),
      [size],
      `left at ${seconds} s`,
    );
  }
  const unseen = await visit({ isHiddenFirst: true });
  unseen.comeBack();
  await unseen.arrive();
  unseen.countMapDrawn();
  unseen.hide();
  assert.equal(unseen.notes()[0].mapLoad, undefined);
});

/** A trip's tally on a page that can be hidden, and what it said. */
function tripTally() {
  mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1 });
  const listeners = new Set();
  const document = {
    visibilityState: 'visible',
    addEventListener: (_type, run) => listeners.add(run),
    removeEventListener: (_type, run) => listeners.delete(run),
  };
  Object.defineProperty(globalThis, 'document', { value: document, configurable: true });
  const said = [];
  const tally = createTripTally({
    onLookedUp: () => said.push('looked up'),
    onShort: () => said.push('short'),
  });
  const show = (state) => {
    document.visibilityState = state;
    [...listeners].forEach((run) => run());
  };
  return { ...tally, said, show, wait: (ms) => mock.timers.tick(ms) };
}

test('a trip is looked up after 2 seconds, and short before', () => {
  const trip = tripTally();
  trip.drawn();
  trip.open();
  trip.wait(1900);
  trip.close();
  assert.deepEqual(trip.said, ['short']);
  trip.drawn();
  trip.open();
  trip.wait(2100);
  trip.close();
  assert.deepEqual(trip.said, ['short', 'looked up']);
});

test('the 2 seconds start once the trip is drawn, and one never drawn is short', () => {
  const trip = tripTally();
  trip.open();
  trip.wait(5000);
  assert.deepEqual(trip.said, []);
  trip.drawn();
  trip.wait(1900);
  assert.deepEqual(trip.said, []);
  trip.wait(100);
  trip.close();
  trip.open();
  trip.wait(5000);
  trip.close();
  assert.deepEqual(trip.said, ['looked up', 'short']);
});

test('the 2 seconds stop while the page is out of sight', () => {
  const trip = tripTally();
  trip.drawn();
  trip.open();
  trip.wait(1500);
  trip.show('hidden');
  trip.wait(60_000);
  trip.show('visible');
  trip.wait(400);
  assert.deepEqual(trip.said, []);
  trip.wait(100);
  assert.deepEqual(trip.said, ['looked up']);
});

test('another route opened from the card is a trip of its own, its card drawn already', () => {
  const trip = tripTally();
  trip.open();
  trip.drawn();
  trip.wait(2000);
  trip.open();
  trip.wait(1000);
  trip.open();
  trip.wait(2000);
  trip.close();
  assert.deepEqual(trip.said, ['looked up', 'short', 'looked up']);
});

test('a page the browser brings back goes on: its trip was ended, its card is still drawn', () => {
  const trip = tripTally();
  trip.open();
  trip.drawn();
  trip.leave();
  trip.wait(5000);
  trip.open();
  trip.wait(2000);
  assert.deepEqual(trip.said, ['short', 'looked up']);
});

/** A search field's tally: `type` what it holds, resting `ms` there. */
function searchTally() {
  mock.timers.enable({ apis: ['setTimeout'] });
  const found = [];
  const tally = createSearchTally((hasFound) => found.push(hasFound));
  const type = (words, { hasNoMatch = false, isFiltered = false, ms = 1000 } = {}) => {
    tally.hear({ words, hasNoMatch, isFiltered });
    mock.timers.tick(ms);
  };
  return { ...tally, type, found };
}

test('a search is 2 letters or more that rested for a second, one for each opening', () => {
  const field = searchTally();
  field.type('c');
  field.end();
  field.type('cu', { ms: 900 });
  field.end();
  assert.deepEqual(field.found, []);
  field.type('cub');
  field.type('cubao');
  field.type('');
  field.type('fairview');
  field.end();
  field.end();
  assert.deepEqual(field.found, [true]);
});

test('it found nothing when the last words that rested matched nothing and nothing was picked', () => {
  const field = searchTally();
  field.type('cubao');
  field.type('xqz', { hasNoMatch: true });
  field.type('xqzz', { ms: 100 }); // Not rested: the words before it stand.
  field.end();
  field.type('qqq', { hasNoMatch: true });
  field.type('cubao', { ms: 100 });
  field.pick();
  field.end();
  assert.deepEqual(field.found, [false, true]);
});

test('an answer that comes after the rest is the one that counts', () => {
  const field = searchTally();
  field.type('xqz');
  field.type('xqz', { hasNoMatch: true, ms: 0 });
  field.end();
  assert.deepEqual(field.found, [false]);
});

test('a filtered search, and the way back to the words already searched, are not counted', () => {
  const field = searchTally();
  field.type('cubao', { hasNoMatch: true, isFiltered: true });
  field.end();
  assert.deepEqual(field.found, []);
  field.type('ayala');
  field.pick();
  field.end();
  field.type('ayala');
  field.end();
  assert.deepEqual(field.found, [true]);
});

test('leaving the page counts the search, and coming back to the same opening does not again', () => {
  const field = searchTally();
  field.type('xqz', { hasNoMatch: true });
  field.leave();
  field.type('cubao');
  field.leave();
  field.end();
  assert.deepEqual(field.found, [false]);
});

test('a filter set once the words rested does not turn a search that found into one that did not', () => {
  const field = searchTally();
  field.type('cubao');
  field.type('cubao', { hasNoMatch: true, isFiltered: true });
  field.end();
  assert.deepEqual(field.found, [true]);
});

test('a pick from Recents ends no search, and words closed too soon count once they rest', () => {
  const field = searchTally();
  field.pick();
  field.type('xqz', { hasNoMatch: true, ms: 500 });
  field.end();
  assert.deepEqual(field.found, []);
  field.type('xqz', { hasNoMatch: true });
  field.end();
  assert.deepEqual(field.found, [false]);
});

/** Draws a hook in real React, on a page drawn nowhere; `render` gives it its next props. */
async function drawHook(useHook) {
  const noop = () => {};
  const container = {
    nodeType: 1,
    nodeName: 'DIV',
    tagName: 'DIV',
    namespaceURI: 'http://www.w3.org/1999/xhtml',
    addEventListener: noop,
    removeEventListener: noop,
  };
  const { document } = globalThis;
  Object.assign(document, { nodeType: 9, documentElement: container, body: container });
  Object.assign(document, { removeEventListener: noop, defaultView: globalThis.window });
  container.ownerDocument = document;
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  globalThis.window.HTMLIFrameElement = class {};
  const { act, createElement } = await import('react');
  const { createRoot } = await import('react-dom/client');
  const root = createRoot(container);
  let answer;
  const Page = ({ props }) => {
    answer = useHook(props);
    return null;
  };
  return {
    render: (props) => act(async () => root.render(createElement(Page, { props }))),
    answer: () => answer,
    wait: (ms) => act(async () => mock.timers.tick(ms)),
    done: () => act(async () => root.unmount()),
  };
}

/** useNearEmptyCount, and the notes of the visit it counts in. */
async function nearList() {
  const at = await visit();
  const { useNearEmptyCount } = await import(`${FOLDER}/use-near-empty-count.ts`);
  const shared = await import(`${FOLDER}/usage-counts.ts`);
  const notes = [];
  shared.startUsageCounts(() => Promise.resolve({ sendCounts: (counts) => notes.push(counts) }));
  shared.chooseUsageCounts('on');
  await settled();
  const hook = await drawHook(useNearEmptyCount);
  return {
    ...hook,
    list: (isFromCommuter, isEmpty) => hook.render({ isFromCommuter, isEmpty }),
    counted: () => {
      at.close();
      return notes.at(-1).nearEmpty;
    },
  };
}

test('no route near is counted once a visit, 2 seconds after the first list from their own place', async () => {
  mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1 });
  const empty = await nearList();
  await empty.list(false, true); // The middle of the map, a filter on, or routes still to come.
  await empty.wait(5000);
  assert.equal(empty.counted(), 0);
  await empty.list(true, true);
  await empty.wait(1900);
  await empty.list(false, true); // Panned away before it was believed.
  await empty.wait(5000);
  assert.equal(empty.counted(), 0);
  await empty.list(true, true);
  await empty.wait(2000);
  assert.equal(empty.counted(), 1);
  await empty.list(false, true);
  await empty.list(true, true);
  await empty.wait(5000);
  assert.equal(empty.counted(), 0);
  await empty.done();

  const found = await nearList();
  await found.list(true, false);
  await found.wait(2000);
  await found.list(true, true);
  await found.wait(5000);
  assert.equal(
    found.counted(),
    0,
    'the first list had routes: nothing is said of it, then or later',
  );
  await found.done();
});

/** useSearchCount on a phone or a wide map: `now` changes what the page says of the field. */
async function searchField(isFloating) {
  await visit();
  const { useSearchCount } = await import(`${FOLDER}/use-search-count.ts`);
  const found = [];
  const counter = { countSearch: (hasFound) => found.push(hasFound), onLeave: () => () => {} };
  const hook = await drawHook((inputs) => useSearchCount(counter, inputs));
  let page = { query: '', isHeld: !isFloating, isFocusIn: isFloating, isListShown: true };
  const now = (change) => {
    page = { ...page, ...change };
    return hook.render({
      search: { isFloating, isCardOpen: false, isHeld: page.isHeld, query: page.query },
      results: { unmatched: page.unmatched ?? '' },
      focus: { isIn: page.isFocusIn },
      list: { isListShown: page.isListShown },
      searchPick: { picked: page.picked ?? null },
      modePicks: page.modePicks ?? [],
    });
  };
  await now({});
  return { now, found, wait: hook.wait, pick: () => hook.answer()(), done: hook.done };
}

test('on a phone a search goes on as its sheet is dragged down, and ends as the field is emptied', async () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  const field = await searchField(false);
  await field.now({ query: 'xqz', unmatched: 'xqz' });
  await field.wait(1000);
  await field.now({ isHeld: false });
  assert.deepEqual(field.found, []);
  await field.now({ query: '', unmatched: '' });
  assert.deepEqual(field.found, [false]);
  await field.done();
});

test('on a wide map a search ends as focus leaves it', async () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  const field = await searchField(true);
  await field.now({ query: 'cubao' });
  await field.wait(1000);
  assert.deepEqual(field.found, []);
  await field.now({ isFocusIn: false });
  assert.deepEqual(field.found, [true]);
  await field.done();
});

test("a pick is a search that found, and the way back from its card is not another's", async () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  const field = await searchField(false);
  await field.now({ query: 'cubao' });
  await field.wait(1000);
  field.pick();
  await field.now({ isListShown: false, isHeld: false, picked: {} });
  assert.deepEqual(field.found, [true]);
  await field.now({ isListShown: true, isHeld: true, picked: null });
  await field.wait(5000);
  await field.now({ query: '' });
  assert.deepEqual(field.found, [true]);
  await field.done();
});

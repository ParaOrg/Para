// The recorder above the contributor page's screens (src/features/contribute/use-recorder-host.ts):
// a ride goes on while the screens come and go, and is on the phone whatever ends the page: a
// reload, a session ended during it. One phone: its storage, GPS, wake lock and the recorder's lock
// are stand-ins.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/recorder-host-test.mjs
import { registerHooks } from 'node:module';
import { afterEach, test } from 'node:test';
import assert from 'node:assert/strict';

import { indexedDbStandIn } from './fixtures/indexed-db.mjs';
import { webLocksStandIn } from './fixtures/web-locks.mjs';

// ------------------------------------------------------------ a build with accounts
// Read as env.ts loads, so the page knows a database here; the client is a stand-in below.
const ENV = {
  VITE_CONTRIBUTIONS: '1',
  VITE_SUPABASE_URL: 'https://db.para.test',
  VITE_SUPABASE_PUBLISHABLE_KEY: 'public',
};
registerHooks({
  load(url, context, next) {
    const loaded = next(url, context);
    if (!url.endsWith('/contribute/api/env.ts')) return loaded;
    return { ...loaded, source: `import.meta.env = ${JSON.stringify(ENV)}; ${loaded.source}` };
  },
});

// ------------------------------------------------------------ the phone
const phone = indexedDbStandIn();
const kept = new Map();
const watches = new Map();
let watchesMade = 0;
let locksHeld = 0;
const setGlobal = (name, value) =>
  Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
setGlobal('indexedDB', phone.indexedDB);
setGlobal('IDBKeyRange', phone.IDBKeyRange);
setGlobal('localStorage', {
  getItem: (key) => kept.get(key) ?? null,
  setItem: (key, value) => kept.set(key, String(value)),
  removeItem: (key) => kept.delete(key),
});
setGlobal('navigator', {
  onLine: true,
  locks: webLocksStandIn(),
  geolocation: {
    watchPosition: (onFix) => {
      watchesMade += 1;
      watches.set(watchesMade, onFix);
      return watchesMade;
    },
    clearWatch: (id) => watches.delete(id),
  },
  wakeLock: {
    request: async () => {
      locksHeld += 1;
      return {
        released: false,
        async release() {
          this.released = true;
          locksHeld -= 1;
        },
      };
    },
  },
});

// ------------------------------------------------------------ React in Node
const heard = new EventTarget();
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
setGlobal('window', globalThis);
globalThis.addEventListener = heard.addEventListener.bind(heard);
globalThis.removeEventListener = heard.removeEventListener.bind(heard);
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
  visibilityState: 'visible',
  addEventListener: noop,
  removeEventListener: noop,
  defaultView: globalThis,
  documentElement: container,
  body: container,
  activeElement: null,
};
container.ownerDocument = doc;
setGlobal('document', doc);

const { act, createElement: h } = await import('react');
const { createRoot } = await import('react-dom/client');
const { QueryClient, QueryClientProvider } = await import('@tanstack/react-query');
const { RecorderHostContext, useRecorderHost, useRecorderHostState } =
  await import('../../src/features/contribute/use-recorder-host.ts');
const {
  RideSecondsContext,
  RideStateContext,
  rideSecondsOf,
  rideStateOf,
  useRideSeconds,
  useRideState,
} = await import('../../src/features/contribute/recorder/ride-status.ts');
const { useAgreement } = await import('../../src/features/contribute/consent/use-agreement.ts');
const { connectContributions } =
  await import('../../src/features/contribute/api/contribute-config.ts');
const { setContributeClient } =
  await import('../../src/features/contribute/api/contribute-client.ts');
const { accountKeys } = await import('../../src/features/contribute/api/account-keys.ts');
const { useUploads } = await import('../../src/features/contribute/uploads/use-uploads.ts');
const { useSavedCard } = await import('../../src/features/contribute/use-saved-card.ts');
const { putRecording } = await import('../../src/features/contribute/storage/recording-store.ts');
const { hasOpenRecording } =
  await import('../../src/features/contribute/storage/open-recording.ts');

const ACCOUNT = { id: 'cccccccc-0000-4000-8000-000000000001', email: 'ana@example.com' };
/** What the phone asked Para to save: nothing may be, while no account is signed in. */
const sent = [];
let session = { user: ACCOUNT };
/** Para's answer to the next saves: null takes them, a promise holds them until it settles. */
let refusal = null;
setContributeClient({
  auth: { getSession: async () => ({ data: { session }, error: null }) },
  // Para holds none of the account's uploads: an editor deleted them.
  from: () => ({ select: async () => ({ data: [], error: null, status: 200 }) }),
  rpc: (name, args) => {
    if (name === 'save_contribution') sent.push(args);
    const data = name === 'save_contribution' ? 'saved' : null;
    const answer = Promise.resolve(name === 'save_contribution' ? refusal : null).then((error) =>
      error ? { data: null, error, status: 403 } : { data, error: null, status: 200 },
    );
    answer.abortSignal = () => answer;
    return answer;
  },
});
connectContributions();

/** Lets the store's answers, the lock's and React's own work through. */
const settled = () => act(() => new Promise((resolve) => setTimeout(resolve, 20)));

/**
 * Waits for what a fixed pause cannot promise: a send and the check on the uploads first read
 * their code off the disk, which takes longer than that on a busy machine.
 */
async function until(isSo, failure) {
  const deadline = performance.now() + 10_000;
  while (!isSo()) {
    assert.ok(performance.now() < deadline, `after 10 s, ${failure}`);
    await settled();
  }
}

const open = new Set();
/**
 * The page opened: its host, with Record's screen under it, which can go while the host stays. The
 * host is recorder-host.tsx's, which Node cannot read, with `outside` drawn beside the screen.
 */
async function openPage(outside = null) {
  const queryClient = new QueryClient();
  let seen = null;
  let isRecordShown = true;
  function Record() {
    seen = useRecorderHost();
    return null;
  }
  function Host({ children }) {
    const value = useRecorderHostState();
    const [state, seconds] = [rideStateOf(value.recording.phase), rideSecondsOf(value.recording)];
    return h(
      RideStateContext,
      { value: state },
      h(RideSecondsContext, { value: seconds }, h(RecorderHostContext, { value }, children)),
    );
  }
  const root = createRoot({ ...container });
  const draw = () =>
    act(async () =>
      root.render(
        h(
          QueryClientProvider,
          { client: queryClient },
          h(Host, null, outside, isRecordShown && h(Record)),
        ),
      ),
    );
  await draw();
  await settled();
  const page = {
    /** What Record's screen last read of the host. */
    host: () => seen,
    phase: () => seen.recording.phase,
    /** Runs one of the recorder's actions, as a tap does. */
    tap: async (action, ...args) => {
      await act(async () => seen.recording[action](...args));
      await settled();
    },
    showRecord: async (isShown) => {
      isRecordShown = isShown;
      await draw();
    },
    endSession: async () => {
      session = null;
      await act(async () => queryClient.setQueryData(accountKeys.session(), null));
      await settled();
    },
    close: async () => {
      open.delete(page);
      await act(async () => root.unmount());
      queryClient.clear();
    },
  };
  open.add(page);
  return page;
}

const HOUR = 3_600_000;

/** One fix a second for `seconds`, `metresEach` further north each, to whoever is watching. */
let clock = Date.now();
let north = 14.6;
async function ride(seconds, metresEach = 5) {
  for (let i = 0; i < seconds; i += 1) {
    clock += 1000;
    north += metresEach / 111_320;
    const fix = {
      timestamp: clock,
      coords: { latitude: north, longitude: 121.05, accuracy: 5 },
    };
    await act(async () => watches.forEach((onFix) => onFix(fix)));
  }
  await settled();
}

const rides = () => phone.rowsOf('recordings');
const fixes = () => phone.rowsOf('fixes');

afterEach(async () => {
  for (const page of [...open]) await page.close();
  phone.clear();
  session = { user: ACCOUNT };
  refusal = null;
  sent.length = 0;
});

test('a second tab records nothing, and is handed the recorder once the first goes', async () => {
  let letGo;
  const firstTab = new Promise((resolve) => {
    letGo = resolve;
  });
  await new Promise((resolve) => {
    void globalThis.navigator.locks.request('para-recorder', () => {
      resolve();
      return firstTab;
    });
  });
  const page = await openPage();
  await page.tap('start');
  assert.equal(page.phase(), 'ready', 'Start is refused while the first tab holds the recorder');
  assert.equal(watches.size, 0);
  assert.equal(rides().length, 0);
  assert.ok(page.host().recording.problem, 'and the tab says why');
  letGo();
  await settled();
  assert.equal(page.host().recording.problem, null);
  await page.tap('start');
  assert.equal(page.phase(), 'recording');
});

test('a ride goes on while its screen is away: one watch, one wake lock, every fix kept', async () => {
  const page = await openPage();
  await page.tap('start');
  const made = watchesMade;
  await ride(10);
  const { id } = page.host().recording.current;
  await page.showRecord(false);
  assert.equal(watches.size, 1, 'the GPS watch is not let go with the screen');
  assert.equal(locksHeld, 1, 'nor is the screen let sleep');
  await ride(20);
  await page.showRecord(true);
  const { recording } = page.host();
  assert.equal(recording.phase, 'recording');
  assert.equal(recording.current.id, id);
  assert.equal(recording.fixes.length, 30, 'the fixes of its time away are in the ride');
  assert.equal(watchesMade, made, 'and it is the same watch, never started again');
  assert.equal(fixes().length, 30);
  assert.deepEqual(rides()[0].gaps, [], 'with no gap');
});

test('pause, resume, finish and save, with the screen away between each', async () => {
  const page = await openPage();
  await page.tap('start');
  await ride(5);
  for (const [action, phase, watching] of [
    ['stop', 'paused', 0],
    ['resume', 'recording', 1],
    ['openSave', 'form', 0],
  ]) {
    await page.tap(action);
    await page.showRecord(false);
    await page.showRecord(true);
    assert.equal(page.phase(), phase);
    assert.equal(watches.size, watching);
    assert.equal(locksHeld, watching, 'the wake lock goes with the watch');
    assert.equal(await hasOpenRecording(), true, `an app update waits while ${phase}`);
  }
  await page.tap('save', null);
  assert.equal(page.phase(), 'ready');
  assert.equal(rides()[0].status, 'saved');
  assert.equal(fixes().length, 5);
  assert.equal(await hasOpenRecording(), false, 'saved, the update may go on');
  await until(() => rides()[0].upload?.state === 'uploaded', 'the ride was not sent');
  assert.equal(sent.length, 1, 'and it is sent, once');
  assert.equal(sent[0].recording.consent_version, 4, 'under the terms its account agreed to');
});

test('a saved ride deleted from the phone takes its card with it, and is never sent again', async () => {
  let card = null;
  const Card = () => {
    const { recording, uploads } = useRecorderHost();
    card = useSavedCard(recording.lastSaved, recording.saved, uploads.statusOf);
    return null;
  };
  const page = await openPage(h(Card, { key: 'card' }));
  let refuse;
  refusal = new Promise((resolve) => (refuse = resolve));
  await page.tap('start');
  await ride(4);
  await page.tap('openSave');
  await page.tap('save', null);
  const saved = card.recording;
  assert.equal(saved.id, rides()[0].id);
  await until(() => sent.length === 1, 'the ride was not sent');
  await act(async () => card.close());
  assert.equal(card.recording, null);
  await act(async () => refuse({ code: '42501', message: 'blocked' }));
  await settled();
  assert.equal(card.recording?.id, saved.id, 'refused after Done, the card opens once more');
  await page.tap('deleteSaved', saved);
  assert.deepEqual([rides().length, fixes().length], [0, 0]);
  assert.equal(card.recording, null, 'the ride gone, so is its card');
  refusal = null;
  await act(async () => page.host().uploads.upload(saved));
  await settled();
  assert.equal(sent.length, 1, 'a send already on its way to it sends nothing');
});

test('a discard takes the ride and its fixes off the phone, and stops the watch', async () => {
  const page = await openPage();
  await page.tap('start');
  await ride(3);
  await page.tap('stop');
  await page.tap('cancel');
  assert.equal(page.phase(), 'ready');
  assert.deepEqual([rides().length, fixes().length, watches.size, locksHeld], [0, 0, 0, 0]);
});

test('a reload during a ride brings it back as Unfinished with every fix, and Resume adds to it', async () => {
  const before = await openPage();
  await before.tap('start');
  await ride(12);
  await before.close();
  assert.equal(watches.size, 0);
  const page = await openPage();
  assert.equal(page.phase(), 'unfinished');
  assert.equal(page.host().recording.fixes.length, 12);
  await page.tap('resume');
  await ride(3);
  assert.equal(rides().length, 1, 'the same ride, not a second one');
  assert.equal(fixes().length, 15);
  assert.deepEqual(
    rides()[0].gaps.map((gap) => gap.reasons),
    [['resumed']],
  );
});

test('six hours after its start a ride stops by itself on Save, with nothing past the limit', async (t) => {
  const clockBefore = clock;
  t.after(() => void (clock = clockBefore));
  t.mock.timers.enable({ apis: ['setInterval', 'Date'], now: clock });
  const page = await openPage();
  await page.tap('start');
  const { startedAt } = page.host().recording.current;
  await ride(5);
  const pass = (ms) => act(async () => t.mock.timers.tick(ms));
  await pass(5.5 * HOUR - 1000);
  assert.equal(page.host().recording.limitStage, 'clear');
  await pass(1000);
  assert.equal(page.host().recording.limitStage, 'near', 'half an hour before, it says so');
  assert.equal(page.phase(), 'recording', 'and records on');
  // The phone sleeps through the limit: its last fixes come as it wakes, after the six hours.
  clock = startedAt + 6 * HOUR - 2000;
  t.mock.timers.setTime(startedAt + 6 * HOUR + 60_000);
  await ride(5);
  await pass(1000);
  assert.equal(page.phase(), 'form');
  assert.equal(watches.size, 0);
  assert.equal(page.host().recording.current.stoppedAt, startedAt + 6 * HOUR);
  assert.equal(fixes().length, 7, 'the fixes up to the limit are kept, and none after');
  assert.equal(page.host().recording.limitStage, 'ended', 'which the form says');
  assert.equal(page.host().recording.announcement, 'Stopped at 6 hours', 'and a screen reader');
  await page.tap('keepRecording');
  assert.equal(page.phase(), 'form', 'and it cannot go on');
  await page.tap('save', null);
  await until(() => rides()[0].upload?.state === 'uploaded', 'the six hours were not sent');
});

/** A fix every four minutes for `minutes`, to whoever is watching. */
async function rideLong(minutes) {
  for (let i = 0; i < minutes / 4; i += 1) {
    clock += 239_000;
    await ride(1);
  }
}
const timesOf = (events, kind) =>
  events.filter((event) => event.kind === kind).map(({ at }) => Date.parse(at));

test('what is logged after the six hours, before the page notices, is not part of the ride', async (t) => {
  const clockBefore = clock;
  t.after(() => void (clock = clockBefore));
  t.mock.timers.enable({ apis: ['setInterval', 'Date'], now: clock });
  const page = await openPage();
  await page.tap('start');
  const { startedAt } = page.host().recording.current;
  const limitAt = startedAt + 6 * HOUR;
  await rideLong(356);
  t.mock.timers.setTime(clock);
  await page.tap('switchMode');
  await page.tap('markPlace');
  const flaggedAt = clock;
  // The GPS runs a little ahead of the phone's clock: this fix comes in before the limit does.
  t.mock.timers.setTime(limitAt - 1000);
  clock = limitAt + 1000;
  await ride(1);
  // The page has slept through the limit, and is tapped before its clock is read.
  t.mock.timers.setTime(limitAt + 30_000);
  await page.tap('switchMode');
  await page.tap('markPlace');
  await act(async () => t.mock.timers.tick(1000));
  assert.equal(page.phase(), 'form');
  const { current } = page.host().recording;
  assert.equal(current.stoppedAt, limitAt);
  assert.deepEqual([current.modes.length, current.marks], [2, [{ time: flaggedAt }]]);
  await page.tap('save', null);
  await until(() => sent.length === 1, 'the ride was not sent');
  const { events, ended_at: endedAt, point_count: points } = sent[0].recording;
  assert.equal(Date.parse(endedAt), limitAt);
  assert.deepEqual(timesOf(events, 'mark'), [flaggedAt]);
  assert.deepEqual(timesOf(events, 'mode'), [startedAt, flaggedAt]);
  assert.equal(points, 89, 'the point past the limit is not sent');
  assert.equal(fixes().length, 90, 'and the phone keeps it all the same');
});

test('a clock hours slow, put right in the middle of a ride, costs it no flag, switch or fix', async (t) => {
  t.mock.timers.enable({ apis: ['setInterval', 'Date'], now: clock - 7 * HOUR });
  const page = await openPage();
  await page.tap('start');
  await ride(30);
  await page.tap('markPlace');
  // Put right: the ride is a minute long, and its start looks seven hours old.
  t.mock.timers.setTime(clock);
  await page.tap('switchMode');
  await page.tap('markPlace');
  await act(async () => t.mock.timers.tick(1000));
  assert.equal(page.phase(), 'form');
  assert.equal(page.host().recording.current.marks.length, 2);
  assert.equal(page.host().recording.current.modes.length, 2);
  await page.tap('save', null);
  await until(() => sent.length === 1, 'the ride was not sent');
  const { events, point_count: points } = sent[0].recording;
  assert.equal(points, 30);
  assert.deepEqual([timesOf(events, 'mark').length, timesOf(events, 'mode').length], [2, 2]);
});

test('a ride paused, or left open by a reload, past its six hours goes to Save on Resume', async (t) => {
  const clockBefore = clock;
  t.after(() => void (clock = clockBefore));
  t.mock.timers.enable({ apis: ['setInterval', 'Date'], now: clock });
  const before = await openPage();
  await before.tap('start');
  await ride(4);
  await before.close();
  t.mock.timers.setTime(clock + 7 * HOUR);
  const page = await openPage();
  assert.equal(page.phase(), 'unfinished');
  await page.tap('resume');
  assert.equal(page.phase(), 'form');
  assert.equal(
    page.host().recording.current.stoppedAt,
    clock,
    'stopped where its last fix left it',
  );
  assert.equal(fixes().length, 4);
  assert.equal(page.host().recording.limitStage, 'ended', 'the form says why Resume opened it');
  assert.equal(page.host().recording.announcement, 'Stopped at 6 hours');
});

test('a ride left open past its six hours, stopped by choice, does not say the limit did it', async (t) => {
  const clockBefore = clock;
  t.after(() => void (clock = clockBefore));
  t.mock.timers.enable({ apis: ['setInterval', 'Date'], now: clock });
  const before = await openPage();
  await before.tap('start');
  await ride(4);
  await before.close();
  t.mock.timers.setTime(clock + 7 * HOUR);
  const page = await openPage();
  await page.tap('stopAtLastFix');
  await page.tap('openSave');
  await act(async () => t.mock.timers.tick(1000));
  assert.equal(page.phase(), 'form');
  assert.equal(page.host().recording.limitStage, 'over', 'it cannot go on, and that is all');
  assert.equal(page.host().recording.announcement, '');
});

test('a ride an earlier app left paused past six hours ends at them on its way to Save, and is sent', async (t) => {
  const clockBefore = clock;
  t.after(() => void (clock = clockBefore));
  for (const action of ['openSave', 'resume']) {
    const startedAt = clock;
    t.mock.timers.enable({ apis: ['setInterval', 'Date'], now: startedAt });
    const before = await openPage();
    await before.tap('start');
    await ride(20);
    await before.tap('markPlace');
    await before.close();
    // As that app paused it, eight hours in: it had no limit.
    const [left] = rides();
    await putRecording({ ...left, status: 'stopped', stoppedAt: startedAt + 8 * HOUR });
    t.mock.timers.setTime(startedAt + 9 * HOUR);
    const page = await openPage();
    assert.equal(page.phase(), 'paused');
    await page.tap(action);
    assert.equal(page.phase(), 'form');
    assert.equal(rides()[0].stoppedAt, startedAt + 6 * HOUR, 'on the phone too');
    assert.equal(rides()[0].marks.length, 1);
    await page.tap('save', null);
    await until(() => rides()[0].upload?.state === 'uploaded', `${action}: it was not sent`);
    assert.equal(sent.at(-1).recording.point_count, 20);
    await page.close();
    phone.clear();
    t.mock.timers.reset();
  }
});

test('moving as a vehicle does on Lakad asks for Sakay once, until it is answered', async () => {
  const page = await openPage();
  const isAsked = () => page.host().recording.isSakayAsked;
  await page.tap('start');
  await ride(50);
  assert.equal(isAsked(), false, 'not before a whole minute of it');
  await ride(12);
  assert.equal(isAsked(), true);
  assert.equal(page.host().recording.mode, 'walk', 'and nothing is switched by itself');
  await page.tap('dismissSakayAsk');
  await ride(12);
  assert.equal(isAsked(), false, 'Stay on Lakad holds while the same stretch goes on');
  const again = await (await page.close(), openPage());
  await again.tap('resume');
  await ride(62);
  assert.equal(again.host().recording.isSakayAsked, true);
  await again.tap('switchMode');
  assert.equal(again.host().recording.mode, 'ride');
  assert.equal(again.host().recording.isSakayAsked, false);
});

test('Stay on Lakad after a stop at a light holds too, until a slower minute has passed', async () => {
  const page = await openPage();
  const isAsked = () => page.host().recording.isSakayAsked;
  await page.tap('start');
  await ride(62);
  await ride(80, 0);
  await ride(62);
  assert.equal(isAsked(), true, 'asked once, the question stands through the stop');
  await page.tap('dismissSakayAsk');
  await ride(30);
  assert.equal(isAsked(), false, 'answered, the stop before the answer does not ask again');
  await ride(80, 0);
  await ride(62);
  assert.equal(isAsked(), true, 'the next one does');
});

test('a session ended during a ride: Sign in is asked for, the ride goes on and is not sent', async () => {
  const page = await openPage();
  await page.tap('start');
  await ride(4);
  await page.endSession();
  assert.equal(page.host().accountGate, 'needs-account');
  assert.equal(page.phase(), 'recording');
  await ride(4);
  assert.equal(fixes().length, 8);
  await page.tap('openSave');
  await page.tap('save', null);
  assert.equal(rides()[0].status, 'saved');
  assert.deepEqual(sent, [], 'nothing leaves the phone with no account');
});

test('signed in but not agreed: nothing is sent, and the account’s uploads are still asked about', async () => {
  const mine = { state: 'uploaded', at: 1, by: ACCOUNT.id };
  const saved = [
    { id: 'aaaaaaaa-0000-4000-8000-000000000001', consentVersion: 4, upload: mine },
    { id: 'aaaaaaaa-0000-4000-8000-000000000002', consentVersion: 4 },
  ];
  let uploads = null;
  function Probe() {
    uploads = useUploads(saved, { isSignedIn: true, hasAgreed: false, earlier: null });
    return null;
  }
  const root = createRoot({ ...container });
  const client = new QueryClient();
  await act(async () => root.render(h(QueryClientProvider, { client }, h(Probe))));
  await until(() => uploads.statusOf(saved[0]).state === 'removed', 'the upload was not checked');
  await act(async () => uploads.upload(saved[1]));
  await settled();
  assert.deepEqual(sent, [], 'not on its own, nor when asked for');
  assert.equal(uploads.statusOf(saved[1]).state, 'held');
  assert.deepEqual(uploads.statusOf(saved[0]), { state: 'removed', byEditor: true });
  await act(async () => root.unmount());
});

test('outside Record the ride’s state and time are told, and only their own readers are redrawn', async (t) => {
  t.mock.timers.enable({ apis: ['setInterval', 'Date'], now: Date.now() });
  const drawn = { state: [], seconds: [], neither: 0 };
  const State = () => void drawn.state.push(useRideState());
  const Seconds = () => void drawn.seconds.push(useRideSeconds());
  const Neither = () => void (drawn.neither += 1);
  const page = await openPage([State, Seconds, Neither].map((part, key) => h(part, { key })));
  assert.deepEqual([drawn.state, drawn.seconds], [['idle'], [0]]);
  await page.tap('start');
  await page.showRecord(false);
  const drawnBefore = drawn.neither;
  await ride(20);
  for (let second = 0; second < 2; second += 1) await act(async () => t.mock.timers.tick(1000));
  assert.equal(drawn.neither, drawnBefore, 'what reads neither is not redrawn');
  assert.deepEqual([...new Set(drawn.state)], ['idle', 'recording']);
  assert.deepEqual([...new Set(drawn.seconds)], [0, 1, 2], 'the time goes on with Record away');
  const stateDrawn = drawn.state.length;
  assert.ok(stateDrawn < 6, `20 fixes and 2 ticks redrew the state's reader ${stateDrawn} times`);
  await page.showRecord(true);
  await page.tap('stop');
  assert.equal(drawn.state.at(-1), 'paused');
  assert.equal(drawn.seconds.at(-1), 2, 'and the time stands while paused');
  await page.tap('openSave');
  assert.equal(drawn.state.at(-1), 'idle');
  assert.equal(await hasOpenRecording(), true, 'the form’s ride is still open: no withdrawing yet');
  await page.close();
});

test('agreeing and withdrawing are known at once, for the account that is signed in', async () => {
  let agreement = null;
  const Probe = ({ id }) => {
    agreement = useAgreement(id, 5);
    return null;
  };
  const root = createRoot({ ...container });
  const draw = (id) => act(async () => root.render(h(Probe, { id })));
  await draw(null);
  assert.throws(() => agreement.agree({ maySell: false, mayTrain: false }), /Nobody is signed in/);
  await draw(ACCOUNT.id);
  assert.deepEqual([agreement.hasAgreed, agreement.version], [false, 4]);
  await act(async () => agreement.agree({ maySell: false, mayTrain: true }));
  assert.deepEqual([agreement.hasAgreed, agreement.version], [true, 5]);
  await act(async () => agreement.forget());
  assert.deepEqual([agreement.hasAgreed, agreement.version], [false, 4]);
  await act(async () => root.unmount());
});

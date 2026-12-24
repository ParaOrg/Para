// The recorder above the contributor page's screens (src/features/contribute/use-recorder-host.ts):
// a ride goes on while the screens come and go, and is on the phone whatever ends the page: a
// reload, a session ended during it. And the consent every ride waits for before it is sent. One
// phone: its storage, GPS, wake lock and the recorder's lock are stand-ins, and so is Para's record
// of the consent.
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
/** While true the phone cannot fetch the code that sends a ride, as with no signal. */
let isSendCodeLost = false;
/** The same for the tutorial's. */
let isTutorialLost = false;
/** While true the tutorial's code is on its way until globalThis.tutorialCode has come. */
let isTutorialSlow = false;
registerHooks({
  resolve(specifier, context, next) {
    if (isSendCodeLost && specifier === './send-recording') throw new Error('Failed to fetch');
    // Its screen is JSX, which Node cannot read: only whether it can be fetched matters here.
    if (specifier === './tutorial' && !isTutorialLost) {
      const code = isTutorialSlow ? 'await globalThis.tutorialCode' : '';
      return { url: `data:text/javascript,${code}`, shortCircuit: true };
    }
    return next(specifier, context);
  },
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
const { QueryClientProvider } = await import('@tanstack/react-query');
const { createQueryClient } = await import('../../src/shared/lib/query-client.ts');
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
const { connectContributions } =
  await import('../../src/features/contribute/api/contribute-config.ts');
const { setContributeClient } =
  await import('../../src/features/contribute/api/contribute-client.ts');
const { accountKeys } = await import('../../src/features/contribute/api/account-keys.ts');
// Here before the page asks for it, so an answer never comes after its page has closed.
const { settleConsent } = await import('../../src/features/contribute/consent/settle-consent.ts');
await import('../../src/features/contribute/api/forget-other-accounts.ts');
const { putRecording } = await import('../../src/features/contribute/storage/recording-store.ts');
const { useUploads } = await import('../../src/features/contribute/uploads/use-uploads.ts');
const { useTutorialEntry } =
  await import('../../src/features/contribute/tutorial/use-tutorial-entry.ts');
const { hasOpenRecording } =
  await import('../../src/features/contribute/storage/open-recording.ts');

const ACCOUNT = { id: 'cccccccc-0000-4000-8000-000000000001', email: 'ana@example.com' };
/** The next person on the same phone. */
const BEN = { id: 'cccccccc-0000-4000-8000-000000000002', email: 'ben@example.com' };
/** What the phone asked Para to save: nothing may be, while no account is signed in. */
const sent = [];
let session = { user: ACCOUNT };
/** Called as the page has read the session: what happens on the phone right after. */
let onSessionRead = null;

/** An account that agreed on another phone: most rides here are not about consent. */
const AGREED_ROW = {
  id: 1,
  contributor_id: ACCOUNT.id,
  consent_version: 5,
  may_sell: false,
  may_train: false,
  recorded_at: '2026-12-23T00:00:00Z',
  withdrawn_at: null,
};
const BEN_AGREED = { ...AGREED_ROW, id: 2, contributor_id: BEN.id, may_sell: true };
/** Para's records of consent, newest last, or null while its database does not have them yet. */
let consents = [AGREED_ROW];
/** While set, Para is asked and does not answer: what it waits for. */
let silence = null;
/** What each give_consent asked for. */
const given = [];
const notThere = { data: null, error: { code: 'PGRST205', message: 'not there' }, status: 404 };
/** The latest record, as select().eq().order().limit(1) answers. */
const consentAsked = () => ({
  eq: (_column, accountId) => ({
    order: () => ({
      limit: () => ({
        setHeader: () => ({
          abortSignal: async () => {
            await silence;
            const data = consents?.filter((row) => row.contributor_id === accountId).slice(-1);
            return data ? { data, error: null, status: 200 } : notThere;
          },
        }),
      }),
    }),
  }),
});
/** Para stores a yes for the account whose token came with it. */
function giveConsent(asked, by) {
  if (!consents) return notThere;
  given.push(asked);
  const row = {
    ...AGREED_ROW,
    contributor_id: by,
    id: (consents.at(-1)?.id ?? 0) + 1,
    may_sell: asked.may_sell,
    may_train: asked.may_train,
    recorded_at: new Date().toISOString(),
  };
  consents = [...consents, row];
  return { data: row, error: null, status: 200 };
}
setContributeClient({
  auth: {
    // Each account's token is its id here, so a call says whose it is.
    getSession: async () => {
      const read = session && { ...session, access_token: session.user.id };
      onSessionRead?.();
      return { data: { session: read }, error: null };
    },
  },
  // Para holds none of the account's uploads: an editor deleted them.
  from: (table) => ({
    select: () =>
      table === 'contributor_consent'
        ? consentAsked()
        : { setHeader: async () => ({ data: [], error: null, status: 200 }) },
  }),
  rpc: (name, args) => {
    let by = session?.user.id;
    const answer = () => {
      if (name === 'give_consent') return giveConsent(args, by);
      if (name === 'save_contribution') sent.push({ ...args, by });
      const data = name === 'save_contribution' ? 'saved' : null;
      return { data, error: null, status: 200 };
    };
    const asked = {
      abortSignal: () => asked,
      setHeader: (_name, value) => {
        by = value.replace('Bearer ', '');
        return asked;
      },
      then: (resolve, reject) => Promise.resolve().then(answer).then(resolve, reject),
    };
    return asked;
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
  const queryClient = createQueryClient();
  // No timer to drop what is no longer read: one would hold the test open for its 5 minutes.
  queryClient.setQueryDefaults(accountKeys.all, { gcTime: Infinity });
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
    /** Another person signs in here, or the same one again. */
    signIn: async (user) => {
      session = { user };
      await act(async () =>
        queryClient.setQueryData(accountKeys.session(), { ...user, hasProfile: true }),
      );
      await settled();
    },
    /** Asks Para to send one, as a tap on its line does. */
    upload: async (recording) => {
      await act(async () => seen.uploads.upload(recording));
      await settled();
    },
    statusOf: (recording) => seen.uploads.statusOf(recording),
    /** Answers the consent text, or takes the answer back. */
    consent: async (action, ...args) => {
      await act(async () => seen.agreement[action](...args));
      await settled();
    },
    /** The phone comes back to the front: Para is asked about the consent again. */
    comeBack: async () => {
      await act(async () => {
        void queryClient.refetchQueries({ queryKey: accountKeys.consent(ACCOUNT.id) });
      });
      await settled();
    },
    /** The phone is back online: what was refused is tried again. */
    backOnline: async () => {
      await act(async () => heard.dispatchEvent(new Event('online')));
      await settled();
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

/** One fix a second for `seconds`, 5 m further north each, to whoever is watching. */
let clock = Date.now();
let north = 14.6;
async function ride(seconds) {
  for (let i = 0; i < seconds; i += 1) {
    clock += 1000;
    north += 5 / 111_320;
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
  phone.refuse(null);
  phone.stall(null);
  session = { user: ACCOUNT };
  onSessionRead = null;
  sent.length = 0;
  kept.clear();
  consents = [AGREED_ROW];
  silence = null;
  given.length = 0;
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

// Before any other send: once this file has sent a ride, Node has the code and never asks for it again.
test('a send whose code cannot be fetched leaves the ride waiting, and goes once it can', async () => {
  isSendCodeLost = true;
  const page = await openPage();
  await saveRide(page);
  const [saved] = page.host().recording.saved;
  assert.deepEqual(page.statusOf(saved), { state: 'waiting' });
  isSendCodeLost = false;
  await page.backOnline();
  assert.equal(sent.length, 1);
  assert.equal(page.statusOf(saved).state, 'uploaded');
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
  assert.equal(sent[0].recording.consent_version, 5, 'under the terms its account agreed to');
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
  ].map((ride) => ({ ...ride, owner: ACCOUNT.id }));
  let uploads = null;
  function Probe() {
    uploads = useUploads(saved, {
      accountId: ACCOUNT.id,
      isSignedIn: true,
      hasAgreed: false,
      isAgreementRecorded: false,
      earlier: null,
    });
    return null;
  }
  const root = createRoot({ ...container });
  const client = createQueryClient();
  await act(async () => root.render(h(QueryClientProvider, { client }, h(Probe))));
  await until(() => uploads.statusOf(saved[0]).state === 'removed', 'the upload was not checked');
  await act(async () => uploads.upload(saved[1]));
  await settled();
  assert.deepEqual(sent, [], 'not on its own, nor when asked for');
  assert.deepEqual(uploads.statusOf(saved[1]), { state: 'held', needsConsent: true });
  assert.deepEqual(uploads.statusOf(saved[0]), {
    state: 'removed',
    byEditor: true,
    needsConsent: true,
  });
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

const NEITHER = { maySell: false, mayTrain: false };
const keptConsent = () =>
  JSON.parse(kept.get(`para.contributor-consent.5.${ACCOUNT.id}`) ?? 'null');

test('a ride left open before the consent step is resumed, saved and kept; agreeing sends it as it was made', async () => {
  // An account that has never seen the step, on a ride begun as the last version did.
  consents = [];
  const before = await openPage();
  await before.tap('start');
  await ride(5);
  await before.close();
  const page = await openPage();
  assert.equal(page.phase(), 'unfinished');
  assert.equal(page.host().agreement.state, 'needed');
  await page.tap('resume');
  await ride(5);
  await page.tap('openSave');
  await page.tap('save', null);
  assert.equal(fixes().length, 10, 'whole');
  assert.deepEqual(sent, []);
  const [saved] = page.host().recording.saved;
  assert.deepEqual(page.host().uploads.statusOf(saved), { state: 'held', needsConsent: true });
  await page.consent('agree', { maySell: true, mayTrain: false });
  assert.deepEqual(given, [
    { consent_version: 5, is_adult: true, may_sell: true, may_train: false, agree_again: false },
  ]);
  assert.equal(sent.length, 1);
  assert.equal(sent[0].recording.consent_version, 4, 'never under terms its rider had not seen');
});

test('agreed while Para cannot take it: rides are made and wait, and all goes once it can', async () => {
  consents = null;
  const page = await openPage();
  assert.equal(page.host().agreement.state, 'needed');
  await page.consent('agree', NEITHER);
  assert.deepEqual([page.host().agreement.state, page.host().agreement.version], ['agreed', 5]);
  await page.tap('start');
  await ride(5);
  await page.tap('openSave');
  await page.tap('save', null);
  const [saved] = page.host().recording.saved;
  assert.deepEqual(page.statusOf(saved), { state: 'waiting', isAgreementPending: true });
  await page.close();
  const later = await openPage();
  assert.equal(later.host().agreement.state, 'agreed', 'not asked again');
  assert.deepEqual(sent, [], 'no ride goes before the agreement it was made under');
  consents = [];
  await later.comeBack();
  assert.equal(given.length, 1);
  assert.equal(keptConsent().isRecorded, true);
  assert.equal(sent.length, 1);
  assert.equal(sent[0].recording.consent_version, 5);
});

/** A ride begun, ridden for a while and saved. */
async function saveRide(page) {
  await page.tap('start');
  await ride(3);
  await page.tap('openSave');
  await page.tap('save', null);
}

test('a ride held for one person’s consent is never the next one’s to send, count or see', async () => {
  consents = [BEN_AGREED];
  const page = await openPage();
  await saveRide(page);
  assert.equal(rides()[0].owner, ACCOUNT.id);
  await page.endSession();
  await page.signIn(BEN);
  assert.equal(page.host().agreement.state, 'agreed');
  assert.deepEqual(sent, [], 'Ben’s yes sends nothing of Ana’s');
  const { recording, othersWaitingCount, uploads } = page.host();
  assert.deepEqual([recording.saved, recording.lastSaved], [[], null]);
  assert.deepEqual([othersWaitingCount, uploads.waitingCount], [1, 0]);
  await saveRide(page);
  assert.equal(sent.length, 1, 'his own goes');
  assert.equal(rides().length, 2, 'and hers stays on the phone');
  await page.endSession();
  await page.signIn(ACCOUNT);
  assert.deepEqual([page.host().recording.saved.length, page.host().othersWaitingCount], [1, 0]);
  await page.consent('agree', NEITHER);
  assert.equal(sent.length, 2, 'until she is back, and agrees');
  assert.equal(sent[1].recording.consent_version, 4);
});

test('a ride in hand as another person signs in is ended and kept for its owner, unseen', async () => {
  for (const isReloaded of [false, true]) {
    let page = await openPage();
    await page.tap('start');
    await ride(5);
    await page.endSession();
    if (isReloaded) {
      await page.close();
      page = await openPage();
      assert.equal(page.phase(), 'unfinished');
    }
    await page.signIn(BEN);
    assert.equal(watches.size, 0);
    assert.deepEqual([page.phase(), page.host().recording.current], ['ready', null]);
    assert.equal(page.host().recording.lastSaved, null, 'no word of it to Ben');
    assert.equal(page.host().othersWaitingCount, 1);
    const [kept] = rides();
    assert.deepEqual([kept.status, kept.owner, fixes().length], ['saved', ACCOUNT.id, 5]);
    assert.deepEqual(sent, []);
    await page.signIn(ACCOUNT);
    assert.equal(sent.length, 1, 'it goes for its owner');
    await page.close();
    phone.clear();
    sent.length = 0;
  }
});

test('another’s ride the phone will not save is never shown, holds up Start alone, and is tried again', async (t) => {
  t.mock.timers.enable({ apis: ['setInterval'] });
  consents = [BEN_AGREED];
  const drawn = [];
  const Probe = () => void drawn.push(useRecorderHost().recording);
  const page = await openPage(h(Probe));
  await page.tap('start');
  await ride(5);
  await page.endSession();
  drawn.length = 0;
  phone.refuse((store, row) => store === 'recordings' && row.status === 'saved');
  await page.signIn(BEN);
  assert.ok(drawn.some(({ phase }) => phase === 'loading'));
  assert.ok(drawn.every(({ current, fixes }) => current === null && fixes.length === 0));
  const { recording, accountGate } = page.host();
  assert.deepEqual([recording.phase, accountGate], ['ready', 'ready'], 'History and Account open');
  assert.equal(recording.problem.id, 'anothers-ride');
  assert.match(recording.problem.body, /Free some space/, 'the phone refused it: it may be full');
  await page.tap('start');
  assert.deepEqual([page.phase(), rides().length, watches.size], ['ready', 1, 0]);
  assert.equal(page.host().recording.problem.timesAsked, 1, 'and Start says why again');
  phone.refuse(null);
  await act(async () => t.mock.timers.tick(9_999));
  await settled();
  assert.equal(rides()[0].status, 'stopped');
  await act(async () => t.mock.timers.tick(1));
  await settled();
  assert.deepEqual([rides()[0].status, rides()[0].owner], ['saved', ACCOUNT.id]);
  assert.equal(page.host().recording.problem, null);
  await page.tap('start');
  assert.equal(page.phase(), 'recording', 'and his own can start');
  await page.close();
});

test('another’s ride that is only slow to save holds up Start, with no word of space', async (t) => {
  t.mock.timers.enable({ apis: ['setInterval'] });
  consents = [BEN_AGREED];
  const page = await openPage();
  await page.tap('start');
  await ride(5);
  await page.endSession();
  phone.stall((store, row) => store === 'recordings' && row.status === 'saved');
  await page.signIn(BEN);
  assert.equal(page.phase(), 'loading');
  await act(async () => t.mock.timers.tick(10_000));
  await settled();
  const { problem } = page.host().recording;
  assert.deepEqual([page.phase(), problem.id], ['ready', 'anothers-ride']);
  assert.doesNotMatch(problem.body, /space/);
  await page.close();
});

/** A ride as this phone kept it before rides had an owner. */
const unowned = (n, more) => ({
  version: 2,
  id: `aaaaaaaa-0000-4000-8000-00000000000${n}`,
  status: 'saved',
  startedAt: clock,
  stoppedAt: clock + 1,
  savedAt: clock + 2,
  gaps: [],
  modes: [],
  startPointName: '',
  endPointName: '',
  description: '',
  rideKind: null,
  consentVersion: 4,
  ...more,
});

test('rides from before an owner was kept are the account’s that opens the page, for good', async () => {
  consents = [BEN_AGREED];
  await putRecording(unowned(1));
  await putRecording(unowned(2, { consentVersion: 5 }));
  await putRecording(unowned(3, { status: 'stopped' }));
  const page = await openPage();
  assert.equal(page.host().recording.current.owner, ACCOUNT.id, 'the one in hand too');
  await page.endSession();
  await page.signIn(BEN);
  assert.deepEqual(sent, []);
  assert.deepEqual(
    rides().map(({ owner }) => owner),
    [ACCOUNT.id, ACCOUNT.id, ACCOUNT.id],
  );
  await page.signIn(ACCOUNT);
  await page.consent('agree', NEITHER);
  const versions = sent.map(({ recording }) => recording.consent_version);
  assert.deepEqual(versions, [4, 4, 4], 'never under the terms that ask about selling');
});

test('an owner the phone would not write is written once it can, and is still the first account’s', async () => {
  consents = [BEN_AGREED];
  for (const isReloaded of [false, true]) {
    await putRecording(unowned(1));
    await putRecording(unowned(2, { status: 'stopped' }));
    phone.refuse((store) => store === 'recordings');
    session = { user: ACCOUNT };
    let page = await openPage();
    assert.equal(
      rides().some((row) => 'owner' in row),
      false,
    );
    await page.endSession();
    if (isReloaded) {
      await page.close();
      page = await openPage();
    }
    await page.signIn(BEN);
    assert.deepEqual(page.host().recording.saved, [], 'not his meanwhile');
    phone.refuse(null);
    await page.backOnline();
    assert.deepEqual(
      rides().map(({ owner }) => owner),
      [ACCOUNT.id, ACCOUNT.id],
    );
    assert.deepEqual(sent, []);
    await page.close();
    phone.clear();
  }
});

test('an uploaded ride with no owner is its sender’s where the phone can tell, and is not waiting', async () => {
  const by = (id) => ({ upload: { state: 'uploaded', at: 1, by: id } });
  await putRecording(unowned(1, by(BEN.id)));
  // Under older terms it may have gone as the phone's anonymous identity, later claimed.
  await putRecording(unowned(2, { ...by('an-anonymous-id'), consentVersion: 3 }));
  await putRecording(unowned(3, by(ACCOUNT.id)));
  const page = await openPage();
  assert.deepEqual(
    rides().map(({ owner }) => owner),
    [BEN.id, ACCOUNT.id, ACCOUNT.id],
  );
  assert.equal(page.host().recording.saved.length, 2);
  assert.equal(page.host().othersWaitingCount, 0, 'only rides still to go are counted');
});

test('with nobody signed in, a ride with no owner is the first account’s that signs in', async () => {
  session = null;
  await putRecording(unowned(1));
  const page = await openPage();
  assert.equal('owner' in rides()[0], false);
  consents = [BEN_AGREED];
  await page.signIn(BEN);
  assert.equal(rides()[0].owner, BEN.id);
  assert.equal(sent.length, 1);
});

test('another account signed in by another tab sends nothing of this page’s', async () => {
  consents = [AGREED_ROW, BEN_AGREED];
  const page = await openPage();
  // The session both tabs share is Ben's now, and this page has not heard.
  session = { user: BEN };
  await saveRide(page);
  assert.deepEqual(sent, []);
  assert.equal(rides()[0].upload, undefined);
  assert.equal(page.host().othersWaitingCount, 1, 'and it asks who is signed in');
  await page.signIn(ACCOUNT);
  assert.equal(sent.length, 1);
});

test('another person signing in while Para is asked changes nobody’s answer and nobody’s ride', async () => {
  consents = [];
  const page = await openPage();
  let answer;
  silence = new Promise((resolve) => {
    answer = resolve;
  });
  await page.consent('agree', { maySell: true, mayTrain: false });
  // Another tab: she logged out and Ben signed in, during the read of her record.
  session = { user: BEN };
  silence = null;
  answer();
  await settled();
  assert.deepEqual(
    consents.map((row) => [row.contributor_id, row.may_sell]),
    [[ACCOUNT.id, true]],
  );
  assert.equal(kept.has(`para.contributor-consent.5.${BEN.id}`), false);
  session = { user: ACCOUNT };
  await page.tap('start');
  await ride(3);
  await page.tap('openSave');
  onSessionRead = () => {
    session = { user: BEN };
  };
  await page.tap('save', null);
  assert.deepEqual(
    sent.map(({ by }) => by),
    [ACCOUNT.id],
    'the token read with the check is the one that goes',
  );
});

test('a yes is not given with another account signed in, nor waited on for more than 20 s', async (t) => {
  consents = [];
  session = { user: BEN };
  kept.set(
    `para.contributor-consent.5.${ACCOUNT.id}`,
    JSON.stringify({ agreedAt: 1, ...NEITHER, isRecorded: false, afterWithdrawal: null }),
  );
  await assert.rejects(settleConsent(ACCOUNT.id, 5), { problem: 'not-accepting' });
  assert.deepEqual([given, keptConsent().isRecorded], [[], false]);
  session = { user: ACCOUNT };
  t.mock.timers.enable({ apis: ['setTimeout'] });
  silence = new Promise(() => {});
  let problem = null;
  const asked = settleConsent(ACCOUNT.id, 5).catch((error) => {
    problem = error.problem;
  });
  t.mock.timers.tick(19_999);
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(problem, null);
  t.mock.timers.tick(1);
  await asked;
  assert.equal(problem, 'offline');
});

test('a send asked for before Para has the agreement waits for it, then goes', async () => {
  consents = null;
  const removed = { state: 'removed', at: 1 };
  await putRecording(unowned(1, { owner: ACCOUNT.id, upload: removed }));
  const page = await openPage();
  await page.consent('agree', NEITHER);
  const [saved] = page.host().recording.saved;
  assert.equal(page.statusOf(saved).state, 'removed');
  await page.upload(saved);
  assert.deepEqual(page.statusOf(saved), { state: 'waiting', isAgreementPending: true });
  consents = [];
  await page.comeBack();
  assert.equal(sent.length, 1);
});

test('the tutorial opens by itself after a person’s first Agree, once, and never over a ride', async (t) => {
  const warn = t.mock.method(console, 'warn', () => undefined);
  // Each opening is one entry in the browser's history, for Back to close.
  let opened = 0;
  setGlobal('history', { state: null, pushState: () => (opened += 1) });
  let tutorial = null;
  let isReadyClear = true;
  function Consent() {
    const { recording, agreement } = useRecorderHost();
    const isClear = isReadyClear && recording.phase === 'ready' && agreement.state === 'agreed';
    tutorial = useTutorialEntry(isClear, recording, agreement);
    return null;
  }
  const agreed = async () => {
    await act(async () => tutorial.agree(NEITHER));
    await settled();
    return opened;
  };
  /** A page whose person agrees, on a phone with `rows` on Para and `more` on it. */
  const opensFor = async (rows, more = []) => {
    session = { user: ACCOUNT };
    kept.clear();
    phone.clear();
    opened = 0;
    consents = rows;
    for (const recording of more) await putRecording(recording);
    const page = await openPage(h(Consent));
    return [await agreed(), page];
  };
  const [firstTime, page] = await opensFor([]);
  assert.equal(firstTime, 1);
  await page.tap('start');
  await ride(3);
  await page.tap('cancel');
  assert.equal(opened, 1, 'not again after a ride');
  await page.close();
  const again = await openPage(h(Consent));
  assert.equal(opened, 1, 'nor on a reload');
  await again.close();
  const others = [
    ['an older text', [{ ...AGREED_ROW, consent_version: 4 }]],
    ['withdrawn', [{ ...AGREED_ROW, withdrawn_at: '2026-12-23T01:00:00Z' }]],
    ['no answer from Para', null],
    ['rides from before', [], [unowned(1, { owner: ACCOUNT.id })]],
  ];
  for (const [name, rows, more] of others) {
    const [times, theirs] = await opensFor(rows, more);
    assert.equal(theirs.host().agreement.state, 'agreed', name);
    assert.equal(times, 0, name);
    await theirs.close();
  }
  // The app's permissions come first; a ride begun before it opened has it never open.
  isReadyClear = false;
  const [held, waiting] = await opensFor([]);
  assert.equal(held, 0);
  isReadyClear = true;
  await waiting.showRecord(true);
  await settled();
  assert.equal(opened, 1);
  await waiting.close();
  isReadyClear = false;
  const [, riding] = await opensFor([]);
  await riding.tap('start');
  await riding.tap('cancel');
  isReadyClear = true;
  await riding.showRecord(true);
  await settled();
  assert.equal(opened, 0);
  await riding.close();
  // Nor does it wait for the next person, whether Ana signed out first or not.
  for (const isSignedOut of [true, false]) {
    isReadyClear = false;
    const [, shared] = await opensFor([BEN_AGREED]);
    kept.set(`para.contributor-consent.5.${BEN.id}`, JSON.stringify(keptConsent()));
    if (isSignedOut) await shared.endSession();
    await shared.signIn(BEN);
    isReadyClear = true;
    await shared.showRecord(true);
    await settled();
    assert.equal(shared.host().agreement.state, 'agreed');
    assert.equal(opened, 0, isSignedOut ? 'signed out' : 'from another tab');
    await shared.close();
  }
  // Opened from Record's ? before its code is here, it is open once: one Back closes it.
  let arrive;
  globalThis.tutorialCode = new Promise((resolve) => {
    arrive = resolve;
  });
  isTutorialSlow = true;
  const [early, asked] = await opensFor([]);
  assert.equal(early, 0);
  await act(async () => tutorial.open());
  arrive();
  await settled();
  isTutorialSlow = false;
  assert.deepEqual([opened, tutorial.isOpen], [1, true]);
  await asked.close();
  // Not fetched, Record is as Agree leaves it, and says nothing.
  isTutorialLost = true;
  warn.mock.resetCalls();
  const [lost, record] = await opensFor([]);
  isTutorialLost = false;
  assert.deepEqual([lost, record.phase()], [0, 'ready']);
  assert.equal(warn.mock.callCount(), 1);
});

test('the consent text, once shown, is not taken away while Para is asked again', async () => {
  consents = null;
  const page = await openPage();
  assert.equal(page.host().agreement.state, 'needed');
  let answer;
  silence = new Promise((resolve) => {
    answer = resolve;
  });
  await page.comeBack();
  assert.equal(page.host().agreement.state, 'needed');
  await page.signIn(BEN);
  assert.equal(page.host().agreement.state, 'checking', 'the next person waits for their own');
  answer();
  await settled();
  assert.equal(page.host().agreement.state, 'needed');
});

test('a yes Para did not take is given again by itself, after a longer wait each time', async (t) => {
  t.mock.timers.enable({ apis: ['setInterval'] });
  consents = null;
  const page = await openPage();
  await page.consent('agree', NEITHER);
  const wait = async (seconds) => {
    await act(async () => t.mock.timers.tick(seconds * 1000));
    await settled();
  };
  await wait(30);
  consents = [];
  await wait(59);
  assert.deepEqual(given, [], 'not before its next turn');
  await wait(1);
  assert.equal(given.length, 1);
  assert.equal(page.host().agreement.isRecorded, true);
  await wait(3600);
  assert.equal(given.length, 1, 'taken, there is nothing more to give');
  await page.close();
});

test('withdrawn on another phone: asked again, nothing more goes, and only a new yes counts', async () => {
  const page = await openPage();
  assert.equal(page.host().agreement.state, 'agreed', 'agreed on another phone: not asked');
  consents = [...consents, { ...AGREED_ROW, id: 2, withdrawn_at: '2026-12-23T01:00:00Z' }];
  await page.comeBack();
  assert.equal(page.host().agreement.state, 'needed');
  assert.equal(page.host().agreement.version, 4);
  assert.equal(keptConsent(), null);
  assert.deepEqual(given, [], 'the old yes is not given again by itself');
  await page.consent('agree', NEITHER);
  assert.equal(given.at(-1).agree_again, true);
  assert.equal(page.host().agreement.state, 'agreed');
});

test('another tab’s answer is heard here, a yes and a withdrawal', async () => {
  consents = [];
  const page = await openPage();
  const key = `para.contributor-consent.5.${ACCOUNT.id}`;
  const hear = async (newValue) => {
    if (newValue === null) kept.delete(key);
    else kept.set(key, newValue);
    const event = Object.assign(new Event('storage'), { key, newValue });
    await act(async () => heard.dispatchEvent(event));
    await settled();
  };
  await hear(JSON.stringify({ agreedAt: 1, ...NEITHER, isRecorded: true, afterWithdrawal: null }));
  assert.equal(page.host().agreement.state, 'agreed');
  await hear(null);
  assert.equal(page.host().agreement.state, 'needed');
});

test('an answer the phone will not keep is not taken, and a missing account cannot give one', async () => {
  consents = [];
  const page = await openPage();
  const { setItem } = globalThis.localStorage;
  globalThis.localStorage.setItem = () => {
    throw new Error('QuotaExceededError');
  };
  try {
    assert.throws(() => page.host().agreement.agree(NEITHER), /Quota/);
  } finally {
    globalThis.localStorage.setItem = setItem;
  }
  assert.equal(page.host().agreement.state, 'needed');
  await page.endSession();
  assert.throws(() => page.host().agreement.agree(NEITHER), /Nobody is signed in/);
  assert.deepEqual(given, []);
});

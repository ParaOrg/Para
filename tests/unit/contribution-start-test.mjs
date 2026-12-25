// Use this line and Draw a hintuan here, apart from the browser: the upload's
// line thinned to what the router is asked for, the box a hinto starts, and a ride whose contributor
// withdrew their consent: no drawing begins from it, and one begun before is not saved, by any
// save, nor after a reload. The drawing is the studio's own (useDrawing), with no map.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/contribution-start-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { act, createElement as h } from 'react';
import { onlineManager, QueryClientProvider } from '@tanstack/react-query';

import {
  boxAround,
  controlPointsOf,
} from '../../src/features/studio/contributors/actions/contribution-start.ts';
import { useAvailableStart } from '../../src/features/studio/contributors/actions/use-available-start.ts';
import { useContributionStart } from '../../src/features/studio/contributors/actions/use-contribution-start.ts';
import { contributionKeys } from '../../src/features/studio/data/contribution-keys.ts';
import { setSupabase } from '../../src/features/studio/data/supabase.ts';
import { useDrawing } from '../../src/features/studio/drawing/use-drawing.ts';
import { SaveCheckContext } from '../../src/features/studio/panels/save-check.ts';
import { useHotspotSave } from '../../src/features/studio/panels/use-hotspot-save.ts';
import { useNewPlaceSave } from '../../src/features/studio/panels/use-new-place-save.ts';
import { useRouteSave } from '../../src/features/studio/panels/use-route-save.ts';
import { pointInRing } from '../../src/features/routes/geo/ring.ts';
import { createQueryClient } from '../../src/shared/lib/query-client.ts';
import { fakeSupabase } from './fixtures/fake-supabase.mjs';

// ------------------------------------------------------------ React in Node
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
globalThis.window ??= globalThis;
globalThis.HTMLIFrameElement ??= class {};
const noop = () => {};
globalThis.addEventListener ??= noop;
globalThis.removeEventListener ??= noop;
globalThis.requestAnimationFrame ??= () => 0;
globalThis.cancelAnimationFrame ??= noop;
globalThis.Node ??= class {};
// The router, never answering: a line begun from a ride keeps its straight stand-ins.
globalThis.fetch = () => new Promise(noop);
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

/** A wandering line north, a point every ~10 m, 600 of them. */
const wander = Array.from({ length: 600 }, (_, i) => [
  121.05 + Math.sin(i / 20) * 0.0004,
  14.7 + i * 0.00009,
]);

test('a long line becomes few control points, ends kept, in order', () => {
  const points = controlPointsOf(wander);
  assert.ok(points.length >= 2 && points.length <= 25, `${points.length} points`);
  assert.deepEqual(points[0], wander[0]);
  assert.deepEqual(points.at(-1), wander.at(-1));
  for (let i = 1; i < points.length; i += 1) assert.ok(points[i][1] > points[i - 1][1]);
});

test('a straight line needs only its two ends', () => {
  const straight = Array.from({ length: 50 }, (_, i) => [121.05, 14.7 + i * 0.0001]);
  assert.equal(controlPointsOf(straight).length, 2);
});

test('the box a hinto starts surrounds it, four corners, about 40 m across', () => {
  const at = [121.06, 14.68];
  const box = boxAround(at);
  assert.equal(box.length, 4);
  assert.ok(pointInRing(at, box));
  assert.ok(!pointInRing([121.06, 14.6806], box), 'a point 60 m north is outside');
  assert.ok(pointInRing([121.06, 14.6801], box), 'a point 11 m north is inside');
});

const RIDE = 'c0000000-0000-4000-8000-000000000001';
const LINE = [
  [121.05, 14.7],
  [121.05, 14.71],
];
const fromRide = {
  kind: 'direction',
  contributionId: RIDE,
  points: LINE,
  startName: '',
  endName: '',
};
const fromHinto = { kind: 'hintuan', contributionId: RIDE, ring: boxAround(LINE[0]) };
const WITHDRAWN_AT = '2026-12-23T08:00:00+00:00';

/** A database with the one ride: `ride.withdrawnAt` is its mark, changed as a test goes. */
function rideDatabase() {
  const ride = { withdrawnAt: null, isDeleted: false, error: null, useError: null, waits: null };
  /** Holds the ride's answers back until what it returns is called. */
  ride.hold = () => {
    let release;
    ride.waits = new Promise((done) => (release = done));
    return release;
  };
  const fake = fakeSupabase(async ({ table, op, filters }) => {
    if (table === 'contribution_use') return { error: ride.useError };
    if (table !== 'contribution' || op !== 'select') return { data: [] };
    await ride.waits;
    if (ride.error) return { error: ride.error };
    const wantsUnmarked = filters.some(([f, col]) => f === 'is' && col === 'consent_withdrawn_at');
    const isFound = !ride.isDeleted && (!wantsUnmarked || ride.withdrawnAt === null);
    return { data: isFound ? [{ id: RIDE }] : [] };
  });
  setSupabase(fake.client);
  return { ride, log: fake.log };
}

async function mount(Probe, client = createQueryClient()) {
  const root = createRoot({ ...container });
  await act(async () => root.render(h(QueryClientProvider, { client }, h(Probe))));
  return async () => {
    await act(async () => root.unmount());
    client.clear();
  };
}
/** Presses, and lets the request it made come back. */
const pressed = (press) =>
  act(async () => {
    press();
    await new Promise((done) => setImmediate(done));
  });

/** Waits for `isDone`: the query library tells a component of a change a moment after it. */
async function until(isDone) {
  const end = Date.now() + 2000;
  while (!isDone()) {
    assert.ok(Date.now() < end, 'timed out');
    await act(async () => new Promise((done) => setTimeout(done, 5)));
  }
}

test('a ride read before it was withdrawn or deleted begins no drawing, and the editor is told', async () => {
  const { ride } = rideDatabase();
  const begun = [];
  const refused = [];
  let available;
  const unmount = await mount(function Probe() {
    available = useAvailableStart({
      onStart: (next) => begun.push(next.kind),
      onRefused: (text) => refused.push(text),
    });
    return null;
  });
  const pressBoth = async () => {
    begun.length = refused.length = 0;
    await pressed(() => available.startFrom(fromRide));
    await pressed(() => available.startFrom(fromHinto));
  };
  await pressBoth();
  assert.deepEqual([begun, refused], [['direction', 'hintuan'], []]);
  const GONE = 'This recording is no longer available, so nothing new can be drawn from it.';
  ride.withdrawnAt = WITHDRAWN_AT;
  await pressBoth();
  assert.deepEqual([begun, refused], [[], [GONE, GONE]]);
  Object.assign(ride, { withdrawnAt: null, isDeleted: true });
  await pressBoth();
  assert.deepEqual([begun, refused], [[], [GONE, GONE]]);
  // An answer that never came is not a yes.
  ride.error = { message: 'no signal' };
  await pressBoth();
  const UNKNOWN = 'The recording could not be checked: no signal';
  assert.deepEqual([begun, refused], [[], [UNKNOWN, UNKNOWN]]);
  // Offline too it is said at once: no drawing is left to begin when the signal returns.
  onlineManager.setOnline(false);
  await pressBoth();
  onlineManager.setOnline(true);
  assert.deepEqual([begun, refused], [[], [UNKNOWN, UNKNOWN]]);
  // The buttons wait for a slow answer, and no longer.
  Object.assign(ride, { isDeleted: false, error: null });
  await until(() => !available.isStarting);
  const release = ride.hold();
  await pressed(() => available.startFrom(fromRide));
  await until(() => available.isStarting);
  await pressed(release);
  await until(() => !available.isStarting);
  await unmount();
});

/** The device's storage, where a drawing's draft outlives the page. */
function freshStorage() {
  const store = new Map();
  globalThis.localStorage = {
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => store.set(key, value),
    removeItem: (key) => store.delete(key),
  };
}

/** The Playground as the studio wires it: the drawing, its upload, and each save that reads both. */
async function playground() {
  const seen = { notices: [] };
  function Saves() {
    seen.route = useRouteSave({
      facts: {
        borrowedForSave: async () => 0,
        borrowParent: null,
        borrowPart: null,
        reversed: false,
      },
      draw: { controlPoints: LINE, segments: [] },
      hotspots: [],
    });
    seen.hotspot = useHotspotSave({});
    seen.place = useNewPlaceSave({
      ring: fromHinto.ring,
      hotspots: [],
      directions: NO_LINES,
      onSaved: noop,
    });
    return null;
  }
  const client = createQueryClient();
  /** Whether a no about the ride is kept, for every list and map that would show it. */
  seen.isRefusalKept = () =>
    RIDE in (client.getQueryData(contributionKeys.unavailable())?.noes ?? {});
  const unmount = await mount(function Shell() {
    seen.draw = useDrawing(null);
    seen.source = useContributionStart({
      map: null,
      draw: seen.draw,
      setNotice: (text) => seen.notices.push(text),
    });
    return h(SaveCheckContext, { value: seen.source.checkSource }, h(Saves));
  }, client);
  return { seen, unmount };
}
const NO_LINES = [];
const NOT_SAVED =
  'The recording this drawing began from is no longer available, so it can’t be saved. Discard it, then draw it by hand.';
const SAVES = {
  route: (seen) => seen.route.save({ routeId: null, directionId: null }, 'draft'),
  hotspot: (seen) =>
    seen.hotspot.save({ hotspotId: null, ring: fromHinto.ring, hotspots: [] }, {}, 'draft'),
  place: (seen) => seen.place.save({ kind: 'terminal', name: 'Fairview', informal: '' }),
};

/** Presses each save: its error, and that a refused one asked about the ride and wrote nothing. */
async function assertHeldBack(seen, log, error, when) {
  for (const [kind, save] of Object.entries(SAVES)) {
    log.length = 0;
    await act(() => save(seen));
    assert.equal(seen[kind].error, error, `${kind}, ${when}`);
    assert.deepEqual(
      log.map((q) => q.table),
      ['contribution'],
      `${kind}, ${when}`,
    );
  }
}
/** Presses each save: none is held back for the ride, which is asked about `times` times. */
async function assertLetThrough(seen, log, times, when) {
  for (const [kind, save] of Object.entries(SAVES)) {
    log.length = 0;
    await act(() => save(seen));
    assert.notEqual(seen[kind].error, NOT_SAVED, `${kind}, ${when}`);
    assert.equal(log.filter((q) => q.table === 'contribution').length, times, `${kind}, ${when}`);
  }
}

test('a drawing whose ride is withdrawn meanwhile is not saved, even once said not to be from it', async () => {
  freshStorage();
  const { ride, log } = rideDatabase();
  const { seen, unmount } = await playground();
  await act(async () => seen.source.begin(fromRide));
  await act(async () => seen.source.forget());
  assert.equal(seen.source.source, null);
  await assertLetThrough(seen, log, 1, 'not withdrawn');
  assert.equal(seen.isRefusalKept(), false);
  ride.withdrawnAt = WITHDRAWN_AT;
  await assertHeldBack(seen, log, NOT_SAVED, 'withdrawn');
  assert.equal(seen.isRefusalKept(), true);
  // A check that was never answered is not a yes.
  Object.assign(ride, { withdrawnAt: null, error: { message: 'no signal' } });
  await assertHeldBack(seen, log, 'The recording could not be checked: no signal', 'no answer');
  await unmount();
});

test('a reload brings the drawing back with its ride: its save asks, and its use is recorded', async () => {
  for (const [from, kind] of [
    [fromRide, 'direction'],
    [fromHinto, 'hintuan'],
  ]) {
    freshStorage();
    const { ride, log } = rideDatabase();
    const before = await playground();
    await act(async () => before.seen.source.begin(from));
    await before.unmount();
    const { seen, unmount } = await playground();
    assert.equal(seen.draw.upload.id, RIDE, kind);
    assert.deepEqual(seen.source.source, { kind, names: null });
    if (kind === 'direction') {
      await act(async () => seen.source.recordSaved('d1', LINE));
      assert.deepEqual(
        log.filter((q) => q.table === 'contribution_use').map((q) => q.payload),
        [[{ contribution_id: RIDE, kind, subject_id: 'd1' }]],
      );
    }
    ride.withdrawnAt = WITHDRAWN_AT;
    await assertHeldBack(seen, log, NOT_SAVED, `${kind}, reloaded`);
    await unmount();
  }
});

test('a drawing said not to be from its ride stays so over a reload, and its save still asks', async () => {
  freshStorage();
  const { ride, log } = rideDatabase();
  const before = await playground();
  await act(async () => before.seen.source.begin(fromRide));
  await act(async () => before.seen.source.forget());
  await before.unmount();
  const { seen, unmount } = await playground();
  assert.equal(seen.source.source, null);
  await act(async () => seen.source.recordSaved('d1', LINE));
  assert.equal(log.filter((q) => q.table === 'contribution_use').length, 0);
  ride.withdrawnAt = WITHDRAWN_AT;
  await assertHeldBack(seen, log, NOT_SAVED, 'reloaded');
  await unmount();
});

test('the next drawing keeps nothing of the last one’s ride, discarded or loaded over', async () => {
  freshStorage();
  const { ride, log } = rideDatabase();
  const { seen, unmount } = await playground();
  const nextOnes = {
    'discarded, then drawn by hand': async () => {
      await act(async () => seen.draw.cancel());
      await act(async () => seen.draw.start());
    },
    'a saved direction that finished loading': () =>
      act(async () =>
        seen.draw.load({ id: 'd1', routeId: 'r1', controlPoints: LINE, segments: [] }),
      ),
  };
  for (const [when, next] of Object.entries(nextOnes)) {
    ride.withdrawnAt = null;
    await act(async () => seen.source.begin(fromRide));
    ride.withdrawnAt = WITHDRAWN_AT;
    await assertHeldBack(seen, log, NOT_SAVED, when);
    await next();
    assert.equal(seen.draw.upload, null, when);
    assert.equal(seen.source.source, null, when);
    await assertLetThrough(seen, log, 0, when);
    await act(async () => seen.draw.cancel());
  }
  await unmount();
});

test('a ride withdrawn or deleted between the save and the record of its use is said in plain words', async () => {
  freshStorage();
  const { ride } = rideDatabase();
  const { seen, unmount } = await playground();
  await act(async () => seen.source.begin(fromRide));
  ride.useError = {
    code: 'P0001',
    message: 'ride_withdrawn: its person withdrew their consent, so nothing new is drawn from it',
  };
  await act(async () => seen.source.recordSaved('d1', LINE));
  ride.useError = {
    code: '23503',
    message: 'insert or update on table "contribution_use" violates foreign key constraint',
  };
  await act(async () => seen.source.recordSaved('d1', LINE));
  ride.useError = { message: 'no signal' };
  await act(async () => seen.source.recordSaved('d1', LINE));
  assert.deepEqual(seen.notices, [
    'Saved, but the recording it came from is no longer available, so that was not recorded.',
    'Saved, but the recording it came from is no longer available, so that was not recorded.',
    'Saved, but The recordings it came from were not recorded: no signal',
  ]);
  await unmount();
});

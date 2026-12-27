// Use this line and Draw a hintuan here, apart from the browser: the upload's
// line thinned to what the router is asked for, the box a hinto starts, and a ride whose contributor
// withdrew their consent: no drawing begins from it, and one begun before is not saved, by any
// save, nor after a reload. The drawing is the studio's own (useDrawing), with no map.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/contribution-start-test.mjs
import { mock, test } from 'node:test';
import assert from 'node:assert/strict';
import { act, createElement as h } from 'react';
import { onlineManager, QueryClientProvider } from '@tanstack/react-query';

import {
  boxAround,
  controlPointsOf,
} from '../../src/features/studio/contributors/actions/contribution-start.ts';
import {
  lineStart,
  marksOnRide,
} from '../../src/features/studio/contributors/actions/line-start.ts';
import {
  MARKS,
  addMarks,
  setMarks,
} from '../../src/features/studio/contributors/actions/marks-layer.ts';
import { modeHint, modeOfRide } from '../../src/features/studio/contributors/actions/ride-mode.ts';
import { useAvailableStart } from '../../src/features/studio/contributors/actions/use-available-start.ts';
import { useContributionStart } from '../../src/features/studio/contributors/actions/use-contribution-start.ts';
import { alongTheWay } from '../../src/features/studio/contributors/along-the-way.ts';
import { stretchesOf } from '../../src/features/studio/contributors/recording-stretches.ts';
import { ANSWER_LIMIT_MS } from '../../src/features/studio/data/answer-limit.ts';
import { contributionKeys } from '../../src/features/studio/data/contribution-keys.ts';
import { runReviewCommand } from '../../src/features/studio/data/review-commands.ts';
import { reviewKeys } from '../../src/features/studio/data/review-keys.ts';
import { setSupabase } from '../../src/features/studio/data/supabase.ts';
import { useDrawing } from '../../src/features/studio/drawing/use-drawing.ts';
import { SaveSourceContext } from '../../src/features/studio/panels/save-source.ts';
import { useHotspotSave } from '../../src/features/studio/panels/use-hotspot-save.ts';
import { useNewPlaceSave } from '../../src/features/studio/panels/use-new-place-save.ts';
import { useRouteSave } from '../../src/features/studio/panels/use-route-save.ts';
import { POINT_LAYER } from '../../src/features/studio/drawing/draw-point-layers.ts';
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
  ride: null,
  marks: [],
  leftBehind: [],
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
  const UNKNOWN = 'The recording could not be checked: no signal. Try again.';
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
  const seen = { notices: [], isReversed: false, line: LINE };
  function Saves() {
    seen.route = useRouteSave({
      facts: {
        borrowedForSave: async () => 0,
        borrowParent: null,
        borrowPart: null,
        get reversed() {
          return seen.isReversed;
        },
      },
      draw: {
        get controlPoints() {
          return seen.line;
        },
        segments: [],
      },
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
      setNotice: (toast) => seen.notices.push(toast),
    });
    return h(SaveSourceContext, { value: seen.source.saveSource }, h(Saves));
  }, client);
  return { seen, client, unmount };
}
const NO_LINES = [];
const SAVED = {
  ...{ subjectId: 'd1', draftOf: 'r1', intent: 'draft', draft: undefined },
  remembered: { current: [] },
};
const NOT_SAVED =
  'The recording this drawing began from is no longer available, so it can’t be saved. Discard it, then draw it by hand.';
const SAVES = {
  route: (seen) => seen.route.save({ routeId: null, directionId: null }, 'draft'),
  hotspot: (seen) =>
    seen.hotspot.save({ hotspotId: null, ring: fromHinto.ring, hotspots: [] }, {}, 'draft'),
  place: (seen) => seen.place.save({ kind: 'terminal', name: 'Fairview', informal: '' }),
};

/** What a save says went wrong: a form's note has its words among others, a new place's is the words. */
const errorOf = ({ error }) => error?.text ?? error;

/** Presses each save: its error, and that a refused one asked about the ride and wrote nothing. */
async function assertHeldBack(seen, log, error, when) {
  for (const [kind, save] of Object.entries(SAVES)) {
    log.length = 0;
    await act(() => save(seen));
    assert.equal(errorOf(seen[kind]), error, `${kind}, ${when}`);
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
    assert.notEqual(errorOf(seen[kind]), NOT_SAVED, `${kind}, ${when}`);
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
  await assertHeldBack(
    seen,
    log,
    'The recording could not be checked: no signal. Try again.',
    'no answer',
  );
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
    // Its names, its ride and what stood beside the line were the page's alone.
    const nothingElse = { names: null, ride: null, marks: [], leftBehind: [] };
    assert.deepEqual(
      seen.source.source,
      kind === 'direction' ? { kind, ...nothingElse } : { kind },
    );
    if (kind === 'direction') {
      await act(async () => seen.source.saveSource.record(SAVED));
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
  await act(async () => seen.source.saveSource.record(SAVED));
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

// ------------------------------------------- the draft, its use, its publish
/** Later each time, as the database's clock is. */
let ticks = 0;
const moment = () => new Date(Date.UTC(2026, 11, 24) + ++ticks).toISOString();
const NO_SIGNAL = { error: { message: 'no signal' } };
/** Whether a row passes a query's filters. */
const isMatch = (row, filters) =>
  filters.every(([how, col, value]) => {
    if (how === 'in') return value.includes(row[col]);
    if (how === 'gte') return row[col] >= value;
    return ['eq', 'is'].includes(how) ? row[col] === value : true;
  });

/**
 * A database that keeps the drafts, the uses and what is published, for a whole save:
 * `refuse[step]` answers for the step instead, `fault(step)` says how a request goes wrong
 * (`failed`, `lost` once it was done, or `busy`), `steps` is what was asked for, in order.
 */
function wholeDatabase() {
  const kept = { drafts: [], uses: new Set(), published: null, steps: [], refuse: {}, fault: noop };
  const rows = { route: [], route_variant: [], stop: [] };
  const usedAt = new Map();
  /** The rides that stood still where the box is. */
  kept.hintos = [RIDE];
  const read = (table) => (q) => {
    const found = rows[table].filter((row) => isMatch(row, q.filters));
    return { data: q.single || q.maybeSingle ? (found[0] ?? null) : found, count: found.length };
  };
  const publish = ({ kind, subject_id: id, payload }) => {
    const add = (table, row) => {
      const before = rows[table].find((r) => r.id === row.id);
      const revision = (before?.revision ?? 0) + 1;
      rows[table] = [...rows[table].filter((r) => r !== before), { ...before, ...row, revision }];
    };
    if (kind === 'hotspot') add('stop', { ...payload.stop, id, status: 'approved' });
    else {
      add('route', { ...payload.route, id, status: 'approved' });
      for (const d of payload.directions) add('route_variant', { ...d, route_id: id });
    }
  };
  const answers = {
    claim_draft: ({ payload }) => {
      const stored = kept.drafts.find((d) => d.subject_id === payload.p_subject_id);
      if (stored) return { data: { code: 'ok', created: false, draft: stored } };
      const at = moment();
      const draft = {
        ...{ id: `draft of ${payload.p_subject_id} ${at}`, kind: payload.p_kind },
        ...{ subject_id: payload.p_subject_id, is_new: payload.p_is_new },
        ...{ base_revision: payload.p_base_revision, revision: 1, status: 'draft', note: null },
        ...{ editor_id: null, payload: payload.p_payload, submitted_at: null },
        ...{ created_at: at, updated_at: at },
      };
      kept.drafts.push(draft);
      return { data: { code: 'ok', created: true, draft } };
    },
    save_draft: ({ payload }) => {
      const i = kept.drafts.findIndex((d) => d.id === payload.p_draft);
      const before = kept.drafts[i];
      if (before?.revision !== payload.p_revision) return { data: { code: 'revision_mismatch' } };
      const draft = { ...before, revision: before.revision + 1, payload: payload.p_payload };
      kept.drafts[i] = draft;
      return { data: { code: 'ok', draft } };
    },
    publish_draft: ({ payload }) => {
      const draft = kept.drafts.find((d) => d.id === payload.p_draft);
      if (!draft) return { data: { code: 'no_draft' } };
      publish(draft);
      kept.drafts = kept.drafts.filter((d) => d !== draft);
      kept.published = draft;
      return { data: { code: 'approved' } };
    },
    discard_draft: ({ payload }) => {
      kept.drafts = kept.drafts.filter((d) => d.id !== payload.p_draft);
      return { data: { code: 'discarded' } };
    },
    contribution_use: ({ op, payload, filters }) => {
      if (op === 'upsert') {
        const asked = payload.map((u) => `${u.contribution_id} ${u.kind} ${u.subject_id}`);
        const isNew = asked.some((use) => !kept.uses.has(use));
        if (kept.isWithdrawn && isNew) return { error: { message: 'ride_withdrawn' } };
        for (const use of asked) {
          if (!kept.uses.has(use)) usedAt.set(use, moment());
          kept.uses.add(use);
        }
        return {};
      }
      const found = [...kept.uses].filter((use) => {
        const [contribution_id, , subject_id] = use.split(' ');
        return isMatch({ contribution_id, subject_id, created_at: usedAt.get(use) }, filters);
      });
      if (op === 'delete') for (const use of found) kept.uses.delete(use);
      if (op === 'delete' || !kept.isWithdrawn) return { data: [] };
      const ids = found.map((use) => use.split(' '));
      return { data: ids.map(([id, , subject]) => ({ contribution_id: id, subject_id: subject })) };
    },
    contribution: () => ({ data: kept.isWithdrawn ? [] : [{ id: RIDE }] }),
    hinto: () => ({
      data: kept.hintos.map((id) => ({ contribution_id: id, lng: LINE[0][0], lat: LINE[0][1] })),
    }),
    draft: (q) => {
      const found = kept.drafts.filter((row) => isMatch(row, q.filters));
      return { data: q.maybeSingle ? (found[0] ?? null) : found };
    },
    ...{ route: read('route'), route_variant: read('route_variant'), stop: read('stop') },
  };
  const STEPS = [
    'claim_draft',
    'save_draft',
    'contribution_use',
    'forget contribution_use',
    'read contribution_use',
    'publish_draft',
  ];
  const fake = fakeSupabase((q) => {
    const how =
      { select: 'read ', delete: 'forget ' }[q.table === 'contribution_use' && q.op] ?? '';
    const isDrafts = q.table === 'draft' && !q.maybeSingle;
    const step = isDrafts ? 'read drafts' : q.table === 'rpc' ? q.op : `${how}${q.table}`;
    if (STEPS.includes(step)) kept.steps.push(step);
    if (kept.refuse[step]) return kept.refuse[step](q);
    const fault = kept.fault(step);
    if (fault === 'failed') return NO_SIGNAL;
    if (fault === 'busy') return { data: { code: 'busy' } };
    const answer = answers[q.table === 'rpc' ? q.op : q.table] ?? (() => ({ data: [], count: 0 }));
    const answered = answer(q);
    return fault === 'lost' ? NO_SIGNAL : answered;
  });
  setSupabase(fake.client);
  /** The route a payload makes is on the map already. */
  kept.seed = (id, payload) => publish({ kind: 'route', subject_id: id, payload });
  kept.directions = () => rows.route_variant;
  kept.answers = answers;
  /** What the draft would put on the map, or did: the direction with a line, or the hintuan. */
  kept.subject = () => {
    const draft = kept.drafts[0] ?? kept.published;
    return draft.kind === 'route'
      ? draft.payload.directions.find((d) => d.shape).id
      : draft.subject_id;
  };
  return kept;
}
/** The drawing cancelled, so that nothing of it waits its turn at the router, and the page closed. */
const leave = async (seen, unmount) => {
  await act(async () => seen.draw.cancel());
  await unmount();
};
const ROUTE_FORM = {
  ...{ routeId: null, directionId: null, signboard: '', mode: 'jeepney', fareNote: '', via: '' },
  ...{ headHotspotId: 'fairview', tailHotspotId: 'cubao', isLoop: false },
};
const BOX = { kind: 'hintuan', name: 'Palengke', informal: '', aliases: [], note: '' };
const FROM = {
  direction: [fromRide, 'route', (seen, intent) => seen.route.save(ROUTE_FORM, intent)],
  hintuan: [
    fromHinto,
    'hotspot',
    (seen, intent, onStored = noop) =>
      seen.hotspot.save(
        { hotspotId: null, ring: fromHinto.ring, hotspots: [], ...BOX },
        { ...BOX, ring: fromHinto.ring, directions: [] },
        intent,
        onStored,
      ),
  ],
};
/** Runs `then` for a line and for a box begun from the ride, each in a Playground of its own. */
async function eachSource(then) {
  for (const [kind, [from, form, save]] of Object.entries(FROM)) {
    freshStorage();
    const db = wholeDatabase();
    const { seen, client, unmount } = await playground();
    /** The last step asked for when the form heard its draft was stored. */
    const stored = [];
    await act(async () => seen.source.begin(from));
    db.steps.length = 0;
    await then({
      kind,
      db,
      client,
      stored,
      press: (intent) => act(() => save(seen, intent, () => stored.push(db.steps.at(-1)))),
      deny: () => act(async () => seen.source.forget()),
      form: () => seen[form],
    });
    await leave(seen, unmount);
  }
}

test('a publish records the ride its drawing came from once the draft is stored, before it is published', async () => {
  await eachSource(async ({ kind, db, press, form }) => {
    await press('publish');
    assert.equal(form().error, null, kind);
    assert.deepEqual(
      db.steps,
      ['claim_draft', 'contribution_use', 'read contribution_use', 'publish_draft'],
      kind,
    );
    assert.deepEqual([...db.uses], [`${RIDE} ${kind} ${db.subject()}`]);
  });
});

test('a draft that is refused, or never answered, leaves no ride recorded as used; pressed again, it is', async () => {
  const lost = { error: { message: 'no signal' } };
  await eachSource(async ({ kind, db, press, form }) => {
    for (const answer of [{ data: { code: 'busy' } }, lost]) {
      db.refuse.claim_draft = () => answer;
      await press('publish');
      assert.ok(form().error?.text, kind);
      assert.deepEqual([db.steps, db.uses.size], [['claim_draft'], 0], kind);
      db.steps.length = 0;
    }
    db.refuse = {};
    await press('publish');
    assert.equal(form().error, null, kind);
    assert.deepEqual([...db.uses], [`${RIDE} ${kind} ${db.subject()}`]);
    assert.ok(db.published, kind);
  });
});

test('a use that is refused, or never answered, stops the publish and is said; pressed again, both are done', async () => {
  const failures = [
    ['no signal', () => ({ error: { message: 'no signal' } })],
    ['Para did not answer in time', () => new Promise(noop)],
  ];
  for (const [why, refusing] of failures) {
    await eachSource(async ({ kind, db, press, form }) => {
      db.refuse.contribution_use = refusing;
      mock.timers.enable({ apis: ['setTimeout'] });
      const pressed = press('publish');
      // Turns, not time: the clock is stopped.
      for (let turn = 0; turn < 500 && !db.steps.includes('contribution_use'); turn += 1)
        await new Promise(setImmediate);
      mock.timers.tick(ANSWER_LIMIT_MS);
      await pressed;
      mock.timers.reset();
      assert.equal(
        form().error?.text,
        `Saved as a draft, not published. Para could not record which recording it came from (${why}). Press Publish again.`,
      );
      assert.deepEqual([db.uses.size, db.published], [0, null], kind);
      db.refuse = {};
      await press('publish');
      assert.equal(form().error, null, kind);
      assert.deepEqual([...db.uses], [`${RIDE} ${kind} ${db.subject()}`]);
      assert.ok(db.published, kind);
    });
  }
});

test('a draft whose publish failed is recorded once, against the same line, however often it is pressed', async () => {
  await eachSource(async ({ kind, db, press, form }) => {
    db.refuse.publish_draft = () => ({ data: { code: 'busy' } });
    await press('publish');
    await press('publish');
    assert.match(form().error?.text, /not published/, kind);
    assert.deepEqual([...db.uses], [`${RIDE} ${kind} ${db.subject()}`]);
  });
});

test('a ride withdrawn or deleted after the save asked stops the publish, and is said in plain words', async () => {
  const refused = {
    withdrawn: {
      code: 'P0001',
      message: 'ride_withdrawn: its person withdrew their consent, so nothing new is drawn from it',
    },
    deleted: {
      code: '23503',
      message: 'insert or update on table "contribution_use" violates foreign key constraint',
    },
  };
  for (const [how, error] of Object.entries(refused)) {
    for (const isDenied of [false, true]) {
      await eachSource(async ({ kind, db, press, deny, form }) => {
        if (isDenied) await deny();
        // It goes as the draft is stored: the save has asked about it, and asks for its use next.
        const { claim_draft: claim } = db.answers;
        db.refuse.claim_draft = (q) => {
          db.refuse.contribution = () => ({ data: [] });
          return claim(q);
        };
        // The database leaves a withdrawn ride out of a box's uses with no word of it
        // (refuse_withdrawn_use), and refuses a line's; one deleted is refused of both.
        db.refuse.contribution_use = () =>
          kind === 'hintuan' && how === 'withdrawn' ? {} : { error };
        await press('publish');
        assert.equal(
          form().error?.text,
          'Saved as a draft, not published. The recording it came from is no longer available.',
          `${kind}, ${how}, denied ${isDenied}`,
        );
        assert.deepEqual([db.published, db.uses.size], [null, 0], kind);
      });
    }
  }
});

test('a publish that is never answered says the draft is saved, and what to press', async () => {
  await eachSource(async ({ kind, db, press, form }) => {
    db.refuse.publish_draft = () => ({ error: { message: 'no signal' } });
    await press('publish');
    assert.match(
      form().error?.text,
      /^Saved as a draft\. Para could not say whether it was published\. Check the map before you press Publish again: it may be there already\.$/,
      kind,
    );
    db.refuse = { 'read contribution_use': () => ({ error: { message: 'no signal' } }) };
    await press('publish');
    assert.equal(
      form().error?.text,
      'Saved as a draft. Para could not check the recordings this was drawn from, so it was not published.',
      kind,
    );
    assert.equal(db.published, null, kind);
  });
});

test('a new route or hintuan that was published, its answer lost, is not stored a second time', async () => {
  await eachSource(async ({ kind, db, press, form }) => {
    // Not published after all: the same draft goes on.
    db.refuse.publish_draft = () => NO_SIGNAL;
    await press('publish');
    const [draft] = db.drafts;
    db.refuse = {};
    db.fault = (step) => step === 'publish_draft' && 'lost';
    await press('publish');
    assert.equal(db.published.id, draft.id, kind);
    db.steps.length = 0;
    const table = kind === 'hintuan' ? 'stop' : 'route';
    db.refuse = { [table]: () => NO_SIGNAL };
    await press('publish');
    assert.match(form().error?.text, /could not check whether it is on the map: no signal/, kind);
    db.refuse = {};
    await press('publish');
    assert.match(
      form().error?.text,
      /^This is on the map already.* open it from the map to change it\.$/,
      kind,
    );
    assert.deepEqual([db.steps, db.drafts], [[], []], 'no second draft, and no use');
  });
});

test('a ride withdrawn once its use is recorded stops the publish at its last step', async () => {
  await eachSource(async ({ kind, db, press, form }) => {
    db.refuse['read contribution_use'] = () => ({
      data: [{ subject_id: db.subject(), contribution_id: RIDE }],
    });
    await press('publish');
    assert.match(
      form().error?.text,
      /^Saved as a draft, not published\. .* withdrew their consent/,
      kind,
    );
    assert.deepEqual(db.steps.slice(-1), ['read contribution_use'], kind);
  });
});

test('a draft whose use could not be recorded is on the map all the same, and its form knows it is stored', async () => {
  await eachSource(async ({ kind, db, press, form, client, stored }) => {
    client.setQueryData(reviewKeys.drafts(), []);
    db.refuse.contribution_use = () => ({ error: { message: 'no signal' } });
    await press('draft');
    assert.match(form().error?.text, /^Saved as a draft\. Para could not record/, kind);
    assert.equal(client.getQueryState(reviewKeys.drafts()).isInvalidated, true, kind);
    // The hotspot's form alone keeps what it stored, to tell a change since.
    if (kind === 'hintuan') assert.deepEqual(stored, ['claim_draft']);
  });
});

const OTHER_RIDE = 'c0000000-0000-4000-8000-000000000002';

test('a publish that failed, then said not to be from the ride: its use is taken back before it is published', async () => {
  await eachSource(async ({ kind, db, press, deny, form }) => {
    // Recorded for something else than this draft: never this form's to take back.
    db.uses.add(`${RIDE} ${kind} another`);
    db.refuse.publish_draft = () => ({ data: { code: 'busy' } });
    await press('publish');
    assert.equal(db.uses.size, 2, kind);
    await deny();
    db.steps.length = 0;
    db.refuse = { 'forget contribution_use': () => ({ error: { message: 'no signal' } }) };
    await press('publish');
    assert.equal(
      form().error?.text,
      'Saved as a draft, not published. Para could not take back that a recording was used for it (no signal). Press Publish again.',
      kind,
    );
    assert.deepEqual([db.uses.size, db.published], [2, null], kind);
    db.refuse = {};
    await press('publish');
    assert.equal(form().error, null, kind);
    assert.deepEqual([...db.uses], [`${RIDE} ${kind} another`]);
    assert.deepEqual(db.steps.slice(-3), [
      'forget contribution_use',
      'read contribution_use',
      'publish_draft',
    ]);
  });
});

test('a hintuan’s box made smaller between two presses keeps only the rides still in it', async () => {
  await eachSource(async ({ kind, db, press, form }) => {
    if (kind !== 'hintuan') return;
    db.hintos = [RIDE, OTHER_RIDE];
    db.refuse.publish_draft = () => ({ data: { code: 'busy' } });
    await press('publish');
    assert.equal(db.uses.size, 2);
    db.hintos = [RIDE];
    db.refuse = {};
    await press('publish');
    assert.equal(form().error, null);
    assert.deepEqual([...db.uses], [`${RIDE} hintuan ${db.subject()}`]);
  });
});

test('a drawing with no ride asks nothing about uses, however often it is saved', async () => {
  freshStorage();
  const db = wholeDatabase();
  const { seen, unmount } = await playground();
  await act(async () => seen.draw.start());
  await act(() => FROM.direction[2](seen, 'draft'));
  assert.deepEqual(db.steps, ['claim_draft']);
  await unmount();
});

// ------------------------------------------- one form, several presses, any request lost
/** Off the ride's line altogether, and with one of its points kept. */
const BY_HAND = [
  [121.2, 14.7],
  [121.2, 14.71],
];
const PARTLY = [LINE[0], BY_HAND[1]];
const isFromRide = ({ shape, control_points: points }) =>
  shape !== null && points.some((point) => LINE.some((at) => `${at}` === `${point}`));
const wayOf = (id, reversed, line) => ({
  ...{ id, reversed, links: [], signboards: [], segments: [], overview: null },
  ...{ control_points: line ?? [], shape: line && { type: 'LineString', coordinates: line } },
});
/** Routes between the form's ends, by their via: no way drawn, the way out by hand, and that deleted in a draft. */
function seedRoutes(db) {
  const facts = { mode: 'jeepney', head_stop_id: 'fairview', tail_stop_id: 'cubao' };
  const payloadOf = (via, out) => ({
    version: 1,
    route: { ...facts, signboard: null, fare_note: null, via, is_loop: false },
    directions: [wayOf(`${via}-out`, false, out), wayOf(`${via}-back`, true, null)],
  });
  db.seed('empty', payloadOf('Quirino', null));
  db.seed('one-way', payloadOf('Lagro', BY_HAND));
  db.seed('deleted', payloadOf('Tala', BY_HAND));
  const own = { p_kind: 'route', p_subject_id: 'deleted', p_is_new: false, p_base_revision: 1 };
  db.answers.claim_draft({ payload: { ...own, p_payload: payloadOf('Tala', null) } });
}
/** The form begun from the ride's line, on that database, and what is pressed on it. */
async function rideForm() {
  freshStorage();
  const db = wholeDatabase();
  seedRoutes(db);
  const { seen, unmount } = await playground();
  await act(async () => seen.source.begin(fromRide));
  const form = { via: '' };
  /** What the form says of the press; null once it went through. */
  const press = async (intent = 'publish') => {
    await act(() => seen.route.save({ ...ROUTE_FORM, via: form.via }, intent));
    return seen.route.error?.text ?? null;
  };
  return { db, seen, form, press, unmount: () => leave(seen, unmount) };
}
const waysIn = (draft) => draft.payload.directions;
/** The stored ways that hold the ride's line and are not on the map with it. */
const heldFromRide = (db) =>
  db.drafts.flatMap((draft) =>
    waysIn(draft)
      .filter((way) => isFromRide(way))
      .filter((way) => !db.directions().some((d) => d.id === way.id && isFromRide(d)))
      .map((way) => ({ draft, id: way.id })),
  );
const missingUses = (db) =>
  heldFromRide(db).filter(({ id }) => !db.uses.has(`${RIDE} direction ${id}`));
/** Every stored draft is approved as another tab would, its ride withdrawn: what was refused. */
async function approveAll(db) {
  db.isWithdrawn = true;
  const answers = new Map();
  for (const draft of db.drafts)
    answers.set(draft.id, (await runReviewCommand({ action: 'publish', draft }, noop)).code);
  return answers;
}
/** One request of a step goes wrong, the next time it is asked for. */
const failOnce = (db, asked, how) => {
  db.fault = (step) => {
    if (step !== asked) return null;
    db.fault = noop;
    return how;
  };
};

test('a use lost with one route’s draft is recorded by the next press, on whatever route', async () => {
  for (const [step, how] of [
    ['contribution_use', 'failed'],
    ['contribution_use', 'lost'],
    ['claim_draft', 'lost'],
  ]) {
    for (const via of ['Quirino', 'Tala']) {
      const when = `${step} ${how}, then via ${via}`;
      const { db, form, press, unmount } = await rideForm();
      failOnce(db, step, how);
      assert.ok(await press(), when);
      const first = db.drafts.at(-1);
      form.via = via;
      // The drafts can't be read: what was lost is not known to be recorded, so nothing is published.
      failOnce(db, 'read drafts', 'failed');
      assert.match(await press(), /not published\. Para could not record .*no signal/, when);
      assert.equal(await press(), null, when);
      assert.notEqual(db.published.id, first.id, when);
      assert.deepEqual(missingUses(db), [], when);
      assert.equal((await approveAll(db)).get(first.id), 'refused', when);
      await unmount();
    }
  }
});

test('a use of a draft discarded since is not sent again', async () => {
  const { db, form, press, unmount } = await rideForm();
  failOnce(db, 'publish_draft', 'failed');
  await press();
  const draft = db.drafts.at(-1);
  await runReviewCommand({ action: 'discard', draft }, noop);
  assert.equal(db.uses.size, 0);
  form.via = 'Quirino';
  assert.equal(await press(), null);
  assert.deepEqual([...db.uses], [`${RIDE} direction Quirino-out`]);
  await unmount();
});

test('a line turned round whose save is refused or lost is in the draft one way, with that way’s use', async () => {
  for (const via of ['Quirino', 'Tala']) {
    for (const how of ['failed', 'busy', 'lost']) {
      for (const isTurnedBack of [false, true]) {
        const when = `via ${via}, ${how}, turned back ${isTurnedBack}`;
        const { db, seen, form, press, unmount } = await rideForm();
        form.via = via;
        failOnce(db, 'publish_draft', 'failed');
        await press();
        seen.isReversed = true;
        failOnce(db, 'save_draft', how);
        assert.ok(await press(), when);
        assert.deepEqual(missingUses(db).length, how === 'lost' ? 1 : 0, when);
        seen.isReversed = !isTurnedBack;
        assert.equal(await press('draft'), null, when);
        const way = `${via}-${isTurnedBack ? 'out' : 'back'}`;
        assert.deepEqual(
          heldFromRide(db).map(({ id }) => id),
          [way],
          when,
        );
        assert.deepEqual([...db.uses], [`${RIDE} direction ${way}`], when);
        await unmount();
      }
    }
  }
});

/** Numbers in [0, 1), the same each time for a seed (mulberry32). */
const numbersFrom = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
};

test('whatever is pressed and whatever fails, a draft with a withdrawn ride’s line is never published', async () => {
  const VIAS = ['', 'Quirino', 'Lagro', 'Tala'];
  for (let seed = 1; seed <= 400; seed += 1) {
    const next = numbersFrom(seed);
    const pick = (list) => list[Math.floor(next() * list.length)];
    const { db, seen, form, press, unmount } = await rideForm();
    const said = [];
    const why = () => `seed ${seed}: ${said.join(', ')}`;
    /** Refused, never sent, or done with its answer lost. A read is only ever not answered. */
    const goesWrong = (step) => {
      if (next() > 0.2) return null;
      const how = pick(['failed', 'lost', ...(step.endsWith('_draft') ? ['busy'] : [])]);
      said.push(`${step} ${how}`);
      return how;
    };
    const changes = [
      () => said.push(`via ${(form.via = pick(VIAS))}`),
      () => said.push(`reversed ${(seen.isReversed = !seen.isReversed)}`),
      () => said.push(`line ${(seen.line = pick([LINE, PARTLY, BY_HAND])).join(' ')}`),
      async () => {
        const draft = pick(db.drafts);
        said.push(`discard ${draft?.subject_id}`);
        if (draft) await runReviewCommand({ action: 'discard', draft }, noop);
      },
    ];
    const pressed = async (intent) => {
      const refusal = await press(intent);
      said.push(`${intent}: ${refusal ?? 'done'}`);
      return refusal === null;
    };
    let isDone = false;
    for (let turn = 0; turn < 8 && !isDone && !db.isWithdrawn; turn += 1) {
      if (next() < 0.7) await pick(changes)();
      db.fault = goesWrong;
      isDone = await pressed(pick(['publish', 'draft']));
      db.fault = noop;
      // Withdrawn with the form still open: a use still owed can't be recorded any more.
      if (!isDone && next() < 0.05) db.isWithdrawn = true;
    }
    const owed = missingUses(db).map(({ id }) => id);
    const { published } = db;
    if (db.isWithdrawn) assert.equal(await pressed('publish'), false, why());
    // The answers come again: one press that goes through, on whatever route takes it.
    for (const via of isDone || db.isWithdrawn ? [] : [form.via, ...VIAS]) {
      Object.assign(form, { via });
      if (await pressed('draft')) break;
    }
    if (!db.isWithdrawn) {
      assert.deepEqual(missingUses(db), [], why());
      const held = heldFromRide(db).map(({ draft }) => draft.id);
      assert.equal(new Set(held).size, held.length, `a line both ways. ${why()}`);
    }
    // What is on the map with a line is never emptied by the way, only what an editor deleted.
    const kept = db.directions().filter((d) => d.shape && d.id !== 'Tala-out');
    for (const way of db.drafts.flatMap(waysIn))
      assert.ok(way.shape || !kept.some((d) => d.id === way.id), `${way.id} emptied. ${why()}`);
    const refusable = heldFromRide(db).filter(({ id }) => !db.isWithdrawn || !owed.includes(id));
    const answers = await approveAll(db);
    for (const { draft } of refusable) assert.equal(answers.get(draft.id), 'refused', why());
    assert.ok(db.drafts.length > 0 || refusable.length === 0, why());
    assert.ok(published === null || db.published !== null, why());
    await unmount();
  }
});

// ------------------------------------------- what comes along with the line, to look at only
const MIN = 60_000;
const BEGAN = Date.UTC(2026, 0, 25);
const at = (minute) => BEGAN + minute * MIN;
/** Written nowhere but in the recording, so that finding one anywhere says it was carried there. */
const PRIVATE = {
  flagNote: 'Tawid dito, sa may botika',
  note: 'Umaga, puno sa Philcoa',
  flagAt: [121.0512345, 14.7054321],
  hintoAt: [121.0523456, 14.7076543],
};
/** Walked for ten minutes, then ridden for thirty, two stops flagged and one hinto on the ride. */
const RIDDEN = {
  ...{ id: RIDE, startedAt: at(0), endedAt: at(40), vehicle: 'bus', farePhp: 15 },
  ...{ startName: 'Bahay', endName: 'Terminal', description: PRIVATE.note, lostSeconds: 0 },
};
const TRAIL = {
  trail: [
    { time: at(0), at: [121.05, 14.69], accuracyM: 6 },
    { time: at(10), at: LINE[0], accuracyM: 6 },
    { time: at(20), at: PRIVATE.flagAt, accuracyM: 6 },
    { time: at(40), at: LINE[1], accuracyM: 6 },
  ],
  marks: [
    { at: at(5), note: 'habang naglalakad' },
    { at: at(20), note: PRIVATE.flagNote },
  ],
  hintos: [{ seq: 0, startedAt: at(25), seconds: 120, at: PRIVATE.hintoAt }],
  parts: [
    { mode: 'walk', from: at(0), to: at(10) },
    { mode: 'ride', from: at(10), to: at(40) },
  ],
};
const WAY = alongTheWay(RIDDEN, TRAIL);
const STRETCHES = stretchesOf(RIDDEN, TRAIL);
const [, RIDE_STRETCH] = STRETCHES;
const startOf = (over = {}) =>
  lineStart(RIDDEN, {
    line: LINE,
    stretches: STRETCHES,
    marks: marksOnRide(WAY, RIDE_STRETCH),
    ...over,
  });

test('a line comes with its names, its ride and what was marked on it; the rest is said to be left', () => {
  const whole = startOf();
  assert.deepEqual(whole.marks, ['flag-1', 'hinto-0'], 'nothing marked while walking');
  assert.deepEqual([whole.startName, whole.endName, whole.ride], ['Bahay', 'Terminal', 'bus']);
  assert.deepEqual(whole.leftBehind, ['the walk', 'the fare', 'the times', 'the note']);
  const part = startOf({ marks: ['hinto-0'], isPart: true });
  assert.deepEqual([part.startName, part.endName], ['', ''], 'the ends of a part have no names');
  assert.equal(part.leftBehind[0], 'the rest of the ride');
});

test('each ride opens the form on its own mode, and says where that came from', () => {
  const modes = {
    ...{ jeep: 'jeepney', e_jeep: 'e_jeepney', uv_express: 'uv_express', bus: 'bus' },
    ...{ tricycle: 'tricycle', train: null, ferry: null, other: null, padyak: null },
  };
  for (const [ride, mode] of Object.entries(modes)) {
    assert.equal(modeOfRide(ride), mode, ride);
    if (mode === null) assert.match(modeHint(ride, 'jeepney'), /Choose the one you know\.$/, ride);
    else assert.equal(modeHint(ride, mode), 'From the recording. You can change it.', ride);
  }
  assert.equal(modeOfRide(null), null);
  for (const chosen of [null, 'jeepney'])
    assert.equal(modeHint(null, chosen), 'The recording does not say. Choose the one you know.');
  assert.equal(modeHint('bus', 'jeepney'), undefined, 'changed by the editor');
});

/** Every number and word a mark or a note would be found by, in whatever is written out. */
const assertCarriesNone = (written, where) => {
  const text = JSON.stringify(written);
  for (const word of [PRIVATE.flagNote, PRIVATE.note, 'habang naglalakad', 'flag-1', 'hinto-0'])
    assert.ok(!text.includes(word), `${word} is in ${where}`);
  for (const place of [PRIVATE.flagAt, PRIVATE.hintoAt])
    for (const degrees of place)
      assert.ok(!text.includes(String(degrees).slice(0, 8)), `${degrees} is in ${where}`);
};

test('what was marked stands beside the line, and no draft, publish or stored drawing carries it', async () => {
  for (const intent of ['draft', 'publish']) {
    freshStorage();
    const kept = [];
    const { setItem } = globalThis.localStorage;
    globalThis.localStorage.setItem = (key, value) => (kept.push(value), setItem(key, value));
    const db = wholeDatabase();
    const { seen, client, unmount } = await playground();
    client.setQueryDefaults(contributionKeys.detail(RIDE), { staleTime: Infinity });
    client.setQueryData(contributionKeys.detail(RIDE), TRAIL);
    await act(async () => seen.source.begin(startOf()));
    // They did come along, or none of this would say anything.
    assert.deepEqual(
      seen.source.source.marks.map(({ key, note }) => [key, note]),
      [
        ['flag-1', PRIVATE.flagNote],
        ['hinto-0', null],
      ],
    );
    assert.deepEqual(seen.draw.controlPoints, LINE, 'the drawing is the line, and no more');
    assertCarriesNone([seen.draw.controlPoints, seen.draw.segments], 'the drawing');
    await act(() => FROM.direction[2](seen, intent));
    assert.equal(seen.route.error, null);
    assert.ok(intent === 'draft' ? db.drafts.length === 1 : db.published);
    assertCarriesNone([db.drafts, db.published, db.directions(), [...db.uses]], intent);
    await act(async () => new Promise((done) => setTimeout(done, 400)));
    assert.ok(kept.length > 0, 'the drawing is kept on the device');
    assertCarriesNone(kept, 'what the device keeps');
    await leave(seen, unmount);
  }
});

test('any no about the recording takes what stood beside its line off at once', async () => {
  freshStorage();
  const { ride, log } = rideDatabase();
  const { seen, client, unmount } = await playground();
  client.setQueryDefaults(contributionKeys.detail(RIDE), { staleTime: Infinity });
  client.setQueryData(contributionKeys.detail(RIDE), TRAIL);
  await act(async () => seen.source.begin(startOf()));
  assert.equal(seen.source.source.marks.length, 2);
  ride.withdrawnAt = WITHDRAWN_AT;
  await assertHeldBack(seen, log, NOT_SAVED, 'withdrawn');
  await until(() => seen.source.source.marks.length === 0);
  await leave(seen, unmount);
});

test('the map holds them in a source and a layer of their own, under the drawing’s points', () => {
  const sources = new Map();
  const layers = [];
  const map = {
    hasImage: () => true,
    getLayer: (id) => id === POINT_LAYER,
    addLayer: (layer, before) => layers.push([layer.id, layer.source, before]),
    addSource: (id, { data }) => sources.set(id, data),
    getSource: (id) => ({ setData: (data) => sources.set(id, data) }),
  };
  addMarks(map);
  setMarks(
    map,
    WAY.filter(({ kind }) => kind === 'hinto'),
  );
  assert.deepEqual(layers, [[MARKS, MARKS, POINT_LAYER]]);
  assert.deepEqual([...sources.keys()], [MARKS]);
  // What it is and where: neither its note nor its time goes onto the map.
  assert.deepEqual(
    sources.get(MARKS).features.map((f) => [f.properties, f.geometry.coordinates]),
    [[{ kind: 'hinto' }, PRIVATE.hintoAt]],
  );
});

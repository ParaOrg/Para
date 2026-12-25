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
import { useAvailableStart } from '../../src/features/studio/contributors/actions/use-available-start.ts';
import { useContributionStart } from '../../src/features/studio/contributors/actions/use-contribution-start.ts';
import { ANSWER_LIMIT_MS } from '../../src/features/studio/data/answer-limit.ts';
import { contributionKeys } from '../../src/features/studio/data/contribution-keys.ts';
import { reviewKeys } from '../../src/features/studio/data/review-keys.ts';
import { setSupabase } from '../../src/features/studio/data/supabase.ts';
import { useDrawing } from '../../src/features/studio/drawing/use-drawing.ts';
import { SaveSourceContext } from '../../src/features/studio/panels/save-source.ts';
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
    return h(SaveSourceContext, { value: seen.source.saveSource }, h(Saves));
  }, client);
  return { seen, client, unmount };
}
const NO_LINES = [];
const SAVED = { subjectId: 'd1', intent: 'draft', draft: undefined, recorded: { current: [] } };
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
/**
 * A database that keeps the drafts and the uses, for a whole save: `refuse[step]` answers for the
 * step instead, `steps` is what was asked for, in order.
 */
function wholeDatabase() {
  const kept = { draft: null, uses: new Set(), published: null, steps: [], refuse: {} };
  /** The rides that stood still where the box is. */
  kept.hintos = [RIDE];
  const store = (payload) => {
    kept.draft = {
      ...{ id: 'd', kind: payload.p_kind, subject_id: payload.p_subject_id, is_new: true },
      ...{ base_revision: null, revision: 1, status: 'draft', note: null, editor_id: null },
      ...{ payload: payload.p_payload, created_at: '', updated_at: '', submitted_at: null },
    };
  };
  const answers = {
    claim_draft: ({ payload }) => {
      const created = kept.draft === null;
      if (created) store(payload);
      return { data: { code: 'ok', created, draft: kept.draft } };
    },
    save_draft: ({ payload }) => {
      kept.draft = {
        ...kept.draft,
        revision: kept.draft.revision + 1,
        payload: payload.p_payload,
      };
      return { data: { code: 'ok', draft: kept.draft } };
    },
    publish_draft: () => {
      kept.published = kept.draft;
      return { data: { code: 'approved' } };
    },
    contribution_use: ({ op, payload, filters }) => {
      if (op === 'delete') {
        const [subjects, , ids] = filters.map(([, , value]) => value);
        for (const use of kept.uses) {
          const [id, , subject] = use.split(' ');
          if (subjects.includes(subject) && ids.includes(id)) kept.uses.delete(use);
        }
        return {};
      }
      for (const u of payload) kept.uses.add(`${u.contribution_id} ${u.kind} ${u.subject_id}`);
      return {};
    },
    contribution: () => ({ data: [{ id: RIDE }] }),
    hinto: () => ({
      data: kept.hintos.map((id) => ({ contribution_id: id, lng: LINE[0][0], lat: LINE[0][1] })),
    }),
    route: () => ({ data: null }),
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
    const step = q.table === 'rpc' ? q.op : `${how}${q.table}`;
    if (STEPS.includes(step)) kept.steps.push(step);
    return (
      kept.refuse[step] ??
      (how === 'read ' ? undefined : answers[q.table === 'rpc' ? q.op : q.table]) ??
      (() => ({ data: [], count: 0 }))
    )(q);
  });
  setSupabase(fake.client);
  kept.answers = answers;
  /** What the draft would put on the map: the direction with a line, or the hintuan. */
  kept.subject = () =>
    kept.draft.kind === 'route'
      ? kept.draft.payload.directions.find((d) => d.shape).id
      : kept.draft.subject_id;
  return kept;
}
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
    await unmount();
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
      assert.ok(form().error, kind);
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
        form().error,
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
    assert.match(form().error, /not published/, kind);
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
          form().error,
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
      form().error,
      /^Saved as a draft\. Para could not say whether it was published \(.*no signal.*\)\. Check the map before you press Publish again: it may be there already\.$/,
      kind,
    );
    db.refuse = { 'read contribution_use': () => ({ error: { message: 'no signal' } }) };
    await press('publish');
    assert.equal(
      form().error,
      'Saved as a draft. Para could not check the recordings this was drawn from (no signal), so it was not published. Try again.',
      kind,
    );
    assert.equal(db.published, null, kind);
  });
});

test('a hintuan that was published, its answer lost, is not stored a second time', async () => {
  await eachSource(async ({ kind, db, press, form }) => {
    if (kind !== 'hintuan') return;
    db.refuse.publish_draft = (q) => {
      db.answers.publish_draft(q);
      return { error: { message: 'no signal' } };
    };
    await press('publish');
    const { published } = db;
    db.draft = null;
    db.steps.length = 0;
    db.refuse = { stop: () => ({ error: { message: 'no signal' } }) };
    await press('publish');
    assert.match(form().error, /could not check whether it is on the map: no signal/);
    db.refuse = {
      stop: (q) => ({ data: q.filters.some((f) => f[2] === published.subject_id) ? [{}] : [] }),
    };
    await press('publish');
    assert.match(
      form().error,
      /^This is on the map already.* open it from the map to change it\.$/,
    );
    assert.deepEqual([db.steps, db.draft], [[], null], 'no second draft, and no use');
    // It was not published after all: the same draft goes on.
    db.refuse = {};
    await press('publish');
    assert.equal(form().error, null);
  });
});

test('a ride withdrawn once its use is recorded stops the publish at its last step', async () => {
  await eachSource(async ({ kind, db, press, form }) => {
    db.refuse['read contribution_use'] = () => ({
      data: [{ subject_id: db.subject(), contribution_id: RIDE }],
    });
    await press('publish');
    assert.match(
      form().error,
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
    assert.match(form().error, /^Saved as a draft\. Para could not record/, kind);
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
      form().error,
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

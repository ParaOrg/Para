// The studio's saves as drafts (src/features/studio/data/draft-save.ts and the
// state it builds, route-draft-state.ts and route-draft-edits.ts): the whole route or hotspot built as 0022's payload, stored in
// `draft` only — never a write to route, route_variant, stop or route_stop.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/draft-save-test.mjs
import { mock, test } from 'node:test';
import assert from 'node:assert/strict';
import { fakeSupabase } from './fixtures/fake-supabase.mjs';
import { setSupabase } from '../../src/features/studio/data/supabase.ts';
import { changeSignboards } from '../../src/features/studio/data/change-signboards.ts';
import {
  deleteDirectionDraft,
  draftRefusal,
  saveHotspotDraft,
  saveRouteDraft,
  signboardsDraft,
} from '../../src/features/studio/data/draft-save.ts';
import { hintuanLinksFor } from '../../src/features/studio/data/hintuan-links.ts';
import {
  DIRECTION_GONE,
  withDirectionEmptied,
  withDirectionSaved,
} from '../../src/features/studio/data/route-draft-edits.ts';
import {
  newRouteState,
  routePayloadOf,
  routeStateFromLive,
} from '../../src/features/studio/data/route-draft-state.ts';

const line = [
  [121.04, 14.7],
  [121.05, 14.7],
];
const input = {
  routeId: null,
  directionId: null,
  signboard: ' Tala ',
  mode: 'jeepney',
  fareNote: '',
  headHotspotId: 'tala',
  tailHotspotId: 'fairview',
  isLoop: false,
  via: '',
  reversed: false,
  controlPoints: line,
  segments: [{ mode: 'freehand', coordinates: line }],
  borrowedFrom: null,
  borrowedPart: null,
  borrowedMetres: null,
};

const routeRow = {
  id: 'r',
  revision: 7,
  route_code: null,
  signboard: 'Tala',
  mode: 'jeepney',
  fare_note: null,
  via: null,
  head_stop_id: 'tala',
  tail_stop_id: 'fairview',
  is_loop: false,
};
const variant = (over) => ({
  id: 'out',
  reversed: false,
  direction_name: null,
  origin_terminal: null,
  destination_terminal: null,
  control_points: line,
  segments: [],
  shape: { type: 'LineString', coordinates: line },
  overview: null,
  confidence: 'estimated',
  borrowed_from: null,
  borrowed_part: null,
  borrowed_m: null,
  signboards: ['a.svg'],
  ...over,
});
const variants = [
  variant({}),
  variant({
    id: 'back',
    reversed: true,
    signboards: ['b.svg'],
    borrowed_from: 'out',
    borrowed_part: 'start',
    borrowed_m: 40,
  }),
];
const links = [
  { route_variant_id: 'out', stop_id: 'term', stop_sequence: 0 },
  { route_variant_id: 'out', stop_id: 'old-hintuan', stop_sequence: 1 },
  { route_variant_id: 'back', stop_id: 'h-back', stop_sequence: 3 },
];
const live = () => routeStateFromLive(routeRow, variants, links);

/** Every table write a log holds: a draft save must have none. */
const approvedWrites = (log) =>
  log.filter(
    (q) => ['route', 'route_variant', 'stop', 'route_stop'].includes(q.table) && q.op !== 'select',
  );

/** A fake whose answers come from `answers[table]` (a function of the query), else nothing. */
function fake(answers) {
  const f = fakeSupabase((q) => (answers[q.table] ?? (() => ({ data: null })))(q));
  setSupabase(f.client);
  return f;
}
const claimed = (q) => ({
  data: {
    code: 'ok',
    created: true,
    draft: {
      id: 'd',
      kind: q.payload.p_kind,
      subject_id: q.payload.p_subject_id,
      is_new: q.payload.p_is_new,
      base_revision: q.payload.p_base_revision,
      revision: 1,
      status: 'draft',
      payload: q.payload.p_payload,
      note: q.payload.p_note ?? null,
      editor_id: null,
      created_at: '',
      updated_at: '',
      submitted_at: null,
    },
  },
});

test('a new route: drawn direction and an empty slot, each with a links list', () => {
  const ids = ['dir-1', 'slot-1'];
  const { state, directionId } = withDirectionSaved(
    newRouteState('new-r'),
    input,
    { fresh: [{ stop_id: 'h1', stop_sequence: 0 }], managed: new Set(['h1']) },
    () => ids.shift(),
  );
  assert.equal(directionId, 'dir-1');
  const p = JSON.parse(JSON.stringify(routePayloadOf(state)));
  assert.equal(p.version, 1);
  assert.deepEqual(p.route, {
    signboard: 'Tala',
    mode: 'jeepney',
    fare_note: null,
    via: null,
    head_stop_id: 'tala',
    tail_stop_id: 'fairview',
    is_loop: false,
  });
  assert.deepEqual(
    p.directions.map((d) => [d.id, d.reversed, d.shape === null, d.links]),
    [
      ['dir-1', false, false, [{ stop_id: 'h1', stop_sequence: 0 }]],
      ['slot-1', true, true, []],
    ],
  );
});

test('a new loop: one direction, no ends', () => {
  const { state } = withDirectionSaved(
    newRouteState('loop'),
    { ...input, isLoop: true, reversed: true },
    { fresh: [], managed: new Set() },
    () => 'only',
  );
  assert.equal(state.directions.length, 1);
  assert.equal(state.directions[0].reversed, false);
  assert.equal(state.route.head_stop_id, null);
  assert.equal(state.route.is_loop, true);
});

test('an edit replaces the hintuan links it decides and keeps the rest', () => {
  const { state } = withDirectionSaved(
    live(),
    { ...input, routeId: 'r', directionId: 'out', signboard: 'Changed' },
    {
      fresh: [{ stop_id: 'new-hintuan', stop_sequence: 2 }],
      managed: new Set(['old-hintuan', 'new-hintuan', 'h-back']),
    },
  );
  const [out, back] = state.directions;
  // The ticked terminal stays; the hintuan the line no longer passes goes.
  assert.deepEqual(out.links, [
    { stop_id: 'term', stop_sequence: 0 },
    { stop_id: 'new-hintuan', stop_sequence: 2 },
  ]);
  assert.equal(out.confidence, 'estimated', 'confidence carried, not reset to drawn');
  assert.deepEqual(out.signboards, ['a.svg'], 'boards kept');
  // The other way is untouched, links and all.
  assert.deepEqual(back, live().directions[1]);
  // Without writeRoute the facts stay.
  assert.equal(state.route.signboard, 'Tala');
  assert.equal(state.baseRevision, 7);
});

test('Edit route writes the facts', () => {
  const { state } = withDirectionSaved(
    live(),
    { ...input, routeId: 'r', directionId: 'out', writeRoute: true, via: 'Mindanao Ave' },
    { fresh: [], managed: new Set() },
  );
  assert.equal(state.route.via, 'Mindanao Ave');
});

test('a direction no longer in the route is refused, not added', () => {
  assert.throws(
    () =>
      withDirectionSaved(
        live(),
        { ...input, routeId: 'r', directionId: 'gone' },
        { fresh: [], managed: new Set() },
      ),
    /no longer part of the route/,
  );
});

test('a drawn direction is not filled again without its id', () => {
  assert.throws(
    () => withDirectionSaved(live(), { ...input, routeId: 'r' }, { fresh: [], managed: new Set() }),
    /already has this direction drawn/,
  );
});

test('emptying a direction clears its line, links, boards and who borrowed it', () => {
  const state = withDirectionEmptied(live(), 'out');
  const [out, back] = state.directions;
  assert.equal(out.shape, null);
  assert.deepEqual([out.links, out.signboards, out.control_points], [[], [], []]);
  assert.equal(back.borrowed_from, null);
  assert.deepEqual(back.links, [{ stop_id: 'h-back', stop_sequence: 3 }]);
});

test('the hintuan rule links a box the line passes', () => {
  const box = {
    id: 'h1',
    name: 'Box',
    informal: null,
    aliases: [],
    kind: 'hintuan',
    point: { type: 'Point', coordinates: [121.045, 14.7] },
    area: {
      type: 'Polygon',
      coordinates: [
        [
          [121.044, 14.699],
          [121.046, 14.699],
          [121.046, 14.701],
          [121.044, 14.701],
          [121.044, 14.699],
        ],
      ],
    },
    note: null,
    createdAt: '',
  };
  const far = {
    ...box,
    id: 'far',
    area: { type: 'Polygon', coordinates: [box.area.coordinates[0].map(([x, y]) => [x, y + 1])] },
  };
  const term = { ...box, id: 't', kind: 'terminal' };
  const r = hintuanLinksFor(line, [box, far, term], { mode: 'jeepney' }, undefined);
  assert.deepEqual(
    r.fresh.map((l) => l.stop_id),
    ['h1'],
  );
  assert.deepEqual([...r.managed].sort(), ['far', 'h1']);
  const loop = hintuanLinksFor(line, [box, term], { mode: 'jeepney', isLoop: true }, undefined);
  assert.deepEqual([...loop.managed].sort(), ['h1', 't'], 'a loop decides its terminals too');
});

test('saveRouteDraft: reads the route first, claims a draft, writes no approved row', async () => {
  const f = fake({
    draft: () => ({ data: null }),
    route: () => ({ data: routeRow }),
    route_variant: () => ({ data: variants }),
    route_stop: () => ({ data: links, count: links.length }),
    rpc: claimed,
  });
  const saved = await saveRouteDraft({ ...input, routeId: 'r', directionId: 'back' }, []);
  assert.equal(saved.result.code, 'ok');
  assert.deepEqual(approvedWrites(f.log), []);
  const order = f.log.map((q) => q.table);
  assert.ok(
    order.indexOf('route') < order.indexOf('route_variant'),
    'revision read before content',
  );
  const call = f.log.find((q) => q.table === 'rpc');
  assert.equal(call.op, 'claim_draft');
  assert.equal(call.payload.p_kind, 'route');
  assert.equal(call.payload.p_is_new, false);
  assert.equal(call.payload.p_base_revision, 7);
  assert.equal(call.payload.p_payload.directions.length, 2);
  for (const d of call.payload.p_payload.directions) assert.ok(Array.isArray(d.links));
});

test('saveRouteDraft: a new line on ends nobody has is a new route', async () => {
  const f = fake({ route: () => ({ data: null }), rpc: claimed });
  const saved = await saveRouteDraft(input, []);
  const call = f.log.find((q) => q.table === 'rpc');
  assert.equal(call.payload.p_is_new, true);
  assert.equal(call.payload.p_base_revision, null);
  assert.equal(call.payload.p_subject_id, saved.routeId);
  assert.deepEqual(approvedWrites(f.log), []);
});

test('a claim that meets another draft made meanwhile stores nothing and says so', async () => {
  fake({
    draft: () => ({ data: null }),
    route: () => ({ data: routeRow }),
    route_variant: () => ({ data: variants }),
    route_stop: () => ({ data: links, count: links.length }),
    rpc: () => ({ data: { code: 'ok', created: false } }),
  });
  const saved = await saveRouteDraft({ ...input, routeId: 'r', directionId: 'out' }, []);
  assert.equal(saved.result.code, 'revision_mismatch');
});

const keptDraft = (payload, over = {}) => ({
  id: 'd',
  kind: 'route',
  subject_id: 'r',
  is_new: false,
  base_revision: 5,
  revision: 3,
  status: 'pending',
  payload,
  note: null,
  editor_id: null,
  created_at: '',
  updated_at: '',
  submitted_at: '',
  ...over,
});

test('an edit of a kept draft builds on it, saved at its revision through save_draft', async () => {
  const kept = keptDraft(routePayloadOf(live()));
  const f = fake({
    draft: () => ({ data: kept }),
    rpc: () => ({ data: { code: 'ok', created: false, draft: { ...kept, revision: 4 } } }),
  });
  const r = await signboardsDraft({ id: 'out', routeId: 'r' }, () => ['new.svg']);
  assert.equal(r.code, 'ok');
  assert.deepEqual(approvedWrites(f.log), []);
  assert.ok(
    !f.log.some((q) => q.table === 'route'),
    'approved rows not read: the draft is the base',
  );
  assert.ok(
    !f.log.some((q) => q.table === 'draft' && q.op === 'update'),
    'no direct update of the draft',
  );
  const up = f.log.find((q) => q.op === 'save_draft');
  assert.equal(up.payload.p_draft, 'd');
  assert.equal(up.payload.p_revision, 3);
  const dirs = up.payload.p_payload.directions;
  assert.deepEqual(
    dirs.map((d) => d.signboards),
    [['new.svg'], ['b.svg']],
  );
});

test('a signboard change is made on the list the draft holds, not the approved one', async () => {
  const payload = routePayloadOf(live());
  payload.directions.find((d) => d.id === 'out').signboards = ['drafted.svg'];
  const kept = keptDraft(payload);
  const f = fake({
    draft: () => ({ data: kept }),
    rpc: () => ({ data: { code: 'ok', created: false, draft: { ...kept, revision: 4 } } }),
  });
  const heard = [];
  await signboardsDraft({ id: 'out', routeId: 'r' }, (list) => {
    heard.push([...list]);
    return [...list, 'new.svg'];
  });
  const dirs = f.log.find((q) => q.op === 'save_draft').payload.p_payload.directions;
  assert.deepEqual(heard, [['drafted.svg']]);
  assert.deepEqual(dirs.find((d) => d.id === 'out').signboards, ['drafted.svg', 'new.svg']);
});

test("a switch refused by a rule says why; the network's and the database's words stay in the console", async () => {
  const warned = mock.method(console, 'warn', () => {});
  const on = (id) =>
    changeSignboards({ id, routeId: 'r' }, { kind: 'on', fileName: 'a.svg', fileNames: ['a.svg'] });
  const f = fake({
    draft: () => ({ data: keptDraft(routePayloadOf(live()), { editor_id: 'a' }) }),
    editor_name: () => ({ data: [{ user_id: 'a', name: 'Marisol' }], count: 1 }),
  });
  f.client.auth = {
    getSession: async () => ({ data: { session: { user: { id: 'b' } } }, error: null }),
  };
  await assert.rejects(on('out'), /being changed by Marisol/);
  fake({ draft: () => ({ data: keptDraft(routePayloadOf(live())) }) });
  await assert.rejects(on('gone'), new RegExp(DIRECTION_GONE));
  assert.equal(warned.mock.callCount(), 0);
  fake({ draft: () => ({ error: { message: 'relation "draft" is locked' } }) });
  await assert.rejects(on('out'), /Check your connection and try again/);
  assert.equal(warned.mock.callCount(), 1);
  warned.mock.restore();
});

test('a kept draft changed since it was read is not overwritten', async () => {
  const kept = keptDraft(routePayloadOf(live()));
  fake({
    draft: () => ({ data: kept }),
    rpc: () => ({ data: { code: 'revision_mismatch', current_revision: 4 } }),
  });
  const r = await deleteDirectionDraft({ id: 'out', routeId: 'r' });
  assert.equal(r.code, 'revision_mismatch');
});

const ring = [
  [121.044, 14.699],
  [121.046, 14.699],
  [121.046, 14.701],
  [121.044, 14.701],
];
const hotspotInput = {
  hotspotId: 'h',
  kind: 'hintuan',
  name: ' Box  Stop ',
  informal: '',
  aliases: [],
  note: '',
  ring,
  directions: [],
};

test('saveHotspotDraft: base from the stop revision, line carried, links listed', async () => {
  const f = fake({
    draft: () => ({ data: null }),
    stop: () => ({ data: { revision: 9, line: 'LRT-1' } }),
    rpc: claimed,
  });
  const { result } = await saveHotspotDraft(hotspotInput);
  assert.equal(result.code, 'ok');
  assert.deepEqual(approvedWrites(f.log), []);
  const call = f.log.find((q) => q.table === 'rpc');
  assert.equal(call.payload.p_kind, 'hotspot');
  assert.equal(call.payload.p_base_revision, 9);
  assert.equal(call.payload.p_payload.stop.name, 'Box Stop');
  assert.equal(call.payload.p_payload.stop.line, 'LRT-1');
  assert.deepEqual(call.payload.p_payload.links, []);
});

test('saveHotspotDraft: a new hotspot gets its id and no base', async () => {
  const f = fake({ rpc: claimed });
  const { hotspotId } = await saveHotspotDraft({ ...hotspotInput, hotspotId: null });
  const call = f.log.find((q) => q.table === 'rpc');
  assert.equal(call.payload.p_subject_id, hotspotId);
  assert.equal(call.payload.p_is_new, true);
  assert.equal(call.payload.p_base_revision, null);
});

const entrance = (bound, lng) => ({ bound, point: { type: 'Point', coordinates: [lng, 14.7] } });
/** The payload a save of `over` stores, on this approved row and, when there is one, this kept draft. */
async function hotspotPayload(over, approvedRow = {}, keptPayload = null) {
  const kept =
    keptPayload && keptDraft(keptPayload, { kind: 'hotspot', subject_id: 'h', status: 'draft' });
  const f = fake({
    draft: () => ({ data: kept }),
    stop: () => ({ data: { revision: 9, line: null, bound: null, ...approvedRow } }),
    rpc: (q) => (q.op === 'claim_draft' ? claimed(q) : { data: { code: 'ok', draft: kept } }),
  });
  await saveHotspotDraft({ ...hotspotInput, hotspots: [], ...over });
  return f.log.find((q) => q.table === 'rpc').payload.p_payload;
}
const northward = {
  id: 'north',
  routeId: 'r',
  reversed: false,
  route: { mode: 'jeepney', headHotspotId: 'a', tailHotspotId: 'b', isLoop: true },
  shape: {
    type: 'LineString',
    coordinates: Array.from({ length: 21 }, (_, i) => [121.045, 14.69 + i * 0.001]),
  },
};
const keptStop = { version: 1, stop: { line: null }, links: [] };

test('a hotspot with no bound and no entry points is stored without a word of them', async () => {
  for (const over of [{}, { bound: null, entryPoints: [] }]) {
    const payload = await hotspotPayload(over, { stop_entry_point: [] });
    assert.deepEqual(Object.keys(payload), ['version', 'stop', 'links']);
    assert.deepEqual(Object.keys(payload.stop), [
      ...['name', 'informal', 'aliases', 'kind', 'note', 'area', 'point', 'line'],
    ]);
  }
});

test("a hotspot's bound and entry points are stored, and its links follow the bound", async () => {
  const over = { bound: 'Southbound', directions: [northward] };
  const payload = await hotspotPayload({
    ...over,
    entryPoints: [{ bound: 'Both', at: [121.04512345678, 14.7] }],
  });
  assert.equal(payload.stop.bound, 'Southbound');
  assert.deepEqual(payload.links, []);
  assert.deepEqual(payload.entry_points, [entrance('Both', 121.045123)]);
  const its = await hotspotPayload({ ...over, bound: 'Northbound' });
  assert.deepEqual(
    its.links.map((l) => l.route_variant_id),
    ['north'],
  );
});

test('a save that says neither leaves the approved ones, its links by the approved bound', async () => {
  const saved = {
    bound: 'Southbound',
    stop_entry_point: [{ position: 1, ...entrance('Both', 121) }],
  };
  // An older draft holds neither key, as a first save from a form that has no such field.
  for (const kept of [null, keptStop]) {
    const payload = await hotspotPayload({ directions: [northward] }, saved, kept);
    assert.equal('bound' in payload.stop || 'entry_points' in payload, false);
    assert.deepEqual(payload.links, []);
  }
});

test("a save that says neither keeps the draft's own; one that takes them off says so", async () => {
  const kept = { ...keptStop, stop: { line: null, bound: 'Northbound' } };
  kept.entry_points = [entrance('Northbound', 121), entrance('Both', 121.001)];
  const again = await hotspotPayload({}, {}, kept);
  assert.equal(again.stop.bound, 'Northbound');
  assert.deepEqual(again.entry_points, kept.entry_points);
  const saved = {
    bound: 'Southbound',
    stop_entry_point: [{ position: 1, ...entrance('Both', 121) }],
  };
  const off = await hotspotPayload({ bound: null, entryPoints: [] }, saved, kept);
  assert.equal(off.stop.bound, null);
  assert.deepEqual(off.entry_points, []);
});

test('entry points another editor published since the form opened are not saved over', async () => {
  const north = { bound: 'Northbound', at: [121, 14.7] };
  const added = { entryPoints: [{ bound: 'Both', at: [121.001, 14.7] }], openedEntryPoints: [] };
  const published = { revision: 9, line: 'MRT-3', bound: null };
  const rows = [{ position: 1, ...entrance('Northbound', 121) }];
  const save = async (over, stop_entry_point, kept = null) => {
    const f = fake({
      draft: () => ({ data: kept }),
      stop: () => ({ data: { ...published, stop_entry_point } }),
      rpc: (q) => (q.op === 'claim_draft' ? claimed(q) : { data: { code: 'ok', draft: kept } }),
    });
    const { result } = await saveHotspotDraft({ ...hotspotInput, hotspots: [], ...over });
    return { result, stored: f.log.filter((q) => q.table === 'rpc').length };
  };
  const refused = await save(added, rows);
  assert.deepEqual(refused, { result: { code: 'conflict' }, stored: 0 });
  assert.match(draftRefusal(refused.result), /^This changed on the map since you opened it\./);
  assert.equal((await save({ ...added, openedEntryPoints: [north] }, rows)).stored, 1);
  assert.equal((await save(added, [])).stored, 1, 'none then, none now');
  assert.equal((await save({}, rows)).stored, 1, 'a name alone');
  // A publish whose answer was lost, pressed again: what is published is what is sent.
  const again = { ...added, entryPoints: [north] };
  assert.equal((await save(again, rows)).stored, 1, 'nothing to overwrite');
  // A draft with its own is checked against what is published by its base, as it is published.
  const kept = (payload) =>
    keptDraft(payload, { kind: 'hotspot', subject_id: 'h', status: 'draft' });
  const own = { ...keptStop, entry_points: [entrance('Both', 121.002)] };
  assert.equal((await save(added, rows, kept(own))).stored, 1);
  assert.equal(
    (await save(added, [], kept(keptStop))).stored,
    1,
    'a draft without, none published',
  );
});

test("another editor's entry points are not wiped through a draft that says nothing of them", async () => {
  // Published by another editor after this page read the station, which showed none.
  const theirs = [{ position: 1, ...entrance('Northbound', 121) }];
  let kept = null;
  const f = fake({
    draft: () => ({ data: kept }),
    stop: () => ({ data: { revision: 9, line: 'MRT-3', bound: null, stop_entry_point: theirs } }),
    rpc: (q) => {
      if (q.op === 'claim_draft') {
        kept = claimed(q).data.draft;
        return claimed(q);
      }
      kept = { ...kept, payload: q.payload.p_payload, revision: kept.revision + 1 };
      return { data: { code: 'ok', draft: kept } };
    },
  });
  const save = (over) => saveHotspotDraft({ ...hotspotInput, hotspots: [], ...over });

  // The name alone first: its draft is based on their publish, and says nothing of entry points.
  assert.equal((await save({ openedEntryPoints: [] })).result.code, 'ok');
  assert.equal(kept.base_revision, 9);
  assert.equal('entry_points' in kept.payload, false);
  // Edit again in the same tab, a Southbound added, saved.
  const south = { bound: 'Southbound', at: [121.001, 14.7] };
  const added = await save({ entryPoints: [south], openedEntryPoints: [] });
  assert.deepEqual(added.result, { code: 'conflict' });
  assert.equal('entry_points' in kept.payload, false);
  assert.equal(f.log.filter((q) => q.table === 'rpc').length, 1, 'only the name was stored');
  // Opened again with theirs, both are kept.
  const north = { bound: 'Northbound', at: [121, 14.7] };
  const both = await save({ entryPoints: [north, south], openedEntryPoints: [north] });
  assert.equal(both.result.code, 'ok');
  assert.deepEqual(
    kept.payload.entry_points.map((e) => e.bound),
    ['Northbound', 'Southbound'],
  );
});

test('draftRefusal: stored or taken down says nothing; every refusal says why', async () => {
  assert.equal(draftRefusal({ code: 'ok' }), null);
  assert.equal(draftRefusal({ code: 'taken_down' }), null);
  for (const code of [
    'revision_mismatch',
    'conflict',
    'subject_gone',
    'blocked',
    'busy',
    'bad_payload',
    'loop_taken',
  ])
    assert.match(draftRefusal({ code }), /\w/, code);
  assert.match(draftRefusal({ code: 'conflict' }), /changed on the map/);
});

test('Edit route that changes the mode asks the hintuan rule with the new mode', async () => {
  const { servedRouteOf } = await import('../../src/features/studio/data/route-draft-state.ts');
  assert.equal(servedRouteOf(live(), { mode: 'bus', isLoop: false, writeRoute: true }).mode, 'bus');
  assert.equal(
    servedRouteOf(live(), { mode: 'bus', isLoop: false }).mode,
    'jeepney',
    'a return trip keeps it',
  );
});

test('a new line is matched only against approved routes', async () => {
  const f = fake({ route: () => ({ data: null }), rpc: claimed });
  await saveRouteDraft(input, [], 'kept-id');
  const lookup = f.log.find((q) => q.table === 'route');
  assert.ok(lookup.filters.some((x) => x[0] === 'eq' && x[1] === 'status' && x[2] === 'approved'));
  assert.equal(f.log.find((q) => q.table === 'rpc').payload.p_subject_id, 'kept-id');
});

/** One route draft as the database keeps it, claimed then replaced; the route is `approved`'s. */
function draftTable(approved) {
  const kept = { row: null, forgotten: [] };
  fake({
    contribution_use: (q) => {
      if (kept.isForgetRefused) return { error: { message: 'no signal' } };
      kept.forgotten.push(...q.filters[0][2]);
      return {};
    },
    draft: () => ({ data: kept.row }),
    route: (q) => ({ data: approved?.route ?? (q.maybeSingle ? null : []) }),
    route_variant: () => ({ data: approved?.directions ?? [] }),
    route_stop: () => ({ data: [], count: 0 }),
    rpc: (q) => {
      if (kept.isBusy) return { data: { code: 'busy' } };
      if (q.op === 'claim_draft' && !kept.row) kept.row = claimed(q).data.draft;
      else if (q.op === 'claim_draft')
        return { data: { code: 'ok', created: false, draft: kept.row } };
      else
        kept.row = { ...kept.row, revision: kept.row.revision + 1, payload: q.payload.p_payload };
      return kept.isAnswerLost
        ? { error: { message: 'no signal' } }
        : { data: { code: 'ok', created: true, draft: kept.row } };
    },
  });
  return { kept };
}

test('a save pressed again writes the direction it did, on a new route or a way back, its answer lost or not', async () => {
  const wayBack = {
    route: routeRow,
    directions: [variant({}), variant({ id: 'back', reversed: true, shape: null, overview: null })],
  };
  for (const [approved, over, when] of [
    [null, {}, 'a new route'],
    [wayBack, { reversed: true }, 'the way back of a route'],
  ]) {
    for (const isAnswerLost of [false, true]) {
      const { kept } = draftTable(approved);
      const last = { current: [] };
      const save = () => saveRouteDraft({ ...input, ...over }, [], 'new-r', last);
      kept.isAnswerLost = isAnswerLost;
      await save().catch((err) => assert.match(err.message, /no signal/));
      const first = kept.row.payload.directions.find((d) => d.reversed === !!over.reversed);
      assert.ok(first.shape, when);
      kept.isAnswerLost = false;
      const again = await save();
      assert.equal(again.result.code, 'ok', when);
      assert.equal(again.directionId, first.id, when);
      assert.equal(kept.row.payload.directions.length, 2, when);
    }
  }
});

test('a line turned round between two presses never takes the draft’s other way with it', async () => {
  const ways = () => {
    const { directions } = kept.row.payload;
    return directions.map((d) => [d.id, d.reversed, d.shape !== null]);
  };
  const out = variant({});
  const { kept } = draftTable({
    route: routeRow,
    directions: [out, variant({ id: 'back', reversed: true, shape: null, overview: null })],
  });
  const last = { current: [] };
  const save = (reversed) => saveRouteDraft({ ...input, reversed }, [], 'new-r', last);
  await save(true);
  const stored = kept.row;
  assert.deepEqual(ways(), [
    [out.id, false, true],
    ['back', true, true],
  ]);
  await assert.rejects(save(false), /already/, 'the way out is drawn');
  assert.equal(kept.row, stored, 'and the draft is as it was');
  assert.equal((await save(true)).directionId, 'back', 'turned back, it is saved again');
});

test('a line turned round onto a way still empty moves there, and leaves none behind', async () => {
  const { kept } = draftTable({
    route: routeRow,
    directions: [
      variant({ shape: null, overview: null }),
      variant({ id: 'back', reversed: true, shape: null, overview: null }),
    ],
  });
  const last = { current: [] };
  for (const reversed of [true, false, true]) {
    await saveRouteDraft({ ...input, reversed }, [], 'new-r', last);
    assert.deepEqual(
      kept.row.payload.directions.map((d) => [d.reversed, d.shape !== null]),
      [
        [false, !reversed],
        [true, reversed],
      ],
    );
  }
});

test('a new route changed between two presses stays one draft with one line', async () => {
  const { kept } = draftTable(null);
  const last = { current: [] };
  const changes = [
    { reversed: true },
    { headHotspotId: 'fairview', tailHotspotId: 'tala' },
    { mode: 'bus' },
    { isLoop: true, headHotspotId: null, tailHotspotId: null },
    {},
  ];
  await saveRouteDraft(input, [], 'new-r', last);
  const { id } = kept.row.payload.directions[0];
  for (const change of changes) {
    const { routeId } = await saveRouteDraft({ ...input, ...change }, [], 'new-r', last);
    assert.equal(routeId, 'new-r');
    const { directions } = kept.row.payload;
    assert.deepEqual(
      directions.filter((d) => d.shape).map((d) => d.id),
      [id],
      JSON.stringify(change),
    );
    assert.equal(new Set(directions.map((d) => d.reversed)).size, directions.length);
  }
});

test('ends changed onto another route and back write the first draft’s own direction again', async () => {
  const { kept } = draftTable(null);
  const last = { current: [] };
  const { directionId } = await saveRouteDraft(input, [], 'new-r', last);
  // A save on another route since.
  last.current = [...last.current, { routeId: 'x', directionId: 'theirs', drawnOver: [] }];
  assert.equal((await saveRouteDraft(input, [], 'new-r', last)).directionId, directionId);
  assert.equal(kept.row.payload.directions.find((d) => d.shape).id, directionId);
  assert.deepEqual(last.current.map((s) => s.routeId).sort(), ['new-r', 'x']);
});

test('a line turned round whose save is refused is turned back, or pressed again, onto one way', async () => {
  const empty = { shape: null, overview: null };
  for (const isTurnedBack of [true, false]) {
    const { kept } = draftTable({
      route: routeRow,
      directions: [variant(empty), variant({ id: 'back', reversed: true, ...empty })],
    });
    const last = { current: [] };
    const save = (reversed) => saveRouteDraft({ ...input, reversed }, [], 'new-r', last);
    await save(false);
    kept.isBusy = true;
    assert.equal((await save(true)).result.code, 'busy');
    kept.isBusy = false;
    const { directionId } = await save(!isTurnedBack);
    assert.equal(directionId, isTurnedBack ? 'out' : 'back');
    const { directions } = kept.row.payload;
    assert.deepEqual(
      directions.filter((d) => d.shape).map((d) => d.id),
      [directionId],
    );
  }
});

test('a way the form published itself is not emptied when its line is turned round after', async () => {
  const empty = { shape: null, overview: null };
  const approved = {
    route: routeRow,
    directions: [variant(empty), variant({ id: 'back', reversed: true, ...empty })],
  };
  const { kept } = draftTable(approved);
  const last = { current: [] };
  const save = (reversed) => saveRouteDraft({ ...input, reversed }, [], 'new-r', last);
  await save(false);
  // Its publish was made, and the answer lost.
  approved.directions = kept.row.payload.directions;
  kept.row = null;
  for (const press of ['first', 'again']) {
    await save(true);
    assert.ok(
      kept.row.payload.directions.every((d) => d.shape),
      press,
    );
  }
});

test('a save pressed again never goes over the direction another editor published meanwhile', async () => {
  const taken = draftTable({
    route: routeRow,
    directions: [variant({}), variant({ id: 'back', reversed: true })],
  });
  const last = { current: [{ routeId: 'r', directionId: 'back', drawnOver: [] }] };
  await assert.rejects(saveRouteDraft({ ...input, reversed: true }, [], 'new-r', last));
  assert.equal(taken.kept.row, null);
});

test('a retry of a new subject whose claim answer was lost updates that draft', async () => {
  const kept = keptDraft(
    {},
    {
      kind: 'hotspot',
      subject_id: 'kept-h',
      is_new: true,
      base_revision: null,
      revision: 1,
      status: 'draft',
    },
  );
  const f = fake({
    rpc: (q) =>
      q.op === 'claim_draft'
        ? { data: { code: 'ok', created: false, draft: kept } }
        : { data: { code: 'ok', created: false, draft: { ...kept, revision: 2 } } },
  });
  const { result, hotspotId } = await saveHotspotDraft(
    { ...hotspotInput, hotspotId: null },
    'kept-h',
  );
  assert.equal(hotspotId, 'kept-h');
  assert.equal(result.code, 'ok');
  const up = f.log.find((q) => q.op === 'save_draft');
  assert.equal(up.payload.p_draft, 'd');
  assert.equal(up.payload.p_revision, 1);
});

// Where a new line lands (draft-reads.ts, stateForNewLine), and the facts a draft holds.

test("a route's facts are trimmed, and blank ones are held as null", () => {
  const typed = withDirectionSaved(
    newRouteState('new-r'),
    { ...input, signboard: '  Tala - Fairview ', fareNote: ' 13 pesos ', via: ' Commonwealth ' },
    { fresh: [], managed: new Set() },
  ).state.route;
  assert.deepEqual(
    [typed.signboard, typed.fare_note, typed.via],
    ['Tala - Fairview', '13 pesos', 'Commonwealth'],
  );
  const blank = withDirectionSaved(
    newRouteState('new-r'),
    { ...input, signboard: '   ', fareNote: '', via: '  ' },
    { fresh: [], managed: new Set() },
  ).state.route;
  assert.deepEqual([blank.signboard, blank.fare_note, blank.via], [null, null, null]);
});

test('a new line looks its route up by its ends, with via null when it has none', async () => {
  const f = fake({ route: () => ({ data: null }), rpc: claimed });
  await saveRouteDraft(input, []);
  const lookup = f.log.find((q) => q.table === 'route');
  assert.deepEqual(
    lookup.filters.filter((x) => x[1] !== 'status'),
    [
      ['eq', 'head_stop_id', 'tala'],
      ['eq', 'tail_stop_id', 'fairview'],
      ['is', 'via', null],
    ],
  );
});

test('a new line looks its route up by its via when it has one, trimmed', async () => {
  const f = fake({ route: () => ({ data: null }), rpc: claimed });
  await saveRouteDraft({ ...input, via: ' Mindanao Ave ' }, []);
  const lookup = f.log.find((q) => q.table === 'route');
  assert.ok(lookup.filters.some((x) => x[0] === 'eq' && x[1] === 'via' && x[2] === 'Mindanao Ave'));
});

/** A new ikot's input, and an approved ikot the lookup answers with. */
const ikotInput = { ...input, isLoop: true, headHotspotId: null, tailHotspotId: null };
const approvedIkot = { id: 'ikot', signboard: 'UP – Ikot', via: null };

test('a new ikot whose signboard is taken lands on that ikot, found by the index fold, not by ilike', async () => {
  const f = fake({
    route: (q) =>
      q.filters.some((x) => x[1] === 'is_loop') ? { data: [approvedIkot] } : { data: null },
    rpc: claimed,
  });
  await saveRouteDraft({ ...ikotInput, signboard: ' up – IKOT ' }, []).catch(() => {});
  const lookups = f.log.filter((q) => q.table === 'route');
  assert.ok(lookups[0].filters.some((x) => x[0] === 'eq' && x[1] === 'is_loop' && x[2] === true));
  assert.ok(!lookups[0].filters.some((x) => x[0] === 'ilike'));
  // The second read is the taken ikot's own row: the draft builds on it.
  assert.ok(lookups[1]?.filters.some((x) => x[0] === 'eq' && x[1] === 'id' && x[2] === 'ikot'));
});

test('a new ikot whose via differs is not the taken one: it is a route of its own', async () => {
  const f = fake({ route: () => ({ data: [approvedIkot] }), rpc: claimed });
  const saved = await saveRouteDraft(
    { ...ikotInput, signboard: 'UP – Ikot', via: 'Katipunan' },
    [],
    'own-ikot',
  );
  assert.equal(saved.routeId, 'own-ikot');
  assert.equal(f.log.find((q) => q.table === 'rpc').payload.p_is_new, true);
});

test('a direction drawn another way in a draft lets go of the rides its line came from, once it is stored', async () => {
  const points = [
    [121.5, 14.5],
    [121.6, 14.6],
  ];
  const { kept } = draftTable(null);
  const last = { current: [] };
  const save = (over) => saveRouteDraft({ ...input, ...over }, [], 'new-r', last);
  await save();
  await save();
  assert.deepEqual(kept.forgotten, [], 'the same line again');
  kept.isForgetRefused = true;
  await assert.rejects(save({ controlPoints: points }), /^Error: Saved as a draft.*Save it again/);
  assert.deepEqual(kept.row.payload.directions[0].control_points, points, 'it is stored');
  kept.isForgetRefused = false;
  const { directionId } = await save({ controlPoints: points });
  assert.deepEqual(kept.forgotten, [directionId], 'pressed again, it is done');
  await save({ controlPoints: points });
  assert.equal(kept.forgotten.length, 1, 'and only once');
  // A point of the line now, gone in one save, comes back in the next, which keeps none of that one's.
  const other = [121.7, 14.7];
  const another = [121.8, 14.8];
  await save({ controlPoints: [points[0], other] });
  await save({ controlPoints: [points[1], another] });
  assert.equal(kept.forgotten.length, 1, 'still the line before');
});

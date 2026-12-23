import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  discardDraft,
  listDrafts,
  publishDraft,
  saveDraft,
  unpublish,
} from '../../src/features/studio/data/drafts.ts';
import { reviewResultSchema } from '../../src/features/studio/data/review-schema.ts';
import { setSupabase } from '../../src/features/studio/data/supabase.ts';
import { fakeSupabase } from './fixtures/fake-supabase.mjs';

const row = (id, status = 'draft') => ({
  id,
  kind: 'route',
  subject_id: `subject-${id}`,
  is_new: false,
  base_revision: 7,
  revision: 3,
  status,
  payload: { version: 1 },
  note: null,
  editor_id: null,
  created_at: '2026-10-18T10:00:00Z',
  updated_at: '2026-10-18T10:00:00Z',
  submitted_at: status === 'pending' ? '2026-10-18T10:00:00Z' : null,
});

test('review RPC results reject unknown codes rather than trusting a cast', async () => {
  const { client } = fakeSupabase(() => ({ data: { code: 'approved_typo' } }));
  setSupabase(client);
  await assert.rejects(publishDraft('d', 3), /review result.*code/);
});

for (const result of [
  null,
  { code: 'ok', draft: { id: 'partial' } },
  { code: 'conflict', current_revision: '7' },
  { code: 'conflict', current_revision: -1 },
  { code: 'conflict', current_revision: 1.5 },
  { code: 'ok', created: 'yes' },
]) {
  test(`rejects malformed result ${JSON.stringify(result)}`, () => {
    assert.equal(reviewResultSchema.safeParse(result).success, false);
  });
}

test('validates and retains draft and revision information on an RPC answer', async () => {
  const draft = row('d');
  const { client, log } = fakeSupabase(() => ({ data: { code: 'ok', created: false, draft } }));
  setSupabase(client);
  assert.deepEqual(await saveDraft('d', 3, { version: 1 }), { code: 'ok', created: false, draft });
  assert.equal(log[0].op, 'save_draft');
  assert.deepEqual(log[0].payload, { p_draft: 'd', p_revision: 3, p_payload: { version: 1 } });
});

test('publish carries the revision the editor saw; unpublish names the subject', async () => {
  const { client, log } = fakeSupabase((q) =>
    q.op === 'publish_draft' ? { data: { code: 'approved' } } : { data: { code: 'unpublished' } },
  );
  setSupabase(client);
  assert.equal((await publishDraft('d', 3)).code, 'approved');
  assert.equal((await unpublish('hotspot', 'h')).code, 'unpublished');
  assert.deepEqual(
    log.map((q) => [q.op, q.payload]),
    [
      ['publish_draft', { p_draft: 'd', p_revision: 3 }],
      ['unpublish', { p_kind: 'hotspot', p_subject_id: 'h' }],
    ],
  );
});

test('discard carries the revision when the reviewer supplies one', async () => {
  const { client, log } = fakeSupabase(() => ({
    data: { code: 'revision_mismatch', current_revision: 4 },
  }));
  setSupabase(client);
  assert.deepEqual(await discardDraft('d', 3), { code: 'revision_mismatch', current_revision: 4 });
  assert.deepEqual(log[0].payload, { p_draft: 'd', p_revision: 3 });
});

test('RPC transport failure is distinct from a lifecycle refusal and is not retried', async () => {
  const { client, log } = fakeSupabase(() => ({ error: { message: 'Connection interrupted' } }));
  setSupabase(client);
  await assert.rejects(publishDraft('d', 3), /publish_draft: Connection interrupted/);
  assert.equal(log.length, 1);
});

function pagedClient(rows, cap, failFrom = null) {
  const calls = [];
  return {
    calls,
    client: {
      from(table) {
        const call = { table, orders: [] };
        const builder = {
          select(columns, options) {
            call.columns = columns;
            call.options = options;
            return builder;
          },
          order(column, options) {
            call.orders.push([column, options]);
            return builder;
          },
          range(from, to) {
            call.from = from;
            call.to = to;
            return builder;
          },
          then(resolve, reject) {
            calls.push(call);
            return Promise.resolve({
              data: rows.slice(call.from, Math.min(call.to + 1, call.from + cap)),
              count: rows.length,
              error: call.from === failFrom ? { message: 'Page failed' } : null,
            }).then(resolve, reject);
          },
        };
        return builder;
      },
    },
  };
}

test('review queue reads beyond the server cap with stable paging and pending first', async () => {
  const rows = [row('a'), row('b', 'pending'), row('c'), row('d', 'pending'), row('e')];
  const { client, calls } = pagedClient(rows, 2);
  setSupabase(client);
  assert.deepEqual(
    (await listDrafts()).map((draft) => draft.id),
    ['b', 'd', 'a', 'c', 'e'],
  );
  assert.deepEqual(
    calls.map(({ from }) => from),
    [0, 2, 4],
  );
  for (const call of calls) {
    assert.deepEqual(call.options, { count: 'exact' });
    assert.deepEqual(call.orders, [
      ['updated_at', { ascending: false }],
      ['id', { ascending: true }],
    ]);
  }
});

test('a failed later page fails the queue instead of showing a partial list', async () => {
  const { client } = pagedClient([row('a'), row('b'), row('c')], 2, 2);
  setSupabase(client);
  await assert.rejects(listDrafts(), /Page failed/);
});

const { runReviewCommand, reviewMessage } =
  await import('../../src/features/studio/data/review-commands.ts');
const { reviewDraftOf } = await import('../../src/features/studio/data/review-label.ts');
const { createQueryClient } = await import('../../src/shared/lib/query-client.ts');

test('discard from a pending draft always carries a revision guard', async () => {
  const { client, log } = fakeSupabase(() => ({ data: { code: 'discarded' } }));
  setSupabase(client);
  await runReviewCommand({ action: 'discard', draft: row('d', 'pending') });
  assert.deepEqual(log[0].payload, { p_draft: 'd', p_revision: 3 });
});

test('a missing draft or conflict never claims it was published', () => {
  assert.match(reviewMessage({ code: 'no_draft' }), /no longer available/);
  assert.match(reviewMessage({ code: 'conflict' }), /changed since/);
  assert.match(reviewMessage({ code: 'revision_mismatch' }), /Someone changed/);
});

test('review labels tolerate unnamed routes and malformed payloads', () => {
  assert.equal(reviewDraftOf(row('d')).label, 'Unnamed route');
  assert.equal(
    reviewDraftOf({ ...row('d'), kind: 'hotspot', payload: { stop: { name: 'Palma Hall' } } })
      .label,
    'Palma Hall',
  );
  assert.equal(reviewDraftOf({ ...row('d'), payload: null }).label, 'Unnamed route');
  assert.equal('subject_id' in reviewDraftOf(row('d')), false);
});

test('query clients isolate private queues and never retry a mutation automatically', () => {
  const first = createQueryClient();
  const second = createQueryClient();
  first.setQueryData(['test-private-drafts'], ['private']);
  assert.equal(second.getQueryData(['test-private-drafts']), undefined);
  assert.equal(first.getDefaultOptions().mutations.retry, false);
  first.clear();
  second.clear();
});

test("another editor's draft refused: the words say it is theirs and nothing changed", () => {
  const words = reviewMessage({ code: 'not_your_draft' });
  assert.match(words, /another editor's draft/);
  assert.match(words, /Nothing was changed/);
});

// ---------------------------------------------------------------- a box's place, published with it (ADR 0021)

const { draftWorkflow } = await import('../e2e/lib/fake-studio-db.mjs');
const { saveHotspotDraft } = await import('../../src/features/studio/data/draft-save.ts');
const { loadHotspotsFromSupabase } =
  await import('../../src/features/studio/data/hotspots-read.ts');
const { hotspotToEdit } = await import('../../src/features/studio/data/hotspot-to-edit.ts');
const { subscribeBoxesLeft } = await import('../../src/features/studio/data/review-events.ts');
const { hotspotRing } = await import('../../src/features/routes/model/hotspots.ts');

const M_LAT = 1 / 111_320;
const M_LNG = M_LAT / Math.cos((14.7 * Math.PI) / 180);
const at = (east, north) => [121.04 + east * M_LNG, 14.7 + north * M_LAT];
/** An approved box, 16 m wide, round a point. */
const stopRow = (id, [east, north], over = {}) => {
  const ring = [
    at(east - 8, north - 8),
    at(east + 8, north - 8),
    at(east + 8, north + 8),
    at(east - 8, north + 8),
  ];
  return {
    ...{
      id,
      name: id,
      informal: 'Philcoa',
      aliases: ['UP'],
      kind: 'hintuan',
      note: 'by the stairs',
    },
    point: { type: 'Point', coordinates: at(east, north) },
    area: { type: 'Polygon', coordinates: [[...ring, ring[0]]] },
    ...{ line: null, bound: null, status: 'approved', revision: 1, created_at: id },
    ...over,
  };
};
const southward = Array.from({ length: 101 }, (_, i) => at(0, 1000 - i * 20));
const variantRow = (id, reversed, coordinates) => ({
  ...{ id, route_id: 'r', reversed, confidence: 'drawn', updated_at: '2026-12-01T00:00:00Z' },
  ...{ direction_name: null, origin_terminal: null, destination_terminal: null, signboards: [] },
  shape: { type: 'LineString', coordinates },
  overview: { type: 'LineString', coordinates },
});

/**
 * The studio signed in as "me" on a road ridden both ways through "Philcoa", with "Underpass" of
 * the same place beside it on the right going south, linked as with no bound. Reads are answered
 * from the tables, and the review calls as the browser suites' database answers them.
 */
function studioOnPhilcoa(change = {}) {
  const route = {
    ...{ id: 'r', route_code: null, signboard: null, mode: 'jeepney', fare_note: null, via: null },
    ...{ head_stop_id: 'north-end', tail_stop_id: 'south-end', is_loop: false },
    ...{ status: 'approved', revision: 1 },
  };
  const tables = {
    route: [route],
    route_variant: [
      variantRow('south', false, southward),
      variantRow('north', true, [...southward].reverse()),
    ],
    stop: [
      stopRow('north-end', [0, 1000], { informal: null, kind: 'terminal' }),
      stopRow('south-end', [0, -1000], { informal: null, kind: 'terminal' }),
      stopRow('Philcoa', [0, 0]),
      stopRow('Underpass', [-20, 0]),
      stopRow('Station', [500, 0], { informal: null, line: 'LRT-1' }),
    ],
    stop_entry_point: [],
    route_stop: ['south', 'north'].map((id) => ({
      ...{ route_variant_id: id, stop_id: 'Philcoa', stop_sequence: 49 },
    })),
    draft: [],
    editor_name: [],
  };
  let made = 0;
  const now = '2026-12-01T00:00:00Z';
  const ids = { newId: () => `draft-${++made}`, fill: (_, r) => r, now };
  const workflow = draftWorkflow(tables, ids);
  const embedded = (table, r) => {
    if (table === 'route_variant') return { ...r, route: tables.route[0] };
    if (table !== 'stop') return r;
    return { ...r, stop_entry_point: tables.stop_entry_point.filter((e) => e.stop_id === r.id) };
  };
  const { client, log } = fakeSupabase((q) => {
    const refused = change.refuse?.(q, tables);
    if (refused) return refused;
    if (q.table === 'rpc')
      return { data: structuredClone(workflow.rpc(q.op, q.payload, 'me').body) };
    const rows = tables[q.table]
      .filter((r) =>
        q.filters.every(([op, column, value]) =>
          op === 'in' ? value.includes(r[column]) : r[column] === value,
        ),
      )
      .map((r) => structuredClone(embedded(q.table, r)));
    if (q.single || q.maybeSingle) return { data: rows[0] ?? null };
    return { data: rows, count: rows.length };
  });
  client.auth = {
    getSession: async () => ({ data: { session: { user: { id: 'me' } } }, error: null }),
  };
  setSupabase(client);
  const linkedTo = (id) =>
    tables.route_stop
      .filter((l) => l.stop_id === id)
      .map((l) => l.route_variant_id)
      .sort();
  return { tables, workflow, log, linkedTo };
}

/** The hotspot's form as Edit opens it, saved with `over` and published; its answer, and what the editor is told. */
async function publishBox(studio, id, over) {
  const { hotspots } = await loadHotspotsFromSupabase();
  const { listDirections } = await import('../../src/features/studio/data/live.ts');
  const { hotspot } = hotspotToEdit(
    hotspots.find((h) => h.id === id),
    studio.tables.draft.find((d) => d.subject_id === id) ?? null,
  );
  const { result } = await saveHotspotDraft({
    ...{ hotspotId: id, kind: hotspot.kind, name: hotspot.name, informal: hotspot.informal ?? '' },
    ...{ aliases: hotspot.aliases, note: hotspot.note ?? '', ring: hotspotRing(hotspot) },
    ...{ directions: await listDirections(), hotspots },
    ...over,
  });
  return publishStored(structuredClone(result.draft));
}
async function publishStored(draft) {
  let told = null;
  const stop = subscribeBoxesLeft((message) => (told = message));
  const { warn } = console;
  console.warn = () => {};
  try {
    return { ...(await runReviewCommand({ action: 'publish', draft })), told };
  } finally {
    console.warn = warn;
    stop();
  }
}
const published = (log) => log.filter((q) => q.op === 'publish_draft').length;

test('a bound published gives its place’s other box the direction it skips, and taking it off takes it back', async () => {
  const studio = studioOnPhilcoa();
  const before = structuredClone(studio.tables.stop.find((s) => s.id === 'Underpass'));
  const said = await publishBox(studio, 'Philcoa', { bound: 'Northbound' });
  assert.deepEqual([said.code, said.told], ['approved', null]);
  assert.deepEqual(studio.linkedTo('Philcoa'), ['north']);
  assert.deepEqual(studio.linkedTo('Underpass'), ['south']);
  // The box itself first, then the other, whose row goes back as it was.
  const subjects = studio.log.filter((q) => q.op === 'claim_draft').map((q) => q.payload);
  assert.deepEqual(
    subjects.map((p) => p.p_subject_id),
    ['Philcoa', 'Underpass'],
  );
  const after = studio.tables.stop.find((s) => s.id === 'Underpass');
  assert.deepEqual({ ...after, revision: 1 }, before);
  assert.deepEqual(studio.tables.draft, []);

  await publishBox(studio, 'Philcoa', { bound: null });
  assert.deepEqual(studio.linkedTo('Philcoa'), ['north', 'south']);
  assert.deepEqual(studio.linkedTo('Underpass'), []);
});

test('with no bound at the place, a publish writes the box alone', async () => {
  const studio = studioOnPhilcoa();
  const said = await publishBox(studio, 'Philcoa', {});
  assert.deepEqual([said.code, said.told, published(studio.log)], ['approved', null, 1]);
});

for (const [whose, editor_id, words] of [
  ["the editor's own", 'me', 'has a draft'],
  ["another editor's", 'you', 'another editor is changing it'],
]) {
  test(`a box of the place with ${whose} draft is left as it was, and named`, async () => {
    const studio = studioOnPhilcoa();
    const half = { version: 1, stop: { name: 'Half done' }, links: [] };
    const claim = { p_kind: 'hotspot', p_subject_id: 'Underpass', p_is_new: false };
    studio.workflow.rpc(
      'claim_draft',
      { ...claim, p_base_revision: 1, p_payload: half },
      editor_id,
    );
    const kept = structuredClone(studio.tables.draft);
    const said = await publishBox(studio, 'Philcoa', { bound: 'Northbound' });
    assert.equal(said.code, 'approved');
    assert.equal(
      said.told,
      `Not updated: Underpass (${words}). Open and publish it, or a route may miss this place.`,
    );
    assert.deepEqual(studio.tables.draft, kept);
    assert.deepEqual(studio.linkedTo('Underpass'), []);
  });
}

test('a box that fails to publish is named, the first stays published, and its draft can be approved', async () => {
  let isBusy = true;
  const studio = studioOnPhilcoa({
    refuse: (q, tables) =>
      isBusy &&
      q.op === 'publish_draft' &&
      tables.draft.find((d) => d.id === q.payload.p_draft)?.subject_id === 'Underpass' && {
        data: { code: 'busy' },
      },
  });
  const said = await publishBox(studio, 'Philcoa', { bound: 'Northbound' });
  assert.equal(said.code, 'approved');
  assert.match(said.told, /^Not updated: Underpass \(could not be published\)\./);
  assert.deepEqual(studio.linkedTo('Philcoa'), ['north']);
  isBusy = false;
  const [draft] = studio.tables.draft;
  assert.equal((await publishStored(structuredClone(draft))).told, null);
  assert.deepEqual(studio.linkedTo('Underpass'), ['south']);
});

test('a draft made before the other box was bounded is published with the links it has now', async () => {
  const studio = studioOnPhilcoa();
  const old = studio.tables.stop.find((s) => s.id === 'Underpass');
  const { name, informal, aliases, kind, area, point, line } = old;
  const payload = {
    version: 1,
    stop: { name, informal, aliases, kind, note: 'moved', area, point, line },
    links: [],
  };
  const claim = { p_kind: 'hotspot', p_subject_id: 'Underpass', p_is_new: false };
  studio.workflow.rpc('claim_draft', { ...claim, p_base_revision: 1, p_payload: payload }, 'me');
  await publishBox(studio, 'Philcoa', { bound: 'Northbound' });
  const said = await publishStored(structuredClone(studio.tables.draft[0]));
  assert.deepEqual([said.code, said.told], ['approved', null]);
  assert.deepEqual(studio.linkedTo('Underpass'), ['south']);
  assert.equal(studio.tables.stop.find((s) => s.id === 'Underpass').note, 'moved');
});

test("a place that cannot be read again after a bound's publish is said, and the publish stands", async () => {
  const studio = studioOnPhilcoa({
    refuse: (q) =>
      q.table === 'route_stop' && q.filters.length > 0 && { error: { message: 'cut' } },
  });
  const said = await publishBox(studio, 'Philcoa', { bound: 'Northbound' });
  assert.equal(said.code, 'approved');
  assert.match(said.told, /could not be checked/);
});

test('a bound and entry points survive a save, a publish, an unpublish, Keep my draft and being put back', async () => {
  const studio = studioOnPhilcoa();
  const entryPoints = [
    { bound: 'Southbound', at: [121.0446, 14.7001] },
    { bound: 'Both', at: [121.0447, 14.7] },
  ];
  const read = async (id) => (await loadHotspotsFromSupabase()).hotspots.find((h) => h.id === id);
  await publishBox(studio, 'Station', { line: 'LRT-1', entryPoints });
  await publishBox(studio, 'Philcoa', { bound: 'Northbound' });
  // A save that says neither, as today's form.
  await publishBox(studio, 'Station', {});
  await publishBox(studio, 'Philcoa', {});
  const holds = async () => {
    assert.deepEqual((await read('Station')).entryPoints, entryPoints);
    assert.equal((await read('Philcoa')).bound, 'Northbound');
  };
  await holds();

  for (const id of ['Station', 'Philcoa']) {
    const saved = await read(id);
    const { draft } = await unpublish('hotspot', id);
    assert.equal(await read(id), undefined, 'off the map');
    const reopened = hotspotToEdit({ ...saved, bound: undefined, entryPoints: undefined }, draft);
    assert.deepEqual(reopened.hotspot.entryPoints, saved.entryPoints);
    assert.equal(reopened.hotspot.bound, saved.bound);
    // Keep my draft leaves the payload's own.
    const kept = studio.workflow.rpc(
      'refresh_draft_base',
      { p_draft: draft.id, p_revision: draft.revision, p_base_revision: draft.base_revision },
      'me',
    ).body.draft;
    assert.deepEqual(kept.payload, draft.payload);
    assert.equal((await publishStored(structuredClone(kept))).code, 'approved');
    studio.workflow.rpc('take_down', { p_kind: 'hotspot', p_subject_id: id }, 'me');
    studio.workflow.rpc('put_back', { p_kind: 'hotspot', p_subject_id: id }, 'me');
  }
  await holds();
});

test("publishing a route takes away what an earlier hotspot's publish said", async () => {
  studioOnPhilcoa({ refuse: (q) => q.op === 'publish_draft' && { data: { code: 'approved' } } });
  const heard = [];
  const stop = subscribeBoxesLeft((message) => heard.push(message));
  await runReviewCommand({ action: 'publish', draft: { id: 'd', kind: 'route', revision: 1 } });
  stop();
  assert.deepEqual(heard, [null]);
});

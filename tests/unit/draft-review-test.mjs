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
import { noop } from '../../src/shared/utils/noop.ts';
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
  await runReviewCommand({ action: 'discard', draft: row('d', 'pending') }, noop);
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
const { subscribePlaceChecked } = await import('../../src/features/studio/data/review-events.ts');
const { boxesLeftWords, checkingBoxesWords, stillLeft } =
  await import('../../src/features/studio/data/boxes-left.ts');
const { retryBoxesLeft } = await import('../../src/features/studio/data/place-publish.ts');
const { storedBoxOf, unchangedPayload } =
  await import('../../src/features/studio/data/stored-box.ts');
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
  // As a save thins it: a straight line is its two ends, so an index into it is no link's.
  overview: { type: 'LineString', coordinates: [coordinates[0], coordinates.at(-1)] },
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
      // Off the line, so its two ticks are an editor's and no rule's.
      stopRow('Terminal', [300, 0], { kind: 'terminal' }),
      stopRow('Station', [500, 0], { informal: null, line: 'LRT-1' }),
    ],
    stop_entry_point: [],
    route_stop: ['south', 'north'].flatMap((id) => [
      { route_variant_id: id, stop_id: 'Philcoa', stop_sequence: 49 },
      { route_variant_id: id, stop_id: 'Terminal', stop_sequence: 0 },
    ]),
    draft: [],
    editor_name: [],
    contribution_use: [],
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

/** What the editor is told while `run` does its work, and its answer or its error. */
async function heard(run) {
  const told = [];
  const stop = subscribePlaceChecked((news) => told.push(news));
  const { warn } = console;
  console.warn = () => {};
  try {
    const answer = await run().catch((error) => ({ error }));
    const last = told.at(-1);
    return { ...answer, left: last?.left ?? null, said: boxesLeftWords(last?.left ?? []) };
  } finally {
    console.warn = warn;
    stop();
  }
}
const publishStored = (draft) =>
  heard(() => runReviewCommand({ action: 'publish', draft: structuredClone(draft) }, noop));

/** The hotspot's form as Edit opens it, saved with `over` and published. */
async function publishBox(studio, id, over = {}) {
  const { hotspots } = await loadHotspotsFromSupabase();
  const { hotspot } = hotspotToEdit(
    hotspots.find((h) => h.id === id),
    studio.tables.draft.find((d) => d.subject_id === id) ?? null,
    'me',
  );
  const { result } = await saveHotspotDraft({
    ...{ hotspotId: id, kind: hotspot.kind, name: hotspot.name, informal: hotspot.informal ?? '' },
    ...{ aliases: hotspot.aliases, note: hotspot.note ?? '', ring: hotspotRing(hotspot) },
    ...{ directions: await withLines(), hotspots },
    ...over,
  });
  studio.log.length = 0;
  return publishStored(result.draft);
}
/** The directions as the panel saves with them: their full lines read. */
const withLines = async () => linesOf(await listDirections());
const { linesOf, listDirections } = await import('../../src/features/studio/data/live.ts');

/** A box's draft as an editor's save would leave it, with these links. */
function draftBox(studio, id, editor, links, over = {}) {
  const row = studio.tables.stop.find((s) => s.id === id);
  const { name, informal, aliases, kind, note, area, point, line } = row;
  const stop = { name, informal, aliases, kind, note, area, point, line, ...over };
  const payload = { version: 1, stop, links };
  const claim = { p_kind: 'hotspot', p_subject_id: id, p_is_new: false };
  return studio.workflow.rpc(
    'claim_draft',
    { ...claim, p_base_revision: row.revision, p_payload: payload },
    editor,
  ).body.draft;
}
const publishes = (log) => log.filter((q) => q.op === 'publish_draft').length;
const claimed = (log) =>
  log.filter((q) => q.op === 'claim_draft').map((q) => q.payload.p_subject_id);
const isPublishOf = (id) => (q, tables) =>
  q.op === 'publish_draft' &&
  tables.draft.find((d) => d.id === q.payload.p_draft)?.subject_id === id;

test('a bound published gives its place’s other box the direction it skips, and taking it off takes it back', async () => {
  const studio = studioOnPhilcoa();
  const before = structuredClone(studio.tables.stop.find((s) => s.id === 'Underpass'));
  const published = await publishBox(studio, 'Philcoa', { bound: 'Northbound' });
  assert.deepEqual([published.code, published.left], ['approved', []]);
  assert.deepEqual(studio.linkedTo('Philcoa'), ['north']);
  assert.deepEqual(studio.linkedTo('Underpass'), ['south']);
  // Its place along the full line, not along the overview's two points.
  const link = studio.tables.route_stop.find((l) => l.stop_id === 'Underpass');
  assert.ok(link.stop_sequence > 40, `${link.stop_sequence}`);
  // The box itself, then the other, whose row goes back as it was. The terminal's ticks stay.
  assert.deepEqual(claimed(studio.log), ['Underpass']);
  const after = studio.tables.stop.find((s) => s.id === 'Underpass');
  assert.deepEqual({ ...after, revision: 1 }, before);
  assert.deepEqual(studio.linkedTo('Terminal'), ['north', 'south']);
  assert.deepEqual(studio.tables.draft, []);

  await publishBox(studio, 'Philcoa', { bound: null });
  assert.deepEqual(studio.linkedTo('Philcoa'), ['north', 'south']);
  assert.deepEqual(studio.linkedTo('Underpass'), []);
});

test('another box of the place goes back whole: its line, its bound, its entry points in their order', () => {
  const point = (lng) => ({ type: 'Point', coordinates: [lng, 14] });
  const row = {
    ...stopRow('Underpass', [-20, 0], { line: 'EDSA-C', bound: 'Southbound' }),
    stop_entry_point: [
      { position: 2, bound: 'Both', point: point(122) },
      { position: 1, bound: 'Southbound', point: point(121) },
    ],
  };
  const { name, informal, aliases, kind, note, area, line, bound } = row;
  assert.deepEqual(unchangedPayload(storedBoxOf(row), [{ directionId: 'south', sequence: 7 }]), {
    version: 1,
    stop: { name, informal, aliases, kind, note, area, point: row.point, line, bound },
    links: [{ route_variant_id: 'south', stop_sequence: 7 }],
    entry_points: [
      { bound: 'Southbound', point: point(121) },
      { bound: 'Both', point: point(122) },
    ],
  });
});

test('with no bound at the place, a publish writes the box alone; a box alone at its place is read once', async () => {
  const studio = studioOnPhilcoa();
  const published = await publishBox(studio, 'Philcoa');
  assert.deepEqual([published.code, published.left, publishes(studio.log)], ['approved', [], 1]);
  const alone = await publishBox(studio, 'Station', { line: 'LRT-1' });
  assert.deepEqual([alone.code, alone.left], ['approved', null]);
  assert.deepEqual(
    studio.log.map((q) => [q.table, q.op, q.select]),
    [
      [
        ...['contribution_use', 'select'],
        'subject_id, contribution_id, contribution!inner(consent_withdrawn_at)',
      ],
      ['stop', 'select', 'id, name, informal, kind, bound, status'],
      ['rpc', 'publish_draft', undefined],
    ],
  );
});

for (const [whose, editor, body] of [
  [
    "the editor's own",
    'me',
    "Underpass has a draft, so its routes weren't updated. Publish or discard that draft, then try again.",
  ],
  [
    "another editor's",
    'you',
    "Underpass has another editor's draft, so its routes weren't updated. Try again once that draft is published or discarded.",
  ],
]) {
  test(`a box of the place with ${whose} draft is left as it was, and named; its publish puts it right`, async () => {
    const studio = studioOnPhilcoa();
    draftBox(studio, 'Underpass', editor, [], { note: 'half done' });
    const kept = structuredClone(studio.tables.draft);
    const published = await publishBox(studio, 'Philcoa', { bound: 'Northbound' });
    assert.equal(published.code, 'approved');
    assert.deepEqual(published.said, { title: 'Boxes not updated', body });
    assert.deepEqual(studio.tables.draft, kept);
    assert.deepEqual(studio.linkedTo('Underpass'), []);
    // Its draft has the links of before the bound; its own publish sets them.
    const later = await publishStored(studio.tables.draft[0]);
    assert.deepEqual([later.code, later.left], ['approved', []]);
    assert.deepEqual(studio.linkedTo('Underpass'), ['south']);
    assert.equal(studio.tables.stop.find((s) => s.id === 'Underpass').note, 'half done');
  });
}

test('a box left for its own draft is put right by Try again once that draft is discarded', async () => {
  const studio = studioOnPhilcoa();
  const own = draftBox(studio, 'Underpass', 'me', []);
  const { left } = await publishBox(studio, 'Philcoa', { bound: 'Northbound' });
  const retry = () => heard(() => retryBoxesLeft(left).then(() => ({})));
  assert.deepEqual((await retry()).left, left, 'the draft is still there');
  assert.equal((await runReviewCommand({ action: 'discard', draft: own }, noop)).code, 'discarded');
  assert.deepEqual(studio.linkedTo('Underpass'), []);
  assert.deepEqual((await retry()).left, []);
  assert.deepEqual(studio.linkedTo('Underpass'), ['south']);
});

test('a box alone at its place with a bound is put right when an older draft of it is published', async () => {
  const studio = studioOnPhilcoa();
  const isOther = (s) => s.id === 'Underpass' || s.id === 'Terminal';
  studio.tables.stop = studio.tables.stop.filter((s) => !isOther(s));
  studio.tables.stop.find((s) => s.id === 'Philcoa').bound = 'Northbound';
  // From a studio before bounds: no word of one, and the links of both ways.
  const bothWays = ['north', 'south'].map((id) => ({ route_variant_id: id, stop_sequence: 49 }));
  const published = await publishStored(draftBox(studio, 'Philcoa', 'me', bothWays));
  assert.deepEqual([published.code, published.left], ['approved', []]);
  assert.deepEqual(studio.linkedTo('Philcoa'), ['north']);
  assert.equal(studio.tables.stop.find((s) => s.id === 'Philcoa').bound, 'Northbound');
});

test('a draft from before the bound was taken off is put right when it is published', async () => {
  const studio = studioOnPhilcoa();
  await publishBox(studio, 'Philcoa', { bound: 'Northbound' });
  const old = draftBox(studio, 'Underpass', 'me', [
    { route_variant_id: 'south', stop_sequence: 49 },
  ]);
  const freed = await publishBox(studio, 'Philcoa', { bound: null });
  assert.deepEqual(
    freed.left.map((box) => [box.id, box.why]),
    [['Underpass', 'draft']],
  );
  const later = await publishStored(old);
  assert.deepEqual([later.code, later.left], ['approved', []]);
  assert.deepEqual(studio.linkedTo('Underpass'), []);
});

test('a box that fails to publish is named and keeps no draft; Try again writes that box alone', async () => {
  let isBusy = true;
  const studio = studioOnPhilcoa({
    refuse: (q, tables) =>
      isBusy && isPublishOf('Underpass')(q, tables) && { data: { code: 'busy' } },
  });
  const published = await publishBox(studio, 'Philcoa', { bound: 'Northbound' });
  assert.equal(published.code, 'approved');
  assert.deepEqual(published.said, {
    title: 'Boxes not updated',
    body: "Underpass couldn't be updated. Try again.",
  });
  assert.deepEqual(studio.linkedTo('Philcoa'), ['north']);
  assert.deepEqual(studio.tables.draft, [], 'the draft made for it is gone');

  const still = await heard(() => retryBoxesLeft(published.left).then(() => ({})));
  assert.deepEqual(still.left, published.left);
  isBusy = false;
  studio.log.length = 0;
  const again = await heard(() => retryBoxesLeft(published.left).then(() => ({})));
  assert.deepEqual(again.left, []);
  assert.deepEqual(claimed(studio.log), ['Underpass']);
  const looked = studio.log.find((q) => q.table === 'route_stop');
  assert.deepEqual(looked.filters, [['in', 'stop_id', ['Underpass']]]);
  assert.deepEqual(studio.linkedTo('Underpass'), ['south']);
});

test('the draft made for a box stays when an editor has saved over it since', async () => {
  const studio = studioOnPhilcoa({
    refuse: (q, tables) => {
      if (!isPublishOf('Underpass')(q, tables)) return null;
      tables.draft.find((d) => d.id === q.payload.p_draft).revision += 1;
      return { data: { code: 'revision_mismatch' } };
    },
  });
  const published = await publishBox(studio, 'Philcoa', { bound: 'Northbound' });
  assert.equal(published.left[0].why, 'failed');
  assert.equal(studio.tables.draft.length, 1);
});

test('a publish that is refused looks at nothing else', async () => {
  const studio = studioOnPhilcoa({
    refuse: (q, tables) => isPublishOf('Philcoa')(q, tables) && { data: { code: 'conflict' } },
  });
  const refused = await publishBox(studio, 'Philcoa', { bound: 'Northbound' });
  assert.deepEqual([refused.code, refused.left], ['conflict', null]);
  assert.equal(studio.log.at(-1).op, 'publish_draft');
});

test('a publish whose answer is lost still puts its place right, and so does pressing Approve again', async () => {
  let isOffline = true;
  // Philcoa's publish goes through, its answer does not; nor does any read after it, at first.
  let isLost = false;
  const studio = studioOnPhilcoa({
    refuse: (q, tables) => {
      if (isPublishOf('Philcoa')(q, tables)) {
        studio.workflow.rpc(q.op, q.payload, 'me');
        isLost = true;
        return { error: { message: 'Failed to fetch' } };
      }
      return isLost && isOffline && { error: { message: 'Failed to fetch' } };
    },
  });
  const lost = await publishBox(studio, 'Philcoa', { bound: 'Northbound' });
  assert.match(lost.error.message, /Failed to fetch/);
  assert.deepEqual(lost.said, {
    title: 'Boxes not checked',
    body: "The boxes of Philcoa couldn't all be checked, so their routes may be out of date. Try again.",
  });
  assert.deepEqual(studio.linkedTo('Underpass'), []);
  isOffline = false;
  const { hotspots } = await loadHotspotsFromSupabase();
  assert.equal(hotspots.find((h) => h.id === 'Philcoa').bound, 'Northbound', 'it went through');
  const gone = await heard(() =>
    runReviewCommand(
      {
        action: 'publish',
        draft: {
          ...{ id: 'draft-1', revision: 1, kind: 'hotspot', subject_id: 'Philcoa', is_new: false },
          payload: { stop: { ...stopRow('Philcoa', [0, 0]), bound: 'Northbound' } },
        },
      },
      noop,
    ),
  );
  assert.deepEqual([gone.code, gone.left], ['no_draft', []]);
  assert.deepEqual(studio.linkedTo('Underpass'), ['south']);

  // And with the reads working, the first press does it all: here the bound taken off.
  const freed = await publishBox(studio, 'Philcoa', { bound: null });
  assert.match(freed.error.message, /Failed to fetch/);
  assert.deepEqual(freed.left, []);
  assert.deepEqual(studio.linkedTo('Underpass'), []);
});

test('a bound taken off by a publish nobody heard answered is looked for when its draft is gone', async () => {
  const studio = studioOnPhilcoa();
  await publishBox(studio, 'Philcoa', { bound: 'Northbound' });
  const taken = draftBox(
    studio,
    'Philcoa',
    'me',
    ['north', 'south'].map((id) => ({ route_variant_id: id, stop_sequence: 49 })),
    { bound: null },
  );
  // Published by a studio that closed before it could look at the place.
  const seen = structuredClone(taken);
  studio.workflow.rpc('publish_draft', { p_draft: taken.id, p_revision: taken.revision }, 'me');
  assert.deepEqual(studio.linkedTo('Underpass'), ['south']);
  const again = await publishStored(seen);
  assert.deepEqual([again.code, again.left], ['no_draft', []]);
  assert.deepEqual(studio.linkedTo('Underpass'), []);
});

for (const [what, refuses] of [
  ["the place's boxes", (q) => q.table === 'stop' && q.filters.some(([op]) => op === 'in')],
  ['their links', (q) => q.table === 'route_stop' && q.filters.length > 0],
]) {
  test(`a publish stands when ${what} cannot be read after it, and says so; Try again reads them`, async () => {
    let isCut = true;
    const studio = studioOnPhilcoa({
      refuse: (q) => isCut && refuses(q) && { error: { message: 'cut' } },
    });
    const published = await publishBox(studio, 'Philcoa', { bound: 'Northbound' });
    assert.equal(published.code, 'approved');
    assert.match(published.said.body, /^The boxes of Philcoa couldn't all be checked/);
    const still = await heard(() => retryBoxesLeft(published.left).then(() => ({})));
    assert.deepEqual(still.left, published.left);
    isCut = false;
    const again = await heard(() => retryBoxesLeft(published.left).then(() => ({})));
    assert.deepEqual(again.left, []);
    assert.deepEqual(studio.linkedTo('Underpass'), ['south']);
  });
}

test('several boxes left are a line each, and one looked at again is no longer said', () => {
  const box = (id, why) => ({ id, name: id, why, again: { check: [id], place: ['A', 'B', 'C'] } });
  const left = [box('A', 'failed'), box('B', 'others-draft')];
  assert.equal(boxesLeftWords(left).body.split('\n').length, 2);
  assert.equal(boxesLeftWords([]), null);
  const unread = { name: 'Philcoa', why: 'unchecked' };
  assert.equal(checkingBoxesWords([unread]), 'Checking the boxes of Philcoa…');
  assert.equal(checkingBoxesWords([{ ...unread, why: 'draft' }]), 'Checking Philcoa…');
  assert.equal(checkingBoxesWords([unread, unread]), 'Checking 2 boxes…');
  const told = { checked: ['A'], left: [box('C', 'draft')], isRetry: false };
  assert.deepEqual(
    stillLeft(left, told).map((b) => b.id),
    ['B', 'C'],
  );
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
  await publishBox(studio, 'Station');
  await publishBox(studio, 'Philcoa');
  const holds = async () => {
    assert.deepEqual((await read('Station')).entryPoints, entryPoints);
    assert.equal((await read('Philcoa')).bound, 'Northbound');
  };
  await holds();

  for (const id of ['Station', 'Philcoa']) {
    const saved = await read(id);
    const { draft } = await unpublish('hotspot', id);
    assert.equal(await read(id), undefined, 'off the map');
    const reopened = hotspotToEdit(
      { ...saved, bound: undefined, entryPoints: undefined },
      draft,
      'me',
    );
    assert.deepEqual(reopened.hotspot.entryPoints, saved.entryPoints);
    assert.equal(reopened.hotspot.bound, saved.bound);
    const { payload } = structuredClone(draft);
    const kept = studio.workflow.rpc(
      'refresh_draft_base',
      { p_draft: draft.id, p_revision: draft.revision, p_base_revision: draft.base_revision },
      'me',
    ).body.draft;
    assert.deepEqual(kept.payload, payload);
    assert.equal((await publishStored(kept)).code, 'approved');
    studio.workflow.rpc('take_down', { p_kind: 'hotspot', p_subject_id: id }, 'me');
    studio.workflow.rpc('put_back', { p_kind: 'hotspot', p_subject_id: id }, 'me');
  }
  await holds();
});

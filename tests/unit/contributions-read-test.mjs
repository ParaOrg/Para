// The studio's Contributors map, apart from the browser: an upload's trail
// decoded as the phone packed it (src/features/contribute/uploads/packing/pack-recording.ts),
// and the map drawing exactly the uploads the list holds.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/contributions-read-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { packRecording } from '../../src/features/contribute/uploads/packing/pack-recording.ts';
import {
  CONTRIBUTION_LIMIT,
  fetchContributionDetail,
  fetchContributions,
} from '../../src/features/studio/data/contributions-read.ts';
import { decodeTrail } from '../../src/features/studio/data/point-batches.ts';
import { setSupabase } from '../../src/features/studio/data/supabase.ts';
import { uploadsData } from '../../src/features/studio/contributors/uploads-data.ts';

import { T0, rideFixes, rideRecording } from './fixtures/contribution-ride.mjs';
import { fakeSupabase } from './fixtures/fake-supabase.mjs';

const NOT_KEPT = () => {};

test('the studio decodes the trail the phone packed, point for point', () => {
  const fixes = rideFixes(1300);
  const { payload } = packRecording(rideRecording('x', fixes), fixes, 1, T0);
  const trail = decodeTrail([...payload.batches].reverse());
  assert.equal(trail.length, payload.point_count);
  assert.deepEqual(trail[0], { time: T0, at: [121.05, 14.7], accuracyM: 6 });
  for (let i = 1; i < trail.length; i += 1) assert.ok(trail[i].time > trail[i - 1].time);
  const last = trail.at(-1);
  const fix = fixes.filter((f) => f.time === last.time)[0];
  assert.ok(Math.abs(last.at[1] - fix.at[1]) < 1e-6, 'the last point is where the phone was');
});

const upload = (id, over = {}) => ({
  id,
  phoneCode: 'abcdef',
  startedAt: T0,
  endedAt: T0 + 60_000,
  receivedAt: T0 + 90_000,
  vehicle: null,
  startName: '',
  endName: '',
  description: '',
  distanceM: 0,
  movingSeconds: 0,
  standingSeconds: 0,
  lostSeconds: 0,
  pointCount: 0,
  farePhp: null,
  isUsed: false,
  line: null,
  box: null,
  hiddenAt: null,
  hiddenNote: '',
  consentWithdrawnAt: null,
  ...over,
});

test('the map holds one feature per upload that has a place: its line, or a dot at its box', () => {
  const data = uploadsData([
    upload('a', {
      line: [
        [121, 14.6],
        [121.01, 14.61],
      ],
      box: [121, 14.6, 121.01, 14.61],
    }),
    upload('b', { box: [121, 14.6, 121.02, 14.62] }),
    upload('c'),
  ]);
  assert.deepEqual(
    data.features.map((f) => [f.properties.id, f.geometry.type]),
    [
      ['a', 'LineString'],
      ['b', 'Point'],
    ],
  );
  const [lng, lat] = data.features[1].geometry.coordinates;
  assert.ok(Math.abs(lng - 121.01) < 1e-9 && Math.abs(lat - 14.61) < 1e-9, 'the box centre');
});

/** A ride as the database keeps it, with a line and a box. */
const rideRow = (id, over = {}) => ({
  id,
  contributor_id: 'aaaaaa01-0000-4000-8000-000000000001',
  started_at: new Date(T0).toISOString(),
  ended_at: new Date(T0 + 60_000).toISOString(),
  received_at: new Date(T0 + 90_000).toISOString(),
  vehicle: 'jeep',
  start_name: null,
  end_name: null,
  description: null,
  distance_m: 1100,
  moving_s: 60,
  standing_s: 0,
  lost_s: 0,
  point_count: 2,
  line: {
    type: 'LineString',
    coordinates: [
      [121, 14.6],
      [121.01, 14.61],
    ],
  },
  west: 121,
  south: 14.6,
  east: 121.01,
  north: 14.61,
  hidden_at: null,
  hidden_note: null,
  consent_withdrawn_at: null,
  fare_php: null,
  contribution_use: [],
  ...over,
});
/** A database holding these rides, keeping to the filters that decide what may be drawn from. */
const ridesDatabase = (rows) =>
  fakeSupabase(({ table, filters }) => ({
    data:
      table === 'contribution'
        ? rows.filter((row) =>
            filters.every(([op, col, val]) => {
              if (op === 'not') return row[col] !== null;
              return op === 'eq' || op === 'is' ? row[col] === val : true;
            }),
          )
        : [],
  }));

test('a withdrawn ride is listed with no place on the map; one of a deleted account keeps its line', async () => {
  const withdrawnAt = '2026-12-23T08:00:00+00:00';
  const fake = ridesDatabase([
    rideRow('withdrawn', { consent_withdrawn_at: withdrawnAt }),
    rideRow('account-gone', { contributor_id: null }),
  ]);
  setSupabase(fake.client);
  const { contributions } = await fetchContributions(30, false, NOT_KEPT, T0);
  assert.deepEqual(
    contributions.map((c) => [c.id, c.consentWithdrawnAt]),
    [
      ['account-gone', null],
      ['withdrawn', Date.parse(withdrawnAt)],
    ],
  );
  assert.deepEqual(
    uploadsData(contributions).features.map((f) => f.properties.id),
    ['account-gone'],
  );
  // Where the withdrawn one was is not even asked for.
  const asked = fake.log.filter((q) => q.table === 'contribution');
  assert.equal(asked.length, 2);
  for (const q of asked) {
    const isWithdrawn = q.filters.some(
      ([op, col]) => op === 'not' && col === 'consent_withdrawn_at',
    );
    const columns = q.select.split(', ');
    for (const col of ['line', 'west', 'south', 'east', 'north'])
      assert.equal(columns.includes(col), !isWithdrawn, col);
  }
});

test('a recording is used once anything was drawn from it, and says its fare and its phone, never a name', async () => {
  const fake = ridesDatabase([
    rideRow('used', { contribution_use: [{ id: 'u1' }, { id: 'u2' }], fare_php: 35 }),
    rideRow('waiting'),
  ]);
  setSupabase(fake.client);
  const { contributions } = await fetchContributions(30, false, NOT_KEPT, T0);
  assert.deepEqual(
    contributions.map((c) => [c.id, c.isUsed, c.farePhp, c.phoneCode]),
    [
      ['used', true, 35, 'aaaaaa'],
      ['waiting', false, null, 'aaaaaa'],
    ],
  );
  // The contributor's row, which holds the name, is not read at all.
  assert.deepEqual([...new Set(fake.log.map((q) => q.table))], ['contribution']);
});

test('a hidden ride is listed only when hidden ones are asked for, withdrawn or not', async () => {
  const hidden = { hidden_at: new Date(T0).toISOString() };
  setSupabase(
    ridesDatabase([
      rideRow('hidden', hidden),
      rideRow('hidden-withdrawn', { ...hidden, consent_withdrawn_at: hidden.hidden_at }),
    ]).client,
  );
  const listed = async (showHidden) =>
    (await fetchContributions(30, showHidden, NOT_KEPT, T0)).contributions.map((c) => c.id);
  assert.deepEqual(await listed(false), []);
  assert.deepEqual(await listed(true), ['hidden', 'hidden-withdrawn']);
});

test('the two halves of the list are one, newest first, cut at its limit', async () => {
  const at = (minute) => new Date(T0 + minute * 60_000).toISOString();
  const marked = (id, minute) =>
    rideRow(id, { received_at: at(minute), consent_withdrawn_at: at(600) });
  const plain = (id, minute) => rideRow(id, { received_at: at(minute) });
  const listed = async (available, withdrawn) => {
    setSupabase(
      fakeSupabase(({ table, filters }) => {
        if (table !== 'contribution') return { data: [] };
        return { data: filters.some(([op]) => op === 'not') ? withdrawn : available };
      }).client,
    );
    return await fetchContributions(30, false, NOT_KEPT, T0);
  };
  const mixed = await listed([plain('d', 4), plain('b', 2)], [marked('c', 3), marked('a', 2)]);
  assert.deepEqual(
    mixed.contributions.map((c) => c.id),
    ['d', 'c', 'a', 'b'],
  );
  assert.equal(mixed.isCut, false);
  // Withdrawn between the two requests: in both, and listed once, with no line.
  const both = await listed([plain('a', 2)], [marked('a', 2)]);
  assert.deepEqual(
    both.contributions.map((c) => [c.id, c.line]),
    [['a', null]],
  );
  const many = Array.from({ length: CONTRIBUTION_LIMIT }, (_, i) => plain(`p${i}`, i));
  assert.equal((await listed(many, [])).isCut, false);
  const cut = await listed(many, [marked('newest', 9999)]);
  assert.equal(cut.isCut, true);
  assert.equal(cut.contributions.length, CONTRIBUTION_LIMIT);
  assert.equal(cut.contributions[0].id, 'newest');
});

test('either half of the list unread is an error, never a shorter list', async () => {
  for (const failing of ['is', 'not']) {
    setSupabase(
      fakeSupabase(({ filters }) =>
        filters.some(([op, col]) => op === failing && col === 'consent_withdrawn_at')
          ? { error: { message: 'no signal' } }
          : { data: [] },
      ).client,
    );
    await assert.rejects(
      fetchContributions(30, false, NOT_KEPT, T0),
      /The recordings could not be read: no signal/,
    );
  }
});

test('the points and hintos of a withdrawn or deleted ride are never asked for', async () => {
  const fake = ridesDatabase([
    rideRow('kept', { events: [] }),
    rideRow('withdrawn', { events: [], consent_withdrawn_at: '2026-12-23T08:00:00+00:00' }),
  ]);
  setSupabase(fake.client);
  const told = [];
  const tell = (said) => told.push(said);
  assert.ok(await fetchContributionDetail('kept', tell));
  assert.deepEqual(told.splice(0), [{ available: ['kept'] }]);
  assert.ok(fake.log.some((q) => q.table === 'point_batch'));
  for (const id of ['withdrawn', 'deleted']) {
    fake.log.length = 0;
    assert.equal(await fetchContributionDetail(id, tell), null, id);
    assert.deepEqual(told.splice(0), [{ refused: [id] }]);
    assert.deepEqual(
      fake.log.map((q) => q.table),
      ['contribution'],
      id,
    );
  }
});

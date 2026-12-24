// The studio's list of recordings and what one says of itself: the Waiting, Used and All counts
// under a ride filter, the 6 hour sign, the walks and rides that add up to the whole, and the one
// list of everything along the way.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/contribution-list-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { alongTheWay, isCutAtLimit } from '../../src/features/studio/contributors/along-the-way.ts';
import { duration, pesos } from '../../src/features/studio/contributors/contribution-format.ts';
import {
  rowsOf,
  tabCounts,
  withoutPlacesOf,
} from '../../src/features/studio/contributors/contribution-tabs.ts';
import {
  stretchesOf,
  timeByMode,
} from '../../src/features/studio/contributors/recording-stretches.ts';

import { T0 } from './fixtures/contribution-ride.mjs';

const MIN = 60_000;
const row = (id, vehicle, isUsed, over = {}) => ({
  id,
  vehicle,
  isUsed,
  consentWithdrawnAt: null,
  ...over,
});
const rows = [
  row('a', 'jeep', false),
  row('b', 'jeep', true),
  row('c', 'bus', false),
  row('d', null, false),
  row('e', 'jeep', false, { consentWithdrawnAt: T0, line: null }),
  row('f', 'jeep', true, { consentWithdrawnAt: T0, line: null }),
];

test('Waiting and Used part the recordings, but a withdrawn one never used is under All alone', () => {
  assert.deepEqual(tabCounts(rows, 'any'), { waiting: 3, used: 2, all: 6 });
  assert.deepEqual(
    rowsOf(rows, 'waiting', 'any').map((c) => c.id),
    ['a', 'c', 'd'],
  );
  assert.deepEqual(
    rowsOf(rows, 'used', 'any').map((c) => c.id),
    ['b', 'f'],
  );
});

test('a ride filter changes the counts with the rows, never one without the other', () => {
  for (const ride of ['any', 'jeep', 'bus', 'ferry', 'not-said']) {
    const counts = tabCounts(rows, ride);
    for (const tab of ['waiting', 'used', 'all'])
      assert.equal(counts[tab], rowsOf(rows, tab, ride).length, `${ride} ${tab}`);
  }
  assert.deepEqual(tabCounts(rows, 'jeep'), { waiting: 1, used: 2, all: 4 });
  assert.deepEqual(tabCounts(rows, 'not-said'), { waiting: 1, used: 0, all: 1 });
});

test('only a recording of exactly 6 hours may have been cut', () => {
  const lasting = (ms) => isCutAtLimit({ startedAt: T0, endedAt: T0 + ms });
  assert.equal(lasting(6 * 60 * MIN), true);
  assert.equal(lasting(6 * 60 * MIN - 1), false);
  assert.equal(lasting(58 * MIN), false);
});

test('a time reads in minutes under an hour and in hours from one; a fare keeps its centavos', () => {
  assert.deepEqual(
    [58, 60, 65, 360].map((m) => duration(m * MIN)),
    ['58 min', '1h 00m', '1h 05m', '6h 00m'],
  );
  // 59 and a half rounds up to the hour, not to "60 min".
  assert.equal(duration(59.5 * MIN), '1h 00m');
  assert.deepEqual([35, 13.5, 0].map(pesos), ['₱35', '₱13.50', '₱0']);
});

const at = (minute, accuracyM = 6) => ({
  time: T0 + minute * MIN,
  at: [121 + minute / 1000, 14.6],
  accuracyM,
});
const recording = { startedAt: T0 - 10_000, endedAt: T0 + 40 * MIN + 5_000 };
const detail = {
  trail: Array.from({ length: 41 }, (_, minute) => at(minute)),
  marks: [
    { at: T0 + 30 * MIN, note: null },
    { at: T0 + 12 * MIN, note: 'Hintuan' },
  ],
  hintos: [{ seq: 0, startedAt: T0 + 20 * MIN, seconds: 120, at: [121.02, 14.6] }],
  parts: [
    { mode: 'walk', from: recording.startedAt, to: T0 + 10 * MIN },
    { mode: 'ride', from: T0 + 10 * MIN, to: T0 + 25 * MIN },
    { mode: 'walk', from: T0 + 25 * MIN, to: T0 + 26 * MIN },
    { mode: 'ride', from: T0 + 26 * MIN, to: recording.endedAt },
  ],
};

test('the walks and rides add up to the recording, and the rides are numbered', () => {
  const stretches = stretchesOf(recording, detail);
  assert.deepEqual(
    stretches.map((s) => [s.mode, s.ride, s.piece]),
    [
      ['walk', 0, 0],
      ['ride', 1, 1],
      ['walk', 0, 2],
      ['ride', 2, 3],
    ],
  );
  const whole = recording.endedAt - recording.startedAt;
  const { walk, ride } = timeByMode(detail, stretches);
  assert.equal(walk + ride, whole);
  assert.equal(
    stretches.reduce((sum, s) => sum + s.milliseconds, 0),
    whole,
  );
  assert.ok(stretches.filter((s) => s.mode === 'walk').every((s) => s.line === null));
});

test('a ride with no two clear fixes is listed with no line to use', () => {
  const vague = {
    ...detail,
    trail: detail.trail.map((p, i) => (i > 25 ? { ...p, accuracyM: 90 } : p)),
  };
  assert.deepEqual(
    stretchesOf(recording, vague)
      .filter((s) => s.mode === 'ride')
      .map((s) => [s.ride, s.line !== null]),
    [
      [1, true],
      [2, false],
    ],
  );
});

test('with no trail, the time walked and ridden is what the phone said', () => {
  const empty = { ...detail, trail: [] };
  assert.deepEqual(stretchesOf(recording, empty), []);
  const { walk, ride } = timeByMode(empty, []);
  assert.equal(walk + ride, recording.endedAt - recording.startedAt);
});

test('one list by time: the start, each stop flagged and hinto, and the end', () => {
  const way = alongTheWay(recording, detail);
  assert.deepEqual(
    way.map((p) => [p.kind, p.mode, p.note, p.seconds]),
    [
      ['start', 'walk', null, 0],
      ['flag', 'ride', 'Hintuan', 0],
      ['hinto', 'ride', null, 120],
      ['flag', 'ride', null, 0],
      ['end', 'ride', null, 0],
    ],
  );
  assert.deepEqual(way[1].at, [121.012, 14.6]);
  assert.equal(new Set(way.map((p) => p.key)).size, way.length);
  // A mark or a hinto before the first fix still stands between the two ends.
  const early = { ...detail, marks: [{ at: recording.startedAt - 1, note: null }], hintos: [] };
  assert.deepEqual(
    alongTheWay(recording, early).map((p) => p.kind),
    ['start', 'flag', 'end'],
  );
});

test('a recording refused since the list was read keeps its row, with nothing for the map', () => {
  const placed = ['a', 'b'].map((id) => row(id, 'jeep', false, { line: [[121, 14.6]], box: [1] }));
  assert.equal(withoutPlacesOf(placed, []), placed, 'the same rows, so nothing is drawn again');
  assert.deepEqual(
    withoutPlacesOf(placed, ['b', 'gone']).map(({ id, line, box }) => [id, !!line, !!box]),
    [
      ['a', true, true],
      ['b', false, false],
    ],
  );
});

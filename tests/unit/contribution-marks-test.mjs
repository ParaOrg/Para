// The studio's contribution marks: the `mark` events read out of an upload's
// events array, where each lands on the ride by its time, and the pins the
// map is handed.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/contribution-marks-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { marksOf } from '../../src/features/studio/data/contribution-events.ts';
import { placeMark } from '../../src/features/studio/contributors/mark-placement.ts';
import { flagPins } from '../../src/features/studio/contributors/opened-data.ts';

import { T0 } from './fixtures/contribution-ride.mjs';

const iso = (ms) => new Date(ms).toISOString();
const fix = (s, lng, lat) => ({ time: T0 + s * 1000, at: [lng, lat] });
const trail = [
  fix(0, 121.0, 14.0),
  fix(10, 121.1, 14.2),
  fix(20, 121.2, 14.2),
  fix(120, 121.3, 14.4),
];

test('marks are read oldest first, and other kinds and bad rows are ignored', () => {
  const events = [
    { kind: 'mark', at: iso(T0 + 20_000) },
    { kind: 'switch', at: iso(T0 + 5_000), to: 'return' },
    { kind: 'mark', at: iso(T0 + 8_000) },
    { kind: 'mark', at: 'not a time' },
    { kind: 'mark' },
    { kind: 'something-new', at: iso(T0), extra: 1 },
    'junk',
    null,
  ];
  assert.deepEqual(marksOf(events), [
    { at: T0 + 8_000, note: null },
    { at: T0 + 20_000, note: null },
  ]);
  assert.deepEqual(marksOf([]), []);
  assert.deepEqual(marksOf(null), []);
  assert.deepEqual(marksOf({ kind: 'mark' }), []);
});

test("a mark's note is read with it; a blank note, or one that is not text, reads as none", () => {
  const events = [
    { kind: 'mark', at: iso(T0 + 8_000), note: '  Tapat ng 7-Eleven ' },
    { kind: 'mark', at: iso(T0 + 9_000), note: '   ' },
    { kind: 'mark', at: iso(T0 + 10_000), note: 42 },
  ];
  assert.deepEqual(marksOf(events), [
    { at: T0 + 8_000, note: 'Tapat ng 7-Eleven' },
    { at: T0 + 9_000, note: null },
    { at: T0 + 10_000, note: null },
  ]);
});

test("a mark at a fix's exact time sits on that fix", () => {
  assert.deepEqual(placeMark(trail, T0 + 10_000), [121.1, 14.2]);
});

test('a mark between two close fixes is interpolated by time', () => {
  const at = placeMark(trail, T0 + 5_000);
  assert.ok(Math.abs(at[0] - 121.05) < 1e-9 && Math.abs(at[1] - 14.1) < 1e-9);
});

test('a mark before the first or after the last fix is clamped to it', () => {
  assert.deepEqual(placeMark(trail, T0 - 60_000), [121.0, 14.0]);
  assert.deepEqual(placeMark(trail, T0 + 999_000), [121.3, 14.4]);
});

test('a mark inside a gap goes to the nearer fix, not along a straight line', () => {
  assert.deepEqual(placeMark(trail, T0 + 40_000), [121.2, 14.2]);
  assert.deepEqual(placeMark(trail, T0 + 100_000), [121.3, 14.4]);
});

test('a ride with no fixes places nothing', () => {
  assert.equal(placeMark([], T0), null);
});

test('a recording gets one pin per stop flagged, and none when it has none', () => {
  const marks = [
    { at: T0 + 5_000, note: null },
    { at: T0 + 20_000, note: 'Corner' },
  ];
  const pins = flagPins({ trail, marks });
  assert.deepEqual(
    pins.map(({ kind }) => kind),
    ['flag', 'flag'],
  );
  assert.deepEqual(pins[1].at, [121.2, 14.2]);
  assert.deepEqual(flagPins({ trail, marks: [] }), []);
});

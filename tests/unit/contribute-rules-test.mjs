// The page's one door to the rules for the mode a recording is on
// (src/features/contribute/recorder/recording-rules.ts): what it adds to ride-recording.ts's own
// rules (tested in ride-recording-test.mjs) — the words the contributor
// reads, and the trail the map is handed — and the way the recording card and the
// countdown say their figures.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/contribute-rules-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  MODE_LABEL,
  OTHER_MODE,
  trailOf,
} from '../../src/features/contribute/recorder/recording-rules.ts';
import {
  distanceFigure,
  kilometresText,
  timeFigure,
} from '../../src/features/contribute/common/format.ts';

const T0 = Date.UTC(2026, 9, 17, 6, 0, 0);
const M_PER_DEG_LNG = 107_600;
/** A fix `s` seconds in, `east` metres east of Tala. */
const fix = (s, east) => ({
  time: T0 + s * 1000,
  at: [121.0 + east / M_PER_DEG_LNG, 14.6],
  accuracyM: 5,
});

test('the mode button switches to the other mode, and the modes read as Lakad and Sakay', () => {
  assert.equal(OTHER_MODE.walk, 'ride');
  assert.equal(OTHER_MODE.ride, 'walk');
  assert.equal(MODE_LABEL.walk, 'Lakad');
  assert.equal(MODE_LABEL.ride, 'Sakay');
});

test('the trail is a walked line, a ridden line joined to it at the switch', () => {
  const kept = [fix(1, 0), fix(10, 100), fix(20, 200), fix(30, 300), fix(40, 400)];
  const trail = trailOf(kept, [
    { time: T0, to: 'walk' },
    { time: T0 + 20_000, to: 'ride' },
  ]);
  assert.deepEqual(
    trail.lines.map((line) => line.mode),
    ['walk', 'ride'],
  );
  assert.deepEqual(trail.lines[0].path.at(-1), trail.lines[1].path[0]);
  assert.deepEqual(trail.lines[1].path[0], kept[2].at);
});

test('the trail says where the ride began and ended, and flags each stop by its time', () => {
  const kept = [fix(1, 0), fix(10, 100), fix(20, 200)];
  const trail = trailOf(kept, [{ time: T0, to: 'walk' }], [{ time: T0 + 10_000 }]);
  assert.deepEqual(trail.startAt, kept[0].at);
  assert.deepEqual(trail.endAt, kept[2].at);
  assert.deepEqual(trail.marks, [{ at: kept[1].at, time: T0 + 10_000 }]);
});

test('a ride with no fix yet has no trail at all', () => {
  assert.deepEqual(trailOf([], [], [{ time: T0 }]), {
    lines: [],
    marks: [],
    startAt: null,
    endAt: null,
  });
});

test('the recording card says seconds under a minute, then minutes, as the frames read "42 sec"', () => {
  assert.deepEqual(timeFigure(0), { value: '0', unit: 'sec' });
  assert.deepEqual(timeFigure(42.9), { value: '42', unit: 'sec' });
  assert.deepEqual(timeFigure(59.9), { value: '59', unit: 'sec' });
  assert.deepEqual(timeFigure(60), { value: '1', unit: 'min' });
  assert.deepEqual(timeFigure(42 * 60 + 59), { value: '42', unit: 'min' });
  assert.deepEqual(timeFigure(-3), { value: '0', unit: 'sec' });
});

test('the recording card says metres under a kilometre, then kilometres to one decimal', () => {
  assert.deepEqual(distanceFigure(0), { value: '0', unit: 'm' });
  assert.deepEqual(distanceFigure(421.4), { value: '421', unit: 'm' });
  assert.deepEqual(distanceFigure(999.4), { value: '999', unit: 'm' });
  // 999.5 rounds to a whole kilometre, which reads as kilometres, not "1000 m".
  assert.deepEqual(distanceFigure(999.5), { value: '1.0', unit: 'km' });
  assert.deepEqual(distanceFigure(4249), { value: '4.2', unit: 'km' });
});

test('the card says its kilometres the way the design reads them', () => {
  assert.equal(kilometresText(4200), '4.2');
  assert.equal(kilometresText(4249), '4.2');
});

test('a half tenth of a kilometre rounds up, as the ride notification rounds it', () => {
  // Each ends in 50 m: a half tenth, rounded up. toFixed rounds the binary fraction, which reads
  // some of them down (1150 m as 1.1).
  for (const [metres, text] of [
    [1050, '1.1'],
    [1150, '1.2'],
    [1450, '1.5'],
    [1950, '2.0'],
    [2050, '2.1'],
    [199_950, '200.0'],
  ]) {
    assert.equal(kilometresText(metres), text, `${metres} m`);
    assert.deepEqual(distanceFigure(metres), { value: text, unit: 'km' }, `${metres} m`);
  }
  // And just under a half rounds down.
  assert.equal(kilometresText(1149), '1.1');
});

test('the metres-to-kilometres boundary', () => {
  assert.deepEqual(distanceFigure(999), { value: '999', unit: 'm' });
  assert.deepEqual(distanceFigure(999.5), { value: '1.0', unit: 'km' });
  assert.deepEqual(distanceFigure(1000), { value: '1.0', unit: 'km' });
});

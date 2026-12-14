// How far a commuter is from their stop, and when the reminder speaks
// (src/features/routes/model/get-off-countdown.ts).
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/get-off-countdown-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  GET_OFF_HERE_M,
  GET_OFF_NEXT_M,
  getOffCountdown,
} from '../../src/features/routes/model/get-off-countdown.ts';
import { nextReminder } from '../../src/features/routes/model/get-off-reminder.ts';
import { haversine } from '../../src/shared/utils/geo.ts';

const M_PER_DEG_LAT = haversine([121, 14], [121, 15]);
const M_PER_DEG_LNG = haversine([121, 14], [122, 14]);
const pt = (eastM, northM) => [121 + eastM / M_PER_DEG_LNG, 14 + northM / M_PER_DEG_LAT];
const north = (northM) => pt(0, northM);

/** A road north for 3 km, the stop at 2000 m, hintuans at 500, 1000 and 1500 m. */
const road = (hintuans = [500, 1000, 1500]) => ({
  line: [north(0), north(3000)],
  getOffAt: north(2000),
  hintuans: [...hintuans, 2000].map(north),
  isLoop: false,
});

/** Follows the fixes one after another, as a ride does. */
function ride(trip, fixes) {
  let progress = null;
  return fixes.map((fix) => {
    const step = getOffCountdown(trip, fix, progress);
    progress = step.progress;
    return step.status;
  });
}

test('it counts down by hintuans, the stop itself not counted', () => {
  const [far, two, one] = ride(road(), [north(100), north(600), north(1100)]);
  assert.deepEqual(far, { kind: 'hintuans', left: 3 });
  assert.deepEqual(two, { kind: 'hintuans', left: 2 });
  assert.deepEqual(one, { kind: 'hintuans', left: 1 });
});

test('with no hintuan between it counts the metres to the stop', () => {
  const [status] = ride(road(), [north(1600)]);
  assert.equal(status.kind, 'distance');
  assert.ok(Math.abs(status.metres - 400) < 2);
  const [alone] = ride(road([]), [north(100)]);
  assert.equal(alone.kind, 'distance');
});

test('a fix beside the road counts as on it', () => {
  const [beside] = ride(road(), [pt(30, 1100)]);
  assert.deepEqual(beside, { kind: 'hintuans', left: 1 });
});

test('a wobbling fix never counts back up', () => {
  const statuses = ride(road(), [north(1100), north(900), north(1040), north(1100)]);
  assert.deepEqual(
    statuses.map((status) => status.left),
    [1, 1, 1, 1],
  );
});

test('at the stop it is here, and past it, past', () => {
  const [near, at, past] = ride({ ...road(), line: [north(0), north(3000)] }, [
    north(1960),
    north(2000),
    north(2500),
  ]);
  assert.deepEqual(near, { kind: 'here' });
  assert.deepEqual(at, { kind: 'here' });
  assert.deepEqual(past, { kind: 'past' });
  assert.ok(GET_OFF_HERE_M > 0);
});

/** A square loop of 1 km a side, round its tip at the south west corner, going north first. */
const loop = (hintuans) => ({
  line: [pt(0, 0), pt(0, 1000), pt(1000, 1000), pt(1000, 0), pt(0, 0)],
  getOffAt: pt(0, 500),
  hintuans,
  isLoop: true,
});

test('on a loop it counts round the tip', () => {
  const [round, tipFirst] = ride(loop([pt(0, 0)]), [pt(1000, 500)]).concat(
    ride(loop([]), [pt(1000, 500)]),
  );
  assert.deepEqual(round, { kind: 'hintuans', left: 1 });
  assert.equal(tipFirst.kind, 'distance');
  assert.ok(Math.abs(tipFirst.metres - 2000) < 5);
});

test('on a loop a fix a little back is a wobble, and one just past the stop is still here', () => {
  // Down the east side, so the commuter is heading south: the second fix is 60 m back north.
  const [first, wobble] = ride(loop([]), [pt(1000, 200), pt(1000, 260)]);
  assert.equal(first.kind, 'distance');
  assert.deepEqual(wobble, first);
  const [just] = ride(loop([]), [pt(0, 530)]);
  assert.deepEqual(just, { kind: 'here' });
});

test('on a loop a long gap is the way round, not a wobble', () => {
  // Fix at 200 m up the west side, then, after the screen was off, down the east side to the stop.
  const trip = { ...loop([]), getOffAt: pt(1000, 300) };
  const statuses = ride(trip, [pt(0, 200), pt(1000, 600), pt(1000, 400), pt(1000, 300)]);
  assert.equal(statuses[1].kind, 'distance');
  assert.ok(Math.abs(statuses[1].metres - 300) < 5, `${statuses[1].metres} m`);
  assert.deepEqual(statuses.at(-1), { kind: 'here' });
});

test('on a loop a stop ridden past is past, not counted round the loop again', () => {
  const kinds = ride(loop([]), [pt(0, 300), pt(0, 400), pt(0, 480), pt(0, 600), pt(0, 900)]).map(
    (status) => status.kind,
  );
  // The step past the stop waits for the next fix to show it too, and the count holds meanwhile.
  assert.deepEqual(kinds, ['distance', 'distance', 'here', 'here', 'past']);
  // Fixes far apart may never land at the stop, as after the screen was off.
  const sparse = ride(loop([]), [pt(0, 100), pt(0, 300), pt(0, 700), pt(0, 720)]);
  assert.deepEqual(sparse.at(-1), { kind: 'past' });
  const gap = ride(loop([]), [pt(0, 0), pt(0, 50), pt(0, 600), pt(0, 700)]);
  assert.deepEqual(gap.at(-1), { kind: 'past' });
});

test('on a loop, boarding up to 50 m past the stop counts round the loop', () => {
  const statuses = ride(loop([]), [pt(0, 530), pt(0, 560), pt(0, 600), pt(0, 700)]);
  assert.deepEqual(statuses[0], { kind: 'here' });
  assert.deepEqual(
    statuses.slice(1).map((status) => status.kind),
    ['distance', 'distance', 'distance'],
  );
  assert.ok(Math.abs(statuses[1].metres - 3940) < 5, `${statuses[1].metres} m`);
  // The first fix may land a little short of the stop.
  const short = ride(loop([]), [pt(0, 490), pt(0, 540), pt(0, 600)]);
  assert.equal(short.at(-1).kind, 'distance');
});

/** North 2 km and back south on a street `apartM` east, as one loop. */
const sharedLoop = (getOffAt, apartM = 15) => ({
  line: [north(0), north(2000), pt(apartM, 2000), pt(apartM, 0), north(0)],
  getOffAt,
  hintuans: [],
  isLoop: true,
});
const kindsOf = (statuses) => statuses.map((status) => status.kind).join(' ');

test('on a loop on one road both ways, boarding on the way back past the stop counts round', () => {
  // The stop 1000 m up the way back, boarded at 800.
  const statuses = ride(
    sharedLoop(pt(15, 1000)),
    Array.from({ length: 20 }, (_, i) => pt(15, 800 - i * 20)),
  );
  assert.ok(
    statuses.every((status) => status.kind === 'distance'),
    kindsOf(statuses),
  );
  assert.ok(Math.abs(statuses.at(-1).metres - 3450) < 10, `${statuses.at(-1).metres} m`);
});

test('on a shared-road loop, a wobble while boarding on the way back never makes it past', () => {
  // The stop on the way back near the top; the first fixes wobble a few metres before heading south.
  const top = ride(
    sharedLoop(pt(15, 1900)),
    [1880, 1890, 1870, 1850, 1800, 1600].map((n) => pt(15, n)),
  );
  assert.ok(
    !top.some((status) => status.kind === 'past'),
    top.map((status) => status.kind).join(' '),
  );
  // The stop on the way out, 50 m beside where the commuter boards the way back.
  const beside = ride(
    sharedLoop(north(1000)),
    [950, 960, 930, 900, 700].map((n) => pt(15, n)),
  );
  assert.ok(
    !beside.some((status) => status.kind === 'past'),
    beside.map((status) => status.kind).join(' '),
  );
});

/** North 2 km, then back south on a street 40 m east: the stop is on the way back, 400 m up. */
const outAndBack = () => ({
  line: [north(0), north(2000), pt(40, 2000), pt(40, 0)],
  getOffAt: pt(40, 400),
  hintuans: [],
  isLoop: false,
});

test('on a road run both ways, a fix nearer the way back still counts on the way out', () => {
  const fixes = [north(100), pt(25, 350), north(600), north(850), north(1100), north(1350)]
    .concat([north(1600), north(1850), pt(40, 1900), pt(40, 1700), pt(40, 1450), pt(40, 1200)])
    .concat([pt(40, 950), pt(40, 700), pt(40, 420)]);
  const statuses = ride(outAndBack(), fixes);
  assert.ok(
    statuses.slice(0, -1).every((status) => status.kind === 'distance'),
    statuses.map((status) => status.kind).join(' '),
  );
  assert.ok(statuses[1].metres > 3000, `${statuses[1].metres} m left at the second fix`);
  assert.deepEqual(statuses.at(-1), { kind: 'here' });
});

/** The out-and-back road with its two ways `apartM` apart, the stop on the way back 400 m up. */
const bothWays = (apartM) => ({
  line: [north(0), north(2000), pt(apartM, 2000), pt(apartM, 0)],
  getOffAt: pt(apartM, 400),
  hintuans: [],
  isLoop: false,
});
const metresLeft = (statuses) => statuses.map((status) => Math.round(status.metres));

test('a step back on a road run both ways holds the count, small or a GPS jump', () => {
  // The way back is 10 m away: a step back must not move the commuter onto it.
  const wobble = ride(bothWays(10), [north(380), north(395), north(391), north(600)]);
  assert.deepEqual(metresLeft(wobble), [3230, 3215, 3215, 3010]);
  const jump = ride(bothWays(10), [north(800), north(830), north(800), north(1000)]);
  assert.deepEqual(metresLeft(jump), [2810, 2780, 2780, 2610]);
});

test('the first fix is the earliest place it could be on, not the way back beside it', () => {
  const [first] = ride(bothWays(40), [pt(25, 350)]);
  assert.equal(first.kind, 'distance');
  assert.ok(first.metres > 3000, `${first.metres} m`);
});

test('boarding on the way back, the count finds the way back within 20 m', () => {
  // Ways 20 m apart, the stop 1000 m down the way back; fixes every 10 m heading south from 1500.
  const trip = { ...bothWays(20), getOffAt: pt(20, 1000) };
  const statuses = ride(
    trip,
    Array.from({ length: 6 }, (_, i) => pt(20, 1500 - i * 10)),
  );
  assert.ok(statuses[2].metres < 520, `${Math.round(statuses[2].metres)} m at the third fix`);
  assert.ok(Math.abs(statuses[5].metres - 450) < 5, `${Math.round(statuses[5].metres)} m`);
});

test('a short loop counts on, and a line drawn with many points counts down', () => {
  const side = 70;
  const small = {
    line: [pt(0, 0), pt(0, side), pt(side, side), pt(side, 0), pt(0, 0)],
    getOffAt: pt(side, side / 2),
    hintuans: [],
    isLoop: true,
  };
  const left = metresLeft(ride(small, [pt(0, 5), pt(0, 15), pt(0, 25), pt(0, 40)]));
  assert.ok(
    left.every((metres, i) => i === 0 || metres < left[i - 1]),
    left.join(' '),
  );
  const dense = {
    line: Array.from({ length: 201 }, (_, i) => north(i * 10)),
    getOffAt: north(1500),
    hintuans: [north(500), north(1000), north(1500)],
    isLoop: false,
  };
  const statuses = ride(
    dense,
    Array.from({ length: 300 }, (_, i) => pt(1, i * 5)),
  );
  assert.deepEqual(statuses[0], { kind: 'hintuans', left: 2 });
  assert.deepEqual(statuses[120], { kind: 'hintuans', left: 1 });
  assert.deepEqual(statuses[299], { kind: 'here' });
});

test('with no line it says the straight distance, and here only at the stop', () => {
  const trip = { ...road(), line: [] };
  const [far, near] = [ride(trip, [north(500)])[0], ride(trip, [north(1980)])[0]];
  assert.equal(far.kind, 'distance');
  assert.ok(Math.abs(far.metres - 1500) < 2);
  assert.deepEqual(near, { kind: 'here' });
});

test('the reminder says two to go, then next, then here, each once and never backwards', () => {
  const say = (status, last) => nextReminder(status, last);
  assert.equal(say({ kind: 'hintuans', left: 3 }, null), null);
  assert.equal(say({ kind: 'hintuans', left: 2 }, null), 'two');
  assert.equal(say({ kind: 'hintuans', left: 2 }, 'two'), null);
  assert.equal(say({ kind: 'hintuans', left: 1 }, 'two'), 'next');
  assert.equal(say({ kind: 'hintuans', left: 1 }, 'next'), null);
  assert.equal(say({ kind: 'hintuans', left: 2 }, 'next'), null);
  assert.equal(say({ kind: 'here' }, 'next'), 'here');
  assert.equal(say({ kind: 'here' }, 'here'), null);
  assert.equal(say({ kind: 'past' }, 'next'), null);
});

test('with no hintuans the reminder says next from the distance, and a jump skips two', () => {
  assert.equal(nextReminder({ kind: 'distance', metres: GET_OFF_NEXT_M + 1 }, null), null);
  assert.equal(nextReminder({ kind: 'distance', metres: GET_OFF_NEXT_M }, null), 'next');
  assert.equal(nextReminder({ kind: 'hintuans', left: 1 }, null), 'next');
});

test("on a shared-road loop, riding round the road's end past the stop is past, even after a gap", () => {
  const close = ride(sharedLoop(pt(15, 1950)), [
    north(1880),
    north(1900),
    pt(15, 1800),
    pt(15, 1780),
  ]);
  assert.deepEqual(close.at(-1), { kind: 'past' });
  const gap = ride(sharedLoop(pt(15, 1950)), [
    north(1850),
    north(1900),
    pt(15, 1850),
    pt(15, 1830),
  ]);
  assert.deepEqual(gap.at(-1), { kind: 'past' });
});

test("on a shared-road loop, boarding near the road's end on the way back and moving on is never past", () => {
  const cases = [
    [pt(15, 1975), [pt(15, 1960), pt(15, 1915)]],
    [pt(15, 1930), [pt(15, 1900), pt(15, 1700)]],
    [north(1920), [pt(15, 1900), pt(15, 1670)]],
  ];
  for (const [getOffAt, fixes] of cases) {
    const kinds = ride(sharedLoop(getOffAt), fixes).map((status) => status.kind);
    assert.ok(!kinds.includes('past'), kinds.join(' '));
  }
});

test('on a shared-road loop, one fix on the other way is not past before the stop', () => {
  // On the way out, the stop 200 m ahead; one fix lands on the way back, a move of over 20 m.
  const out = ride(
    sharedLoop(north(1300)),
    [north(1050), north(1080), north(1100), pt(21, 1095), north(1130), north(1160)].concat([
      north(1300),
      north(1400),
      north(1420),
    ]),
  );
  assert.ok(!kindsOf(out.slice(0, 6)).includes('past'), kindsOf(out));
  assert.deepEqual(out.slice(6), [{ kind: 'here' }, { kind: 'here' }, { kind: 'past' }]);
  // Boarding on the way back just past the stop, with a 25 m wobble back north first.
  const back = ride(
    sharedLoop(pt(15, 1360)),
    [1300, 1325, 1300, 1280, 1200].map((n) => pt(15, n)),
  );
  assert.ok(!kindsOf(back).includes('past'), kindsOf(back));
  assert.ok(Math.abs(back.at(-1).metres - 3870) < 10, `${back.at(-1).metres} m`);
});

test('on a shared-road loop, a fix on the other way near the road end is not past', () => {
  // On the way out to the end and back down to a stop 100 m down the way back; the fourth fix
  // lands 50 m on, on the way back, as if round the end and past the stop already.
  const statuses = ride(
    sharedLoop(pt(15, 1900)),
    [north(1900), north(1920), north(1940), pt(18, 1890), north(1960), north(1980)].concat([
      pt(5, 2000),
      pt(15, 1980),
      pt(15, 1940),
      pt(15, 1890),
      pt(15, 1800),
    ]),
  );
  assert.ok(!kindsOf(statuses.slice(0, -1)).includes('past'), kindsOf(statuses));
  assert.deepEqual(statuses.at(-1), { kind: 'past' });
});

test('on a shared-road loop, a stop passed while a fix was on the other way is past', () => {
  // The fourth fix lands on the way back; the next shows the commuter past the stop on the way out.
  const statuses = ride(sharedLoop(north(1300)), [
    north(1240),
    north(1260),
    north(1285),
    pt(23, 1270),
    north(1305),
    north(1330),
    north(1400),
  ]);
  assert.equal(kindsOf(statuses), 'distance here here distance here here past');
});

test('on a loop the line runs one way, a stop ridden past before the way is told is past', () => {
  // Waiting at the loop's start, then the screen off till past the stop.
  const waited = ride(loop([]), [pt(0, 0), pt(3, 2), pt(0, 4), pt(0, 700), pt(0, 720)]);
  assert.deepEqual(waited.at(-1), { kind: 'past' });
  // A first move of over 300 m, past the stop.
  const far = ride(loop([]), [pt(0, 100), pt(0, 650), pt(0, 670)]);
  assert.deepEqual(far.at(-1), { kind: 'past' });
  // Boarding 150 m before the stop, the next fix 50 m past it.
  const near = ride(loop([]), [pt(0, 350), pt(0, 550), pt(0, 650)]);
  assert.deepEqual(near.at(-1), { kind: 'past' });
});

test('on a loop of two streets far apart, one fix nearer the other street is not past', () => {
  // Streets 40 m apart: near the far end, one fix 35 m east has a place on the way back only.
  const end = ride(
    sharedLoop(north(1960), 40),
    [north(1820), north(1850), north(1880), pt(35, 1870)].concat(
      [1900, 1930, 1960, 2000].map(north),
    ),
  );
  assert.ok(!kindsOf(end).includes('past'), kindsOf(end));
  // Near the loop's start, heading down the way back to a stop just past it on the way out.
  const start = ride(
    sharedLoop(north(50), 40),
    [190, 160, 130]
      .map((n) => pt(40, n))
      .concat(
        [pt(5, 145)],
        [100, 70, 40, 10].map((n) => pt(40, n)),
        [pt(20, 0), north(30), north(60), north(120)],
      ),
  );
  assert.ok(!kindsOf(start.slice(0, -1)).includes('past'), kindsOf(start));
  assert.deepEqual(start.at(-1), { kind: 'past' });
});

test('on a shared-road loop, a fix ahead then one on the other way is not past', () => {
  // The fourth fix lands 60 m ahead of the commuter, the fifth 12 m east and back with them.
  const statuses = ride(
    sharedLoop(north(1900)),
    [1750, 1780, 1810, 1870].map(north).concat([pt(12, 1815)], [1840, 1870, 1900, 1950].map(north)),
  );
  assert.ok(!kindsOf(statuses).includes('past'), kindsOf(statuses));
});

test("on a shared-road loop, two fixes beside the way back near the road's end are not past", () => {
  // Both land nearer the way back before the stop, but each also has a place short of the stop.
  const statuses = ride(
    sharedLoop(north(1960)),
    [north(1870), north(1900), pt(14, 1885), pt(14, 1905)].concat(
      [1930, 1960, 1990, 2010].map(north),
      [pt(15, 1990)],
    ),
  );
  assert.ok(!kindsOf(statuses.slice(0, -1)).includes('past'), kindsOf(statuses));
  assert.deepEqual(statuses.at(-1), { kind: 'past' });
});

test('while a step past the stop waits for a second fix, a fix at the stop says here', () => {
  // Fixes 100 m and 60 m apart: the first past the stop is within 50 m of it.
  const far = ride(
    loop([]),
    [300, 400, 530, 630, 730].map((n) => pt(0, n)),
  );
  assert.equal(kindsOf(far), 'distance distance here past past');
  const near = ride(
    loop([]),
    [380, 440, 520, 580, 640].map((n) => pt(0, n)),
  );
  assert.equal(kindsOf(near), 'distance distance here past past');
  // One fix beyond the shared road's end lands within 50 m past the stop, as on staging.
  const end = ride(
    sharedLoop(north(1980)),
    [1840, 1870, 1900].map(north).concat([pt(25, 2010)], [1920, 1940, 1960, 1980, 2000].map(north)),
  );
  assert.equal(kindsOf(end), 'distance distance distance here here here here here here');
});

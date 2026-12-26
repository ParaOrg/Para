// The drawing screen's words for a drawn line, from what is in memory: each point's street and how
// far along it stands (point-places.ts), and how much of the line follows the streets against how
// much is drawn by hand (line-runs.ts). And the list those make, A to B, in the order the line's
// jeeps pass its points (point-rows.ts).
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/point-places-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

const { distanceAlong, pointPlaces } =
  await import('../../src/features/studio/drawing/point-places.ts');
const { lineRuns } = await import('../../src/features/studio/drawing/line-runs.ts');
const { pointFacts } = await import('../../src/features/studio/drawing/point-rows.ts');
const { joinSegments, lineLength } = await import('../../src/shared/utils/geo.ts');

/** A point `m` metres east of the start, near Manila's latitude. */
const at = (m) => [121 + m / 107_550, 14.6];
const routed = (from, to, ...streets) => ({
  snap: 'snapped',
  coordinates: [at(from), at(to)],
  streets: streets.map(([name, metres]) => ({ name, metres })),
});
const byHand = (from, to) => ({ snap: 'freehand', coordinates: [at(from), at(to)] });
const streets = (segments) =>
  pointPlaces(
    Array.from({ length: segments.length + 1 }, (_, i) => at(i)),
    segments,
  ).map((p) => p.street);

test('a point is named for the street it stands on, and for both where the line turns', () => {
  assert.deepEqual(
    streets([
      routed(0, 900, ['Banawe Road', 900]),
      routed(900, 1600, ['Banawe Road', 700]),
      routed(1600, 2300, ['Marilag Street', 700]),
    ]),
    ['Banawe Road', 'Banawe Road', 'Banawe Road, corner Marilag', 'Marilag Street'],
  );
});

test('a run too short to be a street is not what a point is named for, unless it is all there is', () => {
  const nudged = routed(0, 900, ['Banawe Road', 890], ['An alley', 10]);
  assert.deepEqual(streets([nudged]), ['Banawe Road', 'Banawe Road']);
  assert.deepEqual(streets([routed(0, 10, ['An alley', 10])]), ['An alley', 'An alley']);
});

test('no street: drawn by hand, unnamed, or not answered yet', () => {
  assert.deepEqual(streets([byHand(0, 100), routed(100, 200, ['', 100])]), [
    'Drawn by hand',
    'Unnamed street',
    'Unnamed street',
  ]);
  const standIn = { snap: 'snapped', coordinates: [at(0), at(100)] };
  assert.deepEqual(streets([standIn]), [null, null]);
  assert.deepEqual(streets([]), [null], 'a first point alone');
  // Beside a named street, the street is said and the hand-drawn side is not.
  assert.deepEqual(streets([routed(0, 100, ['EDSA', 100]), byHand(100, 200)])[1], 'EDSA');
});

test('distances along add up to the whole line, the gaps the router leaves counted', () => {
  const segments = [routed(0, 500, ['EDSA', 500]), routed(520, 1000, ['EDSA', 480])];
  const places = pointPlaces([at(0), at(510), at(1000)], segments);
  assert.equal(places[0].metres, 0);
  assert.ok(Math.abs(places[1].metres - 500) < 1);
  assert.ok(Math.abs(places[2].metres - lineLength(joinSegments(segments))) < 1e-6);
});

test('a distance reads in tenths of a kilometre, and in metres where that would read as none', () => {
  assert.deepEqual([0, 0.2, 40, 99, 100, 940, 3210].map(distanceAlong), [
    '0 km',
    '0 km',
    '40 m',
    '99 m',
    '0.1 km',
    '0.9 km',
    '3.2 km',
  ]);
});

test('how the line runs: the two parts add up, and a part that is there is never 0%', () => {
  const runs = lineRuns([routed(0, 900, ['EDSA', 900]), byHand(900, 1000)]);
  assert.deepEqual([runs.streetsPercent, runs.byHandPercent], [90, 10]);
  assert.ok(Math.abs(runs.streetsM - 900) < 1 && Math.abs(runs.byHandM - 100) < 1);
  const sliver = lineRuns([routed(0, 100_000, ['EDSA', 100_000]), byHand(100_000, 100_010)]);
  assert.deepEqual([sliver.streetsPercent, sliver.byHandPercent], [99, 1]);
  assert.deepEqual(lineRuns([byHand(0, 100)]).byHandPercent, 100);
  assert.deepEqual(lineRuns([]), { streetsM: 0, byHandM: 0, streetsPercent: 0, byHandPercent: 0 });
});

/** Three points: 900 m along Banawe Road, then 700 m along Marilag Street. */
const THREE = [at(0), at(900), at(1600)];
const BANAWE_MARILAG = [
  routed(0, 900, ['Banawe Road', 900]),
  routed(900, 1600, ['Marilag Street', 700]),
];
const rowsOf = (order) =>
  pointFacts(THREE, BANAWE_MARILAG, order).map((p) => [p.index, p.label, p.distance]);

test('the last point is B only once the line has reached where it ends', () => {
  assert.deepEqual(rowsOf({ isBackward: false, isEndReached: false }), [
    [0, 'A', '0 km'],
    [1, 2, '0.9 km'],
    [2, 3, '1.6 km'],
  ]);
  assert.equal(rowsOf({ isBackward: false, isEndReached: true }).at(-1)[1], 'B');
  // One point is where it starts, never both ends.
  const [only] = pointFacts([at(0)], [], { isBackward: false, isEndReached: true });
  assert.equal(only.label, 'A');
});

test("an ikot's points all have numbers: it has no ends", () => {
  const labels = rowsOf({ isBackward: false, isEndReached: false, isLoop: true }).map((r) => r[1]);
  assert.deepEqual(labels, [1, 2, 3]);
});

test("a line drawn from its far end is listed the jeeps' way, each row still its own point", () => {
  assert.deepEqual(rowsOf({ isBackward: true, isEndReached: true }), [
    [2, 'A', '0 km'],
    [1, 2, '0.7 km'],
    [0, 'B', '1.6 km'],
  ]);
});

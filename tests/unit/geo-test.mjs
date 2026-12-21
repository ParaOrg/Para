// One metres-per-degree and one point-to-segment (src/shared/utils/geo.ts,
// M_PER_DEG, nearestOnSegment, pointToSegmentM): the review's 6.5 found four
// figures and five copies; these hold the one left to haversine's sphere.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/geo-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  M_PER_DEG,
  bboxContains,
  bboxMeetsSegment,
  bboxOf,
  haversine,
  joinSegments,
  lineLength,
  metresAlong,
  nearestOnSegment,
  pointToSegmentM,
  sliceLine,
} from '../../src/shared/utils/geo.ts';
import { overviewOf, simplifyLine } from '../../src/shared/utils/line-precision.ts';

test('a degree of latitude is what haversine measures it', () => {
  assert.ok(Math.abs(haversine([121, 14], [121, 15]) - M_PER_DEG) < 0.001);
});

test('the nearest point of a segment: inside it, or its nearer end', () => {
  const a = [121.04, 14.7];
  const b = [121.05, 14.7];
  assert.deepEqual(nearestOnSegment([121.045, 14.701], a, b), { point: [121.045, 14.7], t: 0.5 });
  assert.deepEqual(nearestOnSegment([121.03, 14.7005], a, b).t, 0);
  assert.deepEqual(nearestOnSegment([121.06, 14.6995], a, b).t, 1);
  assert.deepEqual(nearestOnSegment([121.03, 14.7], a, a), { point: a, t: 0 });
});

test('metres to a segment agree with haversine to its nearest point, at street scale', () => {
  const a = [121.04, 14.7];
  const b = [121.043, 14.702];
  for (const p of [
    [121.0415, 14.7012],
    [121.041, 14.7003],
    [121.039, 14.6995],
    [121.044, 14.7025],
  ]) {
    const flat = pointToSegmentM(p, a, b);
    const round = haversine(p, nearestOnSegment(p, a, b).point);
    assert.ok(Math.abs(flat - round) < 0.001 * round + 0.01, `${flat} vs ${round}`);
  }
});

/** East along a street, then north at a corner: a line with one bend. */
const CORNER = [
  [121.04, 14.7],
  [121.041, 14.7],
  [121.042, 14.7],
  [121.042, 14.701],
];

test('metres along a line: 0 under two points, about 0 at its start, its length at its end', () => {
  assert.equal(metresAlong([], [121.04, 14.7]), 0);
  assert.equal(metresAlong([CORNER[0]], [121.041, 14.7]), 0);
  assert.ok(metresAlong(CORNER, CORNER[0]) < 0.01);
  assert.ok(Math.abs(metresAlong(CORNER, CORNER[3]) - lineLength(CORNER)) < 0.01);
});

test('a straight line is thinned to its first and last points', () => {
  const straight = [0, 1, 2, 3, 4].map((i) => [121.04 + i * 0.001, 14.7]);
  assert.deepEqual(simplifyLine(straight, 1), [straight[0], straight[4]]);
});

test('a corner stays, and so do the first and last points, however loose the thinning', () => {
  assert.deepEqual(simplifyLine(CORNER, 1), [CORNER[0], CORNER[2], CORNER[3]]);
  assert.deepEqual(simplifyLine(CORNER, 1_000_000), [CORNER[0], CORNER[3]]);
});

test('a line of two points comes back as a copy, not the same array', () => {
  const two = [CORNER[0], CORNER[1]];
  const thinned = simplifyLine(two, 1);
  assert.deepEqual(thinned, two);
  assert.notEqual(thinned, two);
});

test('an overview rounds its points to five decimals', () => {
  const line = [
    [121.040004, 14.700006],
    [121.041236, 14.700004],
  ];
  assert.deepEqual(overviewOf(line), [
    [121.04, 14.70001],
    [121.04124, 14.7],
  ]);
});

test('a box padded by d metres holds every point within d metres of its corners', () => {
  const [w, s, e, n] = bboxOf(
    [
      [121.04, 14.7],
      [121.041, 14.701],
    ],
    10,
  );
  assert.ok(Math.abs(haversine([121.04, s], [121.04, 14.7]) - 10) < 0.01);
  assert.ok(Math.abs(haversine([w, 14.7005], [121.04, 14.7005]) - 10) < 0.05);
  assert.ok(e > 121.041 && n > 14.701);
});

test('a box holds a point inside it or on its edge, and none beyond any side', () => {
  const box = [0, 0, 10, 10];
  assert.ok(bboxContains(box, [5, 5]));
  assert.ok(bboxContains(box, [0, 5]));
  assert.ok(bboxContains(box, [10, 10]));
  for (const outside of [
    [-1, 5],
    [11, 5],
    [5, -1],
    [5, 11],
  ]) {
    assert.ok(!bboxContains(box, outside), `${outside}`);
  }
});

test('a segment meets a box inside it, across it or through it, and not from outside', () => {
  const box = [0, 0, 10, 10];
  assert.ok(bboxMeetsSegment(box, [2, 2], [8, 8]));
  assert.ok(bboxMeetsSegment(box, [5, 5], [15, 5]));
  assert.ok(bboxMeetsSegment(box, [-5, 5], [15, 5]));
  assert.ok(!bboxMeetsSegment(box, [11, 11], [15, 15]));
});

// Only the segment's own box is compared with the box. This diagonal passes the
// corner at [10, 10] without touching the box, but its box overlaps that corner,
// so it counts. The callers ask it first and measure exactly after, so a wrong
// yes costs time, not a wrong answer.
test("a diagonal that misses the box's corner still meets it", () => {
  assert.ok(bboxMeetsSegment([0, 0, 10, 10], [9, 13], [13, 9]));
});

// Review of 2026-10-03, finding 7: a routed segment starts where the router
// put the click on the road, not on the click a freehand segment ends on.
test("a join keeps the road's first point when it is not the click before it", () => {
  const click = [121.04, 14.7];
  const onRoad = [121.04, 14.70015]; // about 17 m north, where the router snapped the click
  const next = [121.041, 14.70015];
  const freehand = { snap: 'freehand', coordinates: [[121.039, 14.7], click] };
  const routed = { snap: 'snapped', coordinates: [onRoad, next] };
  assert.deepEqual(joinSegments([freehand, routed]), [[121.039, 14.7], click, onRoad, next]);
});

test('a join that repeats the point before it, to the centimetre, is kept once', () => {
  const a = [121.04, 14.7];
  const b = [121.041, 14.7];
  const c = [121.042, 14.7];
  assert.deepEqual(joinSegments([{ coordinates: [a, b] }, { coordinates: [b, c] }]), [a, b, c]);
  // The same point a few millimetres off, as two answers of the router may give it.
  assert.deepEqual(
    joinSegments([{ coordinates: [a, b] }, { coordinates: [[121.04100003, 14.7], c] }]),
    [a, b, c],
  );
  // Empty segments are skipped, and an empty drawing is no line.
  assert.deepEqual(joinSegments([{ coordinates: [] }, { coordinates: [a, b] }, null]), [a, b]);
  assert.deepEqual(joinSegments([]), []);
});

test('a spot on the line is measured along the line as it is joined, hop included', async () => {
  const { nearestSpot } = await import('../../src/features/studio/drawing/borrow.ts');
  const { lineLength } = await import('../../src/shared/utils/geo.ts');
  const click = [121.04, 14.7];
  const onRoad = [121.04, 14.70015];
  const segments = [
    { snap: 'freehand', coordinates: [[121.039, 14.7], click] },
    { snap: 'snapped', coordinates: [onRoad, [121.041, 14.70015]] },
  ];
  const spot = nearestSpot(segments, [121.0405, 14.70016]);
  const along = lineLength([[121.039, 14.7], click, onRoad, spot.point]);
  assert.ok(Math.abs(spot.metres - along) < 0.01, `${spot.metres} vs ${along}`);
});

test('a slice of a line runs between the two distances, its ends cut where they fall', () => {
  // Three points due north, about 1.1 km apart.
  const line = [
    [121, 14.6],
    [121, 14.61],
    [121, 14.62],
  ];
  const total = lineLength(line);
  const part = sliceLine(line, 500, total - 500);
  assert.equal(part.length, 3);
  assert.ok(Math.abs(lineLength(part) - (total - 1000)) < 1);
  assert.ok(Math.abs(metresAlong(line, part[0]) - 500) < 1);
  assert.deepEqual(part[1], line[1]);
  // Inside one segment, the whole line, and nothing.
  assert.equal(sliceLine(line, 100, 200).length, 2);
  assert.deepEqual(sliceLine(line, 0, total + 10), line);
  assert.deepEqual(sliceLine(line, 800, 800), []);
  assert.deepEqual(sliceLine(line, 900, 300), []);
});

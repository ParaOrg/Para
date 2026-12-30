// Several points deleted at once (src/features/studio/drawing/remove-points.ts): the line rejoins
// across each gap, snapped if any stretch there was, a curve keeping its outer handles; points at
// either end take their stretches with them; one point removed is exactly removeAt's edit.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/remove-points-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { removeAt } from '../../src/features/studio/drawing/drawing-edits.ts';
import { removePoints } from '../../src/features/studio/drawing/remove-points.ts';

/** A point at [lng, 14.7]: one object per call, so identity can be checked. */
const pt = (lng) => [lng, 14.7];
/** A routed segment between two points, as the router would have answered. */
const routed = (a, b) => ({ snap: 'snapped', coordinates: [a, b, [b[0], b[1] + 0.001]] });
/** A straight stretch, the owner's choice. */
const straight = (a, b) => ({ snap: 'freehand', coordinates: [a, b] });
/** Every element the very object expected, not a copy. */
const sameObjects = (actual, expected) => {
  assert.equal(actual.length, expected.length);
  expected.forEach((o, i) => assert.equal(actual[i], o));
};
/** A drawing of `n` points, its gaps made by `gap(a, b, i)`. */
const line = (n, gap = routed) => {
  const points = Array.from({ length: n }, (_, i) => pt(121 + i / 100));
  const segments = points.slice(1).map((p, i) => gap(points[i], p, i));
  return { points, segments };
};

test('three middle points apart: each gap rejoined, the rest kept as they were', () => {
  const { points, segments } = line(7);
  const e = removePoints(points, segments, [1, 3, 5]);
  sameObjects(e.points, [points[0], points[2], points[4], points[6]]);
  assert.equal(e.segments.length, 3, 'one fewer than the points: one connected line');
  e.segments.forEach((s, i) => {
    assert.equal(s.coordinates[0], e.points[i]);
    assert.equal(s.coordinates.at(-1), e.points[i + 1]);
  });
  // Adjacent rejoined gaps are one request to the router.
  assert.deepEqual(e.resolve, [{ from: 0, modes: ['snapped', 'snapped', 'snapped'] }]);
});

test('a run of points rejoins in one stretch; a gap kept between runs splits the requests', () => {
  const { points, segments } = line(8);
  const e = removePoints(points, segments, [1, 2, 5]);
  sameObjects(e.points, [points[0], points[3], points[4], points[6], points[7]]);
  assert.equal(e.segments[1], segments[3], 'the stretch between the runs is the very one');
  assert.equal(e.segments[3], segments[6]);
  assert.deepEqual(e.resolve, [
    { from: 0, modes: ['snapped'] },
    { from: 2, modes: ['snapped'] },
  ]);
});

test('the rejoined stretch follows the streets if any stretch there did, else stays straight', () => {
  const mixed = line(5, (a, b, i) => (i === 1 ? routed(a, b) : straight(a, b)));
  assert.deepEqual(removePoints(mixed.points, mixed.segments, [1, 2]).resolve, [
    { from: 0, modes: ['snapped'] },
  ]);
  const allStraight = line(5, straight);
  const e = removePoints(allStraight.points, allStraight.segments, [1, 2, 3]);
  assert.deepEqual(e.resolve, [{ from: 0, modes: ['freehand'] }]);
  assert.deepEqual(e.segments, [straight(allStraight.points[0], allStraight.points[4])]);
});

test('points at either end take their stretches with them and ask for nothing', () => {
  const { points, segments } = line(6);
  const e = removePoints(points, segments, [0, 1, 5]);
  sameObjects(e.points, [points[2], points[3], points[4]]);
  sameObjects(e.segments, [segments[2], segments[3]]);
  assert.deepEqual(e.resolve, []);
});

test('every point removed leaves nothing, all but one that one; none removed leaves the drawing as it was', () => {
  const { points, segments } = line(3);
  assert.deepEqual(removePoints(points, segments, [0, 1, 2]), {
    points: [],
    segments: [],
    resolve: [],
  });
  const one = removePoints(points, segments, [0, 1]);
  sameObjects(one.points, [points[2]]);
  assert.deepEqual([one.segments, one.resolve], [[], []], 'a lone point stays, with no stretch');
  const kept = removePoints(points, segments, []);
  sameObjects(kept.points, points);
  sameObjects(kept.segments, segments);
});

test("a curve's outer handles carry across the gap, as removeAt's do", () => {
  const { points } = line(4);
  const curve = (a, b, handles) => ({
    snap: 'freehand',
    coordinates: [a, [a[0] + 0.001, 14.701], b],
    handles,
  });
  const segments = [
    curve(points[0], points[1], [pt(121.002), pt(121.008)]),
    straight(points[1], points[2]),
    curve(points[2], points[3], [pt(121.022), pt(121.028)]),
  ];
  const e = removePoints(points, segments, [1, 2]);
  assert.deepEqual(e.segments[0].handles, [segments[0].handles[0], segments[2].handles[1]]);
  assert.deepEqual(e.resolve, [{ from: 0, modes: ['freehand'] }]);
});

test('one point removed is exactly removeAt: first, middle and last', () => {
  const mixed = line(5, (a, b, i) => (i % 2 ? straight(a, b) : routed(a, b)));
  for (const i of [0, 2, 4]) {
    const one = removeAt(mixed.points, mixed.segments, i);
    const many = removePoints(mixed.points, mixed.segments, [i]);
    sameObjects(many.points, one.points);
    assert.deepEqual(many.segments, one.segments);
    assert.deepEqual(many.resolve, one.resolve ? [one.resolve] : []);
  }
});

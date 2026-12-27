// The one rule for "this direction passes this hotspot" (src/features/routes/geo/pass.ts,
// passIndex, on firstNearIndex and ring.ts's firstTouchIndex): the first point or segment of the
// line in the box or within five metres of it.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/pass-index-test.mjs
//
// The walks ask a cheap question first: does this line's box, this run's, this segment's, reach the
// box at all. So they are held to a slow walk that measures every segment against every edge, on
// made-up lines and boxes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PASS_WITHIN_M, firstNearIndex, passIndex } from '../../src/features/routes/geo/pass.ts';
import {
  firstTouchIndex,
  pointInRing,
  segmentsIntersect,
} from '../../src/features/routes/geo/ring.ts';
import { entryDistance } from '../../src/features/studio/data/hotspot-ring.ts';
import { lineBounds, pointToSegmentM } from '../../src/shared/utils/geo.ts';
import { madeUpPairs } from './fixtures/made-up-walks.mjs';

/** The ring's edges, the last one back to its first corner. */
const edgesOf = (ring) => ring.map((c, j) => [c, ring[(j + 1) % ring.length]]);

/** The rule for a touch, every point and segment asked: a point inside, or a segment across an edge. */
function slowTouch(line, ring) {
  for (let i = 0; i < line.length; i++) {
    if (pointInRing(line[i], ring)) return i;
    if (i > 0 && edgesOf(ring).some(([c, d]) => segmentsIntersect(line[i - 1], line[i], c, d)))
      return i - 1;
  }
  return -1;
}

/** The rule for a pass, every segment measured against every edge: the first near, or the touch if sooner. */
function slowNear(line, ring, withinM) {
  const touch = slowTouch(line, ring);
  const near = line.slice(1).findIndex((b, i) => {
    const a = line[i];
    return edgesOf(ring).some(
      ([c, d]) =>
        Math.min(
          pointToSegmentM(a, c, d),
          pointToSegmentM(b, c, d),
          pointToSegmentM(c, a, b),
          pointToSegmentM(d, a, b),
        ) <= withinM,
    );
  });
  return near >= 0 && (touch < 0 || near < touch) ? near : touch;
}

test('made-up lines past made-up boxes: the pass and the touch are where measuring every segment finds them', () => {
  const found = { touches: 0, nearOnly: 0, none: 0 };
  for (const { line, ring } of madeUpPairs({ seed: 20261222, lines: 150, boxes: 8 })) {
    const what = JSON.stringify({ line, ring });
    const touch = slowTouch(line, ring);
    const pass = slowNear(line, ring, PASS_WITHIN_M);
    assert.equal(firstTouchIndex(line, ring), touch, what);
    assert.equal(passIndex(line, ring), pass, what);
    assert.equal(firstNearIndex(line, ring, 20), slowNear(line, ring, 20), what);
    found[touch >= 0 ? 'touches' : pass >= 0 ? 'nearOnly' : 'none']++;
  }
  // Enough of each, so the comparison is not of empty walks.
  assert.ok(Math.min(...Object.values(found)) > 100, JSON.stringify(found));
});

test('a line through a box, one 3 m beside it, and one 100 m away', () => {
  // A 40 m box at Tala; lines west to east.
  const [x, y] = [121.06, 14.735];
  const d = 20 / 111_000;
  const ring = [
    [x - d, y - d],
    [x + d, y - d],
    [x + d, y + d],
    [x - d, y + d],
  ];
  const at = (offM) => [
    [x - 10 * d, y + offM / 111_000],
    [x - 5 * d, y + offM / 111_000],
    [x + 10 * d, y + offM / 111_000],
  ];
  assert.equal(passIndex(at(0), ring), 1);
  assert.equal(firstTouchIndex(at(0), ring), 1);
  assert.equal(passIndex(at(23), ring), 1, '3 m outside the edge is a pass');
  assert.equal(firstTouchIndex(at(23), ring), -1, 'but not a touch');
  assert.equal(passIndex(at(100), ring), -1);
  assert.ok(entryDistance(at(0), ring) > 0);
  assert.equal(entryDistance(at(100), ring), -1);
});

test('a line keeps its box: asked twice, the same box comes back without a second walk', () => {
  const line = [
    [121.04, 14.7],
    [121.041, 14.701],
  ];
  assert.equal(lineBounds(line), lineBounds(line));
  assert.notEqual(lineBounds(line), lineBounds([...line]));
});

test('the entry is where the line crosses into the box, not its first vertex inside', () => {
  const sq = [
    [0, 0],
    [0.001, 0],
    [0.001, 0.001],
    [0, 0.001],
  ];
  // From 0.001 west of the box to its middle: the crossing is at x = 0.
  const line = [
    [-0.001, 0.0005],
    [0.0005, 0.0005],
    [0.002, 0.0005],
  ];
  const d = entryDistance(line, sq);
  const want = entryDistance(
    [
      [-0.001, 0.0005],
      [0, 0.0005],
    ],
    [
      [0, 0],
      [0.001, 0],
      [0.001, 0.001],
      [0, 0.001],
    ],
  );
  assert.ok(Math.abs(d - want) < 0.01, `${d} vs ${want}`);
  assert.ok(Math.abs(d - 111.2) < 1, `${d}`);
  // A line that starts inside enters at 0.
  assert.equal(
    entryDistance(
      [
        [0.0005, 0.0005],
        [0.002, 0.0005],
      ],
      sq,
    ),
    0,
  );
});

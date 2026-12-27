// The walks that skip the runs of a line nowhere near a box (src/features/routes/geo/line-index.ts,
// read by pass-runs.ts, pass.ts and beside.ts), held to a slow walk that takes every segment a metre
// at a time: the green stretches, the beside reach and their metres are the same on made-up lines and
// boxes, and on a long line whose box sits across a run's edge. The pass index's own skip (pass.ts)
// is held the same way by pass-index-test. The beside rule's answers, kept
// (src/features/routes/model/beside-kept.ts), are asked of the rule once per line, hotspots, route
// and ends.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/line-index-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { passBounds } from '../../src/features/routes/geo/pass.ts';
import { passRuns, passStretches } from '../../src/features/routes/geo/pass-runs.ts';
import { distanceToRingM } from '../../src/features/routes/geo/ring.ts';
import { lineMetres, lineRuns } from '../../src/features/routes/geo/line-index.ts';
import { metresOf } from '../../src/features/routes/geo/passes-along.ts';
import { keptRule } from '../../src/features/routes/model/beside-kept.ts';
import { bboxOf, bboxesOverlap, haversine } from '../../src/shared/utils/geo.ts';
import { madeUpPairs } from './fixtures/made-up-walks.mjs';

/** The line's points and a sample every metre between them, each with how far along the line it is. */
function samplesOf(line) {
  const out = [{ p: line[0], m: 0, isVertex: true }];
  let walked = 0;
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]];
    const metres = haversine(a, b);
    const steps = Math.max(1, Math.ceil(metres));
    for (let k = 1; k < steps; k++)
      out.push({
        p: [a[0] + ((b[0] - a[0]) * k) / steps, a[1] + ((b[1] - a[1]) * k) / steps],
        m: walked + metres * (k / steps),
        isVertex: false,
      });
    walked += metres;
    out.push({ p: b, m: walked, isVertex: true });
  }
  return out;
}

/**
 * The rule with nothing skipped: each unbroken stretch of samples within `withinM` of the box, drawn
 * through its first sample, the line's own points and its last. A stretch of one sample is drawn
 * from the sample before it, or to the one after where the line starts there.
 */
function slowRuns(line, ring, withinM = 5) {
  if (line.length < 2) return [];
  const samples = samplesOf(line);
  const isNear = samples.map(({ p }) => distanceToRingM(p, ring) <= withinM);
  const out = [];
  for (let first = 0; first < samples.length; first++) {
    if (!isNear[first] || isNear[first - 1]) continue;
    let last = first;
    while (isNear[last + 1]) last++;
    const near = samples.slice(first, last + 1);
    const drawn = near.filter((x, k) => k === 0 || k === near.length - 1 || x.isVertex);
    if (drawn.length === 1) {
      if (first > 0) drawn.unshift(samples[first - 1]);
      else drawn.push(samples[1]);
    }
    out.push({ stretch: drawn.map((x) => x.p), from: drawn[0].m, to: drawn[drawn.length - 1].m });
  }
  return out;
}

/** The very same points, and the metres the same to a micrometre: the two walks add them up in another order. */
function assertSameRuns(runs, expected, what) {
  assert.deepEqual(
    runs.map((r) => r.stretch),
    expected.map((r) => r.stretch),
    what,
  );
  runs.forEach((r, i) => {
    assert.ok(Math.abs(r.from - expected[i].from) < 1e-6, `${what}: from ${r.from}`);
    assert.ok(Math.abs(r.to - expected[i].to) < 1e-6, `${what}: to ${r.to}`);
  });
}

const PAIRS = madeUpPairs({ seed: 20261223, lines: 60, boxes: 8 });

test('made-up lines past made-up boxes, the 5 m pass and the 20 m beside reach: the same as walking every metre', () => {
  let found = 0;
  for (const { line, ring } of PAIRS) {
    for (const withinM of [5, 20]) {
      const runs = passRuns(line, ring, withinM);
      assertSameRuns(runs, slowRuns(line, ring, withinM), JSON.stringify({ line, ring, withinM }));
      assert.deepEqual(
        passStretches(line, ring, withinM),
        runs.map((r) => r.stretch),
      );
      found += runs.length;
    }
  }
  assert.ok(found > 300, `${found} stretches found, so the comparison is not of empty walks`);
});

test('a pair whose bounds do not overlap has no stretch, so the caller may skip it', () => {
  let skipped = 0;
  for (const { line, ring } of PAIRS) {
    if (bboxesOverlap(bboxOf(line), passBounds(ring))) continue;
    skipped++;
    assert.deepEqual(slowRuns(line, ring), [], JSON.stringify({ line, ring }));
  }
  assert.ok(skipped > 10, `${skipped} skipped`);
});

// A straight line due east, a point every 10 m: 100 points, so 7 runs of 16 segments.
const M_PER_DEG = 111_320;
const east = (m) => [121 + m / (M_PER_DEG * Math.cos((14.6 * Math.PI) / 180)), 14.6];
const long = Array.from({ length: 100 }, (_, k) => east(k * 10));
const boxAt = (fromM, toM) => [
  [east(fromM)[0], 14.6 - 0.00003],
  [east(toM)[0], 14.6 - 0.00003],
  [east(toM)[0], 14.6 + 0.00003],
  [east(fromM)[0], 14.6 + 0.00003],
  [east(fromM)[0], 14.6 - 0.00003],
];

test('a box across the edge of two runs, at the start, and at the end: the same as walking every segment', () => {
  assert.equal(lineRuns(long).length, 7);
  // Point 16 ends the first run and starts the second; point 99 is the last.
  for (const [from, to] of [
    [150, 175],
    [155, 165],
    [0, 5],
    [985, 995],
    [300, 640],
  ]) {
    const ring = boxAt(from, to);
    const runs = passRuns(long, ring);
    assertSameRuns(runs, slowRuns(long, ring), `the box from ${from} m`);
    assert.equal(runs.length, 1, `one stretch past the box from ${from} m`);
  }
});

test('lines of 0, 1, 2, 16, 17 and 33 points: the same as walking every segment', () => {
  const ring = boxAt(5, 15);
  for (const length of [0, 1, 2, 16, 17, 33]) {
    const line = long.slice(0, length);
    assertSameRuns(passRuns(line, ring), slowRuns(line, ring), `${length} points`);
    const end = boxAt(length * 10 - 15, length * 10 - 5);
    assertSameRuns(passRuns(line, end), slowRuns(line, end), `${length} points, a box at the end`);
  }
});

test('a box nowhere near the line: no stretch', () => {
  const far = boxAt(400, 420).map(([x, y]) => [x, y + 0.01]);
  assert.deepEqual(passRuns(long, far), []);
});

test('the metres along a line are metresOf’s, kept for the array', () => {
  assert.deepEqual([...lineMetres(long)], metresOf(long));
  assert.equal(lineMetres(long), lineMetres(long));
});

test('the beside rule, kept: asked once per line, hotspots, route and ends', () => {
  let asked = 0;
  const rule = () => {
    asked++;
    return [];
  };
  const kept = keptRule(rule);
  const hotspots = [{ id: 'a' }, { id: 'b' }];
  const route = { mode: 'jeepney' };
  const ends = () => ({ from: hotspots[0], to: hotspots[1] });
  const first = kept(long, hotspots, route, ends());
  assert.equal(kept(long, hotspots, route, ends()), first);
  assert.equal(asked, 1);
  kept(long, hotspots, route, { from: hotspots[1], to: hotspots[0] });
  kept(long, hotspots, route, undefined);
  kept(long, [...hotspots], route, ends());
  kept(long, hotspots, { ...route }, ends());
  kept([...long], hotspots, route, ends());
  assert.equal(asked, 6, 'other ends, a loop, another list, route or line each ask again');
});

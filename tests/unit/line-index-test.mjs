// The walks that skip the runs of a line nowhere near a box (src/features/routes/geo/line-index.ts,
// read by pass-runs.ts, pass.ts and beside.ts), against the same walk without the skipping: the
// green stretches, the beside reach and their metres are the same for every direction past every
// box in the committed map, and on a made-up long line whose box sits across a run's edge. And the
// pass index's own skip (pass.ts) is held to the walk as it was by pass-index-test. The
// beside rule's answers, kept (src/features/routes/model/beside-kept.ts), are asked of the rule
// once per line, hotspots, route and ends.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/line-index-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { readPublished } from '../../scripts/checks/check-map-data.mjs';
import { passBounds } from '../../src/features/routes/geo/pass.ts';
import { passRuns } from '../../src/features/routes/geo/pass-runs.ts';
import { distanceToRingM } from '../../src/features/routes/geo/ring.ts';
import { lineMetres, lineRuns } from '../../src/features/routes/geo/line-index.ts';
import { metresOf } from '../../src/features/routes/geo/passes-along.ts';
import { hotspotRing } from '../../src/features/routes/model/hotspots.ts';
import { keptRule } from '../../src/features/routes/model/beside-kept.ts';
import { bboxContains, haversine } from '../../src/shared/utils/geo.ts';

// ------------------------------------------------------- the walk as it was, every segment
function slowRuns(line, ring, withinM = 5, stepM = 1) {
  if (ring.length < 3 || line.length < 2) return [];
  const bounds = passBounds(ring, withinM, stepM);
  const [w, s, e, n] = bounds;
  const nearBox = (a, b) =>
    Math.max(a[0], b[0]) >= w &&
    Math.min(a[0], b[0]) <= e &&
    Math.max(a[1], b[1]) >= s &&
    Math.min(a[1], b[1]) <= n;
  const near = (p) => bboxContains(bounds, p) && distanceToRingM(p, ring) <= withinM;
  const out = [];
  let along;
  const at = ({ i, t }) => {
    if (!along) {
      along = [0];
      for (let k = 1; k < line.length; k++)
        along.push(along[k - 1] + haversine(line[k - 1], line[k]));
    }
    return i ? along[i - 1] + (along[i] - along[i - 1]) * t : 0;
  };
  const st = { cur: null, pending: null, before: null, last: null };
  const close = (after) => {
    if (!st.cur) return;
    if (st.pending) st.cur.push(st.pending);
    const [first] = st.cur;
    const run =
      st.cur.length > 1 ? st.cur : st.before ? [st.before, first] : [first, after ?? first];
    out.push({ stretch: run.map((x) => x.p), from: at(run[0]), to: at(run[run.length - 1]) });
    st.cur = null;
    st.pending = null;
  };
  const take = (x, isVertex) => {
    const before = st.last;
    st.last = x;
    if (!near(x.p)) return close(x);
    if (!st.cur) {
      st.cur = [x];
      st.before = before;
    } else if (isVertex) st.cur.push(x);
    st.pending = isVertex ? null : st.cur[0] === x ? null : x;
  };
  take({ p: line[0], i: 0, t: 0 }, true);
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]];
    if (nearBox(a, b)) {
      const steps = Math.max(1, Math.ceil(haversine(a, b) / stepM));
      for (let k = 1; k < steps; k++) {
        const p = [a[0] + ((b[0] - a[0]) * k) / steps, a[1] + ((b[1] - a[1]) * k) / steps];
        take({ p, i, t: k / steps }, false);
      }
    }
    take({ p: b, i, t: 1 }, true);
  }
  close(null);
  return out;
}

const { file } = readPublished(
  fileURLToPath(new URL('../../public/data/index.v6.json', import.meta.url)),
);
const lines = file.directions.filter((v) => v.shape).map((v) => v.shape.coordinates);
const rings = file.hotspots.filter((s) => s.area).map((s) => hotspotRing(s));

test('the committed map: every line past every box, the 5 m pass and the 20 m beside reach', () => {
  let compared = 0;
  let found = 0;
  for (const line of lines) {
    for (const ring of rings) {
      for (const withinM of [5, 20]) {
        const runs = passRuns(line, ring, withinM);
        assert.deepEqual(runs, slowRuns(line, ring, withinM));
        compared++;
        found += runs.length;
      }
    }
  }
  assert.ok(compared > 10_000, `${compared} walks compared`);
  assert.ok(found > 100, `${found} stretches found, so the comparison is not of empty walks`);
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
    assert.deepEqual(runs, slowRuns(long, ring));
    assert.equal(runs.length, 1, `one stretch past the box from ${from} m`);
  }
});

test('lines of 0, 1, 2, 16, 17 and 33 points: the same as walking every segment', () => {
  const ring = boxAt(5, 15);
  for (const length of [0, 1, 2, 16, 17, 33]) {
    const line = long.slice(0, length);
    assert.deepEqual(passRuns(line, ring), slowRuns(line, ring), `${length} points`);
    const end = boxAt(length * 10 - 15, length * 10 - 5);
    assert.deepEqual(
      passRuns(line, end),
      slowRuns(line, end),
      `${length} points, a box at the end`,
    );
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

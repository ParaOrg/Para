// The pass walk kept per line (src/features/routes/geo/pass-runs.ts): a route tap asks the same
// walk of the card's timeline, the lit ride's cut and its end labels, and each asks it with a ring
// made afresh (hotspotRing). Kept by the line array and the box's points, the walk is done once:
// the same answer for the same line and box, a new one for a new line array or another box or
// reach, and always what a fresh walk finds. A box outside the line's bounds is none, and not kept.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/pass-runs-kept-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { passRuns } from '../../src/features/routes/geo/pass-runs.ts';
import { hotspotRing } from '../../src/features/routes/model/hotspots.ts';
import { passBounds } from '../../src/features/routes/geo/pass.ts';
import { bboxesOverlap, lineBounds } from '../../src/shared/utils/geo.ts';
import { parseIndex } from '../../src/features/routes/published/parse-index.ts';
import { directionLine } from '../../src/features/routes/model/routes.ts';

const file = parseIndex(
  JSON.parse(readFileSync(new URL('../../public/data/index.v6.json', import.meta.url), 'utf8')),
  '/data/index.v6.json',
  6,
);
const lines = file.directions.map((v) => directionLine(v)).filter((l) => l.length > 1);
const boxes = file.hotspots.filter((s) => s.area);

/** A line and a box its walk finds a stretch past, from the committed map. */
function passing() {
  for (const line of lines)
    for (const s of boxes) if (passRuns([...line], hotspotRing(s)).length) return { line, s };
  throw new Error('no line passes any box in the committed map');
}

test('the same line past the same box, its ring made afresh: the very same walk', () => {
  const { line, s } = passing();
  const first = passRuns(line, hotspotRing(s));
  assert.ok(first.length > 0);
  assert.equal(passRuns(line, hotspotRing(s)), first);
});

test('a new line array, another reach or another step: walked anew, each then kept on its own', () => {
  const { line, s } = passing();
  const ring = hotspotRing(s);
  const kept = passRuns(line, ring);
  const copy = [...line];
  const ofCopy = passRuns(copy, ring);
  assert.notEqual(ofCopy, kept, 'a new line is a new key');
  assert.deepEqual(ofCopy, kept);
  assert.equal(passRuns(copy, hotspotRing(s)), ofCopy, 'and then kept for itself');
  const wider = passRuns(line, ring, 40);
  assert.notEqual(wider, kept, 'another reach');
  assert.equal(passRuns(line, hotspotRing(s), 40), wider, 'kept by its own reach');
  const coarser = passRuns(line, ring, undefined, 2);
  assert.notEqual(coarser, kept, 'another step');
  assert.equal(passRuns(line, hotspotRing(s), undefined, 2), coarser, 'kept by its own step');
});

test('another box the line passes is its own walk, kept on its own', () => {
  for (const line of lines) {
    const passed = boxes.filter((b) => passRuns(line, hotspotRing(b)).length);
    if (passed.length < 2) continue;
    const [a, b] = passed;
    assert.notEqual(passRuns(line, hotspotRing(a)), passRuns(line, hotspotRing(b)));
    assert.notDeepEqual(passRuns(line, hotspotRing(a)), passRuns(line, hotspotRing(b)));
    return;
  }
  assert.fail('no line passes two boxes in the committed map');
});

test("a box outside the line's bounds is none, not kept; a box near it is kept, passed or not", () => {
  const { line } = passing();
  const reach = lineBounds(line);
  const near = (b) => bboxesOverlap(reach, passBounds(hotspotRing(b)));
  const far = boxes.find((b) => !near(b));
  assert.ok(far, "a box outside this line's bounds");
  const none = passRuns(line, hotspotRing(far));
  assert.deepEqual(none, []);
  assert.notEqual(passRuns(line, hotspotRing(far)), none, 'not kept');
  const nearMiss = boxes.find((b) => near(b) && passRuns([...line], hotspotRing(b)).length === 0);
  assert.ok(nearMiss, 'a box near this line that it passes none of');
  const empty = passRuns(line, hotspotRing(nearMiss));
  assert.equal(passRuns(line, hotspotRing(nearMiss)), empty, 'near, walked once and kept');
});

test('every direction past every box: the walk kept is the one a fresh line array gets', () => {
  let pairs = 0;
  for (const line of lines.slice(0, 20))
    for (const s of boxes) {
      const ring = hotspotRing(s);
      passRuns(line, ring);
      assert.deepEqual(passRuns(line, ring), passRuns([...line], ring));
      pairs++;
    }
  assert.ok(pairs > 0);
});

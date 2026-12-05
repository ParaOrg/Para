// The pass walk kept per line (src/features/routes/geo/pass-runs.ts): a route tap asks the same
// walk of the card's timeline, the lit ride's cut and its end labels, and each asks it with a ring
// made afresh (hotspotRing). Kept by the line array and the box's points, the walk is done once:
// the same answer for the same line and box, a new one for a new line array or another box or
// reach, and always what a fresh walk finds.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/pass-runs-kept-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { passRuns } from '../../src/features/routes/geo/pass-runs.ts';
import { hotspotRing } from '../../src/features/routes/model/hotspots.ts';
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

test('a new line array, another reach or another step: walked anew, and the same as a fresh walk', () => {
  const { line, s } = passing();
  const ring = hotspotRing(s);
  const kept = passRuns(line, ring);
  const copy = [...line];
  assert.notEqual(passRuns(copy, ring), kept, 'a new line is a new key');
  assert.deepEqual(passRuns(copy, ring), kept);
  assert.notEqual(passRuns(line, ring, 40), kept, 'another reach');
  assert.notEqual(passRuns(line, ring, undefined, 2), kept, 'another step');
});

test('another box on the same line is its own walk', () => {
  const { line, s } = passing();
  const other = boxes.find((b) => b !== s && b.area);
  assert.notEqual(passRuns(line, hotspotRing(other)), passRuns(line, hotspotRing(s)));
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

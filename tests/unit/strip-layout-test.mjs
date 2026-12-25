// The strip along a line: which names, pills, labels and distances are shown,
// so that none covers another.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/strip-layout-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { nameSpots, pillSpots, pxAt } from '../../src/features/studio/strip/strip-layout.ts';
import { labelSpots, scaleSpots } from '../../src/features/studio/strip/strip-words.ts';

const WIDE = 1080;
const place = (key, at, words) => ({ key, at, words });

test('the line runs from 14 pixels in to 14 pixels short, so a pin on an end is whole', () => {
  assert.equal(pxAt(0, WIDE), 14);
  assert.equal(pxAt(1, WIDE), 1066);
  assert.equal(pxAt(0.5, WIDE), 540);
});

test('names too near to stand side by side give way: the two ends keep theirs', () => {
  const names = [
    place('start', 0, 'Cubao'),
    place('near', 0.03, 'Near Anonas'),
    place('far', 0.5, 'Near Philcoa'),
    place('end', 1, 'SM Fairview'),
  ];
  assert.deepEqual([...nameSpots(names, WIDE, null).keys()].sort(), ['end', 'far', 'start']);
});

test('the name pointed at is always shown, over one that was', () => {
  const names = [
    place('start', 0, 'Cubao'),
    place('near', 0.03, 'Near Anonas'),
    place('end', 1, 'SM Fairview'),
  ];
  const spots = nameSpots(names, WIDE, 'near');
  assert.equal(spots.has('near'), true);
  assert.equal(spots.has('start'), false);
});

test('a name by the strip’s edge lines up with it, and never leaves the strip', () => {
  const spots = nameSpots([place('start', 0, 'Cubao'), place('end', 1, 'SM Fairview')], WIDE, null);
  assert.deepEqual(spots.get('start'), { left: 0, side: 'start' });
  assert.deepEqual(spots.get('end'), { left: WIDE - 104, side: 'end' });
});

test('every hinto is shown, as its icon alone where its words would cover another', () => {
  const pills = [place('a', 0.5, '2 min'), place('b', 0.52, '4 min'), place('c', 0.9, '3 min')];
  const spots = pillSpots(pills, WIDE, null);
  assert.deepEqual(
    pills.map(({ key }) => spots.get(key).hasWords),
    [true, false, true],
  );
});

const stretch = (key, from, to, label) => ({ key, from, to, label });

test('a stretch’s label stands at its middle, or beside a pill that is there', () => {
  const ride = stretch('ride', 0, 1, 'Sakay 58 min');
  assert.equal(labelSpots([ride], new Map(), WIDE).get('ride'), 540);
  const pill = new Map([['a', { left: 520, width: 60, hasWords: true }]]);
  const moved = labelSpots([ride], pill, WIDE).get('ride');
  assert.ok(moved < 520 - 30 || moved > 580 + 30, `${moved} covers the pill`);
});

test('a stretch too short for its label goes without', () => {
  const walk = stretch('walk', 0.5, 0.52, 'Lakad 2 min');
  assert.equal(labelSpots([walk], new Map(), WIDE).size, 0);
});

test('the distances under a part never cover each other, nor the line’s own ends', () => {
  const apart = scaleSpots(300, 800, WIDE);
  assert.deepEqual(apart, { from: 300, to: 800, hasStart: true, hasEnd: true });
  const together = scaleSpots(500, 510, WIDE);
  assert.equal(together.to - together.from, 52);
  const atEnds = scaleSpots(14, 1066, WIDE);
  assert.deepEqual([atEnds.hasStart, atEnds.hasEnd], [false, false]);
  assert.ok(atEnds.from >= 26 && atEnds.to <= WIDE - 26);
});

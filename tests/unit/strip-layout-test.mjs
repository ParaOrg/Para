// The strip along a line: which names, labels and distances are shown,
// so that none covers another.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/strip-layout-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { nameSpots, pxAt } from '../../src/features/studio/strip/strip-layout.ts';
import { endSpots, labelSpots, scaleTicks } from '../../src/features/studio/strip/strip-words.ts';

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

const stretch = (key, from, to, label, short) => ({ key, from, to, label, short });
const RIDE = stretch('ride', 0, 1, 'Sakay 58 min', '58 min');

test('a stretch’s label stands at its middle, cut to its time where the whole would not fit', () => {
  assert.deepEqual(labelSpots([RIDE], WIDE).get('ride'), { middle: 540, words: 'Sakay 58 min' });
  const cut = labelSpots([stretch('walk', 0.5, 0.56, 'Lakad 14 min', '14 min')], WIDE);
  assert.equal(cut.get('walk').words, '14 min');
});

test('a stretch too short for its time alone goes without a label', () => {
  const walk = stretch('walk', 0.5, 0.52, 'Lakad 2 min', '2 min');
  assert.equal(labelSpots([walk], WIDE).size, 0);
});

test('no label covers another, however the line is cut up', () => {
  for (const width of [260, 328, 620, WIDE]) {
    const cuts = [0, 0.2, 0.3, 0.34, 0.6, 0.72, 1];
    const all = cuts
      .slice(1)
      .map((to, i) => stretch(`s${i}`, cuts[i], to, `Sakay ${i + 10} min`, `${i + 10} min`));
    const spans = [...labelSpots(all, width).values()].map(({ middle, words }) => ({
      from: middle - (words.length * 6.6) / 2,
      to: middle + (words.length * 6.6) / 2,
    }));
    assert.ok(spans.length > 0, `${width} wide`);
    spans.forEach((span, i) => i && assert.ok(span.from >= spans[i - 1].to, `${width} wide`));
  }
});

test('the distances over a part’s two ends never cover each other, nor leave the strip', () => {
  assert.deepEqual(endSpots(300, 800, WIDE), { from: 300, to: 800 });
  const together = endSpots(500, 510, WIDE);
  assert.equal(together.to - together.from, 52);
  const atEnds = endSpots(14, 1066, WIDE);
  assert.ok(atEnds.from >= 26 && atEnds.to <= WIDE - 26);
  const atOneEnd = endSpots(1060, 1066, WIDE);
  assert.ok(atOneEnd.to <= WIDE - 26 && atOneEnd.to - atOneEnd.from === 52);
});

test('the scale counts in whole kilometres, each clear of the next and of the line’s own ends', () => {
  for (const [metres, width] of [
    [10_010, WIDE],
    [10_010, 328],
    [900, WIDE],
    [84_000, 620],
  ]) {
    const ticks = scaleTicks(metres, width);
    for (const [i, { metres: at, left }] of ticks.entries()) {
      assert.equal(at % 1000, 0);
      assert.ok(left - 26 >= 48 && left + 26 <= width - 48, `${at} m, ${width} wide`);
      if (i > 0) assert.ok(left - ticks[i - 1].left >= 72);
    }
  }
  assert.deepEqual(scaleTicks(900, WIDE), [], 'none under a kilometre');
});

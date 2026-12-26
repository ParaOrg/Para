// What a hotspot's form says of the box drawn (src/features/studio/panels): the next step or what
// is wrong (box-note.ts), the place its names make it part of (shared-place-words.ts), and how its
// routes are named (route-directions.ts).
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/hotspot-form-words-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  boxNote,
  boxProblem,
  cornersWords,
  stationWords,
} from '../../src/features/studio/panels/box-note.ts';
import { directionWay, groupTitle } from '../../src/features/studio/panels/route-directions.ts';
import { sharedPlaceWords } from '../../src/features/studio/panels/shared-place-words.ts';

const SQUARE = [
  [121, 14],
  [121.001, 14],
  [121.001, 14.001],
  [121, 14.001],
];
const CROSSED = [SQUARE[0], SQUARE[2], SQUARE[1], SQUARE[3]];

test('the box so far: where to begin, how to go on, or what is wrong with it', () => {
  assert.equal(boxNote([], false).text, 'Click where the first corner goes.');
  assert.equal(boxNote([], true).text, 'Tap where the first corner goes.');
  assert.deepEqual(boxNote(SQUARE.slice(0, 2), false), {
    tone: 'problem',
    text: 'Add at least 3 corners.',
  });
  assert.equal(boxNote(SQUARE, false).tone, 'info');
  assert.match(boxNote(SQUARE, false).text, /^Go round the box/);
  assert.equal(boxProblem(SQUARE), null);
  assert.equal(boxProblem(CROSSED).tone, 'problem');
  assert.match(boxNote(CROSSED, false).text, /cross/);
});

test('a station says which line stops at it; any other box counts its corners', () => {
  assert.equal(stationWords('MRT-3'), 'MRT-3 station');
  assert.equal(stationWords('PRFS'), 'Ferry station');
  assert.equal(stationWords('EDSA-C'), null);
  assert.equal(stationWords(null), null);
  assert.equal(cornersWords(1), '1 corner');
  assert.equal(cornersWords(4), '4 corners');
});

/** A box, shaped like the hotspot rows: sample data only. */
const box = (id, kind, name, informal) => ({ id, kind, name, informal, aliases: [] });
const KALAYAAN = [
  box('a', 'terminal', 'Kalayaan Terminal A', 'Kalayaan'),
  box('b', 'terminal', 'Kalayaan Terminal B', 'Kalayaan'),
  box('c', 'hintuan', 'Kalayaan Ave', 'Kalayaan'),
];

test('a stop name other boxes have makes this one part of their place', () => {
  const typed = { name: 'Kalayaan Shed', informal: ' kalayaan ' };
  assert.equal(
    sharedPlaceWords(typed, KALAYAAN, null),
    'Kalayaan has 2 terminals and 1 hintuan. This box joins them.',
  );
  assert.equal(
    sharedPlaceWords(typed, KALAYAAN.slice(0, 1), null),
    'Kalayaan has 1 terminal. This box joins it.',
  );
});

test('nothing is said with no name, a name of its own, or one it already shares', () => {
  assert.equal(sharedPlaceWords({ name: '', informal: '' }, KALAYAAN, null), null);
  assert.equal(sharedPlaceWords({ name: 'Malaria', informal: '' }, KALAYAAN, null), null);
  const mine = KALAYAAN[2];
  assert.equal(
    sharedPlaceWords({ name: mine.name, informal: mine.informal }, KALAYAAN, mine),
    null,
  );
});

const direction = (name, isLoop = false) => ({
  id: name,
  name,
  route: { isLoop, mode: 'jeepney' },
});

test('a route is named by its first way, and each way by where it goes', () => {
  const [there, back] = [direction('Cubao → Marikina'), direction('Marikina → Cubao')];
  assert.equal(groupTitle({ signboard: 'Cubao', directions: [there, back] }), 'Cubao to Marikina');
  assert.equal(directionWay(there), 'To Marikina');
  assert.equal(directionWay(back), 'To Cubao');
  assert.equal(directionWay(direction('UP Ikot', true)), 'Goes round');
});

// How a walk is said in Go here (src/features/routes/model/walk-words.ts).
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/walk-words-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { walkToLandmark } from '../../src/features/routes/model/landmark-goal.ts';
import { walkInWords } from '../../src/features/routes/model/walk-words.ts';

test('a walk is a sentence: about so many metres in a straight line, to the nearest 10, never under 10', () => {
  assert.equal(walkInWords(123), 'About 120 m in a straight line');
  assert.equal(walkInWords(125), 'About 130 m in a straight line');
  assert.equal(walkInWords(3), 'About 10 m in a straight line');
  assert.equal(walkInWords(0), 'About 10 m in a straight line');
});

test('the landmark walk says the same metres as before', () => {
  assert.equal(walkToLandmark(123, 'SM North'), 'About 120 m to SM North, in a straight line');
  assert.equal(walkToLandmark(3, 'SM North'), 'About 10 m to SM North, in a straight line');
});

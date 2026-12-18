// A route's confidence level from its published votes (ADR 0017): none under 5 votes, and the
// three levels by the share of Yes, a Maybe counting half.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/route-confidence-level-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { confidenceOf } from '../../src/features/routes/model/confidence-level.ts';

const votes = (yes, maybe, no) => ({ yes, maybe, no });

test('no level without votes, or with fewer than 5', () => {
  assert.equal(confidenceOf(undefined), null);
  assert.equal(confidenceOf(votes(4, 0, 0)), null);
  assert.equal(confidenceOf(votes(0, 2, 2)), null);
});

test('from 5 votes, a level and how many votes it stands on', () => {
  assert.deepEqual(confidenceOf(votes(5, 0, 0)), { level: 'high', votes: 5 });
  assert.deepEqual(confidenceOf(votes(0, 0, 5)), { level: 'low', votes: 5 });
  assert.deepEqual(confidenceOf(votes(0, 5, 0)), { level: 'mixed', votes: 5 });
});

test('high from three quarters Yes, a Maybe weighing half a Yes', () => {
  assert.equal(confidenceOf(votes(3, 2, 0))?.level, 'high'); // 4 of 5
  assert.equal(confidenceOf(votes(4, 0, 1))?.level, 'high'); // 4 of 5
  assert.equal(confidenceOf(votes(6, 0, 2))?.level, 'high'); // 6 of 8, exactly three quarters
  assert.equal(confidenceOf(votes(2, 3, 0))?.level, 'mixed'); // 3.5 of 5
  assert.equal(confidenceOf(votes(5, 0, 2))?.level, 'mixed'); // 5 of 7
});

test('low under two fifths, split between', () => {
  assert.equal(confidenceOf(votes(2, 0, 3))?.level, 'mixed'); // 2 of 5, exactly two fifths
  assert.equal(confidenceOf(votes(1, 1, 3))?.level, 'low'); // 1.5 of 5
  assert.equal(confidenceOf(votes(1, 0, 4))?.level, 'low');
  assert.equal(confidenceOf(votes(3, 0, 2))?.level, 'mixed');
});

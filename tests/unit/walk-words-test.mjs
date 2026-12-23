// How a walk is said in Go here (src/features/routes/model/walk-words.ts).
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/walk-words-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  distanceInWords,
  streetWalkInWords,
  walkInWords,
} from '../../src/features/routes/model/walk-words.ts';

test('a walk is a sentence: about so many metres in a straight line, to the nearest 10, never under 10', () => {
  assert.equal(walkInWords(123), 'About 120 m in a straight line');
  assert.equal(walkInWords(125), 'About 130 m in a straight line');
  assert.equal(walkInWords(3), 'About 10 m in a straight line');
  assert.equal(walkInWords(0), 'About 10 m in a straight line');
});

test('a walk found along the streets: its minutes and its own metres, to the nearest 10', () => {
  assert.equal(streetWalkInWords(236), '3 min walk · 240 m');
  assert.equal(streetWalkInWords(1004), '13 min walk · 1000 m');
  assert.equal(streetWalkInWords(4), '1 min walk · 10 m');
});

test('how far a place is: metres to the nearest 10 under a kilometre, then kilometres to one place', () => {
  assert.equal(distanceInWords(3), '10 m');
  assert.equal(distanceInWords(846), '850 m');
  assert.equal(distanceInWords(996), '1.0 km');
  assert.equal(distanceInWords(2130), '2.1 km');
});

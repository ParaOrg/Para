// How long ago a draft was changed, as a panel says it (src/features/studio/common/ago-words.ts).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { agoWords } from '../../src/features/studio/common/ago-words.ts';

const NOW = Date.parse('2026-11-27T12:00:00Z');

test('the largest whole step, rounded down', () => {
  assert.equal(agoWords('2026-11-27T11:59:30Z', NOW), 'just now');
  assert.equal(agoWords('2026-11-27T11:59:00Z', NOW), '1 minute ago');
  assert.equal(agoWords('2026-11-27T09:10:00Z', NOW), '2 hours ago');
  assert.equal(agoWords('2026-11-24T11:00:00Z', NOW), '3 days ago');
});

test('a clock a little behind the server reads just now, and no date reads nothing', () => {
  assert.equal(agoWords('2026-11-27T12:00:05Z', NOW), 'just now');
  assert.equal(agoWords('', NOW), null);
});

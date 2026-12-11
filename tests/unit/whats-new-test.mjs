// What's new (public/whats-new.json): the file the app ships reads as the schema says, and the
// schema refuses the mistakes a hand-written entry can make.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/whats-new-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { whatsNewSchema } from '../../src/features/published-map/whats-new-schema.ts';

const shipped = JSON.parse(readFileSync(new URL('../../public/whats-new.json', import.meta.url)));

test('the shipped file reads, newest first, every release with something in it', () => {
  const { releases } = whatsNewSchema.parse(shipped);
  assert.ok(releases.length > 0);
});

test('a release with nothing in it is refused', () => {
  const empty = { releases: [{ date: '2026-12-11', fixes: [], updates: [] }] };
  assert.equal(whatsNewSchema.safeParse(empty).success, false);
});

test('a blank change is refused', () => {
  const blank = { releases: [{ date: '2026-12-11', fixes: ['  '] }] };
  assert.equal(whatsNewSchema.safeParse(blank).success, false);
});

test('releases out of order, or two on one day, are refused', () => {
  const older = { date: '2026-12-10', fixes: ['A fix.'] };
  const newer = { date: '2026-12-11', fixes: ['Another fix.'] };
  assert.equal(whatsNewSchema.safeParse({ releases: [newer, older] }).success, true);
  assert.equal(whatsNewSchema.safeParse({ releases: [older, newer] }).success, false);
  assert.equal(whatsNewSchema.safeParse({ releases: [newer, newer] }).success, false);
});

test('a date that is not YYYY-MM-DD is refused', () => {
  const notes = { releases: [{ date: '11 Dec 2026', fixes: ['A fix.'] }] };
  assert.equal(whatsNewSchema.safeParse(notes).success, false);
});

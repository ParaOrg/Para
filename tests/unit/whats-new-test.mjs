// What's new (public/whats-new.json): the file the app ships reads as the schema says, and keeps
// the rules the schema leaves to this check, so the public page's zod stays small: newest first,
// one entry a day, something in every release.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/whats-new-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { whatsNewSchema } from '../../src/features/published-map/whats-new-schema.ts';

const shipped = JSON.parse(readFileSync(new URL('../../public/whats-new.json', import.meta.url)));

/** Each problem with the file's own rules, as a line to read. */
function problemsOf({ releases }) {
  const problems = [];
  releases.forEach((notes, i) => {
    const newer = releases[i - 1];
    if (newer && newer.date <= notes.date)
      problems.push(`${notes.date} is not older than ${newer.date}`);
    const count = [notes.fixes, notes.updates, notes.changes].flat().filter(Boolean).length;
    if (count === 0) problems.push(`${notes.date} lists nothing`);
  });
  return problems;
}

test('the shipped file reads, newest first, one entry a day, every release with something in it', () => {
  const whatsNew = whatsNewSchema.parse(shipped);
  assert.ok(whatsNew.releases.length > 0);
  assert.deepEqual(problemsOf(whatsNew), []);
});

test('a release with nothing in it is caught', () => {
  assert.deepEqual(problemsOf({ releases: [{ date: '2026-12-11', fixes: [] }] }), [
    '2026-12-11 lists nothing',
  ]);
});

test('releases out of order, or two on one day, are caught', () => {
  const older = { date: '2026-12-10', fixes: ['A fix.'] };
  const newer = { date: '2026-12-11', fixes: ['Another fix.'] };
  assert.deepEqual(problemsOf({ releases: [newer, older] }), []);
  assert.equal(problemsOf({ releases: [older, newer] }).length, 1);
  assert.equal(problemsOf({ releases: [newer, newer] }).length, 1);
});

test('a blank change is refused', () => {
  const blank = { releases: [{ date: '2026-12-11', fixes: ['  '] }] };
  assert.equal(whatsNewSchema.safeParse(blank).success, false);
});

test('a date that is not YYYY-MM-DD is refused', () => {
  const notes = { releases: [{ date: '11 Dec 2026', fixes: ['A fix.'] }] };
  assert.equal(whatsNewSchema.safeParse(notes).success, false);
});

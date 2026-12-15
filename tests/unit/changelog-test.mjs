// The changelog page, "What's new": the order its versions come in, which one is the commuter's,
// and the day each is headed with.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/changelog-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { changelogVersions } from '../../src/features/published-map/changelog-versions.ts';
import { releaseDay } from '../../src/features/published-map/release-day.ts';

const dec11 = { date: '2026-12-11', updates: ['Para is open to everyone.'] };
const dec15 = { date: '2026-12-15', fixes: ['The buttons sit in one neat stack.'] };
const dec17 = { date: '2026-12-17', changes: ['Place names come in sizes.'] };

const datesOf = (versions) => versions.map((version) => version.notes.date);

test('the versions come newest first, whatever order the file has them in', () => {
  assert.deepEqual(datesOf(changelogVersions([dec11, dec17, dec15], '2026-12-17')), [
    '2026-12-17',
    '2026-12-15',
    '2026-12-11',
  ]);
});

test("the store's own list is left in its order", () => {
  const releases = [dec11, dec17, dec15];
  changelogVersions(releases, '2026-12-17');
  assert.deepEqual(releases, [dec11, dec17, dec15]);
});

test('the release this build shipped as its newest is the commuter’s own, and only that one', () => {
  const versions = changelogVersions([dec17, dec15, dec11], '2026-12-17');
  assert.deepEqual(
    versions.map((version) => version.isYours),
    [true, false, false],
  );
});

test('a newer version waiting sits above the commuter’s own, not marked', () => {
  const versions = changelogVersions([dec17, dec15, dec11], '2026-12-15');
  assert.deepEqual(
    versions.map((version) => [version.notes.date, version.isYours]),
    [
      ['2026-12-17', false],
      ['2026-12-15', true],
      ['2026-12-11', false],
    ],
  );
});

test('a build with no notes of its own marks none', () => {
  const versions = changelogVersions([dec17, dec15], '');
  assert.ok(versions.every((version) => !version.isYours));
});

test('a release with nothing in it is left off, as the update card leaves it', () => {
  const empty = { date: '2026-12-16', fixes: [], updates: [] };
  assert.deepEqual(datesOf(changelogVersions([dec17, empty, dec15], '2026-12-17')), [
    '2026-12-17',
    '2026-12-15',
  ]);
  assert.deepEqual(changelogVersions([empty], '2026-12-16'), []);
  assert.deepEqual(changelogVersions([], '2026-12-16'), []);
});

test('a release is headed with its day as a commuter reads it, from the string itself', () => {
  assert.equal(releaseDay('2026-12-11'), '11 Dec 2026');
  assert.equal(releaseDay('2026-01-02'), '2 Jan 2026');
  assert.equal(releaseDay('2027-09-30'), '30 Sep 2027');
});

test('a date that is not one is shown as it is', () => {
  assert.equal(releaseDay('2026-13-01'), '2026-13-01');
  assert.equal(releaseDay('11 Dec'), '11 Dec');
  assert.equal(releaseDay(''), '');
});

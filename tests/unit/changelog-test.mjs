// The changelog page, "What's new": the order its versions come in, which one is the commuter's,
// and the day and time each is headed with. Ordered and matched by release, so two releases on one
// day are told apart.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/changelog-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { changelogVersions } from '../../src/features/published-map/changelog-versions.ts';
import {
  releaseDay,
  releaseMoment,
  releaseTime,
} from '../../src/features/published-map/release-day.ts';

const dec11 = {
  release: '2026-12-11',
  date: '2026-12-11',
  time: '14:08',
  updates: ['Para is open to everyone.'],
};
const dec15 = {
  release: '2026-12-15',
  date: '2026-12-15',
  time: '01:21',
  fixes: ['One neat stack.'],
};
const dec15b = {
  release: '2026-12-15b',
  date: '2026-12-15',
  time: '10:56',
  fixes: ['Pinch to zoom.'],
};
const dec15c = {
  release: '2026-12-15c',
  date: '2026-12-15',
  time: '14:12',
  changes: ['Place names in sizes.'],
};

const releasesOf = (versions) => versions.map((version) => version.notes.release);

test('the versions come newest first, whatever order the file has them in', () => {
  assert.deepEqual(releasesOf(changelogVersions([dec11, dec15c, dec15, dec15b], '2026-12-15c')), [
    '2026-12-15c',
    '2026-12-15b',
    '2026-12-15',
    '2026-12-11',
  ]);
});

test("the store's own list is left in its order", () => {
  const releases = [dec11, dec15c, dec15];
  changelogVersions(releases, '2026-12-15c');
  assert.deepEqual(releases, [dec11, dec15c, dec15]);
});

test('the release this build shipped as its newest is the commuter’s own, and only that one', () => {
  const versions = changelogVersions([dec15c, dec15b, dec15, dec11], '2026-12-15c');
  assert.deepEqual(
    versions.map((version) => version.isYours),
    [true, false, false, false],
  );
});

test('a newer version waiting sits above the commuter’s own, not marked, on the same day too', () => {
  const versions = changelogVersions([dec15c, dec15b, dec15, dec11], '2026-12-15b');
  assert.deepEqual(
    versions.map((version) => [version.notes.release, version.isYours]),
    [
      ['2026-12-15c', false],
      ['2026-12-15b', true],
      ['2026-12-15', false],
      ['2026-12-11', false],
    ],
  );
});

test('a build with no notes of its own marks none', () => {
  const versions = changelogVersions([dec15c, dec15], '');
  assert.ok(versions.every((version) => !version.isYours));
});

test('a release with nothing in it is left off, as the update card leaves it', () => {
  const empty = {
    release: '2026-12-15a',
    date: '2026-12-15',
    time: '05:00',
    fixes: [],
    updates: [],
  };
  assert.deepEqual(releasesOf(changelogVersions([dec15b, empty, dec15], '2026-12-15b')), [
    '2026-12-15b',
    '2026-12-15',
  ]);
  assert.deepEqual(changelogVersions([empty], '2026-12-15a'), []);
  assert.deepEqual(changelogVersions([], '2026-12-15a'), []);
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

test('a release is headed with its time in Manila as a commuter reads it, the clock in twelve hours', () => {
  assert.equal(releaseTime('14:12'), '2:12 PM');
  assert.equal(releaseTime('01:21'), '1:21 AM');
  assert.equal(releaseTime('00:05'), '12:05 AM');
  assert.equal(releaseTime('12:00'), '12:00 PM');
  assert.equal(releaseTime('23:59'), '11:59 PM');
});

test('a time that is not one is shown as it is', () => {
  assert.equal(releaseTime('24:00'), '24:00');
  assert.equal(releaseTime('9:05'), '9:05');
  assert.equal(releaseTime(''), '');
});

test('the heading is the day, then the time', () => {
  assert.equal(releaseMoment('2026-12-15', '14:12'), '15 Dec 2026, 2:12 PM');
  assert.equal(releaseMoment('2026-12-15', ''), '15 Dec 2026');
});

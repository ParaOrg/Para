// What's new (public/whats-new.json): the file the app ships reads as the schema says, and keeps
// the rules the schema leaves to this check, so the public page's zod stays small: newest release
// first, each named for its day, a real Manila time on each, later on its day than the releases
// before it, and something in every release. And the public map's offline worker keeps the file,
// so the changelog page lists the versions offline.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/whats-new-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { basemapCacheRules } from '../../scripts/node/basemap-offline.ts';
import { runtimeCaches } from '../../scripts/node/offline-worker-caches.ts';
import { whatsNewSchema } from '../../src/features/published-map/whats-new-schema.ts';

const shipped = JSON.parse(readFileSync(new URL('../../public/whats-new.json', import.meta.url)));

/** A time of day, 00:00 to 23:59: the schema checks only its shape. */
const isClockTime = (time) => {
  const [hours, minutes] = time.split(':').map(Number);
  return hours <= 23 && minutes <= 59;
};

/** Each problem with the file's own rules, as a line to read. */
function problemsOf({ releases }) {
  const problems = [];
  releases.forEach((notes, i) => {
    const newer = releases[i - 1];
    if (newer && newer.release <= notes.release)
      problems.push(`${notes.release} is not older than ${newer.release}`);
    if (newer && newer.date < notes.date)
      problems.push(`${notes.release}'s date is later than ${newer.release}'s`);
    if (newer && newer.date === notes.date && newer.time <= notes.time)
      problems.push(`${notes.release}'s time is not earlier than ${newer.release}'s`);
    if (!notes.release.startsWith(notes.date))
      problems.push(`${notes.release} is not named for its date, ${notes.date}`);
    if (!isClockTime(notes.time)) problems.push(`${notes.release}'s time, ${notes.time}, is none`);
    const count = [notes.fixes, notes.updates, notes.changes].flat().filter(Boolean).length;
    if (count === 0) problems.push(`${notes.release} lists nothing`);
  });
  return problems;
}

/** A release's notes, the fields this check reads filled in. */
const notesOf = (release, date, time, fixes = ['A fix.']) => ({ release, date, time, fixes });

test('the shipped file reads, newest release first, each named for its day, at its time, every one with something in it', () => {
  const whatsNew = whatsNewSchema.parse(shipped);
  assert.ok(whatsNew.releases.length > 0);
  assert.deepEqual(problemsOf(whatsNew), []);
});

test('a release with nothing in it is caught', () => {
  assert.deepEqual(problemsOf({ releases: [notesOf('2026-12-11', '2026-12-11', '14:08', [])] }), [
    '2026-12-11 lists nothing',
  ]);
});

test('releases out of order, or one named twice, are caught; two on one day are not', () => {
  const older = notesOf('2026-12-10', '2026-12-10', '18:00');
  const newer = notesOf('2026-12-11', '2026-12-11', '09:00');
  const second = notesOf('2026-12-11b', '2026-12-11', '14:00');
  assert.deepEqual(problemsOf({ releases: [second, newer, older] }), []);
  assert.equal(problemsOf({ releases: [older, newer] }).length, 2);
  assert.equal(problemsOf({ releases: [newer, second] }).length, 2);
  assert.equal(problemsOf({ releases: [newer, newer] }).length, 2);
});

test("on one day, the releases' times follow their order", () => {
  const morning = notesOf('2026-12-15', '2026-12-15', '10:56');
  const earlier = notesOf('2026-12-15b', '2026-12-15', '01:21');
  assert.deepEqual(problemsOf({ releases: [earlier, morning] }), [
    "2026-12-15's time is not earlier than 2026-12-15b's",
  ]);
  // Across days a later release may come at an earlier hour.
  const nextDay = notesOf('2026-12-16', '2026-12-16', '08:00');
  assert.deepEqual(problemsOf({ releases: [nextDay, morning] }), []);
});

test('a time that is no time of day is caught', () => {
  assert.deepEqual(problemsOf({ releases: [notesOf('2026-12-11', '2026-12-11', '24:10')] }), [
    "2026-12-11's time, 24:10, is none",
  ]);
});

test('a release named for another day than its date is caught', () => {
  assert.deepEqual(problemsOf({ releases: [notesOf('2026-12-17', '2026-12-15', '14:12')] }), [
    '2026-12-17 is not named for its date, 2026-12-15',
  ]);
});

test('a blank change is refused', () => {
  const blank = { releases: [notesOf('2026-12-11', '2026-12-11', '14:08', ['  '])] };
  assert.equal(whatsNewSchema.safeParse(blank).success, false);
});

test('a date, release or time not written as the file writes them is refused, and so is a missing one', () => {
  const ok = notesOf('2026-12-11b', '2026-12-11', '14:08');
  assert.equal(whatsNewSchema.safeParse({ releases: [ok] }).success, true);
  const { time: _time, ...noTime } = ok;
  const { release: _release, ...noRelease } = ok;
  for (const notes of [
    { ...ok, date: '11 Dec 2026' },
    { ...ok, release: '2026-12-11-b' },
    { ...ok, release: '2026-12-11B' },
    { ...ok, time: '2:08 PM' },
    { ...ok, time: '9:05' },
    noTime,
    noRelease,
  ]) {
    assert.equal(
      whatsNewSchema.safeParse({ releases: [notes] }).success,
      false,
      JSON.stringify(notes),
    );
  }
});

test("the offline worker keeps the notes, fresh first, and never the map's page in their place", async () => {
  const ORIGIN = 'https://para.ph';
  globalThis.self = { location: { origin: ORIGIN } };
  const rules = runtimeCaches(basemapCacheRules('https://tiles.openfreemap.org'));
  const matching = (path, method = 'GET') =>
    rules.filter(
      (rule) =>
        typeof rule.urlPattern === 'function' &&
        rule.urlPattern({ url: new URL(path, ORIGIN), request: { method, destination: '' } }),
    );
  const [rule, ...others] = matching('/whats-new.json');
  assert.equal(rule?.options?.cacheName, 'whats-new');
  assert.equal(rule.handler, 'NetworkFirst');
  assert.deepEqual(others, []);
  assert.deepEqual(matching('/whats-new.json', 'POST'), []);
  assert.deepEqual(matching('/whats-new.json.bak'), []);

  const [{ cacheWillUpdate }] = rule.options.plugins;
  const reply = (type) => new Response('{}', { headers: { 'content-type': type } });
  const json = reply('application/json; charset=utf-8');
  assert.equal(await cacheWillUpdate({ response: json }), json);
  assert.equal(await cacheWillUpdate({ response: reply('text/html') }), null);
});

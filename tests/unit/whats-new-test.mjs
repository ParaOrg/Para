// What's new (public/whats-new.json): the file the app ships reads as the schema says, and keeps
// the rules the schema leaves to this check, so the public page's zod stays small: newest release
// first, each named for its day, something in every release. And the public map's offline worker
// keeps the file, so the changelog page lists the versions offline.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/whats-new-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { basemapCacheRules } from '../../scripts/node/basemap-offline.ts';
import { runtimeCaches } from '../../scripts/node/offline-worker-caches.ts';
import { whatsNewSchema } from '../../src/features/published-map/whats-new-schema.ts';

const shipped = JSON.parse(readFileSync(new URL('../../public/whats-new.json', import.meta.url)));

/** Each problem with the file's own rules, as a line to read. */
function problemsOf({ releases }) {
  const problems = [];
  releases.forEach((notes, i) => {
    const newer = releases[i - 1];
    if (newer && newer.release <= notes.release)
      problems.push(`${notes.release} is not older than ${newer.release}`);
    if (newer && newer.date < notes.date)
      problems.push(`${notes.release}'s date is later than ${newer.release}'s`);
    if (!notes.release.startsWith(notes.date))
      problems.push(`${notes.release} is not named for its date, ${notes.date}`);
    const count = [notes.fixes, notes.updates, notes.changes].flat().filter(Boolean).length;
    if (count === 0) problems.push(`${notes.release} lists nothing`);
  });
  return problems;
}

test('the shipped file reads, newest release first, each named for its day, every one with something in it', () => {
  const whatsNew = whatsNewSchema.parse(shipped);
  assert.ok(whatsNew.releases.length > 0);
  assert.deepEqual(problemsOf(whatsNew), []);
});

test('a release with nothing in it is caught', () => {
  assert.deepEqual(
    problemsOf({ releases: [{ release: '2026-12-11', date: '2026-12-11', fixes: [] }] }),
    ['2026-12-11 lists nothing'],
  );
});

test('releases out of order, or one named twice, are caught; two on one day are not', () => {
  const older = { release: '2026-12-10', date: '2026-12-10', fixes: ['A fix.'] };
  const newer = { release: '2026-12-11', date: '2026-12-11', fixes: ['Another fix.'] };
  const second = { release: '2026-12-11b', date: '2026-12-11', fixes: ['A second fix.'] };
  assert.deepEqual(problemsOf({ releases: [second, newer, older] }), []);
  assert.equal(problemsOf({ releases: [older, newer] }).length, 2);
  assert.equal(problemsOf({ releases: [newer, second] }).length, 1);
  assert.equal(problemsOf({ releases: [newer, newer] }).length, 1);
});

test('a release named for another day than its date is caught', () => {
  const notes = { release: '2026-12-17', date: '2026-12-15', fixes: ['A fix.'] };
  assert.deepEqual(problemsOf({ releases: [notes] }), [
    '2026-12-17 is not named for its date, 2026-12-15',
  ]);
});

test('a blank change is refused', () => {
  const blank = { releases: [{ release: '2026-12-11', date: '2026-12-11', fixes: ['  '] }] };
  assert.equal(whatsNewSchema.safeParse(blank).success, false);
});

test('a date that is not YYYY-MM-DD, or a release not named as its summary is, is refused', () => {
  const ok = { release: '2026-12-11b', date: '2026-12-11', fixes: ['A fix.'] };
  assert.equal(whatsNewSchema.safeParse({ releases: [ok] }).success, true);
  for (const notes of [
    { ...ok, date: '11 Dec 2026' },
    { ...ok, release: '2026-12-11-b' },
    { ...ok, release: '2026-12-11B' },
    { date: '2026-12-11', fixes: ['A fix.'] },
  ]) {
    assert.equal(whatsNewSchema.safeParse({ releases: [notes] }).success, false, notes.release);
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

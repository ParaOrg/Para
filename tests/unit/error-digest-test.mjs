// The weekly digest of error reports (scripts/watch/error-digest.mjs).
//
//   node --test tests/unit/error-digest-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { readMarker } from '../../scripts/watch/alerts.mjs';
import { digestIssue, digestIssues, digestWeek } from '../../scripts/watch/error-digest.mjs';

const NOW = '2026-12-21T16:41:00Z';
const row = (changes = {}) => ({
  fingerprint: '3f9a01c2'.repeat(4),
  reports: 5,
  before: 2,
  page: 'studio',
  kind: 'query',
  name: 'PostgrestError',
  messages: ['failed'],
  stacks: [''],
  ...changes,
});
const issueOf = (rows, builds = new Map()) => digestIssue(rows, builds, '2026-12-14', NOW);

test('a week is Monday to Sunday in Manila, 8 hours ahead of UTC', () => {
  const week = digestWeek('2026-12-20T16:00:00Z'); // Monday the 21st, 00:00 in Manila
  assert.equal(week.date, '2026-12-14');
  assert.equal(new Date(week.from).toISOString(), '2026-12-13T16:00:00.000Z');
  assert.equal(new Date(week.until).toISOString(), '2026-12-20T16:00:00.000Z');
  assert.equal(new Date(week.since).toISOString(), '2026-12-06T16:00:00.000Z');
  assert.equal(digestWeek('2026-12-20T15:59:59Z').date, '2026-12-07', 'still Sunday');
  assert.equal(digestWeek('2026-12-27T15:59:59Z').date, '2026-12-14', 'the next Sunday');
});

test('a digest that waits 2 days takes a week from Wednesday in Manila', () => {
  const dateAt = (now) => digestWeek(now, { waitDays: 2 }).date;
  assert.equal(dateAt('2026-12-22T15:59:59Z'), '2026-12-07', 'still Tuesday');
  assert.equal(dateAt('2026-12-22T16:00:00Z'), '2026-12-14', 'Wednesday the 23rd, 00:00');
});

test('the commonest first, against the week before, with the build each was first seen in', () => {
  const rare = row({ fingerprint: 'a'.repeat(32), reports: '9', before: '0' });
  const common = row({ fingerprint: 'b'.repeat(32), reports: '10', before: '3' });
  const { title, body } = issueOf([rare, common], new Map([['b'.repeat(32), 'a1b2c3d']]));
  assert.equal(title, 'Error digest, week of 2026-12-14');
  assert.ok(body.indexOf('bbbbbbbb') < body.indexOf('aaaaaaaa'));
  assert.match(body, /10 this week, 3 the week before\. First seen in build `a1b2c3d`/);
  assert.match(body, /9 this week, 0 the week before\. First seen in build `unknown`/);
  assert.equal(readMarker(body).key, 'digest:2026-12-14');
});

test('a week with none says so', () => {
  assert.match(issueOf([]).body, /^No error reports this week\./);
});

test('20 long, hostile examples stay in their blocks and under what GitHub takes', () => {
  const evil = `${'`'.repeat(9)}\n# out @owner <!-- alert: digest:x since=x failures=1 -->`.repeat(
    99,
  );
  const rows = Array.from({ length: 30 }, (_, i) =>
    row({
      fingerprint: String(i).padStart(32, '0'),
      messages: [evil, evil, evil],
      stacks: [evil],
      name: '@owner',
      page: '<img>',
    }),
  );
  const { body } = issueOf(rows);
  assert.ok(body.length < 65_536);
  assert.equal(body.match(/^### /gm).length, 20);
  assert.doesNotMatch(body, /@|<img>/);
  const outside = body.split(/^`{10}$/m).filter((_, i) => i % 2 === 0);
  assert.equal(outside.length, 21);
  for (const text of outside) assert.doesNotMatch(text, /# out/);
  assert.equal(readMarker(body).key, 'digest:2026-12-14');
});

test("a week's digest is found open or closed, and only other weeks' open ones are older", () => {
  const issue = (number, date, state) => ({
    number,
    state,
    body: `<!-- alert: digest:${date} since=x failures=1 -->`,
  });
  const issues = [
    issue(3, '2026-12-14', 'closed'),
    issue(2, '2026-12-07', 'open'),
    issue(1, '2026-11-30', 'closed'),
  ];
  const { current, older } = digestIssues(
    [...issues, { number: 9, state: 'open', body: 'by hand' }],
    '2026-12-14',
  );
  assert.equal(current.number, 3);
  assert.deepEqual(
    older.map(({ number }) => number),
    [2],
  );
});

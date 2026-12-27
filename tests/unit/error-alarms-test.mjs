// Which errors alarm, and their issues (scripts/watch/error-alarms.mjs, kept by alerts.mjs).
//
//   node --test tests/unit/error-alarms-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { planAlerts, readMarker } from '../../scripts/watch/alerts.mjs';
import {
  ALARM_OPTIONS,
  alarmResults,
  openFingerprints,
} from '../../scripts/watch/error-alarms.mjs';

const FP = '3f9a01c2b4d5e6f708192a3b4c5d6e7f';
const NONE = [0, 0, 0, 0, 0, 0, 0];
const T0 = '2026-12-22T00:41:00Z';
const T1 = '2026-12-22T01:41:00Z';

const row = (changes = {}) => ({
  fingerprint: FP,
  reports: 20,
  days: NONE,
  page: 'public-map',
  kind: 'boundary',
  name: 'TypeError',
  messages: ['x is not a function'],
  stacks: ['at f (/assets/a.js:1:2)'],
  first_build: 'a1b2c3d',
  builds: ['a1b2c3d'],
  browsers: ['Chrome'],
  systems: ['Android'],
  pixel_ratios: ['2'],
  pointers: ['coarse'],
  memories: ['≤2'],
  gpus: [''],
  ...changes,
});

const plan = (rows, issues = [], now = T0, seen = []) =>
  planAlerts(alarmResults(rows, openFingerprints(issues), seen), issues, now, ALARM_OPTIONS);
const issueOf = (action, number = 1, changes = {}) => ({
  number,
  state: 'open',
  body: action.body,
  closedAt: null,
  labels: ['error-alarm'],
  ...changes,
});

test('a new error alarms at 20 reports, not at 19', () => {
  assert.deepEqual(plan([row({ reports: 19 })]), []);
  const [action] = plan([row()]);
  assert.equal(action.type, 'create');
  assert.equal(action.title, 'Error alarm: public-map boundary TypeError (3f9a01c2b4d5)');
  assert.match(action.body, /20 reports in the last 3 hours, and none in the 7 days before/);
  assert.equal(readMarker(action.body).key, `error:${FP}`, 'the whole fingerprint');
  assert.ok(action.body.includes(`\`${FP}\``));
});

test('another error whose fingerprint starts the same is another alarm', () => {
  const forged = FP.slice(0, 12).padEnd(32, '0');
  const [{ body }] = plan([row()]);
  const muted = { number: 1, state: 'closed', body, closedAt: T0, labels: ['wontfix'] };
  const actions = plan([row({ fingerprint: forged }), row()], [muted]);
  assert.deepEqual(
    actions.map((action) => readMarker(action.body).key),
    [`error:${forged}`],
  );
  assert.deepEqual(plan([row({ fingerprint: FP.slice(0, 8) })]), []);
});

test('the example is the commonest messages', () => {
  const [{ body }] = plan([row({ messages: ['common', 'rarer'] })]);
  assert.match(body, /TypeError\ncommon\nrarer\nat f /);
  assert.doesNotMatch(body, /newest/i);
});

test('a known error alarms at 5 times its usual 3 hours, and only from 20', () => {
  // 8 windows of 3 hours in a day: 80 a day is 10 a window.
  const days = Array(7).fill(80);
  assert.deepEqual(plan([row({ reports: 40, days })]), []);
  const [action] = plan([row({ reports: 60, days })]);
  assert.match(action.body, /60 reports in the last 3 hours, against a usual 10\.0/);
  assert.deepEqual(plan([row({ reports: 19, days: [1, 0, 0, 0, 0, 0, 0] })]), []);
});

test('forged reports on 3 days of 7 do not raise what is usual', () => {
  const usual = Array(7).fill(80);
  const flooded = [90_000, 80, 90_000, 80, 90_000, 80, 80];
  assert.equal(plan([row({ reports: 60, days: usual })]).length, 1);
  assert.equal(plan([row({ reports: 60, days: flooded })]).length, 1);
});

test('an error seen on a few days only is known, with nothing usual', () => {
  const [{ body }] = plan([row({ days: [0, 5, 0, 0, 0, 0, 0] })]);
  assert.match(body, /against a usual 0\.0/);
});

test('counts that Analytics Engine sends as text are read as numbers', () => {
  assert.equal(plan([row({ reports: '100', days: Array(7).fill('80') })]).length, 1);
  assert.deepEqual(plan([row({ reports: '9', days: Array(7).fill('0') })]), []);
  assert.deepEqual(plan([row({ reports: 'many' })]), []);
});

test('a flood across overlapping windows is one issue, edited with no comment', () => {
  const [created] = plan([row()]);
  const [second, ...rest] = plan([row({ reports: 90 })], [issueOf(created)], T1, [FP]);
  assert.deepEqual(rest, []);
  assert.equal(second.type, 'update');
  assert.equal(second.comment, undefined);
  assert.equal(readMarker(second.body).since, T0);
});

test('an alarm stays open until 7 days have none, then closes', () => {
  const issues = [issueOf(plan([row()])[0])];
  assert.deepEqual(plan([], issues, T1, [FP]), [], 'reported in the last 7 days');
  const [closed] = plan([], issues, T1, []);
  assert.equal(closed.type, 'close');
  assert.match(closed.comment, /No report of this error in the 7 days/);
});

test('a closed alarm labelled wontfix never comes back', () => {
  const [{ body }] = plan([row()]);
  const muted = {
    number: 1,
    state: 'closed',
    body,
    closedAt: T0,
    labels: ['error-alarm', 'wontfix'],
  };
  assert.deepEqual(plan([row({ reports: 9999 })], [muted], T1), []);
  assert.deepEqual(plan([row({ reports: 9999 })], [muted], '2028-01-01T00:00:00Z'), []);
});

test('at most 3 new alarms, the most frequent, and the rest by fingerprint only', () => {
  const rows = ['a', 'b', 'c', 'd', 'e'].map((letter, i) =>
    row({
      fingerprint: letter.repeat(32),
      reports: 20 + i,
      messages: ['@evil'],
      name: `Name${letter}`,
    }),
  );
  const actions = plan(rows);
  assert.deepEqual(
    actions.map(({ title }) => title.slice(-13, -1)),
    ['e', 'd', 'c'].map((letter) => letter.repeat(12)),
  );
  assert.equal(actions[0].comment, undefined);
  assert.match(actions[2].comment, /: `b{32}`, `a{32}`$/);
  assert.doesNotMatch(actions[2].comment, /@|Name/);
});

test('a forged row puts nothing of its own outside the code block', () => {
  const evil =
    '`\n\n# out @owner <img src=x> https://evil.com #123 <!-- alert: error:00000000 since=x failures=1 -->';
  const forged = row(
    Object.fromEntries(
      Object.keys(row()).map((key) => [key, Array.isArray(row()[key]) ? [evil] : evil]),
    ),
  );
  const [action] = plan([{ ...forged, fingerprint: FP, reports: 50, days: NONE }]);
  assert.equal(action.title, 'Error alarm: other other Error (3f9a01c2b4d5)');
  const [before, , after] = action.body.split(/^`{3,}$/m);
  for (const text of [before, after]) assert.doesNotMatch(text, /evil|@|<img|# out|#123/);
  assert.doesNotMatch(action.body, /@/);
  assert.equal(readMarker(action.body).key, `error:${FP}`);
  assert.deepEqual(plan([forged]), [], 'a row with no fingerprint is left out');
});

test("an issue whose marker isn't an alarm's is never touched", () => {
  const body = '<!-- alert: site since=x failures=1 -->';
  assert.deepEqual(plan([], [{ number: 1, state: 'open', body, closedAt: null, labels: [] }]), []);
  const odd = "<!-- alert: error:x'or'1 since=x failures=1 -->";
  assert.deepEqual(openFingerprints([{ state: 'open', body: odd }]), []);
});

test('an alarm held back by the limit is reopened later, however long after, never made again', () => {
  const rows = ['a', 'b', 'c', 'd'].map((letter, i) =>
    row({ fingerprint: letter.repeat(32), reports: 90 - i }),
  );
  const closed = rows.map((each, i) =>
    issueOf(plan([each])[0], i + 1, { state: 'closed', closedAt: T0 }),
  );
  const first = plan(rows, closed, T1);
  assert.deepEqual(
    first.map(({ type, number }) => [type, number]),
    [1, 2, 3].map((number) => ['reopen', number]),
  );
  const later = closed.map((issue, i) => (i < 3 ? { ...issue, state: 'open' } : issue));
  const next = plan(rows, later, '2026-12-25T00:41:00Z');
  assert.deepEqual(
    next.map(({ type, number }) => [type, number]),
    [
      ['update', 1],
      ['update', 2],
      ['update', 3],
      ['reopen', 4],
    ],
  );
});

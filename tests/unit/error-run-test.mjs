// A whole run of the error reports (scripts/watch/error-run.mjs) with Cloudflare and GitHub faked:
// what is asked, what is written, and that a dry run writes nothing. And its workflow's limits.
//
//   node --test tests/unit/error-run-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { errorReader } from '../../scripts/watch/error-query.mjs';
import { checkErrorReports } from '../../scripts/watch/error-reports-alert.mjs';
import { NO_ISSUES, dryRunOf, runErrorReports } from '../../scripts/watch/error-run.mjs';
import { gitHub } from '../../scripts/watch/github.mjs';
import { writePace } from '../../scripts/watch/write-pace.mjs';

const NOW = '2026-12-22T00:41:00Z';
const TOKEN = 'made-up-read-token';
const FP = '3f9a01c2b4d5e6f708192a3b4c5d6e7f';
const ROW = {
  fingerprint: FP,
  reports: 25,
  before: 0,
  ...Object.fromEntries([1, 2, 3, 4, 5, 6, 7].map((day) => [`day_${day}`, 0])),
  page: 'public-map',
  kind: 'error',
  name: 'TypeError',
  messages: ['::error::x @owner'],
  stacks: [''],
};

/** Cloudflare's SQL API, answering each query from `answers` by a word in it. */
function cloudflare({ tables = ['para_errors'], rows = [ROW], status = 200 } = {}) {
  const queries = [];
  const fetchImpl = async (url, { headers, body }) => {
    queries.push({ url, body, headers });
    if (status !== 200) return new Response('no', { status });
    const data = body.startsWith('SHOW TABLES') ? tables.map((dataset) => ({ dataset })) : rows;
    return Response.json({ data });
  };
  const read = (source = 'production') =>
    errorReader({ accountId: 'abc', token: TOKEN, source, fetchImpl, retries: { tries: 1 } });
  return { queries, read };
}

function tracker(issues = []) {
  const applied = [];
  return {
    applied,
    alertIssues: async () => issues,
    apply: async (action) => {
      applied.push(action);
      return action.number ?? 100 + applied.length;
    },
  };
}

const quiet = () => undefined;

test('a run reads production alone and writes the alarm and the digest', async () => {
  const { queries, read } = cloudflare();
  const alarms = tracker();
  const digests = tracker([
    { number: 7, state: 'open', body: '<!-- alert: digest:2026-12-07 since=x failures=1 -->' },
  ]);
  await runErrorReports({ reader: read(), alarms, digests, now: NOW, log: quiet });
  assert.deepEqual(
    alarms.applied.map(({ type }) => type),
    ['create'],
  );
  assert.deepEqual(
    digests.applied.map(({ type }) => type),
    ['create', 'close'],
  );
  assert.equal(digests.applied[1].comment, "The next week's digest is #101.");
  assert.equal(queries.length, 4);
  for (const { url, headers, body } of queries) {
    assert.equal(url, 'https://api.cloudflare.com/client/v4/accounts/abc/analytics_engine/sql');
    assert.equal(headers.Authorization, `Bearer ${TOKEN}`);
    if (!body.startsWith('SHOW'))
      assert.match(body, /FROM para_errors\nWHERE blob1 = 'production' AND /);
    assert.doesNotMatch(body, /\bcount\(/i, 'rows are never counted: they are sampled');
  }
});

test('before the first report there is nothing to query, and no digest', async () => {
  const { queries, read } = cloudflare({ tables: ['para_errors_preview'] });
  const digests = tracker();
  await runErrorReports({ reader: read(), alarms: tracker(), digests, now: NOW, log: quiet });
  assert.equal(queries.length, 1);
  assert.deepEqual(digests.applied, []);
});

test('an open alarm is asked about by its fingerprint', async () => {
  const { queries, read } = cloudflare({ rows: [] });
  const body = `<!-- alert: error:${FP} since=x failures=1 -->`;
  const alarms = tracker([{ number: 1, state: 'open', body, labels: [] }]);
  await runErrorReports({ reader: read(), alarms, digests: tracker(), now: NOW, log: quiet });
  assert.ok(queries.some((query) => query.body.includes(`index1 IN ('${FP}')`)));
  assert.deepEqual(
    alarms.applied.map(({ type }) => type),
    ['close'],
  );
});

const fingerprint = (n) => String(n).padStart(32, '0');
const openAlarm = (n) => ({
  number: n,
  state: 'open',
  body: `<!-- alert: error:${fingerprint(n)} since=x failures=1 -->`,
  labels: [],
});
// Those seen in the last 7 days are the rows themselves, so an open alarm with no row closes.

test('new alarms come first, then the digest, then the open ones, and closing last', async () => {
  const rows = [2, 3, 900].map((n) => ({ ...ROW, fingerprint: fingerprint(n) }));
  const { read } = cloudflare({ rows });
  const order = [];
  const noted = (name, issues) => ({
    alertIssues: async () => issues,
    apply: async (action) => {
      order.push(`${name} ${action.type}`);
      return action.number ?? 1000;
    },
  });
  const digest = { ...openAlarm(5), body: '<!-- alert: digest:2026-12-07 since=x failures=1 -->' };
  await runErrorReports({
    reader: read(),
    alarms: noted('alarm', [1, 2, 3].map(openAlarm)),
    digests: noted('digest', [digest]),
    now: NOW,
    log: quiet,
  });
  assert.deepEqual(order, [
    'alarm create',
    'digest create',
    'alarm update',
    'alarm update',
    'alarm close',
    'digest close',
  ]);
});

test('a flood of open alarms is cut to 60 writes a run, with room left for closing', async () => {
  const loud = Array.from({ length: 200 }, (_, i) => i + 1);
  const { read } = cloudflare({ rows: loud.map((n) => ({ ...ROW, fingerprint: fingerprint(n) })) });
  const alarms = tracker(Array.from({ length: 300 }, (_, i) => openAlarm(i + 1)));
  const digests = tracker();
  const lines = [];
  const log = (line) => lines.push(line);
  await runErrorReports({ reader: read(), alarms, digests, now: NOW, log });
  const writes = [...alarms.applied, ...digests.applied].reduce(
    (sum, { comment }) => sum + (comment ? 2 : 1),
    0,
  );
  assert.ok(writes <= 60 && writes >= 59, String(writes));
  assert.equal(digests.applied.length, 1);
  assert.equal(alarms.applied.filter(({ type }) => type === 'update').length, 30);
  assert.ok(alarms.applied.some(({ type }) => type === 'close'));
  assert.ok(lines.some((line) => /left for the next run/.test(line)));
});

test('writes to GitHub wait a second after the one before, across labels; reads do not', async (t) => {
  let clock = 0;
  const waits = [];
  const sleep = async (ms) => {
    waits.push(ms);
    clock += ms;
  };
  const beforeWrite = writePace({ now: () => clock, sleep });
  t.mock.method(globalThis, 'fetch', async () => Response.json([]));
  const [one, two] = ['error-alarm', 'error-digest'].map((label) =>
    gitHub({ repository: 'a/b', token: 'x', label, beforeWrite }),
  );
  await one.alertIssues();
  await one.apply({ type: 'update', number: 1, body: 'b' });
  await two.alertIssues();
  await two.apply({ type: 'close', number: 2, comment: 'c' });
  assert.deepEqual(waits, [1000, 1000]);
});

test('a dry run prints, writes nothing, and prints no command to the runner', async () => {
  const { read } = cloudflare({ tables: ['para_errors_preview'] });
  const lines = [];
  const log = (text) => lines.push(...text.split('\n'));
  const real = tracker();
  await runErrorReports({
    reader: read('preview'),
    alarms: dryRunOf(real, log),
    digests: dryRunOf(NO_ISSUES, log),
    now: NOW,
    log,
  });
  assert.deepEqual(real.applied, []);
  assert.ok(
    lines.includes('Would create #new: Error alarm: public-map error TypeError (3f9a01c2b4d5)'),
  );
  assert.ok(lines.includes('| ::error::x ＠owner'));
  assert.ok(lines.every((line) => !line.trim().startsWith('::')));
});

test('a refused token or a failed query fails the run without naming the token', async () => {
  for (const status of [401, 403, 500]) {
    const { read } = cloudflare({ status });
    const run = { reader: read(), alarms: tracker(), digests: tracker(), now: NOW, log: quiet };
    await assert.rejects(runErrorReports(run), (error) => {
      assert.match(error.message, new RegExp(String(status)));
      return !error.message.includes(TOKEN);
    });
  }
});

test('an answer cut short fails the run without quoting a row', async () => {
  const fetchImpl = async () => new Response('{"data":[{"messages":"a made-up row"');
  const options = { accountId: 'abc', token: TOKEN, fetchImpl, retries: { tries: 1 } };
  const reader = errorReader({ ...options, source: 'production' });
  await assert.rejects(reader.hasReports(), (error) => {
    assert.match(error.message, /not JSON/);
    return !error.message.includes('made-up');
  });
});

test('with no token the script says so in one line and ends green', () => {
  const script = fileURLToPath(new URL('../../scripts/watch/errors.mjs', import.meta.url));
  for (const secrets of [{}, { CLOUDFLARE_ANALYTICS_TOKEN: '', CLOUDFLARE_ACCOUNT_ID: 'abc' }]) {
    const env = { PATH: process.env.PATH, SystemRoot: process.env.SystemRoot, ...secrets };
    const { status, stdout } = spawnSync(process.execPath, [script], { env, encoding: 'utf8' });
    assert.equal(status, 0);
    assert.match(stdout, /^::notice::CLOUDFLARE_ANALYTICS_TOKEN .*\n$/);
  }
});

test("a label's issues are read to the last page, and made under that label", async (t) => {
  const calls = [];
  const page = (n) =>
    Array.from({ length: n }, (_, i) => ({
      number: i,
      state: 'open',
      labels: [{ name: 'wontfix' }],
    }));
  t.mock.method(globalThis, 'fetch', async (url, { method, body }) => {
    calls.push({ method, url, body: body && JSON.parse(body) });
    if (method === 'POST') return Response.json({ number: 5 });
    if (url.includes('/labels/')) return new Response('', { status: 404 });
    return Response.json(page(url.endsWith('&page=1') ? 100 : 3));
  });
  const github = gitHub({ repository: 'a/b', token: 'x', label: 'error-alarm' });
  const issues = await github.alertIssues({ everyPage: true });
  assert.equal(issues.length, 103);
  assert.deepEqual(issues[0].labels, ['wontfix']);
  assert.equal((await github.alertIssues()).length, 100, 'the watch reads one page');
  assert.ok(calls.every(({ url }) => url.includes('labels=error-alarm&')));
  assert.equal(await github.apply({ type: 'create', title: 't', body: 'b', comment: 'c' }), 5);
  const posts = calls.filter(({ method }) => method === 'POST');
  assert.equal(posts[0].body.name, 'error-alarm');
  assert.deepEqual(posts[1].body.labels, ['error-alarm']);
  assert.match(posts[2].url, /\/issues\/5\/comments$/);
});

test('the watch alerts once the error reports have not run for 12 hours', () => {
  const run = (hours, event = 'schedule') => ({
    conclusion: 'success',
    event,
    created_at: new Date(Date.parse(NOW) - hours * 3_600_000).toISOString(),
  });
  assert.equal(checkErrorReports([run(7)], NOW).ok, true);
  assert.equal(checkErrorReports([run(13)], NOW).ok, false);
  assert.equal(checkErrorReports([run(1, 'pull_request'), run(13)], NOW).ok, false);
  assert.equal(checkErrorReports([], NOW).ok, true, 'before its first run');
});

test('the workflow writes from main alone, and no value reaches a shell', () => {
  const path = new URL('../../.github/workflows/error-reports.yml', import.meta.url);
  const text = readFileSync(path, 'utf8').replace(/^\s*#.*\n/gm, '');
  assert.doesNotMatch(text, /pull_request_target|workflow_run/);
  assert.match(text, /^permissions: \{\}$/m);
  for (const run of text.match(/^\s*(?:- )?run:.*$/gm))
    assert.match(run, /run: node scripts\/watch\/[\w-]+\.mjs$/);
  const jobs = Object.fromEntries(
    text
      .split(/^jobs:\n/m)[1]
      .split(/^ {2}(?=\S)/m)
      .filter(Boolean)
      .map((job) => [job.split(':')[0], job]),
  );
  assert.deepEqual(Object.keys(jobs), ['issues', 'dry-run', 'alert']);
  assert.match(
    jobs.issues,
    /github\.event_name != 'pull_request' && github\.ref == 'refs\/heads\/main'/,
  );
  assert.match(jobs['dry-run'], /head\.repo\.full_name == github\.repository/);
  assert.doesNotMatch(jobs['dry-run'], /issues: write|ERRORS_WRITE/);
  assert.doesNotMatch(jobs.alert, /CLOUDFLARE/);
});

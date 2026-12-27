// The watch's issue logic (scripts/watch/alerts.mjs): one issue per problem, updated while it
// lasts, closed when it passes, reopened when it flaps.
//
//   node --test tests/unit/watch-alerts-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planAlerts, readMarker, runbookLink } from '../../scripts/watch/alerts.mjs';

const down = {
  key: 'site',
  title: 'Alert: the site is down',
  ok: false,
  answer: '503',
  hint: 'Look',
  runbook: runbookLink('the-map-is-blank'),
};
const up = { key: 'site', title: 'Alert: the site is down', ok: true };

// A fake issue tracker: applies the plan the way scripts/watch/github.mjs does.
function tracker() {
  const issues = [];
  return {
    issues,
    run(results, now) {
      const actions = planAlerts(results, issues, now);
      for (const action of actions) {
        if (action.type === 'create') {
          issues.push({
            number: issues.length + 1,
            state: 'open',
            body: action.body,
            closedAt: null,
          });
          continue;
        }
        const issue = issues.find((each) => each.number === action.number);
        if (action.body) issue.body = action.body;
        issue.state = action.type === 'close' ? 'closed' : 'open';
        issue.closedAt = action.type === 'close' ? now : null;
      }
      return actions;
    },
  };
}

test('down opens one issue with what failed, the answer and the first thing to try', () => {
  const { issues, run } = tracker();
  const [action] = run([down], '2026-10-28T00:00:00Z');
  assert.equal(action.type, 'create');
  assert.equal(action.title, 'Alert: the site is down');
  assert.match(action.body, /503/);
  assert.match(action.body, /Look/);
  assert.match(action.body, /operations\.md#the-map-is-blank/);
  assert.equal(issues.length, 1);
  assert.deepEqual(readMarker(issues[0].body), {
    key: 'site',
    since: '2026-10-28T00:00:00Z',
    failures: 1,
  });
});

test('still down updates the same issue and never opens a second one', () => {
  const { issues, run } = tracker();
  run([down], '2026-10-28T00:00:00Z');
  const [second] = run([down], '2026-10-28T00:15:00Z');
  const [third] = run([down], '2026-10-28T00:30:00Z');
  assert.equal(second.type, 'update');
  assert.equal(second.comment, undefined, 'a state that lasts is not an email every 15 minutes');
  assert.equal(third.number, 1);
  assert.equal(issues.length, 1);
  assert.deepEqual(readMarker(issues[0].body), {
    key: 'site',
    since: '2026-10-28T00:00:00Z',
    failures: 3,
  });
});

test('back up closes the issue with a comment', () => {
  const { issues, run } = tracker();
  run([down], '2026-10-28T00:00:00Z');
  const [action] = run([up], '2026-10-28T00:15:00Z');
  assert.equal(action.type, 'close');
  assert.match(action.comment, /Passing again/);
  assert.equal(issues[0].state, 'closed');
});

test('passing with nothing open does nothing', () => {
  const { run } = tracker();
  assert.deepEqual(run([up], '2026-10-28T00:00:00Z'), []);
});

test('flapping within a day reopens the same issue instead of opening another', () => {
  const { issues, run } = tracker();
  run([down], '2026-10-28T00:00:00Z');
  run([up], '2026-10-28T00:15:00Z');
  const [action] = run([down], '2026-10-28T00:30:00Z');
  run([up], '2026-10-28T00:45:00Z');
  run([down], '2026-10-28T01:00:00Z');
  assert.equal(action.type, 'reopen');
  assert.match(action.comment, /Failing again/);
  assert.equal(issues.length, 1);
  assert.equal(issues[0].state, 'open');
});

test('down again after more than a day opens a fresh issue', () => {
  const { issues, run } = tracker();
  run([down], '2026-10-28T00:00:00Z');
  run([up], '2026-10-28T00:15:00Z');
  const [action] = run([down], '2026-10-30T00:00:00Z');
  assert.equal(action.type, 'create');
  assert.equal(issues.length, 2);
});

test('each problem has its own issue, and a skipped check leaves its issue alone', () => {
  const { issues, run } = tracker();
  const tiles = { key: 'tiles', title: 'Alert: tiles', ok: false, answer: '429' };
  run([down, tiles], '2026-10-28T00:00:00Z');
  assert.equal(issues.length, 2);
  const actions = run([up], '2026-10-28T00:15:00Z');
  assert.deepEqual(
    actions.map((action) => [action.type, action.number]),
    [['close', 1]],
  );
  assert.equal(issues[1].state, 'open');
});

test('a failed run comments on every new failure, naming the run', () => {
  const { issues, run } = tracker();
  const failed = (id) => ({
    key: 'run:backup.yml',
    title: 'Alert: the Backup run failed',
    ok: false,
    answer: `Run https://github.com/ParaOrg/Para/actions/runs/${id} failed.`,
    isEvent: true,
  });
  run([failed(1)], '2026-10-28T00:00:00Z');
  const [action] = run([failed(2)], '2026-10-29T00:00:00Z');
  assert.equal(action.type, 'update');
  assert.match(action.comment, /runs\/2 failed/);
  assert.equal(issues.length, 1);
});

test("an issue without the marker, or someone else's, is never touched", () => {
  const issues = [{ number: 7, state: 'open', body: 'Hand-written alert', closedAt: null }];
  const [action] = planAlerts([up, down], issues, '2026-10-28T00:00:00Z');
  assert.equal(action.type, 'create');
});

test('a red staging run opens its issue labelled for triage; a later green one closes it', () => {
  const red = {
    key: 'staging:.github/workflows/ci.yml',
    title: 'Staging is red: the CI run failed',
    ok: false,
    answer: 'Run https://example.test/runs/1 failed on staging at abc1234.',
    isEvent: true,
    labels: ['needs-triage'],
  };
  const [opened] = planAlerts([red], [], '2026-11-10T00:00:00Z');
  assert.equal(opened.type, 'create');
  assert.deepEqual(opened.labels, ['needs-triage']);
  const issue = { number: 7, state: 'open', body: opened.body, closedAt: null };
  const [closed] = planAlerts([{ ...red, ok: true }], [issue], '2026-11-10T01:00:00Z');
  assert.equal(closed.type, 'close');
  // The watch's own alerts get no extra label.
  const [plain] = planAlerts([{ ...red, labels: undefined }], [], '2026-11-10T00:00:00Z');
  assert.equal('labels' in plain, false);
});

// The options the error alarms use (scripts/watch/error-alarms.mjs).
const failing = (key) => ({ key, title: key, ok: false, answer: 'x' });
const NOW = '2026-12-22T00:00:00Z';

test('a closed issue with the muted label is never reopened, nor its problem opened again', () => {
  const [{ body }] = planAlerts([down], [], NOW);
  const closed = { number: 3, state: 'closed', body, closedAt: '2026-12-21T23:00:00Z' };
  const muted = { ...closed, labels: ['alert', 'wontfix'] };
  const newer = { ...closed, number: 4, closedAt: '2026-12-21T23:30:00Z', labels: ['alert'] };
  assert.deepEqual(planAlerts([down], [muted], NOW, { mutedLabel: 'wontfix' }), []);
  assert.deepEqual(
    planAlerts([down], [muted], '2028-01-01T00:00:00Z', { mutedLabel: 'wontfix' }),
    [],
  );
  assert.deepEqual(planAlerts([down], [muted, newer], NOW, { mutedLabel: 'wontfix' }), []);
  // Another problem's mute, another label, and the watch, which mutes nothing.
  assert.equal(
    planAlerts([failing('x')], [muted], NOW, { mutedLabel: 'wontfix' })[0].type,
    'create',
  );
  assert.equal(planAlerts([down], [newer], NOW, { mutedLabel: 'wontfix' })[0].type, 'reopen');
  assert.equal(planAlerts([down], [muted], NOW)[0].type, 'reopen');
});

test('at most maxOpens new issues a run, the rest named in a comment on the last', () => {
  const results = ['a', 'b', 'c', 'd', 'e'].map(failing);
  const actions = planAlerts(results, [], NOW, { maxOpens: 3 });
  assert.deepEqual(
    actions.map(({ type, title }) => [type, title]),
    [
      ['create', 'a'],
      ['create', 'b'],
      ['create', 'c'],
    ],
  );
  assert.deepEqual(
    actions.map(({ comment }) => comment),
    [undefined, undefined, 'Waiting for the next run: d, e'],
  );
  const issues = actions.map(({ body }, i) => ({
    number: i + 1,
    state: 'open',
    body,
    closedAt: null,
  }));
  const next = planAlerts(results, issues, NOW, { maxOpens: 3 });
  assert.deepEqual(
    next.map(({ type }) => type),
    ['update', 'update', 'update', 'create', 'create'],
  );
  assert.ok(next.every(({ comment }) => comment === undefined));
  assert.equal(planAlerts(results, [], NOW).length, 5, 'the watch has no limit');
});

test('a reopened issue counts toward maxOpens, and its comment can carry the rest', () => {
  const closed = ['a', 'b'].map((key, i) => {
    const [{ body }] = planAlerts([failing(key)], [], NOW);
    return { number: i + 1, state: 'closed', body, closedAt: NOW };
  });
  const results = ['x', 'a', 'b', 'c'].map(failing);
  const actions = planAlerts(results, closed, NOW, { maxOpens: 3 });
  assert.deepEqual(
    actions.map(({ type }) => type),
    ['create', 'reopen', 'reopen'],
  );
  assert.match(actions[2].comment, /^Failing again at .*\n\nWaiting for the next run: c$/);
  const one = planAlerts(results, closed, NOW, { maxOpens: 1 });
  assert.deepEqual(
    one.map(({ type, comment }) => [type, comment]),
    [['create', 'Waiting for the next run: a, b, c']],
  );
});

test("an issue's own marker is its last, whatever it quotes before it", () => {
  const forged = { ...down, answer: '<!-- alert: other since=x failures=9 -->' };
  const [{ body }] = planAlerts([forged], [], NOW);
  assert.equal(readMarker(body).key, 'site');
});

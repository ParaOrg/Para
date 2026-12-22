// What to do to the `alert` issues, given what the checks found. Pure: no network, no clock,
// so the unit checks can feed it a site that goes down, comes back, stays down or flaps.
//
// One problem is one issue. The issue carries its problem's key in a hidden marker, so a
// later run finds it again whatever the title says, and never opens a second one.

import { alertBody, readMarker } from './alert-body.mjs';

export { readMarker };

export const ALERT_LABEL = 'alert';

// A problem that comes back within a day reopens its old issue instead of opening a new
// one, so a flapping check is one thread, not a new email each time.
export const REOPEN_WITHIN_MS = 24 * 60 * 60 * 1000;

// The runbooks in docs/operations.md, on main: what is live is what an alert is about.
const RUNBOOKS = 'https://github.com/ParaOrg/Para/blob/main/docs/operations.md';

/** The link to one runbook section of docs/operations.md, by its heading's anchor. */
export function runbookLink(anchor) {
  return `${RUNBOOKS}#${anchor}`;
}

/**
 * @typedef {object} CheckResult
 * @property {string} key Stable name of the problem, e.g. `site` or `run:backup.yml`.
 * @property {string} title The issue's title.
 * @property {boolean} ok
 * @property {string} [answer] What came back, for a failure.
 * @property {string} [hint] The first thing to try, for a failure.
 * @property {string} [runbook] The runbook's link, from `runbookLink`.
 * @property {boolean} [isEvent] A failed run, not a state: each one is worth a comment.
 * @property {string[]} [labels] Labels beside `alert` for a new issue, e.g. `needs-triage`.
 */

/**
 * @typedef {object} AlertIssue
 * @property {number} number
 * @property {'open' | 'closed'} state
 * @property {string} body
 * @property {string | null} closedAt
 * @property {string[]} [labels]
 */

/**
 * @typedef {object} PlanOptions How another set of issues differs from the watch's.
 * @property {string} [mutedLabel] A closed issue with it is never reopened or opened again.
 * @property {number} [maxCreates] The most new issues in one run; the rest wait for the next.
 * @property {Partial<typeof WATCH_WORDING>} [wording]
 */

const WATCH_WORDING = {
  body: alertBody,
  passing: (now) => `Passing again at ${now}.`,
  failingAgain: (now) => `Failing again at ${now}, within a day of passing.`,
  /** On the last new issue, when there were more than `maxCreates`. */
  leftOver: (results) => `Waiting for the next run: ${results.map(({ key }) => key).join(', ')}`,
};

function findIssue(issues, key, state) {
  return issues
    .filter((issue) => issue.state === state && readMarker(issue.body)?.key === key)
    .sort((a, b) => a.number - b.number)[0];
}

function lastClosed(issues, key) {
  return issues
    .filter((issue) => issue.state === 'closed' && readMarker(issue.body)?.key === key)
    .sort((a, b) => Date.parse(b.closedAt ?? '') - Date.parse(a.closedAt ?? ''))[0];
}

/**
 * The actions that bring the alert issues in line with the results. A key with no result
 * (a check skipped this run) leaves its issue as it is.
 *
 * @param {CheckResult[]} results
 * @param {AlertIssue[]} issues Every issue of the label, open or recently closed.
 * @param {string} now ISO time of this run.
 * @param {PlanOptions} [options]
 */
export function planAlerts(results, issues, now, options = {}) {
  const { mutedLabel, maxCreates = Infinity } = options;
  const wording = { ...WATCH_WORDING, ...options.wording };
  const isMuted = (key) =>
    issues.some(
      ({ state, body, labels }) =>
        state === 'closed' && labels?.includes(mutedLabel) && readMarker(body)?.key === key,
    );
  const actions = [];
  const creates = [];
  const leftOver = [];
  for (const result of results) {
    const open = findIssue(issues, result.key, 'open');
    if (result.ok) {
      if (open) {
        actions.push({ type: 'close', number: open.number, comment: wording.passing(now) });
      }
      continue;
    }
    if (open) {
      const marker = readMarker(open.body);
      const failures = (marker?.failures ?? 0) + 1;
      const body = wording.body(result, marker?.since ?? now, failures, now);
      const comment = result.isEvent ? `Failed again at ${now}: ${result.answer}` : undefined;
      actions.push({ type: 'update', number: open.number, body, comment });
      continue;
    }
    if (isMuted(result.key)) continue;
    const closed = lastClosed(issues, result.key);
    const closedAgo = closed ? Date.parse(now) - Date.parse(closed.closedAt ?? '') : Infinity;
    if (closed && closedAgo <= REOPEN_WITHIN_MS) {
      const body = wording.body(result, now, 1, now);
      const comment = wording.failingAgain(now);
      actions.push({ type: 'reopen', number: closed.number, body, comment });
      continue;
    }
    if (creates.length >= maxCreates) {
      leftOver.push(result);
      continue;
    }
    const create = {
      type: 'create',
      title: result.title,
      body: wording.body(result, now, 1, now),
      ...(result.labels && { labels: result.labels }),
    };
    creates.push(create);
    actions.push(create);
  }
  const lastCreate = creates.at(-1);
  if (lastCreate && leftOver.length > 0) lastCreate.comment = wording.leftOver(leftOver);
  return actions;
}

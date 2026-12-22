// One run of the error reports: reads, decides, then writes the alarms' issues and, when the last
// week has none yet, its digest. Everything it talks to is handed in, so the unit checks can run it.

import { planAlerts } from './alerts.mjs';
import {
  ALARM_OPTIONS,
  MIN_REPORTS,
  alarmResults,
  alarmTimes,
  openFingerprints,
} from './error-alarms.mjs';
import { DIGEST_ERRORS, digestIssue, digestIssues, digestWeek } from './error-digest.mjs';
import { logText } from './error-text.mjs';

// GitHub takes 500 issues and comments an hour. The open alarms' new counts get half a run's
// writes, so a flood of them can't keep a quiet alarm from closing.
const MAX_WRITES = 60;
const MAX_UPDATES = 30;

/** A label's issues that are never read or written: a dry run of the previews' reports. */
export const NO_ISSUES = { alertIssues: async () => [], apply: async () => undefined };

/** `tracker`, reading its issues and printing what it would write. */
export function dryRunOf(tracker, log) {
  return {
    alertIssues: tracker.alertIssues,
    apply: async (action) => {
      log(
        `Would ${action.type} #${action.number ?? 'new'}${action.title ? `: ${action.title}` : ''}`,
      );
      for (const text of [action.body, action.comment]) if (text) log(logText(text));
      return action.number ?? 'new';
    },
  };
}

/** A run's writes to GitHub, counted: a comment is a second one beside its action's own. */
function writeBudget(log) {
  let left = MAX_WRITES;
  let skipped = 0;
  return {
    /** Applies the actions in order while the run has writes left; answers the last issue's number. */
    async spend(tracker, actions, what) {
      let number;
      for (const action of actions) {
        const writes = action.comment ? 2 : 1;
        if (writes > left) {
          skipped += 1;
          continue;
        }
        left -= writes;
        number = await tracker.apply(action);
        log(`${what}: ${action.type} #${number}`);
      }
      return number;
    },
    skip: (count) => (skipped += count),
    skippedCount: () => skipped,
  };
}

async function planAlarms({ reader, hasReports, alarms, now }) {
  const { from, quietSince } = alarmTimes(now);
  const issues = await alarms.alertIssues({ everyPage: true });
  const open = openFingerprints(issues);
  const rows = hasReports ? await reader.frequent({ from, minReports: MIN_REPORTS }) : [];
  const seen =
    hasReports && open.length > 0
      ? await reader.seen({ fingerprints: open, since: quietSince })
      : [];
  return planAlerts(alarmResults(rows, open, seen), issues, now, ALARM_OPTIONS);
}

/**
 * Writes the last week's digest if it has none yet, so a Monday GitHub skips is made up. Answers
 * what closes the older ones.
 */
async function keepDigest({ reader, digests, now, budget }) {
  const week = digestWeek(now);
  const { current, older } = digestIssues(
    await digests.alertIssues({ everyPage: true }),
    week.date,
  );
  let number = current?.number;
  if (!current) {
    const rows = await reader.commonest({ ...week, limit: DIGEST_ERRORS });
    const firstBuilds =
      rows.length > 0 ? await reader.firstBuilds(rows.map((row) => row.fingerprint)) : new Map();
    const digest = digestIssue(rows, firstBuilds, week.date, now);
    number = await budget.spend(digests, [digest], 'Digest');
  }
  return older.map((issue) => ({
    type: 'close',
    number: issue.number,
    comment: `The next week's digest is #${number}.`,
  }));
}

/**
 * Brings the alarms and the digest in line with the reports. What the owner must hear about comes
 * first, and housekeeping last, so a flood or a failure on the way costs only that.
 */
export async function runErrorReports({ reader, alarms, digests, now, log }) {
  const hasReports = await reader.hasReports();
  if (!hasReports) log('No error report has been kept yet, or none is left.');
  const actions = await planAlarms({ reader, hasReports, alarms, now });
  const ofType = (...types) => actions.filter(({ type }) => types.includes(type));
  const budget = writeBudget(log);
  await budget.spend(alarms, ofType('create', 'reopen'), 'Alarm');
  const oldDigests = hasReports ? await keepDigest({ reader, digests, now, budget }) : [];
  const updates = ofType('update');
  await budget.spend(alarms, updates.slice(0, MAX_UPDATES), 'Alarm');
  budget.skip(Math.max(0, updates.length - MAX_UPDATES));
  await budget.spend(alarms, ofType('close'), 'Alarm');
  await budget.spend(digests, oldDigests, 'Digest');
  const skipped = budget.skippedCount();
  if (skipped > 0) log(`${skipped} changes to issues left for the next run.`);
}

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

async function keepAlarms({ reader, hasReports, alarms, now, log }) {
  const { from, since, quietSince } = alarmTimes(now);
  const issues = await alarms.alertIssues({ everyPage: true });
  const open = openFingerprints(issues);
  const rows = hasReports ? await reader.frequent({ since, from, minReports: MIN_REPORTS }) : [];
  const seen =
    hasReports && open.length > 0
      ? await reader.seen({ fingerprints: open, since: quietSince })
      : [];
  const actions = planAlerts(alarmResults(rows, open, seen), issues, now, ALARM_OPTIONS);
  for (const action of actions) {
    log(`Alarm: ${action.type} #${await alarms.apply(action)}`);
  }
  if (actions.length === 0) log('Alarms: no issue to change.');
}

/** Written by the first run that finds none for the last week, so a Monday GitHub skips is made up. */
async function keepDigest({ reader, digests, now, log }) {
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
    number = await digests.apply(digestIssue(rows, firstBuilds, week.date, now));
    log(`Digest of the week of ${week.date}: #${number}`);
  }
  for (const issue of older) {
    await digests.apply({
      type: 'close',
      number: issue.number,
      comment: `The next week's digest is #${number}.`,
    });
  }
}

/** Brings the alarms and the digest in line with the reports. */
export async function runErrorReports({ reader, alarms, digests, now, log }) {
  const hasReports = await reader.hasReports();
  if (!hasReports) log('No error report has been kept yet, or none is left.');
  await keepAlarms({ reader, hasReports, alarms, now, log });
  if (hasReports) await keepDigest({ reader, digests, now, log });
}

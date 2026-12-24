// The watch's alert about the error reports' own runs (scripts/watch/watch.mjs runs it): with none
// for half a day, an error on commuters' phones would alarm nobody.

import { runbookLink } from './alerts.mjs';
import { checkLastSuccess } from './checks.mjs';

// Asked for every hour, but GitHub has left seven hours between a schedule's runs.
export const ERROR_REPORTS_MAX_AGE_DAYS = 0.5;

const EVENTS = ['schedule', 'workflow_dispatch'];

/** Passes with no run at all: the workflow is new, and its first run may be hours away. */
export function checkErrorReports(runs, now) {
  if (!runs.some((run) => EVENTS.includes(run.event))) {
    return { ok: true, answer: 'No earlier run of the error reports to measure from' };
  }
  return checkLastSuccess(runs, EVENTS, ERROR_REPORTS_MAX_AGE_DAYS, now);
}

export function errorReportsAlert(github, now) {
  return {
    key: 'error-reports-age',
    title: 'Alert: nobody has read the error reports for half a day',
    hint: 'Open the latest "Error reports" run in Actions: a failed run says why. If its schedule is off, press Enable workflow. The reports are kept meanwhile, and the next run reads the last 3 hours.',
    runbook: runbookLink('an-error-alarm-opened'),
    run: async () =>
      checkErrorReports(await github.workflowRuns('error-reports.yml', 'success'), now),
  };
}

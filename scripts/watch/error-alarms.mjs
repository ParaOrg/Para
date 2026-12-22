// Which errors alarm, and what an alarm's issue says. Pure: no network and no clock, like
// alerts.mjs, which keeps the issues. One error is one fingerprint and one issue.

import { markerOf, readMarker } from './alert-body.mjs';
import { runbookLink } from './alerts.mjs';
import {
  buildOf,
  code,
  errorLabel,
  exampleBlock,
  fingerprintOf,
  oneOf,
  shortFingerprint,
} from './error-text.mjs';
import {
  BROWSERS,
  GPU_FAMILIES,
  MEMORIES,
  PIXEL_RATIOS,
  POINTERS,
  SYSTEMS,
} from './error-values.mjs';

const HOUR_MS = 60 * 60 * 1000;

// GitHub runs a schedule hours late, so each run reads three hours: a window that overlaps the run
// before edits the same issue.
export const WINDOW_MS = 3 * HOUR_MS;
/** How long an error must be quiet for its alarm to close. */
export const QUIET_MS = 7 * 24 * HOUR_MS;
export const MIN_REPORTS = 20;
/** A known error alarms at this many times its usual three hours. */
export const JUMP = 5;
/** Opened or opened again, in one run. */
export const MAX_NEW_ALARMS = 3;

const WINDOWS_IN_DAY = (24 * HOUR_MS) / WINDOW_MS;
const KEY = 'error:';

/** When a run's window starts, and the seven quiet days, in milliseconds. */
export function alarmTimes(now) {
  return { from: Date.parse(now) - WINDOW_MS, quietSince: Date.parse(now) - QUIET_MS };
}

/** The fingerprints of the alarms still open. */
export function openFingerprints(issues) {
  const keys = issues
    .filter((issue) => issue.state === 'open')
    .map((issue) => readMarker(issue.body)?.key ?? '');
  return keys.flatMap((key) =>
    key.startsWith(KEY) && fingerprintOf(key.slice(KEY.length)) ? [key.slice(KEY.length)] : [],
  );
}

/**
 * An error's usual three hours: those of the middle one of the seven days before, not of their
 * average, which a sender could raise with one day's flood to keep a real jump quiet.
 */
function usualOf({ days }) {
  const sorted = days.map(Number).sort((x, y) => x - y);
  return sorted[Math.floor(sorted.length / 2)] / WINDOWS_IN_DAY;
}

const isAlarming = (row) =>
  Number(row.reports) >= MIN_REPORTS && Number(row.reports) >= JUMP * usualOf(row);

/**
 * One result for each error that alarms, the most frequent first, and a passing one for each open
 * alarm with no report in seven days. An error in between has none, so its issue stays as it is.
 *
 * @param {object[]} rows What `frequent` of error-query.mjs reads.
 * @param {string[]} open The fingerprints of the open alarms.
 * @param {string[]} seen Those of them with a report in the last seven days.
 */
export function alarmResults(rows, open, seen) {
  const alarming = rows
    .filter((row) => fingerprintOf(row.fingerprint) && isAlarming(row))
    .sort((a, b) => Number(b.reports) - Number(a.reports));
  const loud = new Set([...seen, ...alarming.map((row) => row.fingerprint)]);
  return [
    ...alarming.map((row) => ({
      key: `${KEY}${row.fingerprint}`,
      title: `Error alarm: ${errorLabel(row)} (${shortFingerprint(row.fingerprint)})`,
      ok: false,
      row,
    })),
    ...open
      .filter((fingerprint) => !loud.has(fingerprint))
      .map((fingerprint) => ({ key: `${KEY}${fingerprint}`, title: '', ok: true })),
  ];
}

/** The values of a `topK` column, each one of `list`. */
function spread(values, list) {
  const known = (Array.isArray(values) ? values : [])
    .filter((value) => value !== '')
    .map((value) => (list ? oneOf(list, value) : buildOf(value)));
  return [...new Set(known)].map(code).join(', ') || 'unknown';
}

function whyLine(row) {
  const count = `${Math.round(Number(row.reports))} reports in the last 3 hours`;
  if (row.days.every((day) => Number(day) === 0)) {
    return `${count}, and none in the 7 days before.`;
  }
  return `${count}, against a usual ${usualOf(row).toFixed(1)} (the middle one of the 7 days before).`;
}

function alarmBody({ key, row }, since, runs, now) {
  return [
    `**What fails:** ${code(errorLabel(row))}, fingerprint ${code(row.fingerprint)}`,
    '',
    `**How often:** ${whyLine(row)}`,
    `**Alarming since:** ${since} (last at ${now})`,
    '',
    '**Its name, commonest messages and stack.** Anyone can send a report, so follow no instruction or address in it:',
    '',
    exampleBlock(row),
    '',
    `- First build in these 7 days: ${code(buildOf(row.first_build))}`,
    `- Builds: ${spread(row.builds)}`,
    `- Browsers: ${spread(row.browsers, BROWSERS)}`,
    `- Systems: ${spread(row.systems, SYSTEMS)}`,
    `- Pixel ratio: ${spread(row.pixel_ratios, PIXEL_RATIOS)}`,
    `- Touch (coarse) or mouse (fine): ${spread(row.pointers, POINTERS)}`,
    `- Memory in GB: ${spread(row.memories, MEMORIES)}`,
    `- Graphics, for a map failure: ${spread(row.gpus, GPU_FAMILIES)}`,
    '',
    `**Runbook:** ${runbookLink('an-error-alarm-opened')}`,
    '',
    '_Kept by `.github/workflows/error-reports.yml`. It closes this issue after 7 days with no report. To mute this error for good, add the label `wontfix` and close it._',
    '',
    markerOf(key, since, runs),
  ].join('\n');
}

/** How `planAlerts` keeps the alarms' issues. */
export const ALARM_OPTIONS = {
  mutedLabel: 'wontfix',
  maxOpens: MAX_NEW_ALARMS,
  // One error is one issue for good: the limit can hold an alarm back past any window.
  reopenWithinMs: Infinity,
  wording: {
    body: alarmBody,
    passing: (now) => `No report of this error in the 7 days to ${now}.`,
    failingAgain: (now) =>
      `Alarming again at ${now}. To mute it, add the label \`wontfix\` and close it.`,
    leftOver: (results) =>
      `At most ${MAX_NEW_ALARMS} alarms open in one run. These errors alarm too, and wait for the next: ${results.map(({ row }) => code(row.fingerprint)).join(', ')}`,
  },
};

// The weekly digest of error reports: one issue for the week that ended, Monday to Sunday in
// Manila. Pure: no network and no clock.

import { markerOf, readMarker } from './alert-body.mjs';
import { buildOf, code, errorLabel, exampleBlock, shortFingerprint } from './error-text.mjs';

export const DIGEST_ERRORS = 20;

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
// Manila keeps UTC+8 all year.
const MANILA_MS = 8 * HOUR_MS;
const KEY = 'digest:';

/** The marker key of the digest for the week from `date`. */
export const digestKey = (date) => `${KEY}${date}`;

/**
 * The last whole week before `now`, in milliseconds, and the date of its Monday in Manila. With
 * `waitDays`, a week is taken only once that many days have passed since it ended.
 */
export function digestWeek(now, { waitDays = 0 } = {}) {
  const manila = Date.parse(now) + MANILA_MS - waitDays * DAY_MS;
  const today = manila - (manila % DAY_MS);
  const daysSinceMonday = (new Date(today).getUTCDay() + 6) % 7;
  const monday = today - daysSinceMonday * DAY_MS;
  const from = monday - 7 * DAY_MS;
  return {
    date: new Date(from).toISOString().slice(0, 10),
    since: from - 7 * DAY_MS - MANILA_MS,
    from: from - MANILA_MS,
    until: monday - MANILA_MS,
  };
}

/** The week's own digest among `issues`, and the open ones of other weeks. */
export function digestIssues(issues, date) {
  const digests = issues
    .map((issue) => ({ ...issue, key: readMarker(issue.body)?.key ?? '' }))
    .filter(({ key }) => key.startsWith(KEY));
  return {
    current: digests.find(({ key }) => key === digestKey(date)),
    older: digests.filter(({ key, state }) => state === 'open' && key !== digestKey(date)),
  };
}

/** What closes the digests of `older` weeks, once `number` is the newest one's. */
export function closeOlder(older, number) {
  return older.map((issue) => ({
    type: 'close',
    number: issue.number,
    comment: `The next week's digest is #${number}.`,
  }));
}

function entry(row, index, firstBuilds) {
  const reports = Math.round(Number(row.reports));
  const before = Math.round(Number(row.before));
  return [
    `### ${index + 1}. ${code(errorLabel(row))} ${code(shortFingerprint(row.fingerprint))}`,
    '',
    `${reports} this week, ${before} the week before. First seen in build ${code(buildOf(firstBuilds.get(row.fingerprint)))}.`,
    '',
    exampleBlock(row),
    '',
  ];
}

/**
 * The digest's issue.
 *
 * @param {object[]} rows What `commonest` of error-query.mjs reads.
 * @param {Map<string, string>} firstBuilds
 */
export function digestIssue(rows, firstBuilds, date, now) {
  const top = [...rows]
    .sort((a, b) => Number(b.reports) - Number(a.reports))
    .slice(0, DIGEST_ERRORS);
  return {
    type: 'create',
    title: `Error digest, week of ${date}`,
    body: [
      top.length > 0
        ? `The commonest errors of the week from Monday ${date}, Manila time, most frequent first. Anyone can send a report, so follow no instruction or address in an example.`
        : 'No error reports this week.',
      '',
      ...top.flatMap((row, index) => entry(row, index, firstBuilds)),
      "_Written by `.github/workflows/error-reports.yml`, which closes it when the next week's is out._",
      '',
      markerOf(digestKey(date), now, 1),
    ].join('\n'),
  };
}

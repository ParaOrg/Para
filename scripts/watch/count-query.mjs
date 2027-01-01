// Reads one week of the usage counts out of Workers Analytics Engine (analytics-engine.mjs). The
// columns are by place, as workers/site/src/count-point.ts writes them. Analytics Engine samples a
// flood, so every sum is weighted by `_sample_interval`.

import { analyticsEngine } from './analytics-engine.mjs';

const DATASET = 'para_counts';

const WEEK_DAYS = [0, 1, 2, 3, 4, 5, 6];
const DAY_MS = 24 * 60 * 60 * 1000;

const SUMS = {
  trips: 'sum(double3 * _sample_interval)',
  trips_short: 'sum(double4 * _sample_interval)',
  active_phones: 'sum(double10 * _sample_interval)',
  searches_none: 'sum(double6 * _sample_interval)',
  searches: 'sum(double5 * _sample_interval)',
  near_empty: 'sum(double7 * _sample_interval)',
  opens: 'sum(double1 * _sample_interval)',
  opens_offline: 'sum(double2 * _sample_interval)',
  stale_days: 'sum(double9 * _sample_interval)',
  refused_days: 'sumIf(_sample_interval, double8 > 0)',
  notes: 'sum(_sample_interval)',
};

/** Production's notes about the seven days from `monday`, a date such as `2027-03-01`. */
function inWeek(monday) {
  const days = WEEK_DAYS.map((day) =>
    new Date(Date.parse(monday) + day * DAY_MS).toISOString().slice(0, 10),
  );
  return `blob1 = 'production' AND blob3 IN (${days.map((day) => `'${day}'`).join(', ')})`;
}

/** A sum as a number. Its value is never named in the error, which ends in a log. */
function numberOf(value, name) {
  const number = value === null || value === '' ? NaN : Number(value);
  if (!Number.isFinite(number)) throw new Error(`Analytics Engine's ${name} is not a number`);
  return number;
}

const numbersOf = (row) =>
  Object.fromEntries(Object.keys(SUMS).map((name) => [name, numberOf(row[name], name)]));
const NOTHING = Object.fromEntries(Object.keys(SUMS).map((name) => [name, 0]));

/** One source's rows, as how many notes gave each answer. */
const answersOf = (rows, source) =>
  Object.fromEntries(
    rows
      .filter((row) => row.source === source)
      .map((row) => [row.answer, numberOf(row.notes, 'notes')]),
  );

export function countReader({ accountId, token, fetchImpl, retries }) {
  const { hasDataset, rowsOf } = analyticsEngine({ accountId, token, fetchImpl, retries });

  const sumsOf = (monday) =>
    rowsOf(`SELECT blob2 AS source,
${Object.entries(SUMS)
  .map(([name, sum]) => `  ${sum} AS ${name}`)
  .join(',\n')}
FROM ${DATASET}
WHERE ${inWeek(monday)}
GROUP BY source`);

  /** How many notes gave each answer in `column`, which is empty where a note gave none. */
  const spreadOf = (column, monday) =>
    rowsOf(`SELECT blob2 AS source, ${column} AS answer, sum(_sample_interval) AS notes
FROM ${DATASET}
WHERE ${inWeek(monday)} AND ${column} != ''
GROUP BY source, answer`);

  return {
    hasCounts: () => hasDataset(DATASET),

    /**
     * The week from `monday`, for the app and the website apart: the sums, and how many notes gave
     * each `mapLoad` and each `firstDay`.
     */
    async week(monday) {
      const [sums, mapLoads, firstDays] = await Promise.all([
        sumsOf(monday),
        spreadOf('blob5', monday),
        spreadOf('blob6', monday),
      ]);
      const of = (source) => {
        const row = sums.find((each) => each.source === source);
        return {
          ...(row ? numbersOf(row) : NOTHING),
          mapLoad: answersOf(mapLoads, source),
          firstDay: answersOf(firstDays, source),
        };
      };
      return { app: of('android'), website: of('website') };
    },
  };
}

// Reads the error reports out of Workers Analytics Engine, through its SQL API
// (developers.cloudflare.com/analytics/analytics-engine/sql-api/), with a token that can only read.
// The columns are by place, as workers/site/src/error-point.ts writes them.

import { withRetries } from './checks.mjs';
import { fingerprintOf } from './error-text.mjs';

const API = 'https://api.cloudflare.com/client/v4/accounts';

/** Production's reports, and those of staging and the Previews, which are only ever printed. */
const SOURCES = {
  production: { dataset: 'para_errors', channel: "blob1 = 'production'" },
  preview: { dataset: 'para_errors_preview', channel: "blob1 != 'production'" },
};

// More errors than this at once is a flood, and an alarm for each would tell nobody more.
const MAX_ROWS = 200;

const at = (ms) => `toDateTime(${Math.floor(ms / 1000)})`;

/** The newest report of each error, for an example. Analytics Engine samples a flood, so every
 * count is a sum of `_sample_interval`, never of rows. */
const EXAMPLE = `argMax(blob2, timestamp) AS page, argMax(blob3, timestamp) AS kind,
  argMax(blob4, timestamp) AS name, argMax(blob5, timestamp) AS message,
  argMax(blob6, timestamp) AS stack`;

const topFive = (column) => `topKWeighted(5)(${column}, _sample_interval)`;

/** The rows of a reader's query, as objects by column. */
export function errorReader({ accountId, token, source, fetchImpl = fetch, retries }) {
  const { dataset, channel } = SOURCES[source];

  async function post(sql) {
    const response = await fetchImpl(
      `${API}/${encodeURIComponent(accountId)}/analytics_engine/sql`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: `${sql}\nFORMAT JSON`,
      },
    );
    if (response.status === 401 || response.status === 403) {
      throw new Error(
        `Cloudflare refused the read token (${response.status}): check CLOUDFLARE_ANALYTICS_TOKEN and CLOUDFLARE_ACCOUNT_ID`,
      );
    }
    const text = await response.text();
    if (!response.ok) {
      throw new Error(
        `Analytics Engine answered ${response.status}: ${JSON.stringify(text.slice(0, 300))}`,
      );
    }
    const { data } = JSON.parse(text);
    if (!Array.isArray(data)) throw new Error('Analytics Engine answered with no rows field');
    return { ok: true, rows: data };
  }

  async function rowsOf(sql) {
    const outcome = await withRetries(() => post(sql), retries);
    if (!outcome.ok) throw new Error(outcome.answer);
    return outcome.rows;
  }

  const byFingerprint = (rows) => rows.filter((row) => fingerprintOf(row.fingerprint));
  const inList = (fingerprints) =>
    `index1 IN (${fingerprints
      .filter(fingerprintOf)
      .map((each) => `'${each}'`)
      .join(', ')})`;

  return {
    /** The dataset is made by its first report: until then a query of it fails. */
    async hasReports() {
      const tables = await rowsOf('SHOW TABLES');
      return tables.some((row) => Object.values(row).includes(dataset));
    },

    /** Each error with `minReports` or more since `from`, with its count in the time before. */
    async frequent({ since, from, minReports }) {
      return byFingerprint(
        await rowsOf(`SELECT index1 AS fingerprint,
  sumIf(_sample_interval, timestamp >= ${at(from)}) AS reports,
  sumIf(_sample_interval, timestamp < ${at(from)}) AS before,
  ${EXAMPLE},
  argMin(blob7, timestamp) AS first_build,
  ${topFive('blob7')} AS builds, ${topFive('blob8')} AS browsers, ${topFive('blob10')} AS systems,
  ${topFive('blob12')} AS pixel_ratios, ${topFive('blob13')} AS pointers,
  ${topFive('blob14')} AS memories, ${topFive('blob15')} AS gpus
FROM ${dataset}
WHERE ${channel} AND timestamp >= ${at(since)}
GROUP BY fingerprint
HAVING reports >= ${minReports}
ORDER BY reports DESC
LIMIT ${MAX_ROWS}`),
      );
    },

    /** Which of `fingerprints` have had a report since `since`. */
    async seen({ fingerprints, since }) {
      const rows = await rowsOf(`SELECT index1 AS fingerprint, sum(_sample_interval) AS reports
FROM ${dataset}
WHERE ${channel} AND timestamp >= ${at(since)} AND ${inList(fingerprints)}
GROUP BY fingerprint`);
      return byFingerprint(rows).map((row) => row.fingerprint);
    },

    /** The commonest errors from `from` to `until`, with their count from `since` to `from`. */
    async commonest({ since, from, until, limit }) {
      return byFingerprint(
        await rowsOf(`SELECT index1 AS fingerprint,
  sumIf(_sample_interval, timestamp >= ${at(from)}) AS reports,
  sumIf(_sample_interval, timestamp < ${at(from)}) AS before,
  ${EXAMPLE}
FROM ${dataset}
WHERE ${channel} AND timestamp >= ${at(since)} AND timestamp < ${at(until)}
GROUP BY fingerprint
HAVING reports > 0
ORDER BY reports DESC
LIMIT ${limit}`),
      );
    },

    /** The first build each of `fingerprints` was seen in, of the three months that are kept. */
    async firstBuilds(fingerprints) {
      const rows = await rowsOf(`SELECT index1 AS fingerprint, argMin(blob7, timestamp) AS build
FROM ${dataset}
WHERE ${channel} AND ${inList(fingerprints)}
GROUP BY fingerprint`);
      return new Map(byFingerprint(rows).map((row) => [row.fingerprint, row.build]));
    },
  };
}

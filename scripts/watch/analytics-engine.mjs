// Asks Workers Analytics Engine through its SQL API
// (developers.cloudflare.com/analytics/analytics-engine/sql-api/), with a token that can only read.

import { withRetries } from './checks.mjs';

const API = 'https://api.cloudflare.com/client/v4/accounts';

/** The rows of `text`, an answer that should hold them. */
function rowsIn(text) {
  let answer;
  try {
    answer = JSON.parse(text);
  } catch {
    // The parser's own message quotes the answer, and a row must never reach a log.
    throw new Error('Analytics Engine answered with something that is not JSON');
  }
  if (!Array.isArray(answer?.data)) {
    throw new Error('Analytics Engine answered with no rows field');
  }
  return answer.data;
}

/** One account's Analytics Engine: a failed query is tried again, and then throws. */
export function analyticsEngine({ accountId, token, fetchImpl = fetch, retries }) {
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
    return { ok: true, rows: rowsIn(text) };
  }

  /** The rows a query answers, as objects by column. */
  async function rowsOf(sql) {
    const outcome = await withRetries(() => post(sql), retries);
    if (!outcome.ok) throw new Error(outcome.answer);
    return outcome.rows;
  }

  return {
    rowsOf,

    /** A dataset is made by its first write: until then a query of it fails. */
    async hasDataset(dataset) {
      const tables = await rowsOf('SHOW TABLES');
      return tables.some((row) => Object.values(row).includes(dataset));
    },
  };
}

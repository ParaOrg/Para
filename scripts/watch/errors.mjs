// The error reports' alarms and weekly digest, hourly from .github/workflows/error-reports.yml:
// reads the reports from Workers Analytics Engine and keeps the issues labelled `error-alarm` and
// `error-digest`. It writes nothing but issues, and only with ERRORS_WRITE=1.
//
//   GITHUB_REPOSITORY=ParaOrg/Para GITHUB_TOKEN=... CLOUDFLARE_ACCOUNT_ID=... \
//     CLOUDFLARE_ANALYTICS_TOKEN=... node scripts/watch/errors.mjs
//
// ERRORS_SOURCE=preview reads the reports of staging and the Previews instead, and only prints.

import { errorReader } from './error-query.mjs';
import { NO_ISSUES, dryRunOf, runErrorReports } from './error-run.mjs';
import { gitHub } from './github.mjs';
import { writePace } from './write-pace.mjs';

const env = process.env;
const source = env.ERRORS_SOURCE === 'preview' ? 'preview' : 'production';
const shouldWrite = env.ERRORS_WRITE === '1' && source === 'production';
const accountId = env.CLOUDFLARE_ACCOUNT_ID?.trim();
const token = env.CLOUDFLARE_ANALYTICS_TOKEN?.trim();

/** One label's issues, as this run may use them. */
function trackerOf(label) {
  if (shouldWrite) return clientOf(label);
  return dryRunOf(source === 'preview' ? NO_ISSUES : clientOf(label), console.info);
}

const beforeWrite = writePace();
const clientOf = (label) =>
  gitHub({ repository: env.GITHUB_REPOSITORY, token: env.GITHUB_TOKEN, label, beforeWrite });

if (accountId && token) {
  await runErrorReports({
    reader: errorReader({ accountId, token, source }),
    alarms: trackerOf('error-alarm'),
    digests: trackerOf('error-digest'),
    now: new Date().toISOString(),
    log: console.info,
  });
} else {
  console.info(
    '::notice::CLOUDFLARE_ANALYTICS_TOKEN or CLOUDFLARE_ACCOUNT_ID is not set for this run, so no error report is read (docs/operations.md, Rotating a key).',
  );
}

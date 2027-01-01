// What the alert about a usage digest's own run says. Pure. This repository's watch can't see
// para-numbers, so the workflow there closes its alert itself (report-digest-run.mjs).

import { runbookLink } from './alerts.mjs';

/** The run's result, read from the job's environment (report-digest-run.mjs's header). */
export function digestRunResult(env) {
  return {
    key: 'run:usage-digest.yml',
    title: 'Alert: the usage digest run failed',
    ok: env.RESULT === 'success',
    answer: `Run ${env.RUN_URL} ended as: ${env.RESULT}.`,
    hint: 'Open the run and read the failed step; copy no number from its log anywhere public. "Cloudflare refused the read token" means the secret CLOUDFLARE_ANALYTICS_TOKEN is wrong or its token was deleted: make a new one. "This repository is not private" means what it says: make it private again first. Any other answer is usually Cloudflare or GitHub for a moment, and the next day\'s run writes the digest.',
    runbook: runbookLink('the-usage-digest-didnt-come'),
    isEvent: true,
    keeper: "the usage digest's own workflow (`.github/workflows/usage-digest.yml`)",
  };
}

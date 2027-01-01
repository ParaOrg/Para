// The last job of usage-digest.yml in ParaOrg/para-numbers, whether the run passed or failed: opens
// or updates its one `alert` issue there, or closes it.
//
//   RESULT=failure RUN_URL=... node scripts/watch/report-digest-run.mjs

import { planAlerts } from './alerts.mjs';
import { digestRunResult } from './count-run-alert.mjs';
import { gitHub } from './github.mjs';

const env = process.env;
const now = new Date().toISOString();
const github = gitHub({ repository: env.GITHUB_REPOSITORY, token: env.GITHUB_TOKEN });

const result = digestRunResult(env);

for (const action of planAlerts([result], await github.alertIssues(), now)) {
  const number = await github.apply(action);
  console.info(`${action.type} #${number}: ${result.title}`);
}

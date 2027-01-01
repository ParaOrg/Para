// The weekly digest of usage counts (docs/adr/0024), run daily by usage-digest.yml in the private
// repository ParaOrg/para-numbers, which fetches this folder from main: reads the counts from
// Workers Analytics Engine and keeps the issues labelled `usage-digest` there. It refuses to run in
// a repository that isn't private, so no workflow of this one may run it.
//
//   GITHUB_REPOSITORY=ParaOrg/para-numbers GITHUB_TOKEN=... CLOUDFLARE_ACCOUNT_ID=... \
//     CLOUDFLARE_ANALYTICS_TOKEN=... node scripts/watch/counts.mjs

import { countReader } from './count-query.mjs';
import { runUsageDigest } from './count-run.mjs';
import { gitHub } from './github.mjs';

const env = process.env;
const accountId = env.CLOUDFLARE_ACCOUNT_ID?.trim();
const token = env.CLOUDFLARE_ANALYTICS_TOKEN?.trim();

if (accountId && token) {
  await runUsageDigest({
    reader: countReader({ accountId, token }),
    digests: gitHub({
      repository: env.GITHUB_REPOSITORY,
      token: env.GITHUB_TOKEN,
      label: 'usage-digest',
    }),
    now: new Date().toISOString(),
    log: console.info,
  });
} else {
  console.info(
    '::notice::CLOUDFLARE_ANALYTICS_TOKEN or CLOUDFLARE_ACCOUNT_ID is not set for this run, so no usage count is read (docs/operations.md, Rotating a key).',
  );
}

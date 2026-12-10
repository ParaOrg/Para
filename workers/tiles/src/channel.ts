// Which build a request reads. Staging tries a new tiles build before production: the staging
// site, the branch previews and a local dev server read the build `tiles/staging.json` names;
// every other origin (the site's own domain, its production workers.dev address, the contributor
// app) reads `tiles/current.json`. With no staging.json, staging reads production's build.
import { PREVIEW_ORIGINS } from './cors';

export type Channel = 'production' | 'staging';

const STAGING_ORIGINS = new Set([
  'https://staging-para.para-ph-info.workers.dev',
  'http://localhost:5173',
]);

/** The channel a request with this `Origin` header reads; no Origin is production. */
export function channelFor(origin: string | null): Channel {
  if (!origin) return 'production';
  const isStaging =
    STAGING_ORIGINS.has(origin) || PREVIEW_ORIGINS.some((preview) => preview.test(origin));
  return isStaging ? 'staging' : 'production';
}

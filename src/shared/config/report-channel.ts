import { isPreviewHost } from '../../../workers/site/src/hosts';

/**
 * Which channel an error report belongs to, by the host it was made on: the page sends none where
 * there is no channel, and the Worker keeps none. Imported by the Worker too, so its imports are
 * relative (workers/site/tsconfig.json knows no `@/`).
 */
export type ReportChannel = 'production' | 'staging' | 'preview';

const PRODUCTION_HOSTS: readonly string[] = ['para.ph', 'para.para-ph-info.workers.dev'];
/**
 * Production's channel. None until the privacy policy names error reports (ADR 0020): its pages
 * send nothing and the Worker keeps nothing. 'production' in the change that publishes the policy.
 */
const PRODUCTION_CHANNEL: ReportChannel | null = null;
const STAGING_HOST = 'staging-para.para-ph-info.workers.dev';

/** The channel of `hostname`, in any case and with a trailing dot, or null where none is kept. */
export function reportChannelOf(hostname: string): ReportChannel | null {
  const name = hostname.toLowerCase().replace(/\.$/, '');
  if (PRODUCTION_HOSTS.includes(name)) return PRODUCTION_CHANNEL;
  if (name === STAGING_HOST) return 'staging';
  // isPreviewHost holds for a local server too, which reports nothing.
  return name.endsWith('.workers.dev') && isPreviewHost(name) ? 'preview' : null;
}

import { isPreviewHost } from '../../../workers/site/src/hosts';

/**
 * Which channel an error report or a usage note belongs to, by the host it was made on: the page
 * sends none where there is no channel, and the Worker keeps none. Imported by the Worker too, so its imports are
 * relative (workers/site/tsconfig.json knows no `@/`).
 */
export type ReportChannel = 'production' | 'staging' | 'preview';

const PRODUCTION_HOSTS: readonly string[] = ['para.ph', 'para.para-ph-info.workers.dev'];
/**
 * Production's channel. None until the privacy policy names error reports (ADR 0020): its pages
 * send nothing and the Worker keeps nothing. 'production' in the change that publishes the policy.
 */
const PRODUCTION_CHANNEL: ReportChannel | null = null;
/** Usage counts are kept in production for para.ph alone: the WAF rule that stops them covers no more. */
const PRODUCTION_COUNT_HOSTS: readonly string[] = ['para.ph'];
/**
 * Production's channel for usage counts. None until the privacy policy names them (ADR 0024): the
 * Worker answers each note and keeps nothing. 'production' in the change that publishes the policy,
 * and not before (workers/site/README.md, "Turning production's counts on").
 */
const PRODUCTION_COUNT_CHANNEL: ReportChannel | null = null;
const STAGING_HOST = 'staging-para.para-ph-info.workers.dev';

/**
 * The channel of `hostname`, in any case and with a trailing dot, or null where none is kept. The
 * hosts in `productionHosts` have `productionChannel`.
 */
function channelOf(
  hostname: string,
  productionHosts: readonly string[],
  productionChannel: ReportChannel | null,
): ReportChannel | null {
  const name = hostname.toLowerCase().replace(/\.$/, '');
  if (productionHosts.includes(name)) return productionChannel;
  if (name === STAGING_HOST) return 'staging';
  // isPreviewHost holds for a local server too, which reports nothing.
  return name.endsWith('.workers.dev') && isPreviewHost(name) ? 'preview' : null;
}

/** The channel an error report made on `hostname` is kept under, or null where none is. */
export function reportChannelOf(hostname: string): ReportChannel | null {
  return channelOf(hostname, PRODUCTION_HOSTS, PRODUCTION_CHANNEL);
}

/**
 * The channel a usage note sent to `hostname` belongs to, or null where it has none. A test passes
 * `productionChannel` to see the switch on; nothing else does.
 */
export function countChannelOf(
  hostname: string,
  productionChannel: ReportChannel | null = PRODUCTION_COUNT_CHANNEL,
): ReportChannel | null {
  return channelOf(hostname, PRODUCTION_COUNT_HOSTS, productionChannel);
}

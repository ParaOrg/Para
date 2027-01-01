import { isVersionAddress } from './hosts';
import { countChannelOf } from '../../../src/shared/config/report-channel';
import type { ReportChannel } from '../../../src/shared/config/report-channel';

/**
 * The channel this Worker keeps a usage note sent to `hostname` under, or null where it keeps none.
 *
 * A production version's own address keeps none (isVersionAddress, hosts.ts). A test passes
 * `productionChannel` to see the switch on; nothing else does.
 */
export function keptCountChannel(
  hostname: string,
  isPreview: boolean,
  productionChannel?: ReportChannel | null,
): ReportChannel | null {
  if (isVersionAddress(hostname, isPreview)) return null;
  return countChannelOf(hostname, productionChannel);
}

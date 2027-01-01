import { countChannelOf } from '../../../src/shared/config/report-channel';
import type { ReportChannel } from '../../../src/shared/config/report-channel';

/**
 * The channel this Worker keeps a usage note sent to `hostname` under, or null where it keeps none.
 *
 * Each production version also has an address of its own, `<version>-para…workers.dev`, which looks
 * like a Preview's but writes to production's dataset. So a channel other than production's is kept
 * only where the Previews' own settings say it is one (`isPreview`). A test passes
 * `productionChannel` to see the switch on; nothing else does.
 */
export function keptCountChannel(
  hostname: string,
  isPreview: boolean,
  productionChannel?: ReportChannel | null,
): ReportChannel | null {
  const channel = countChannelOf(hostname, productionChannel);
  return channel === 'production' || isPreview ? channel : null;
}

// The watch's alerts about the site's addresses (scripts/watch/watch.mjs runs them): para.ph shows
// Coming soon, every older address leads there, and the map file answers both on para.ph and at
// the old address, where the Android apps from before the move read it.

import { runbookLink } from './alerts.mjs';
import {
  OLD_SITE,
  SITE,
  checkAllLeadToSite,
  checkPublishedMap,
  checkSite,
} from './site-checks.mjs';

/** Each check: its key, its issue's title, the first thing to try, and the check itself. */
export function siteAlerts(fetchImpl) {
  return [
    {
      key: 'site',
      title: 'Alert: the site is down',
      hint: `Open ${SITE}/ on a phone: it shows Coming soon. If it shows the map, the site Worker no longer runs first for pages (wrangler.jsonc, run_worker_first) or no longer knows the host (workers/site/src/coming-soon.ts). If it is down, check the site Worker in the Cloudflare dashboard (Workers & Pages, its latest deployment), and the para.ph zone's DNS records and Workers Routes.`,
      runbook: runbookLink('the-domain-or-https-is-wrong'),
      run: () => checkSite(fetchImpl),
    },
    {
      key: 'old-addresses',
      title: 'Alert: an old address no longer leads to para.ph',
      hint: 'Each line of the answer is one address and the redirects it took. www.para.ph is a Redirect Rule on the para.ph zone; para-commute.org is a Redirect Rule on the para-commute.org zone; www.para-commute.org is the site Worker (workers/site). If an old address does not answer at all, check that para-commute.org is still registered and its zone Active.',
      runbook: runbookLink('the-domain-or-https-is-wrong'),
      run: () => checkAllLeadToSite(fetchImpl),
    },
    {
      key: 'published-map',
      title: 'Alert: the published map is missing',
      hint: `The site answers but its map file does not. Open ${SITE}/data/index.v6.json; if it is missing, the last deploy of the site left it out.`,
      runbook: runbookLink('the-map-is-blank'),
      run: () => checkPublishedMap(fetchImpl),
    },
    {
      key: 'old-map-file',
      title: 'Alert: Android apps from before the move cannot read the map',
      hint: `Android apps released before the move to para.ph read ${OLD_SITE}/data/index.v6.json, and need it answered 200 with no redirect. A redirect means the site Worker sends files on the old address on to para.ph (workers/site): fix the Worker, not the apps. No answer at all: check that para-commute.org is still registered, its zone Active, and its www route in place.`,
      runbook: runbookLink('the-domain-or-https-is-wrong'),
      run: () => checkPublishedMap(fetchImpl, OLD_SITE),
    },
  ];
}

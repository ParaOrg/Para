/*
 * Where the contributor page is on. It is off on the production site until recording returns as
 * Record in the commuter app (docs/adr/0019), and kept only on a branch's Preview
 * (`<name>-para.para-ph-info.workers.dev`, staging's among them) and a local server. This mirrors
 * isContributorPageOff in workers/site/src/contributor-page-off.ts, which makes that switch at the
 * edge: change the two together (tests/unit/site-contributor-page-off-test.mjs checks they agree).
 */

/** A Preview's or a version preview's address: `<name>-para`, never the Worker's own `para.`. */
const PREVIEW_HOST = /^[a-z0-9-]+-para\.para-ph-info\.workers\.dev$/;
const LOCAL_HOSTS: readonly string[] = ['localhost', '127.0.0.1'];

/** Whether the contributor page is on at `hostname`, so a link to `/contribute/` reaches it. */
export function isContributorPageOn(hostname: string): boolean {
  const name = hostname.toLowerCase().replace(/\.$/, '');
  return PREVIEW_HOST.test(name) || LOCAL_HOSTS.includes(name);
}

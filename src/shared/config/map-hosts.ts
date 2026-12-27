/*
 * Where the public map is on show. The production site answers / with Coming soon, and keeps the
 * map only on a branch's Preview (`<name>-para.para-ph-info.workers.dev`, staging among them) and
 * a local server. This mirrors isComingSoonHost in workers/site/src/coming-soon.ts, which makes
 * that switch at the edge: change the two together.
 */

/** A Preview's or a version preview's address: `<name>-para`, never the Worker's own `para.`. */
const PREVIEW_HOST = /^[a-z0-9-]+-para\.para-ph-info\.workers\.dev$/;
const LOCAL_HOSTS: readonly string[] = ['localhost', '127.0.0.1'];

/** Whether the public map is on show at `hostname`, so a link to `/` reaches it. */
export function isMapHost(hostname: string): boolean {
  const name = hostname.toLowerCase().replace(/\.$/, '');
  return PREVIEW_HOST.test(name) || LOCAL_HOSTS.includes(name);
}

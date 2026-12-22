/*
 * Where the public map draws the App tabs, whose Record and Account link to the contributor page.
 * On the production site that page is served but unlisted until Record and Account are inside the
 * commuter app (docs/adr/0019), so nothing on the public map links to it: only a branch's Preview
 * (`<name>-para.para-ph-info.workers.dev`, staging's among them) and a local server have the tabs.
 */

/** A Preview's or a version preview's address: `<name>-para`, never the Worker's own `para.`. */
const PREVIEW_HOST = /^[a-z0-9-]+-para\.para-ph-info\.workers\.dev$/;
const LOCAL_HOSTS: readonly string[] = ['localhost', '127.0.0.1'];

/** Whether the public map at `hostname` has the App tabs. */
export function hasAppTabs(hostname: string): boolean {
  const name = hostname.toLowerCase().replace(/\.$/, '');
  return PREVIEW_HOST.test(name) || LOCAL_HOSTS.includes(name);
}

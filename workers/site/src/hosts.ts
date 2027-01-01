/**
 * The hosts that serve a branch's code as it is, before it reaches the production site: every
 * branch's Preview and version preview (<name>-para.para-ph-info.workers.dev), the staging site
 * among them, and a local server. Every other name that reaches the Worker is the production site:
 * para.ph, www.para.ph, the Worker's own para.para-ph-info.workers.dev, the old address, and a name
 * no one thought of (para.ph. with its trailing dot). The list is of the Previews' hosts, not
 * production's, so an unknown name gets production's answer.
 */

/** A Preview's or a version preview's address: `<name>-para`, never the Worker's own `para.`. */
const PREVIEW_HOST = /^[a-z0-9-]+-para\.para-ph-info\.workers\.dev$/;
const LOCAL_HOSTS: readonly string[] = ['localhost', '127.0.0.1'];

const plainName = (hostname: string): string => hostname.toLowerCase().replace(/\.$/, '');

/** Whether `hostname` is a Preview's or a local server's, in any case and with a trailing dot. */
export function isPreviewHost(hostname: string): boolean {
  const name = plainName(hostname);
  return PREVIEW_HOST.test(name) || LOCAL_HOSTS.includes(name);
}

/**
 * Whether `hostname` is the address of one production version (`<version>-para…workers.dev`). It
 * looks like a Preview's but runs with production's bindings, so what is sent there must not be
 * kept. Only the Worker's own settings tell the two apart: `isPreview` is theirs (IS_PREVIEW, which
 * wrangler.jsonc sets under `previews` alone).
 */
export function isVersionAddress(hostname: string, isPreview: boolean): boolean {
  return !isPreview && PREVIEW_HOST.test(plainName(hostname));
}

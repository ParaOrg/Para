// wrangler.jsonc's `assets.run_worker_first`, and whether an address reaches the site Worker by it,
// matched as Cloudflare matches it: `*` is any run of characters, folders included, a pattern
// matches the whole path, and a `!` pattern wins over every other, whatever the order
// (developers.cloudflare.com/workers/static-assets/binding/, and workers-sdk's
// generateGlobOnlyRuleRegExp).
import { readFileSync } from 'node:fs';

/** wrangler.jsonc, its comments and trailing commas taken out. */
export function readWranglerConfig() {
  return JSON.parse(
    readFileSync('wrangler.jsonc', 'utf8')
      .replace(/^\s*\/\/.*$/gm, '')
      .replace(/,(\s*[}\]])/g, '$1'),
  );
}

const escape = (text) => text.replace(/[-/\\^$+?.()|[\]{}]/g, '\\$&');
const patternOf = (glob) => new RegExp(`^${glob.split('*').map(escape).join('.*')}$`);

/** Whether `pathname` runs the Worker first under `rules`: `true` is every address. */
export function runsWorkerFirst(rules, pathname) {
  if (typeof rules === 'boolean') return rules;
  const negative = rules.filter((r) => r.startsWith('!')).map((r) => patternOf(r.slice(1)));
  const positive = rules.filter((r) => !r.startsWith('!')).map(patternOf);
  return positive.some((p) => p.test(pathname)) && !negative.some((p) => p.test(pathname));
}

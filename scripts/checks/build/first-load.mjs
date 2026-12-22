// 5c. What each page downloads before it runs: its script and every chunk that imports, gzipped.
//     Printed, not held to a budget: the budgets above weigh chunk by chunk, and a pull request that
//     adds to a page's opening says this figure before and after.
import { gzipBytes } from '../build-weight.mjs';

const PAGES = { 'the public page': 'index.html', 'the studio': 'studio/index.html' };

export function proveFirstLoad(build, check) {
  const { dist, chunksOf } = build;
  for (const [page, entry] of Object.entries(PAGES)) {
    const files = chunksOf(entry, { isStaticOnly: true });
    const gz = gzipBytes(dist, files);
    check(
      `${page}'s first load, all its JavaScript`,
      gz > 0,
      `${(gz / 1024).toFixed(2)} kB gzipped in ${files.length} files`,
    );
  }
}

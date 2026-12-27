// The street files' counts before and after a refresh, as a table for the Landmarks workflow's
// pull request: a big drop is a tagging change on OpenStreetMap or a broken filter. A missing
// index (the first build) counts as none.
//
//   node scripts/search/street-compare.mjs <before index.json> <after index.json>

import { existsSync, readFileSync } from 'node:fs';

/** The streets and files an index counts; none for a missing one. */
const countsOf = (path) => {
  if (!path || !existsSync(path)) return { streets: 0, files: 0 };
  const index = JSON.parse(readFileSync(path, 'utf8'));
  return { streets: index.streets ?? 0, files: index.keys?.length ?? 0 };
};

/** The table, in the other kinds' look (terminalCountsTable). */
export function streetCountsTable(before, after) {
  const line = (label, a, b) => `| ${label} | ${a} | ${b} | ${b - a >= 0 ? '+' : ''}${b - a} |`;
  return [
    '| Studio street files | Before | After | Change |',
    '| --- | ---: | ---: | ---: |',
    line('streets', before.streets, after.streets),
    line('key files', before.files, after.files),
  ].join('\n');
}

const [beforePath, afterPath] = process.argv.slice(2);
if (afterPath) console.log(streetCountsTable(countsOf(beforePath), countsOf(afterPath)));

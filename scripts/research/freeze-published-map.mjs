// Freezes today's published map (public/data/index.v6.json and its line files) as the map the
// drawing suites draw on and beside-test names its cases on (tests/e2e/fixtures/frozen-map.mjs).
//
// The router's recorded answers fit the lines they were recorded on, so the two go together. Run
// it only to move the suites to a newer map, with the dev server up, and commit both files:
//
//   node scripts/research/freeze-published-map.mjs
//   node scripts/research/record-osrm.mjs
import { writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

import { publishedMap } from '../../tests/e2e/fixtures/frozen-map.mjs';

const { index, lines } = publishedMap();
const file = new URL('../../tests/e2e/fixtures/frozen-map.json.gz', import.meta.url);
writeFileSync(file, gzipSync(JSON.stringify({ index, lines }), { level: 9 }));
console.log(`Froze the map published ${index.published_at}: ${lines.length} lines.`);

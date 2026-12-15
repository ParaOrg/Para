// Measures the area files areas.mjs wrote, as a phone would fetch them: the index, and the
// outline files by kind, raw, gzip and brotli (median, 90th percentile, largest, total).
//
// Usage: node scripts/areas/measure.mjs <area dir>
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { brotliCompressSync, constants, gzipSync } from 'node:zlib';

import { areaIndexText } from './area-file.mjs';

const sizesOf = (text) => {
  const buffer = Buffer.from(text);
  return {
    raw: buffer.length,
    gzip: gzipSync(buffer, { level: 9 }).length,
    brotli: brotliCompressSync(buffer, {
      params: { [constants.BROTLI_PARAM_QUALITY]: 11 },
    }).length,
  };
};
const kb = (bytes) => `${(bytes / 1024).toFixed(1)} KB`;
const percentile = (sorted, p) =>
  sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))];

/** A table row of the outline files given: median, p90, largest (named), total, per encoding. */
function describe(label, files) {
  const lines = [`${label}: ${files.length} files`];
  for (const encoding of ['raw', 'gzip', 'brotli']) {
    const sorted = [...files].sort((a, b) => a.sizes[encoding] - b.sizes[encoding]);
    const total = sorted.reduce((sum, file) => sum + file.sizes[encoding], 0);
    const largest = sorted[sorted.length - 1];
    lines.push(
      `  ${encoding.padEnd(6)} median ${kb(percentile(sorted, 0.5).sizes[encoding])}, ` +
        `p90 ${kb(percentile(sorted, 0.9).sizes[encoding])}, ` +
        `largest ${kb(largest.sizes[encoding])} (${largest.name}), total ${kb(total)}`,
    );
  }
  return lines.join('\n');
}

const [dir] = process.argv.slice(2);
if (!dir) throw new Error('Usage: measure.mjs <area dir>');
const indexText = readFileSync(join(dir, 'index.json'), 'utf8');
const index = JSON.parse(indexText);
const counts = Object.groupBy(index.areas, (area) => area.kind);
const files = index.areas.map((area) => ({
  ...area,
  sizes: sizesOf(readFileSync(join(dir, `${area.id}.json`), 'utf8')),
}));
const indexSizes = sizesOf(indexText);
const cityIndexSizes = sizesOf(
  areaIndexText({
    extractAt: index.extract_at,
    areas: index.areas.filter((area) => area.kind !== 'barangay'),
  }),
);

console.log(
  Object.entries(counts)
    .map(([kind, areas]) => `${kind}: ${areas.length}`)
    .join(', '),
);
console.log(
  `Index: ${kb(indexSizes.raw)} raw, ${kb(indexSizes.gzip)} gzip, ${kb(indexSizes.brotli)} brotli`,
);
console.log(
  `Index of cities and municipalities only: ${kb(cityIndexSizes.raw)} raw, ` +
    `${kb(cityIndexSizes.gzip)} gzip, ${kb(cityIndexSizes.brotli)} brotli`,
);
console.log(describe('All outlines', files));
console.log(
  describe(
    'City and municipality outlines',
    files.filter((f) => f.kind !== 'barangay'),
  ),
);
console.log(
  describe(
    'Barangay outlines',
    files.filter((f) => f.kind === 'barangay'),
  ),
);

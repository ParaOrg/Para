// The contributor map's mark on a style made before its dressings came
// (src/features/contribute/map/late-dressings.ts): only on a design with a dressing, only while the
// dressings' chunk is not in, and never on a plain URL; the style's own metadata is kept.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/late-dressings-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { BASEMAPS, MONOCHROME } from '../../src/features/routes/map/basemap.ts';
import { loadDressings } from '../../src/features/routes/map/dressings-loader.ts';
import { withUndressedMark } from '../../src/features/contribute/map/late-dressings.ts';

const STYLE = { version: 8, sources: {}, layers: [], metadata: { 'openmaptiles:version': '3.x' } };
const UNDRESSED = 'para:undressed';
const isMarked = (style) => typeof style !== 'string' && UNDRESSED in (style.metadata ?? {});

test('before the chunk: a dressed design is marked, its metadata kept; Dark and a URL are not', () => {
  const marked = withUndressedMark(MONOCHROME, STYLE);
  assert.ok(isMarked(marked));
  assert.equal(marked.metadata['openmaptiles:version'], '3.x');
  assert.ok(!isMarked(STYLE), 'the style passed in is left as it was');
  const undressedDesigns = BASEMAPS.filter((b) => !b.dressing);
  assert.ok(undressedDesigns.length > 0);
  for (const b of undressedDesigns) assert.ok(!isMarked(withUndressedMark(b, STYLE)), b.id);
  assert.equal(withUndressedMark(MONOCHROME, MONOCHROME.url), MONOCHROME.url);
});

test('once the chunk is in: nothing is marked', async () => {
  await loadDressings();
  for (const b of BASEMAPS) assert.ok(!isMarked(withUndressedMark(b, STYLE)), b.id);
});

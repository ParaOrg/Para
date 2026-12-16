// The public map at rest (src/features/routes/map/resting-map.ts): the hotspot boxes it draws only
// close in are the hotspots' own resting layers, their ids written out there to keep the shared
// chunk's budget.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/resting-map-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FILL } from '../../src/features/routes/map/saved-hotspots-layers.ts';
import { BOX_LAYERS } from '../../src/features/routes/map/resting-map.ts';

test("the boxes drawn close in are the hotspots' fill and outline layers", () => {
  const layers = readFileSync(
    new URL('../../src/features/routes/map/saved-hotspots-layers.ts', import.meta.url),
    'utf8',
  );
  const outline = layers.match(/const OUTLINE = '([^']+)'/)?.[1];
  assert.deepEqual([...BOX_LAYERS], [FILL, outline]);
});

test('the resting layers are the four they were: the stripes are never among them', async () => {
  const { RESTING_LAYERS } = await import('../../src/features/routes/map/rail-rest-layers.ts');
  assert.deepEqual(RESTING_LAYERS, [
    'saved-routes-line',
    'saved-routes-rail-lrt-1',
    'saved-routes-rail-lrt-2',
    'saved-routes-rail-mrt-3',
  ]);
});

test('the facing filter the resting layers keep is the one the stripes keep', () => {
  const source = readFileSync(
    new URL('../../src/features/routes/map/resting-map.ts', import.meta.url),
    'utf8',
  );
  assert.match(source, /const facing = useMemo\(\(\) => keeping\(facingIds\), \[facingIds\]\);/);
  assert.match(source, /\['all', RESTING_FILTER\[id\], facing\]/);
  // The stripes build theirs from the same ids, as `keeping` does (mode-stripes-test holds them to it).
  assert.match(source, /\[\s*'in',\s*\['get', 'id'\],\s*\['literal', ids\],?\s*\]/);
  assert.match(source, /useModeStripes\(map, directions, facingIds, lit\);/);
});

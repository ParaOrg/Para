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

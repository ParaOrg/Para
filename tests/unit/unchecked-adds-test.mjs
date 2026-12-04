// The routes' and the hotspots' sources and layers are added to the map unchecked
// (src/features/routes/map/unchecked-adds.ts): MapLibre's own check serializes the whole style,
// basemap and all, for each one, in the task that opens the map. This is that check, run here on
// what they add, on the public map's way and the studio's: every one reads as the spec says.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/unchecked-adds-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateStyleMin } from '@maplibre/maplibre-gl-style-spec';

import { addSavedRoutes } from '../../src/features/routes/map/saved-routes-layers.ts';
import { addSavedHotspots } from '../../src/features/routes/map/saved-hotspots-layers.ts';

/** A basemap of one label, as the add functions place their layers against the first label. */
function standInMap() {
  const sources = { openmaptiles: { type: 'vector', url: 'https://example.com/tiles.json' } };
  const layers = [
    { id: 'background', type: 'background' },
    { id: 'road-label', type: 'symbol', source: 'openmaptiles', 'source-layer': 'road' },
  ];
  const images = new Set();
  return {
    sources,
    layers,
    addSource: (id, spec) => {
      sources[id] = spec;
    },
    addLayer: (spec, before) => {
      const at = before === undefined ? layers.length : layers.findIndex((l) => l.id === before);
      layers.splice(at, 0, spec);
    },
    getLayer: (id) => layers.find((l) => l.id === id),
    getLayersOrder: () => layers.map((l) => l.id),
    hasImage: (id) => images.has(id),
    addImage: (id) => images.add(id),
  };
}

/** The spec's errors for a style holding what `map` was given. */
const errorsOf = (map) =>
  validateStyleMin({
    version: 8,
    glyphs: 'https://example.com/{fontstack}/{range}.pbf',
    sources: map.sources,
    layers: map.layers,
  }).map((e) => e.message);

test("the routes' and the hotspots' sources and layers read as the spec says", () => {
  const map = standInMap();
  addSavedRoutes(map);
  addSavedHotspots(map);
  assert.ok(map.layers.length > 10, 'their layers are there');
  assert.deepEqual(errorsOf(map), []);
});

test("so do the hotspots' with the dots of some kinds alone, as the public map asks", () => {
  for (const kind of ['terminal', 'hintuan']) {
    const map = standInMap();
    addSavedRoutes(map);
    addSavedHotspots(map, [], {}, [kind]);
    assert.deepEqual(errorsOf(map), [], kind);
  }
});

test('the check finds a layer that does not read', () => {
  const map = standInMap();
  map.addLayer({ id: 'odd', type: 'line', source: 'openmaptiles', paint: { 'line-width': 'x' } });
  assert.ok(errorsOf(map).some((message) => message.includes('line-width')));
});

// The routes' and the hotspots' sources and layers are added to the map unchecked
// (src/features/routes/map/unchecked-adds.ts): MapLibre's own check serializes the whole style,
// basemap and all, for each one, in the task that opens the map, and the station mask's filters
// are set unchecked for the same reason. This is that check, run here on what they add and set:
// every one reads as the spec says.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/unchecked-adds-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateStyleMin } from '@maplibre/maplibre-gl-style-spec';

import { addSavedRoutes } from '../../src/features/routes/map/saved-routes-layers.ts';
import { addSavedHotspots } from '../../src/features/routes/map/saved-hotspots-layers.ts';
import { maskStations } from '../../src/features/routes/map/station-mask.ts';
import { ESTABLISHMENT_ANCHOR } from '../../src/features/routes/map/establishment-loader.ts';
import { addEstablishmentLayers } from '../../src/features/routes/map/establishments.ts';
import { RAIL_STOPS } from '../../src/features/routes/map/monochrome.ts';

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
  for (const dotKinds of [[], ['terminal'], ['hintuan']]) {
    const map = standInMap();
    addSavedRoutes(map);
    addSavedHotspots(map, [], {}, dotKinds);
    assert.deepEqual(errorsOf(map), [], JSON.stringify(dotKinds));
  }
});

test("the station mask's filters on the basemap's place labels read as the spec says", () => {
  const layers = [
    { id: 'poi', type: 'symbol', source: 'openmaptiles', 'source-layer': 'poi' },
    {
      id: 'poi-rail',
      type: 'symbol',
      source: 'openmaptiles',
      'source-layer': 'poi',
      filter: ['==', ['get', 'class'], 'railway'],
    },
  ];
  const map = {
    getStyle: () => ({ layers }),
    getFilter: (id) => layers.find((l) => l.id === id).filter ?? null,
    setFilter: (id, filter) => {
      layers.find((l) => l.id === id).filter = filter;
    },
  };
  const station = {
    id: 'anonas',
    name: 'Anonas',
    kind: 'hintuan',
    line: 'LRT-2',
    point: { type: 'Point', coordinates: [121.0566, 14.6278] },
  };
  maskStations(map, [station]);
  assert.ok(
    layers.every((l) => l.filter),
    'both masked',
  );
  assert.deepEqual(errorsOf({ sources: standInMap().sources, layers }), []);
});

test("the establishments' layers, and the place labels' filters they set, read as the spec says", () => {
  const map = standInMap();
  const poi = {
    id: 'poi-level-1',
    type: 'symbol',
    source: 'openmaptiles',
    'source-layer': 'poi',
    filter: ['all', ['==', ['geometry-type'], 'Point'], ['<=', ['get', 'rank'], 14]],
  };
  const before = structuredClone(poi.filter);
  map.layers.push(poi, { ...RAIL_STOPS }, ESTABLISHMENT_ANCHOR);
  Object.assign(map, {
    getSource: (id) => map.sources[id],
    getStyle: () => ({ layers: [...map.layers] }),
    setFilter: (id, filter) => {
      map.layers.find((l) => l.id === id).filter = filter;
    },
    moveLayer: (id, before) => {
      const layer = map.layers.find((l) => l.id === id);
      map.layers.splice(map.layers.indexOf(layer), 1);
      map.addLayer(layer, before);
    },
    style: { addLayer: (layer, before) => map.addLayer(layer, before) },
    _update: () => map,
  });
  addEstablishmentLayers(map);
  assert.ok(
    map.layers.some((l) => l.id.startsWith('establishments-')),
    'their layers are there',
  );
  assert.notDeepEqual(poi.filter, before, 'the place labels give the establishments up');
  assert.deepEqual(errorsOf(map), []);
});

test('the check finds a layer that does not read', () => {
  const map = standInMap();
  map.addLayer({ id: 'odd', type: 'line', source: 'openmaptiles', paint: { 'line-width': 'x' } });
  assert.ok(errorsOf(map).some((message) => message.includes('line-width')));
});

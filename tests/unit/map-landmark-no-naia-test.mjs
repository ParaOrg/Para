// A landmarks file without NAIA leaves the design's airport names whole
// (src/features/routes/map/landmark-markers.ts). Its own file: the reader keeps the first file it
// reads for the page, so the layer test's file with NAIA would be the one read here too.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/map-landmark-no-naia-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

import { mapLandmarkFileText } from '../../scripts/map-landmarks/map-landmark-file.mjs';

// The markers' glyphs are imported as `.svg?raw`, which only Vite reads.
registerHooks({
  resolve: (specifier, context, next) =>
    specifier.endsWith('.svg?raw')
      ? { url: 'data:text/javascript,export default "";', shortCircuit: true }
      : next(specifier, context),
});
const { LANDMARK_SOURCE, drawLandmarks } =
  await import('../../src/features/routes/map/landmark-markers.ts');

const AIRPORT_FILTER = ['all', ['has', 'iata']];
const FILE = JSON.parse(
  mapLandmarkFileText({
    extractAt: '2026-11-23T21:21:17Z',
    landmarks: [
      {
        id: 'w3',
        kind: 'mall',
        point: [121.0566, 14.5849],
        fromZoom: 11,
        areaHa: 11.4,
        name: 'SM Megamall',
      },
    ],
  }),
);

test("a file without NAIA's airport leaves the design's airport names whole", async () => {
  globalThis.fetch = async () => ({ ok: true, json: async () => FILE });
  const layers = [
    { id: 'airport', type: 'symbol', sourceLayer: 'aerodrome_label', filter: AIRPORT_FILTER },
    { id: 'establishments', type: 'background' },
  ].map((layer) => ({ layout: {}, ...layer }));
  const sources = new Map();
  const indexOf = (id) => layers.findIndex((layer) => layer.id === id);
  const map = {
    getLayersOrder: () => layers.map(({ id }) => id),
    getLayer: (id) => layers[indexOf(id)],
    addLayer: (spec, before) =>
      layers.splice(before ? indexOf(before) : layers.length, 0, { ...spec }),
    moveLayer: () => {},
    removeLayer: (id) => layers.splice(indexOf(id), 1),
    getSource: (id) => sources.get(id),
    addSource: (id, spec) => sources.set(id, { ...spec, setData: () => {} }),
    removeSource: (id) => sources.delete(id),
    hasImage: () => true,
    addImage: () => {},
    getFilter: (id) => layers[indexOf(id)].filter,
    setFilter: () => assert.fail('no layer should be filtered'),
    on: () => {},
  };
  drawLandmarks(map);
  await new Promise((resolve) => setTimeout(resolve, 0));
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.ok(map.getSource(LANDMARK_SOURCE));
  assert.deepEqual(map.getFilter('airport'), AIRPORT_FILTER);
});

// The landmarks the map names at city zoom, on the map (src/features/routes/map/landmark-markers.ts):
// the file the script writes reads under the reader's contract, each kind gets its marker and its
// zooms, the layer sits under the design's town names and goes back there after a design switch,
// and the design's own airport names give way to NAIA's marker.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/map-landmark-layer-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { registerHooks } from 'node:module';

import { createExpression, featureFilter } from '@maplibre/maplibre-gl-style-spec';

import { mapLandmarkFileText } from '../../scripts/map-landmarks/map-landmark-file.mjs';
import { MAP_LANDMARK_KINDS as SCRIPT_KINDS } from '../../scripts/map-landmarks/map-landmark-pick.mjs';
import { ESTABLISHMENT_COLOURS } from '../../src/design-system/foundation/establishment-colours.ts';
import { FAMILY_COLOUR } from '../../src/features/routes/map/establishment-families.ts';
import { familyOfGlyph } from '../../src/features/routes/map/establishment-kinds.ts';
import { PARK_DOT_ZOOM } from '../../src/features/routes/map/street-detail-zoom.ts';
import {
  MAP_LANDMARK_KINDS,
  mapLandmarkFileSchema,
} from '../../src/features/routes/published/map-landmark-file-schema.ts';

// The markers' glyphs are imported as `.svg?raw`, which only Vite reads: here each is an empty
// module, as the stand-in map below has every image already.
registerHooks({
  resolve: (specifier, context, next) =>
    specifier.endsWith('.svg?raw')
      ? { url: 'data:text/javascript,export default "";', shortCircuit: true }
      : next(specifier, context),
});
const { LANDMARK_LOOK, landmarkFeatures } =
  await import('../../src/features/routes/map/landmark-kinds.ts');
const { LANDMARK_LAYER, LANDMARK_SOURCE, drawLandmarks } =
  await import('../../src/features/routes/map/landmark-markers.ts');
const { isTownNames } = await import('../../src/features/routes/map/establishment-order.ts');
const { isAirportNames } = await import('../../src/features/routes/map/naia-name.ts');

const ROWS = [
  {
    id: 'r1',
    kind: 'airport',
    point: [121.0147, 14.5122],
    fromZoom: 11,
    areaHa: 510.2,
    name: 'NAIA',
  },
  {
    id: 'w2',
    kind: 'airport-terminal',
    point: [121.02, 14.52],
    fromZoom: 13,
    areaHa: 6.7,
    name: 'NAIA Terminal 3',
  },
  {
    id: 'w3',
    kind: 'mall',
    point: [121.0566, 14.5849],
    fromZoom: 11,
    areaHa: 11.4,
    name: 'SM Megamall',
  },
  {
    id: 'r4',
    kind: 'park',
    point: [121.0493, 14.6515],
    fromZoom: 11,
    areaHa: 27.3,
    name: 'Quezon Memorial Circle',
  },
];
const FILE = JSON.parse(
  mapLandmarkFileText({ extractAt: '2026-11-23T21:21:17Z', landmarks: ROWS }),
);

test('the file the script writes reads under the contract, with the same kinds', () => {
  const { landmarks } = mapLandmarkFileSchema.parse(FILE);
  assert.deepEqual(landmarks[2], {
    osmId: 'w3',
    kind: 'mall',
    point: [121.0566, 14.5849],
    fromZoom: 11,
    areaHa: 11.4,
    name: 'SM Megamall',
  });
  assert.deepEqual([...MAP_LANDMARK_KINDS], SCRIPT_KINDS);
  assert.deepEqual(Object.keys(LANDMARK_LOOK).sort(), [...MAP_LANDMARK_KINDS].sort());
  assert.throws(() =>
    mapLandmarkFileSchema.parse({
      ...FILE,
      landmarks: [['w1', 'school', 121, 14.5, 13, 2, 'A School']],
    }),
  );
});

test('each kind has its marker, a park in its own green and the airport in transport blue', () => {
  const icons = new URL('../../src/features/routes/map/establishment-icons/maki/', import.meta.url);
  for (const { glyph, family } of Object.values(LANDMARK_LOOK)) {
    assert.ok(existsSync(new URL(`${glyph}.svg`, icons)), glyph);
    assert.equal(familyOfGlyph(glyph), family, glyph);
  }
  assert.equal(FAMILY_COLOUR.park, ESTABLISHMENT_COLOURS['Map/Establishment/Park/surface']);
  assert.equal(FAMILY_COLOUR.park, '#57a700');
});

/** Whether the layer shows a place at `zoom`: MapLibre reads a filter's zoom by the tile's, whole. */
const shownAt = (feature, zoom) =>
  featureFilter(LANDMARK_LAYER.filter, 'filter').filter(
    { zoom: Math.floor(zoom) },
    { type: 1, properties: feature.properties },
  );

test('a place shows from its own zoom until its kind gives way', () => {
  const [airport, terminal, mall, park] = landmarkFeatures(
    mapLandmarkFileSchema.parse(FILE).landmarks,
  ).features;
  assert.deepEqual(
    [11, 13, 14].map((zoom) => shownAt(airport, zoom)),
    [true, true, false],
  );
  assert.deepEqual(
    [12, 13, 18].map((zoom) => shownAt(terminal, zoom)),
    [false, true, true],
  );
  assert.deepEqual(
    [11, 13, 14].map((zoom) => shownAt(mall, zoom)),
    [true, true, false],
  );
  assert.deepEqual(
    [13, 15, 16, 16.9, PARK_DOT_ZOOM].map((zoom) => shownAt(park, zoom)),
    [true, true, true, true, false],
  );
  assert.equal(mall.properties.image, 'establishment-shop');
  assert.equal(park.properties.nameColour, ESTABLISHMENT_COLOURS['Map/Establishment/Park/content']);
});

/** Positron's (and Liberty's) place and airport labels as the tiles' styles have them. */
const POSITRON_LABELS = [
  {
    id: 'airport',
    type: 'symbol',
    sourceLayer: 'aerodrome_label',
    filter: ['all', ['has', 'iata']],
  },
  {
    id: 'label_other',
    type: 'symbol',
    sourceLayer: 'place',
    filter: [
      'match',
      ['get', 'class'],
      ['city', 'continent', 'country', 'state', 'town', 'village'],
      false,
      true,
    ],
  },
  {
    id: 'label_village',
    type: 'symbol',
    sourceLayer: 'place',
    filter: ['==', ['get', 'class'], 'village'],
  },
  {
    id: 'label_town',
    type: 'symbol',
    sourceLayer: 'place',
    filter: ['==', ['get', 'class'], 'town'],
  },
  {
    id: 'label_city',
    type: 'symbol',
    sourceLayer: 'place',
    filter: ['all', ['==', ['get', 'class'], 'city'], ['!=', ['get', 'capital'], 2]],
  },
];

test("the design's town names are found by what they are, in each design", () => {
  assert.deepEqual(
    POSITRON_LABELS.filter(isTownNames).map(({ id }) => id),
    ['label_town'],
  );
  const fiordTown = {
    type: 'symbol',
    sourceLayer: 'place',
    filter: [
      'all',
      ['match', ['geometry-type'], ['MultiPoint', 'Point'], true, false],
      ['==', ['get', 'class'], 'town'],
    ],
  };
  assert.ok(isTownNames(fiordTown));
  assert.deepEqual(
    POSITRON_LABELS.filter(isAirportNames).map(({ id }) => id),
    ['airport'],
  );
});

/** A stand-in map: its layers in order, its sources, every image already, and its listeners. */
function standInMap(layers) {
  const order = layers.map((layer) => ({ layout: {}, ...layer }));
  const sources = new Map();
  const listeners = [];
  const indexOf = (id) => order.findIndex((layer) => layer.id === id);
  const map = {
    getLayersOrder: () => order.map(({ id }) => id),
    getLayer: (id) => order[indexOf(id)],
    addLayer: (spec, before) =>
      order.splice(before ? indexOf(before) : order.length, 0, {
        ...spec,
        layout: { ...spec.layout },
      }),
    moveLayer: (id, before) => {
      const [layer] = order.splice(indexOf(id), 1);
      order.splice(indexOf(before), 0, layer);
    },
    removeLayer: (id) => order.splice(indexOf(id), 1),
    getSource: (id) => sources.get(id),
    addSource: (id, spec) =>
      sources.set(id, {
        ...spec,
        setData: (data) => sources.set(id, { ...spec, data, setData: sources.get(id).setData }),
      }),
    removeSource: (id) => sources.delete(id),
    hasImage: () => true,
    addImage: () => {},
    getFilter: (id) => map.getLayer(id).filter,
    setFilter: (id, filter) => (map.getLayer(id).filter = filter ?? undefined),
    on: (event, listener) => listeners.push(listener),
    fire: () => listeners.forEach((listener) => listener()),
  };
  return map;
}

const ANCHOR = { id: 'establishments', type: 'background' };
const settled = () => new Promise((resolve) => setTimeout(resolve, 0));

const AIRPORT_FILTER = POSITRON_LABELS[0].filter;
const airportShown = (map, iata) =>
  featureFilter(map.getFilter('airport'), 'filter').filter(
    { zoom: 12 },
    { type: 1, properties: { iata } },
  );

test("the layer goes under the town names, NAIA's own name is cut from the basemap's, and a switch keeps both", async () => {
  globalThis.fetch = async () => ({ ok: true, json: async () => FILE });
  const map = standInMap([...POSITRON_LABELS, ANCHOR]);
  drawLandmarks(map);
  const order = () => map.getLayersOrder();
  assert.equal(order().indexOf(LANDMARK_SOURCE), order().indexOf('label_town') - 1);
  assert.deepEqual(map.getFilter('airport'), AIRPORT_FILTER);
  await settled();
  await settled();
  assert.equal(map.getSource(LANDMARK_SOURCE).data.features.length, ROWS.length);
  // NAIA's name goes; Sangley's, or any other airport's, stays.
  assert.equal(airportShown(map, 'MNL'), false);
  assert.equal(airportShown(map, 'SGL'), true);

  // A design switch carries the layer to the top and brings the design's airport names back.
  map.moveLayer(LANDMARK_SOURCE, ANCHOR.id);
  map.moveLayer(ANCHOR.id, LANDMARK_SOURCE);
  map.setFilter('airport', AIRPORT_FILTER);
  drawLandmarks(map);
  assert.equal(order().indexOf(LANDMARK_SOURCE), order().indexOf('label_town') - 1);
  assert.equal(airportShown(map, 'MNL'), false);
  assert.equal(airportShown(map, 'SGL'), true);
  // Drawn again, the filter is not wrapped a second time.
  drawLandmarks(map);
  assert.equal(JSON.stringify(map.getFilter('airport')).split('"MNL"').length, 2);

  // Location Labels off: the style has no anchor, the landmarks go, and the airport names are whole.
  map.removeLayer(ANCHOR.id);
  map.fire();
  assert.equal(map.getLayer(LANDMARK_SOURCE), undefined);
  assert.equal(map.getSource(LANDMARK_SOURCE), undefined);
  assert.deepEqual(map.getFilter('airport'), AIRPORT_FILTER);
});

test('an airport name with no filter of its own is cut and given back whole', async () => {
  globalThis.fetch = async () => ({ ok: true, json: async () => FILE });
  const bare = standInMap([
    { id: 'airport', type: 'symbol', sourceLayer: 'aerodrome_label' },
    ANCHOR,
  ]);
  drawLandmarks(bare);
  await settled();
  await settled();
  assert.equal(airportShown(bare, 'MNL'), false);
  assert.equal(airportShown(bare, 'SGL'), true);
  bare.removeLayer(ANCHOR.id);
  bare.fire();
  assert.equal(bare.getFilter('airport'), undefined);
});

test('where two collide, the place that shows sooner goes first, then the bigger', () => {
  const sortKey = (fromZoom, areaHa) =>
    createExpression(
      LANDMARK_LAYER.layout['symbol-sort-key'],
      'layers[0].layout.symbol-sort-key',
    ).value.evaluate({ zoom: 12 }, { type: 1, properties: { fromZoom, areaHa } });
  assert.ok(sortKey(11, 3.7) < sortKey(12, 90));
  assert.ok(sortKey(11, 11) < sortKey(11, 3.7));
  assert.ok(sortKey(12, 90) < sortKey(12, 5));
});

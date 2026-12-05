// The far-out tiles' lightening (scripts/tiles/lighten.mjs): the vector-tile codec, what the styles
// can draw, and one tile lightened. The file written back: tiles-pmtiles-write-test.mjs.
//
//   node --test tests/unit/tiles-lighten-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gunzipSync, gzipSync } from 'node:zlib';

import { drawnData } from '../../scripts/tiles/drawn-data.mjs';
import { lightenTile } from '../../scripts/tiles/lighten-tile.mjs';
import { decodeTile, encodeTile } from '../../scripts/tiles/mvt.mjs';

/** A property value's `Value` message: a string (field 1) or a uint (field 5). */
function raw(value) {
  if (typeof value === 'string') {
    const bytes = Buffer.from(value);
    return Buffer.concat([Buffer.from([0x0a, bytes.length]), bytes]);
  }
  return Buffer.from([0x28, value]);
}

function feature(type, properties, geometry = [9, 2, 4]) {
  const map = new Map(Object.entries(properties).map(([k, v]) => [k, { value: v, raw: raw(v) }]));
  return { id: undefined, type, geometry: Buffer.from(geometry), properties: map };
}

const layer = (name, features) => ({ name, version: 2, extent: 4096, features });

const tile = () => [
  layer('place', [
    feature(1, { class: 'city', name: 'Manila', 'name:de': 'Manila', name_int: 'Manila' }),
    feature(1, { class: 'village', name: 'Wawa' }),
  ]),
  layer('landcover', [feature(3, { class: 'farmland' }, [9, 1, 1, 26, 2, 0])]),
  layer('mountain_peak', [feature(1, { class: 'peak', name: 'Banahaw' })]),
];

const style = (layers) => ({ version: 8, sources: {}, layers });
const STYLES = {
  monochrome: style([
    {
      id: 'city',
      type: 'symbol',
      source: 'openmaptiles',
      'source-layer': 'place',
      filter: ['==', ['get', 'class'], 'city'],
      layout: { 'text-field': '{name}' },
    },
    { id: 'grass', type: 'fill', source: 'openmaptiles', 'source-layer': 'landcover' },
  ]),
  colour: style([
    {
      id: 'grass',
      type: 'fill',
      source: 'openmaptiles',
      'source-layer': 'landcover',
      filter: ['==', 'class', 'grass'],
    },
  ]),
};

test('a tile written back decodes to the same layers, features and properties', () => {
  const bytes = encodeTile(tile());
  assert.deepEqual(encodeTile(decodeTile(bytes)), bytes);
  const [place] = decodeTile(bytes);
  assert.equal(place.name, 'place');
  assert.equal(place.features[0].properties.get('name').value, 'Manila');
  assert.deepEqual(place.features[1].geometry, Buffer.from([9, 2, 4]));
});

test('what the styles draw: the layers they read, by filter, and the properties they read', () => {
  const drawn = drawnData(STYLES);
  assert.deepEqual([...drawn.keys()].sort(), ['landcover', 'place']);
  assert.deepEqual([...drawn.get('place').reads].sort(), ['class', 'name']);
  const evaluate = (sourceLayer, properties) =>
    drawn.get(sourceLayer).tests.some((t) => t({ type: 1, properties }));
  assert.equal(evaluate('place', { class: 'city' }), true);
  assert.equal(evaluate('place', { class: 'village' }), false);
  assert.equal(evaluate('landcover', { class: 'farmland' }), true, 'an unfiltered layer draws all');
});

test('a filter that reads the zoom keeps what it passes at any zoom', () => {
  const zoomed = style([
    {
      id: 'towns',
      type: 'symbol',
      source: 'openmaptiles',
      'source-layer': 'place',
      filter: ['all', ['==', ['get', 'class'], 'town'], ['>=', ['zoom'], 12]],
    },
  ]);
  const [test1] = drawnData({ zoomed }).get('place').tests;
  assert.equal(test1({ type: 1, properties: { class: 'town' } }), true);
});

test('a key read by a worked-out expression keeps every property', () => {
  const dynamic = style([
    {
      id: 'names',
      type: 'symbol',
      source: 'openmaptiles',
      'source-layer': 'place',
      layout: { 'text-field': ['get', ['concat', 'name:', 'en']] },
    },
  ]);
  assert.ok(drawnData({ dynamic }).get('place').reads.has('*'));
});

test('a lightened tile keeps what a style draws, untouched, and nothing else', () => {
  const drawn = drawnData(STYLES);
  const before = gzipSync(encodeTile(tile()));
  const { bytes, featuresDropped, propertiesDropped } = lightenTile(before, drawn, true);
  const layers = decodeTile(gunzipSync(bytes));
  assert.deepEqual(
    layers.map((l) => [l.name, l.features.length]),
    [
      ['place', 1],
      ['landcover', 1],
    ],
  );
  const [city] = layers[0].features;
  assert.deepEqual([...city.properties.keys()].sort(), ['class', 'name']);
  assert.deepEqual(layers[1].features[0].geometry, Buffer.from([9, 1, 1, 26, 2, 0]));
  assert.equal(featuresDropped, 2, 'the village and the peak');
  assert.equal(propertiesDropped, 2, "Manila's translations");
});

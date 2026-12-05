// The far-out tiles' lightening (scripts/tiles/lighten.mjs): the vector-tile codec, what the styles
// can draw, one tile lightened, and the PMTiles file written back.
//
//   node --test tests/unit/tiles-lighten-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gunzipSync, gzipSync } from 'node:zlib';

import { drawnData } from '../../scripts/tiles/drawn-data.mjs';
import { lightenTile } from '../../scripts/tiles/lighten-tile.mjs';
import { decodeTile, encodeTile } from '../../scripts/tiles/mvt.mjs';
import { PmtilesFile, zxyToTileId } from '../../scripts/tiles/pmtiles.mjs';
import { writePmtiles } from '../../scripts/tiles/pmtiles-write.mjs';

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

/** A source as PmtilesFile is, over `tiles` ([z, x, y, body]). */
function fakeSource(tiles) {
  const header = Buffer.alloc(127);
  header.write('PMTiles', 0, 'latin1');
  header[7] = 3;
  header[97] = 2;
  header[98] = 2;
  header[101] = 14;
  const sorted = tiles
    .map(([z, x, y, body]) => ({ tileId: zxyToTileId(z, x, y), bytes: Buffer.from(body) }))
    .sort((a, b) => a.tileId - b.tileId);
  return {
    header: { internalCompression: 2 },
    rawHeader: () => header,
    rawMetadata: () => gzipSync(JSON.stringify({ version: '2026-12-05' })),
    tiles: () => sorted.values(),
  };
}

test('a written file reads back tile for tile, with identical tiles stored once', () => {
  const path = join(mkdtempSync(join(tmpdir(), 'lighten-')), 'out.pmtiles');
  const tiles = [
    [0, 0, 0, 'world'],
    [1, 0, 0, 'sea'],
    [1, 1, 0, 'sea'],
    [1, 0, 1, 'land'],
  ];
  writePmtiles(path, fakeSource(tiles), (tileId, bytes) => bytes);
  const file = new PmtilesFile(path);
  for (const [z, x, y, body] of tiles) assert.equal(String(file.tile(z, x, y)), body);
  assert.equal(file.header.addressedTiles, 4);
  assert.deepEqual(file.metadata(), { version: '2026-12-05' });
  assert.equal(file.bytes, file.header.dataOffset + 'worldsealand'.length);
  file.close();
});

test('a file too big for one root directory gets leaf directories', () => {
  const path = join(mkdtempSync(join(tmpdir(), 'lighten-')), 'big.pmtiles');
  const tiles = [];
  // Bodies of scattered lengths, so the directory does not compress into the root's 16 kB.
  let seed = 1;
  for (let x = 0; x < 256; x += 1) {
    for (let y = 0; y < 256; y += 1) {
      seed = (seed * 1_103_515_245 + 12_345) % 2 ** 31;
      tiles.push([8, x, y, `${x}/${y}`.padEnd(8 + (seed % 200), '.')]);
    }
  }
  writePmtiles(path, fakeSource(tiles), (tileId, bytes) => bytes);
  const file = new PmtilesFile(path);
  assert.ok(file.header.dataOffset > file.header.leafOffset, 'has leaves');
  for (const [z, x, y, body] of [tiles[0], tiles[40_000], tiles.at(-1)]) {
    assert.equal(String(file.tile(z, x, y)), body);
  }
  assert.equal([...file.entries()].length, tiles.length);
  file.close();
});

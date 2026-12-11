// The area files area search reads (scripts/areas/): the committed index is sound, every area in
// it has its outline beside it, and the build's simplification keeps rings closed and uncrossed.
//
//   node --test tests/unit/area-files-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

import { AREA_DIRECTORY, areaIndexProblems } from '../../scripts/areas/area-file.mjs';
import {
  hasCrossingEdges,
  simplifyMultiPolygon,
  simplifyRing,
} from '../../scripts/areas/simplify.mjs';

const indexText = readFileSync(`${AREA_DIRECTORY}/index.json`, 'utf8');
const index = JSON.parse(indexText);

test('the committed index is sound', () => {
  assert.deepEqual(areaIndexProblems(indexText), []);
});

test('every area in the index has its outline, a MultiPolygon credited to OpenStreetMap', () => {
  const missing = index.areas.filter((area) => !existsSync(`${AREA_DIRECTORY}/${area.id}.json`));
  assert.deepEqual(missing, []);
  const marikina = index.areas.find((area) => area.name === 'Marikina' && area.kind === 'city');
  assert.ok(marikina, 'Marikina is in the index');
  const outline = JSON.parse(readFileSync(`${AREA_DIRECTORY}/${marikina.id}.json`, 'utf8'));
  assert.equal(outline.geometry.type, 'MultiPolygon');
  assert.equal(outline.properties.attribution, '© OpenStreetMap contributors');
});

test('a barangay names its city', () => {
  const tumana = index.areas.find((area) => area.name === 'Tumana');
  const parent = index.areas.find((area) => area.id === tumana?.parent);
  assert.equal(parent?.name, 'Marikina');
});

// A 1 km square near Manila with a 2 m wobble on one side, and a spike to the north.
const SQUARE = [
  [121.0, 14.6],
  [121.00463, 14.60002],
  [121.00927, 14.6],
  [121.00927, 14.60904],
  [121.00463, 14.62],
  [121.0, 14.60904],
  [121.0, 14.6],
];

test('a simplified ring drops the wobble, keeps the spike and stays closed', () => {
  const ring = simplifyRing(SQUARE, 5, 5);
  assert.ok(ring);
  assert.deepEqual(ring[0], ring.at(-1));
  assert.ok(!ring.some(([lng, lat]) => lng === 121.00463 && lat === 14.60002));
  assert.ok(ring.some(([, lat]) => lat === 14.62));
});

test('crossing edges are found, and a simplified outline has none', () => {
  const bowtie = [
    [
      [
        [0, 0],
        [1, 1],
        [1, 0],
        [0, 1],
        [0, 0],
      ],
    ],
  ];
  assert.equal(hasCrossingEdges(bowtie), true);
  const { coordinates } = simplifyMultiPolygon([[SQUARE]], 5, 5);
  assert.equal(hasCrossingEdges(coordinates), false);
});

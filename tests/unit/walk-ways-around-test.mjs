// The basemap's ways round a walk (walkWaysAround), read from a stand-in for the map's loaded
// tiles: only the ways near the walk of the deepest zoom loaded at both ends, each with its tile,
// and none while no zoom's tile at either end is loaded.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/walk-ways-around-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { walkWaysAround } from '../../src/features/routes/map/walk-ways-around.ts';

// Two points about 150 m apart in Sampaloc, in z14 tile 13698/7519.
const START = [120.9905, 14.6085];
const BOARD = [120.992, 14.6085];
const TILE = { _z: 14, _x: 13698, _y: 7519 };

const line = (coordinates, tile = TILE, properties = { class: 'minor' }) => ({
  ...tile,
  properties,
  geometry: { type: 'LineString', coordinates },
});

const mapOf = (features) => ({
  querySourceFeatures: (source, { sourceLayer }) => {
    assert.equal(source, 'openmaptiles');
    assert.equal(sourceLayer, 'transportation');
    return features;
  },
});

test('the deepest tiles’ ways near the walk, each with the tile it came from', () => {
  const street = line([START, BOARD]);
  const shallow = line([START, BOARD], { _z: 13, _x: 6849, _y: 3759 });
  const far = line([
    [121.02, 14.62],
    [121.03, 14.62],
  ]);
  const ways = walkWaysAround(mapOf([street, shallow, far]), START, BOARD);
  assert.equal(ways.length, 1);
  assert.deepEqual(ways[0].lines, [[START, BOARD]]);
  assert.deepEqual(ways[0].tile, { z: 14, x: 13698, y: 7519 });
  assert.deepEqual(ways[0].properties, { class: 'minor' });
});

test('a way passing through the box with no point in it is kept', () => {
  const across = line([
    [120.985, 14.6087],
    [120.997, 14.6087],
  ]);
  assert.equal(walkWaysAround(mapOf([across]), START, BOARD).length, 1);
});

test('a pedestrian area is walked round its rings', () => {
  const ring = [START, [120.991, 14.6095], BOARD, START];
  const plaza = {
    ...TILE,
    properties: { class: 'path' },
    geometry: { type: 'Polygon', coordinates: [ring] },
  };
  assert.deepEqual(walkWaysAround(mapOf([plaza]), START, BOARD)[0].lines, [ring]);
});

test('no ways while the deepest tile at either end is not loaded', () => {
  const street = line([START, BOARD]);
  const farBoard = [121.006, 14.6085]; // the next tile east, 13699
  assert.deepEqual(walkWaysAround(mapOf([street]), START, farBoard), []);
  assert.deepEqual(
    walkWaysAround(mapOf([line([START, BOARD], { _z: 13, _x: 6849, _y: 3759 })]), START, BOARD),
    [],
  );
});

test('tiles deeper than z14 (OpenFreeMap goes to 15): the deepest loaded are read', () => {
  const deep = { _z: 15, _x: 27396, _y: 15039 };
  const street = line([START, BOARD], deep);
  const shallow = line([START, BOARD]);
  const ways = walkWaysAround(mapOf([shallow, street]), START, BOARD);
  assert.equal(ways.length, 1);
  assert.deepEqual(ways[0].tile, { z: 15, x: 27396, y: 15039 });
});

test('z15 loaded at one end only: the z14 tiles whole at both ends are read', () => {
  // In the same z14 tile as START, but the next z15 tile east (27397), whose tile is not loaded.
  const board = [120.9935, 14.6085];
  const deepAtStart = line([START, [120.992, 14.6085]], { _z: 15, _x: 27396, _y: 15039 });
  const shallow = line([START, board]);
  const ways = walkWaysAround(mapOf([deepAtStart, shallow]), START, board);
  assert.equal(ways.length, 1);
  assert.deepEqual(ways[0].tile, { z: 14, x: 13698, y: 7519 });
});

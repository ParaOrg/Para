// Commuter search, ticket 03: the chips' lists before anything is typed, each kind nearest first,
// from the commuter or from the middle of the map in sight, 40 at most.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/search-chips-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  MAX_CHIP_PLACES,
  chipPlaces,
  rowOfChipPlace,
} from '../../src/features/routes/search/search-chips.ts';

const box = (id, name, at, extra = {}) => ({
  id,
  name,
  informal: null,
  aliases: [],
  kind: 'hintuan',
  point: { type: 'Point', coordinates: at },
  area: null,
  note: null,
  createdAt: '2026-01-01T00:00:00Z',
  line: null,
  ...extra,
});

const mark = (id, name, kind, at) => ({
  landmark: { id, name, kind, point: at, reach: [at], aliases: [] },
});

const CUBAO = [121.0527, 14.6225];
const FAIRVIEW = [121.06, 14.733];

const HOTSPOTS = [
  box('t-fairview', 'SM Fairview Terminal', [121.061, 14.734], { kind: 'terminal' }),
  box('t-cubao', 'Cubao Terminal', [121.053, 14.62], { kind: 'terminal' }),
  box('h-cubao', 'Cubao Farmers', [121.054, 14.619]),
  box('s-lrt', 'Araneta Center–Cubao', [121.0528, 14.6226], { line: 'LRT-2' }),
  box('s-mrt', 'Quezon Avenue', [121.0377, 14.6427], { line: 'MRT-3' }),
  box('s-carousel', 'Quezon Avenue Carousel', [121.0378, 14.6428], { line: 'EDSA-C' }),
  box('s-ferry', 'Guadalupe Ferry', [121.045, 14.567], { line: 'PRFS' }),
];

const LANDMARKS = [
  mark('w1', 'Gateway Mall', 'mall', [121.0532, 14.6219]),
  mark('w2', 'SM City Fairview', 'mall', [121.0605, 14.7335]),
  mark('n3', 'Cubao Station', 'station', [121.0517, 14.6195]),
  mark('w4', 'University of Santo Tomas', 'university', [120.9892, 14.6099]),
  mark('n5', 'Cubao Elementary School', 'school', [121.0497, 14.6182]),
  mark('w6', 'St. Luke’s', 'hospital', [121.0335, 14.6226]),
];

const names = (places) =>
  places.map((p) => (p.type === 'hotspot' ? p.hotspot.name : p.landmark.name));

test('Terminals: Para terminals only, nearest first', () => {
  assert.deepEqual(names(chipPlaces('terminals', HOTSPOTS, LANDMARKS, CUBAO)), [
    'Cubao Terminal',
    'SM Fairview Terminal',
  ]);
  assert.deepEqual(names(chipPlaces('terminals', HOTSPOTS, LANDMARKS, FAIRVIEW)), [
    'SM Fairview Terminal',
    'Cubao Terminal',
  ]);
});

test("Stations: Para's train and Carousel stations with the landmark file's, never the ferry", () => {
  assert.deepEqual(names(chipPlaces('stations', HOTSPOTS, LANDMARKS, CUBAO)), [
    'Araneta Center–Cubao',
    'Cubao Station',
    'Quezon Avenue',
    'Quezon Avenue Carousel',
  ]);
});

test('Malls: the landmark file’s malls, nearest the middle in sight first', () => {
  assert.deepEqual(names(chipPlaces('malls', HOTSPOTS, LANDMARKS, FAIRVIEW)), [
    'SM City Fairview',
    'Gateway Mall',
  ]);
});

test('Schools: schools and universities together', () => {
  assert.deepEqual(names(chipPlaces('schools', HOTSPOTS, LANDMARKS, CUBAO)), [
    'Cubao Elementary School',
    'University of Santo Tomas',
  ]);
});

test('each place says how far it is, in metres', () => {
  const [nearest] = chipPlaces('malls', HOTSPOTS, LANDMARKS, CUBAO);
  assert.ok(nearest.distanceM > 50 && nearest.distanceM < 100, `${nearest.distanceM} m`);
});

test('40 at most', () => {
  const many = Array.from({ length: 60 }, (_, i) =>
    mark(`w${i}`, `Mall ${i}`, 'mall', [121 + i / 1000, 14.6]),
  );
  const places = chipPlaces('malls', [], many, [121, 14.6]);
  assert.equal(MAX_CHIP_PLACES, 40);
  assert.equal(places.length, 40);
  assert.equal(names(places)[0], 'Mall 0');
});

test('a place opens as its result row does: a box its card, a landmark its routes near here', () => {
  const [station] = chipPlaces('stations', HOTSPOTS, LANDMARKS, CUBAO);
  const row = rowOfChipPlace(station);
  assert.equal(row.type, 'place');
  assert.equal(row.match.place.hotspots[0].id, 's-lrt');
  const [mall] = chipPlaces('malls', HOTSPOTS, LANDMARKS, CUBAO);
  assert.equal(rowOfChipPlace(mall).type, 'landmark');
});

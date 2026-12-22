// The place card's words (src/features/routes/search/place-near.ts, commuter search ticket 08):
// the hintuans near any kind of pick, nearest first, each with its routes by name.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/place-near-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { searchableLandmarks } from '../../src/features/routes/model/landmark-search.ts';
import {
  hintuansNearPlace,
  nearStateOf,
  placeSpot,
} from '../../src/features/routes/search/place-near.ts';
import { rowOfChipPlace } from '../../src/features/routes/search/search-chips.ts';

const AT = [121, 14.6];
/** `metres` east of AT, about. */
const east = (metres) => [121 + metres / 107_700, 14.6];
const box = (id, metres, extra = {}) => ({
  id,
  name: id,
  informal: null,
  aliases: [],
  kind: 'hintuan',
  point: { type: 'Point', coordinates: east(metres) },
  area: null,
  note: null,
  createdAt: `2026-01-01T00:00:0${id.length % 10}Z`,
  line: null,
  ...extra,
});
const direction = (id, routeId, name, isDrawn = true) => ({
  id,
  routeId,
  name,
  shape: isDrawn ? { type: 'LineString', coordinates: [AT, east(900)] } : null,
  route: { id: routeId, name },
});
const THERE = direction('d1', 'r1', 'Cubao – Divisoria');
const BACK = direction('d2', 'r1', 'Cubao – Divisoria');
const OTHER = direction('d3', 'r2', 'Antipolo – Quiapo');
const UNDRAWN = direction('d4', 'r3', 'Not drawn yet', false);
const at = (byBox) => (id) => byBox[id] ?? [];

const mall = { id: 'w1', name: 'Mall', kind: 'mall', point: AT, reach: [AT], aliases: [] };
const landmarkRow = (landmark) => rowOfChipPlace({ type: 'landmark', landmark, distanceM: 0 });
const boxRow = (hotspot) => rowOfChipPlace({ type: 'hotspot', hotspot, distanceM: 0 });
const said = (near) => near.map(({ name, detail, routes }) => [name, detail, routes.length]);

test('a landmark lists the hintuans near it, nearest first, each route once and by name', () => {
  const near = hintuansNearPlace(
    landmarkRow(mall),
    [box('Far', 700), box('Near', 88), box('Station', 300, { line: 'LRT-2' })],
    at({ Far: [THERE], Near: [THERE, BACK, OTHER], Station: [OTHER] }),
    [],
  );
  assert.deepEqual(said(near), [
    ['Near', 'Hintuan · 90 m away', 2],
    ['Station', 'LRT-2 station · 300 m away', 1],
  ]);
  assert.deepEqual(near[0].routes, [
    { routeId: 'r2', name: 'Antipolo – Quiapo' },
    { routeId: 'r1', name: 'Cubao – Divisoria' },
  ]);
});

test('a hintuan whose routes are not drawn yet is left out: its names would open nothing', () => {
  assert.deepEqual(
    hintuansNearPlace(landmarkRow(mall), [box('Near', 88)], at({ Near: [UNDRAWN] }), []),
    [],
  );
});

test('a hintuan’s boxes on both sides of the road are one, at the nearer one’s distance', () => {
  const near = hintuansNearPlace(
    landmarkRow(mall),
    [box('a', 120, { name: 'Lagro' }), box('b', 90, { name: 'Lagro' })],
    at({ a: [THERE], b: [OTHER] }),
    [],
  );
  assert.deepEqual(said(near), [['Lagro', 'Hintuan · 90 m away', 2]]);
});

test('a Para place’s own boxes come first, with no distance, whichever box the row holds', () => {
  const own = [
    box('SM Terminal', 0, { informal: 'SM', kind: 'terminal' }),
    box('SM North', 150, { informal: 'SM' }),
  ];
  const near = hintuansNearPlace(
    boxRow(own[1]),
    [box('Other', 200), ...own],
    at({ 'SM Terminal': [THERE], 'SM North': [OTHER], Other: [THERE] }),
    [],
  );
  assert.deepEqual(said(near), [
    ['SM Terminal', 'Terminal', 1],
    ['SM North', 'Hintuan', 1],
    ['Other', 'Hintuan · 50 m away', 1],
  ]);
});

test('a street looks from every point the landmark file has along it', () => {
  const spot = {
    id: 'street:w9',
    label: 'Aurora Blvd.',
    detail: 'Cubao',
    point: east(9000),
    box: [121, 14.59, 121.2, 14.61],
  };
  const row = { type: 'spot', match: { spot, distanceM: null } };
  const street = {
    ...mall,
    name: 'Aurora Boulevard',
    kind: 'street',
    point: east(9000),
    reach: [east(9000), east(1000)],
  };
  const hotspots = [box('Halfway', 1100)];
  const byBox = at({ Halfway: [THERE] });
  assert.deepEqual(hintuansNearPlace(row, hotspots, byBox, []), []);
  assert.deepEqual(said(hintuansNearPlace(row, hotspots, byBox, searchableLandmarks([street]))), [
    ['Halfway', 'Hintuan · 100 m away', 1],
  ]);
  assert.deepEqual(placeSpot(row), { point: spot.point, box: spot.box });
});

test('an area is pinned at its own point and fitted by its box', () => {
  const area = { id: 'r1', name: 'Cubao', kind: 'barangay', bbox: [1, 2, 3, 4], label: AT };
  const row = { type: 'area', match: { area, label: 'Cubao', parentName: 'Quezon City' } };
  assert.deepEqual(placeSpot(row), { point: AT, box: [1, 2, 3, 4] });
  assert.deepEqual(said(hintuansNearPlace(row, [box('Near', 88)], at({ Near: [THERE] }), [])), [
    ['Near', 'Hintuan · 90 m away', 1],
  ]);
});

test('a street’s routes near wait for the landmark file, and are not "none" once it failed', () => {
  const street = { type: 'spot' };
  assert.equal(nearStateOf(street, true, 'idle'), 'waiting');
  assert.equal(nearStateOf(street, true, 'loading'), 'waiting');
  assert.equal(nearStateOf(street, true, 'failed'), 'incomplete');
  assert.equal(nearStateOf(street, true, 'ready'), 'whole');
  // Any other place needs only the map's own routes.
  assert.equal(nearStateOf({ type: 'area' }, true, 'failed'), 'whole');
  assert.equal(nearStateOf({ type: 'area' }, false, 'ready'), 'waiting');
});

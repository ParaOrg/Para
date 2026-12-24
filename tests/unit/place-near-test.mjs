// The place card's words (src/features/routes/search/place-near.ts, commuter search ticket 08):
// the hintuans near any kind of pick, nearest first, each with its routes by name.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/place-near-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { readFileSync } from 'node:fs';

import { directionsAtHotspots } from '../../src/features/routes/model/directions-at.ts';
import { searchableLandmarks } from '../../src/features/routes/model/landmark-search.ts';
import {
  areaIndexSchema,
  areaOutlineSchema,
} from '../../src/features/routes/published/area-file-schema.ts';
import { indexSchema } from '../../src/features/routes/published/index-schema.ts';
import { outlineOf } from '../../src/features/routes/search/area-hotspots.ts';
import {
  hintuansNearPlace,
  nearStateOf,
  placeSpot,
  stationsMarked,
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

test('a hintuan at a landmark’s very point still says how far: a landmark holds none', () => {
  const near = hintuansNearPlace(
    landmarkRow(mall),
    [box('At it', 0)],
    at({ 'At it': [THERE] }),
    [],
  );
  assert.deepEqual(said(near), [['At it', 'Hintuan · 10 m away', 1]]);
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

test('a place’s own stations with an entrance marked are its card’s to list, and no other’s', () => {
  const entryPoints = [{ bound: 'Both', at: AT }];
  const place = { informal: 'Cubao' };
  const hotspots = [
    box('Lrt', 0, { ...place, line: 'LRT-2', entryPoints }),
    box('Mrt', 40, { ...place, line: 'MRT-3' }),
    box('Road', 80, place),
    box('Legarda', 90, { line: 'LRT-2', entryPoints }),
  ];
  const ids = (row) => stationsMarked(row, hotspots).map(({ id }) => id);
  assert.deepEqual(ids(boxRow(hotspots[2])), ['Lrt']);
  assert.deepEqual(ids(landmarkRow(mall)), []);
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

test('a landmark near only a terminal lists it: a terminal has routes too', () => {
  const terminal = box('Jeep Terminal', 519, { kind: 'terminal' });
  const row = landmarkRow(mall);
  assert.deepEqual(said(hintuansNearPlace(row, [terminal], at({ 'Jeep Terminal': [THERE] }), [])), [
    ['Jeep Terminal', 'Terminal · 520 m away', 1],
  ]);
  assert.deepEqual(hintuansNearPlace(row, [terminal], at({}), []), []);
});

// ------------------------------------------------------------ An area
const areaRow = (extra = {}) => {
  const area = { id: 'r1', name: 'Cubao', kind: 'barangay', bbox: [1, 2, 3, 4], label: AT };
  return { type: 'area', match: { area: { ...area, ...extra }, label: 'Cubao', parentName: null } };
};
/** An outline's ring, `from` to `to` metres east of AT and about 1 km north and south of it. */
const ringOf = (from, to) => [
  [east(from)[0], 14.59],
  [east(to)[0], 14.59],
  [east(to)[0], 14.61],
  [east(from)[0], 14.61],
  [east(from)[0], 14.59],
];
const outlineFrom = (...coordinates) => ({ type: 'MultiPolygon', coordinates });

test('an area is pinned at its own point and fitted by its box', () => {
  assert.deepEqual(placeSpot(areaRow()), { point: AT, box: [1, 2, 3, 4] });
});

test('a barangay lists what is inside it alone, not what its box or its point is near', () => {
  const outline = outlineFrom([ringOf(700, 900)]);
  const hotspots = [box('Inside', 800), box('Near its point', 88)];
  const byBox = at({ Inside: [THERE], 'Near its point': [THERE] });
  assert.deepEqual(said(hintuansNearPlace(areaRow(), hotspots, byBox, [], outline)), [
    ['Inside', 'Hintuan', 1],
  ]);
});

test('a city lists what is inside its outline, in every piece, by name and with no distance', () => {
  const row = areaRow({ kind: 'city' });
  const outline = outlineFrom([ringOf(1000, 5000), ringOf(2000, 3000)], [ringOf(8000, 9000)]);
  const hotspots = [
    box('Terminal', 4000, { kind: 'terminal' }),
    box('Other piece', 8500),
    box('In the hole', 2500),
    box('Near its point', 88),
    box('Unserved', 1500),
  ];
  const byBox = at({
    Terminal: [THERE],
    'Other piece': [OTHER, THERE],
    'In the hole': [THERE],
    'Near its point': [THERE],
  });
  assert.deepEqual(said(hintuansNearPlace(row, hotspots, byBox, [], outline)), [
    ['Other piece', 'Hintuan', 2],
    ['Terminal', 'Terminal', 1],
  ]);
  // The map read again: the new list is what is looked in.
  assert.deepEqual(said(hintuansNearPlace(row, [box('Terminal', 4000)], byBox, [], outline)), [
    ['Terminal', 'Hintuan', 1],
  ]);
});

test('an area with nothing inside lists what is near its edge, nearest first, not its point', () => {
  const outline = outlineFrom([ringOf(1000, 5000), ringOf(2500, 4500)]);
  const wide = ringOf(4900, 5300);
  const hotspots = [
    box('Near its point', 88),
    box('Within reach', 420),
    box('In the hole', 2900),
    box('At the edge', 5200, { area: { type: 'Polygon', coordinates: [wide] } }),
    box('Unserved', 995),
    box('Past reach', 5700),
  ];
  const byBox = at({
    'Near its point': [THERE],
    'Within reach': [THERE],
    'In the hole': [THERE],
    'At the edge': [THERE],
    'Past reach': [THERE],
  });
  for (const kind of ['municipality', 'barangay']) {
    const near = hintuansNearPlace(areaRow({ kind }), hotspots, byBox, [], outline);
    assert.deepEqual(
      said(near),
      [
        ['At the edge', 'Hintuan', 1],
        ['In the hole', 'Hintuan · 400 m from its edge', 1],
        ['Within reach', 'Hintuan · 580 m from its edge', 1],
      ],
      kind,
    );
  }
});

test('an area whose outline failed lists what is near its point, with distances', () => {
  const hotspots = [box('Near', 88), box('Far', 2500)];
  const byBox = at({ Near: [THERE], Far: [THERE] });
  assert.deepEqual(said(hintuansNearPlace(areaRow(), hotspots, byBox, [])), [
    ['Near', 'Hintuan · 90 m away', 1],
  ]);
});

test('an area’s routes near wait for its own outline, and are not "none" once it failed', () => {
  for (const kind of ['city', 'barangay']) {
    const row = areaRow({ kind });
    const { area } = row.match;
    const other = { area: { ...area, id: 'r2' }, outline: outlineFrom([ringOf(0, 9)]) };
    const stateWith = (boundary) => nearStateOf(row, true, 'idle', outlineOf(row, boundary));
    assert.equal(stateWith(null), 'waiting');
    assert.equal(stateWith(other), 'waiting', 'the last area’s outline is not this one’s');
    assert.equal(stateWith({ area, outline: 'loading' }), 'waiting');
    assert.equal(stateWith({ area, outline: 'failed' }), 'incomplete');
    assert.equal(stateWith({ area, outline: other.outline }), 'whole');
  }
  assert.equal(outlineOf(landmarkRow(mall), null), null);
});

test('over the published map, Quezon City lists the hintuans inside it', () => {
  const read = (path) =>
    JSON.parse(readFileSync(new URL(`../../public/data/${path}`, import.meta.url), 'utf8'));
  const { hotspots, directions, links } = indexSchema.parse(read('index.v6.json'));
  const city = areaIndexSchema
    .parse(read('areas/v1/index.json'))
    .areas.find(({ name, kind }) => name === 'Quezon City' && kind === 'city');
  const { geometry } = areaOutlineSchema.parse(read(`areas/v1/${city.id}.json`));
  const directionsAt = directionsAtHotspots(directions, links);
  const near = hintuansNearPlace(areaRow(city), hotspots, directionsAt, [], geometry);
  assert.ok(near.length > 0);
  assert.ok(near.every(({ detail }) => !/away|edge/.test(detail)));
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

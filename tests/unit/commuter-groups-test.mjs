// Commuter search, ticket 06: the commuter's results in their groups, each row's words, and what a
// screen reader hears of them.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/commuter-groups-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { searchAreas, searchableAreas } from '../../src/features/routes/model/area-search.ts';
import { listedDepartures } from '../../src/features/routes/model/departures.ts';
import {
  combineResults,
  searchLandmarks,
  searchableLandmarks,
} from '../../src/features/routes/model/landmark-search.ts';
import { paraPlaceNames } from '../../src/features/routes/model/para-place-names.ts';
import { searchPlaces, searchablePlaces } from '../../src/features/routes/model/place-search.ts';
import {
  ROWS_IN_VIEW_ALL,
  commuterGroupOf,
  commuterGroups,
  listsOsmRow,
  resultKey,
} from '../../src/features/routes/search/commuter-groups.ts';
import { commuterRowFacts } from '../../src/features/routes/search/commuter-row-facts.ts';
import { announce } from '../../src/features/routes/search/search-announcement.ts';
import { searchRowsOf } from '../../src/features/routes/search/search-rows.ts';
import { streetQueryForms } from '../../src/features/routes/search/street-names.ts';
import {
  searchStreets,
  searchableStreets,
} from '../../src/features/routes/search/street-search.ts';

const box = (id, name, extra = {}) => ({
  id,
  name,
  informal: null,
  aliases: [],
  kind: 'hintuan',
  point: { type: 'Point', coordinates: [121.05, 14.62] },
  area: null,
  note: null,
  createdAt: '2026-01-01T00:00:00Z',
  line: null,
  ...extra,
});

const place = (hotspot) => ({
  type: 'place',
  match: {
    place: { key: hotspot.id, label: hotspot.name, hotspots: [hotspot], terms: [hotspot.name] },
    quality: 'whole',
    matchedTerm: hotspot.name,
    distanceM: null,
  },
  vehicles: [],
  note: null,
});

const mark = (id, name, kind) => ({
  id,
  name,
  kind,
  point: [121.05, 14.62],
  reach: [[121.05, 14.62]],
  aliases: [],
});

const landmark = (id, name, kind) => ({
  type: 'landmark',
  match: {
    landmark: mark(id, name, kind),
    foldedNames: [],
    quality: 'whole',
    matchedTerm: name,
    distanceM: null,
  },
});

const CITY = { id: 'r1', name: 'Quezon City', kind: 'city', bbox: [121, 14.5, 121.2, 14.8] };
const CUBAO = {
  id: 'r2',
  name: 'Cubao',
  kind: 'barangay',
  parent: 'r1',
  bbox: [121.04, 14.61, 121.06, 14.63],
};
const AREAS = [CITY, CUBAO];

const area = (one, parentName = null) => ({
  type: 'area',
  match: { area: one, label: one.name, parentName, quality: 'whole', distanceM: null },
});

const street = (id, label, detail) => ({
  type: 'spot',
  match: {
    spot: {
      id: `street:${id}`,
      label,
      detail,
      point: [121.05, 14.62],
      box: [121.04, 14.61, 121.06, 14.63],
    },
    distanceM: null,
  },
});

const route = (routeId, name, vehicle = 'Jeepney', directionCount = 2) => ({
  routeId,
  name,
  vehicle,
  directionCount,
  quality: 'start',
  matchedTerm: name,
});

const ROUTES = [route('r1', 'Cubao – Divisoria')];
const ROWS = [
  place(box('h1', 'Cubao Farmers')),
  area(CUBAO, 'Quezon City'),
  landmark('w1', 'Gateway Mall', 'mall'),
  landmark('n2', 'Cubao', 'station'),
  landmark('w3', 'Barangay Cubao', 'barangay'),
  landmark('w4', 'Cubao Road', 'street'),
  street('w5', 'Aurora Blvd', 'Cubao, Quezon City'),
];

const listed = (groups) => groups.map(({ kind, results }) => [kind, results.map(resultKey)]);

test('each row to its group, the groups in their order, the rows in their own', () => {
  assert.deepEqual(listed(commuterGroups(ROUTES, ROWS)), [
    ['routes', ['route:r1']],
    ['transit', ['place:h1']],
    ['places', ['landmark:w1', 'landmark:n2']],
    ['areas', ['area:r2', 'landmark:w3', 'landmark:w4']],
  ]);
});

/** The Areas & streets of a query, from areas, landmarks and a street file, as place search has them. */
const areasOf = (query, areas, marks, streets = []) => {
  const file = { places: ['Manila'], streets };
  const rows = searchRowsOf(
    { places: [], landmarks: searchLandmarks(query, searchableLandmarks(marks)) },
    searchAreas(query, searchableAreas(areas)),
    searchStreets(streetQueryForms(query), searchableStreets(file), null),
    () => ({ vehicles: [], note: null }),
  );
  return commuterGroups([], rows, 'areas').flatMap(({ results }) =>
    results.map((result) => commuterRowFacts(result, []).label),
  );
};
const barangay = (id, name) => ({
  id,
  name,
  kind: 'barangay',
  bbox: [121, 14.5, 121.1, 14.6],
  label: [121.05, 14.55],
});
const streetRow = (id, name, size = 0) => {
  const box = [120.98, 14.55, 121, 14.59];
  return [id, name, size, 0, -1, ...box, 120.99, 14.57];
};

test('“Taft”: the avenue before the areas only a typo away', () => {
  const areas = [barangay('r1', 'Taytay'), barangay('r2', 'Tatalon')];
  const marks = [mark('w1', 'Taft Avenue', 'street')];
  const streets = [streetRow('w2', 'Taft Street', 2)];
  assert.deepEqual(areasOf('taft', areas, marks, streets), [
    'Taft Avenue',
    'Taft Street',
    'Tatalon',
    'Taytay',
  ]);
});

test('“Quirino”: the exact name first; of equal matches, the areas before the streets', () => {
  const areas = [barangay('r1', 'Quirino 2-A'), barangay('r2', 'Quirino 2-B')];
  const marks = [mark('w1', 'Quirino Avenue', 'street'), mark('w2', 'Quirino', 'barangay')];
  const streets = [streetRow('w3', 'Quirino Highway')];
  assert.deepEqual(areasOf('quirino', areas, marks, streets), [
    'Quirino',
    'Quirino 2-A',
    'Quirino 2-B',
    'Quirino Avenue',
    'Quirino Highway',
  ]);
});

test('a station only OpenStreetMap knows is a Place; Para’s own is with the hintuans', () => {
  assert.equal(commuterGroupOf(landmark('n2', 'Cubao', 'station')), 'places');
  assert.equal(commuterGroupOf(place(box('s1', 'Cubao', { line: 'MRT-3' }))), 'transit');
});

test('three rows a group, and how many it found, up to what View all lists', () => {
  const many = Array.from({ length: 60 }, (_, at) => landmark(`w${at}`, `Mall ${at}`, 'mall'));
  const [five] = commuterGroups([], many.slice(0, 5));
  assert.equal(five.results.length, 3);
  assert.equal(five.total, 5);
  const [sixty] = commuterGroups([], many);
  assert.equal(sixty.total, ROWS_IN_VIEW_ALL);
});

test('View all lists that group alone, up to 40, best first', () => {
  const many = Array.from({ length: 60 }, (_, at) => landmark(`w${at}`, `Mall ${at}`, 'mall'));
  const groups = commuterGroups(ROUTES, [...ROWS, ...many], 'places');
  assert.equal(groups.length, 1);
  assert.equal(groups[0].kind, 'places');
  assert.equal(groups[0].results.length, 40);
  assert.equal(resultKey(groups[0].results[0]), 'landmark:w1');
});

test('a group with no rows is left out; nothing at all is no groups', () => {
  assert.deepEqual(
    commuterGroups([], [ROWS[0]]).map(({ kind }) => kind),
    ['transit'],
  );
  assert.deepEqual(commuterGroups([], []), []);
});

test('a landmark that is a Para place is left out, listed as Para’s own', () => {
  const places = searchablePlaces([box('h1', 'SM North EDSA', { kind: 'terminal' })]);
  const landmarks = searchableLandmarks([
    mark('w1', 'SM North EDSA', 'mall'),
    mark('w2', 'SM North Towers', 'mall'),
  ]);
  const results = combineResults(
    searchPlaces('sm north', places),
    searchLandmarks('sm north', landmarks),
    paraPlaceNames(places),
    Infinity,
  );
  const rows = searchRowsOf(results, [], [], () => ({ vehicles: [], note: null }));
  const groups = commuterGroups([], rows);
  assert.deepEqual(
    groups.map(({ kind, results: own }) => [kind, own.length]),
    [
      ['transit', 1],
      ['places', 1],
    ],
  );
  assert.equal(resultKey(groups[1].results[0]), 'landmark:w2');
});

test('a major street in both the landmark file and a street file is listed once', () => {
  const rows = [
    landmark('w4', 'Aurora Boulevard', 'street'),
    street('w5', 'Aurora Boulevard', 'Cubao, Quezon City'),
  ];
  assert.deepEqual(listed(commuterGroups([], rows)), [['areas', ['spot:street:w5']]]);
});

test('OpenStreetMap is credited while a place, an area or a street is listed', () => {
  assert.equal(listsOsmRow(commuterGroups(ROUTES, ROWS)), true);
  assert.equal(listsOsmRow(commuterGroups(ROUTES, [ROWS[0]])), false);
});

test('each row says its kind and where it is', () => {
  const detailOf = (result, areas = AREAS) => commuterRowFacts(result, areas).detail;
  assert.equal(detailOf({ type: 'route', match: ROUTES[0] }), 'Jeep · 2 directions');
  assert.equal(detailOf(ROWS[0]), 'Hintuan · Cubao, Quezon City');
  assert.equal(detailOf(ROWS[0], []), 'Hintuan');
  assert.equal(
    detailOf(place(box('s1', 'Cubao', { line: 'LRT-2' }))),
    'LRT-2 station · Cubao, Quezon City',
  );
  assert.equal(detailOf(ROWS[1]), 'Barangay · Quezon City');
  assert.equal(detailOf(ROWS[2]), 'Mall · Cubao, Quezon City');
  // A barangay is not in itself: its city alone.
  assert.equal(detailOf(ROWS[4]), 'Barangay · Quezon City');
  assert.equal(detailOf(ROWS[6]), 'Street · Cubao, Quezon City');
  assert.equal(detailOf(street('w9', 'Highway', 'Street · Highway 54')), 'Street · Highway 54');
});

test('no row wears a line badge: its words say the line; its icon says its kind', () => {
  const station = commuterRowFacts(place(box('s1', 'Cubao', { line: 'LRT-2' })), AREAS);
  assert.equal(station.line, null);
  assert.equal(station.icon, 'station');
  assert.equal(commuterRowFacts(ROWS[3], AREAS).icon, 'station');
  assert.equal(commuterRowFacts(place(box('f1', 'Guadalupe', { line: 'PRFS' })), []).icon, 'ferry');
});

test('a screen reader hears the count, then each row by its group', () => {
  const said = (facts) =>
    announce({
      isOpen: true,
      emptyMessage: '',
      count: 0,
      activePlace: '',
      hasFailed: false,
      landmark: null,
      nearCount: 0,
      ...facts,
    });
  assert.equal(said({ count: 12 }), '12 results');
  assert.equal(said({ count: 1 }), '1 result');
  assert.equal(said({ count: 12, activePlace: 'Routes, 1 of 4' }), 'Routes, 1 of 4');
  assert.equal(said({ emptyMessage: 'No place called ‘x’ yet' }), 'No place called ‘x’ yet');
  assert.equal(
    said({ count: 2, hasFailed: true }),
    '2 results. Landmarks didn’t load; Try again is below.',
  );
});

test('a route picked in search is listed both its ways, under the place each leaves from', () => {
  const direction = (id, name, isDrawn = true) => ({
    id,
    routeId: 'r1',
    name,
    originTerminal: null,
    destinationTerminal: null,
    shape: isDrawn
      ? {
          type: 'LineString',
          coordinates: [
            [121, 14.6],
            [121.1, 14.7],
          ],
        }
      : null,
    reversed: false,
    confidence: 'drawn',
    route: { id: 'r1', name: 'Cubao – Divisoria', mode: 'jeepney', via: null },
  });
  const there = direction('d1', 'Cubao → Divisoria');
  const back = direction('d2', 'Divisoria → Cubao');
  const placesOf = (list) => listedDepartures(list, false, 'both-ways').map(({ from }) => from);
  assert.deepEqual(placesOf([there, back]), ['Cubao', 'Divisoria']);
  assert.deepEqual(placesOf([there, direction('d2', 'Divisoria → Cubao', false)]), ['Cubao']);
});

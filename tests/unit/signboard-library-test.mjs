// The signboard library's rules: what a switch does to a direction's list of
// files (signboard-list-change.ts), which signboards a way shows and is
// offered (shown-signboards.ts), how the library is searched and its hotspots
// chosen (signboard-places.ts), the city it is in (signboard-cities.ts), and
// which routes list one (signboard-routes.ts).
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { pointInRing } from '../../src/features/routes/geo/ring.ts';
import { withSignboardChange } from '../../src/features/studio/data/signboard-list-change.ts';
import { groupPlaces } from '../../src/features/studio/panels/places.ts';
import { areaRing } from '../../src/features/studio/signboards/area-ring.ts';
import {
  offeredSignboards,
  shownSignboards,
} from '../../src/features/studio/signboards/shown-signboards.ts';
import {
  citiesOfSignboards,
  groupedByCity,
} from '../../src/features/studio/signboards/signboard-cities.ts';
import {
  areaBoxes,
  boardsByPlace,
  boxToPointAt,
  matchingPlaces,
  matchingSignboards,
  placesLine,
  withPlaceToggled,
} from '../../src/features/studio/signboards/signboard-places.ts';
import {
  boardDetail,
  byRoutes,
  routesListing,
  shownTo,
} from '../../src/features/studio/signboards/signboard-routes.ts';
import { haversine } from '../../src/shared/utils/geo.ts';

const hotspot = (id, name, over = {}) => ({
  id,
  name,
  informal: null,
  aliases: [],
  kind: 'hintuan',
  point: { type: 'Point', coordinates: [121, 14] },
  area: null,
  ...over,
});
const signboard = (id, files, hotspotIds = [], over = {}) => ({
  id,
  name: id,
  fileName: files[0],
  fileNames: files,
  fingerprint: id,
  hotspotIds,
  isTakenOut: false,
  ...over,
});

const FAIRVIEW_NORTH = hotspot('sm-n', 'SM Main', { informal: 'SM Fairview' });
const FAIRVIEW_SOUTH = hotspot('sm-s', 'SM Babaan', { informal: 'SM fairview', kind: 'terminal' });
const TALA = hotspot('tala', 'Tala');
const PENAFRANCIA = hotspot('pena', 'Peñafrancia');
const HOTSPOTS = [FAIRVIEW_NORTH, FAIRVIEW_SOUTH, TALA, PENAFRANCIA];

const SM = signboard('SM Fairview', ['sm.svg', 'sm-old.svg'], ['sm-n']);
const MALARIA = signboard('Tala Malaria', ['malaria.svg'], ['tala']);
const CENTRIS = signboard('Centris', ['centris.svg']);
const LIBRARY = [SM, MALARIA, CENTRIS];

test('switched on, a signboard goes last, once, whichever of its files is listed', () => {
  const on = { kind: 'on', fileName: 'sm.svg', fileNames: SM.fileNames };
  assert.deepEqual(withSignboardChange(['a.svg'], on), ['a.svg', 'sm.svg']);
  assert.deepEqual(withSignboardChange(['a.svg', 'sm.svg'], on), ['a.svg', 'sm.svg']);
  assert.deepEqual(withSignboardChange(['sm-old.svg', 'a.svg'], on), ['sm-old.svg', 'a.svg']);
});

test('switched off, every file of a signboard goes, and nothing else', () => {
  const off = { kind: 'off', fileNames: SM.fileNames };
  assert.deepEqual(withSignboardChange(['sm-old.svg', 'a.svg', 'sm.svg'], off), ['a.svg']);
  assert.deepEqual(withSignboardChange(['a.svg'], off), ['a.svg']);
});

test('moved, a signboard goes before another, or last, with what another change added kept', () => {
  const move = (before) => ({ kind: 'move', fileNames: ['c'], before });
  assert.deepEqual(withSignboardChange(['a', 'b', 'c'], move('a')), ['c', 'a', 'b']);
  assert.deepEqual(withSignboardChange(['c', 'a', 'b'], move(null)), ['a', 'b', 'c']);
  // The one it was to go before has left the list since: last, not lost.
  assert.deepEqual(withSignboardChange(['c', 'a'], move('gone')), ['a', 'c']);
  // Not on the list any more: a move brings nothing back.
  assert.deepEqual(withSignboardChange(['a', 'b'], move('a')), ['a', 'b']);
});

test('a way shows each signboard once, and a file the library does not know', () => {
  const rows = shownSignboards(['sm-old.svg', 'mystery.svg', 'sm.svg'], LIBRARY);
  assert.deepEqual(
    rows.map((row) => [row.key, row.signboard?.id ?? null, row.fileNames]),
    [
      ['sm-old.svg', 'SM Fairview', ['sm-old.svg', 'sm.svg']],
      ['mystery.svg', null, ['mystery.svg']],
    ],
  );
});

test('a way is offered the signboards of the places it passes, in the order it passes them', () => {
  const offered = (listed, passed, library = LIBRARY) =>
    offeredSignboards(shownSignboards(listed, library), library, passed, HOTSPOTS).map((s) => s.id);
  assert.deepEqual(offered([], [TALA, FAIRVIEW_NORTH]), ['Tala Malaria', 'SM Fairview']);
  // The place's other box, across the road: the same place.
  assert.deepEqual(offered([], [FAIRVIEW_SOUTH]), ['SM Fairview']);
  assert.deepEqual(offered(['sm-old.svg'], [TALA, FAIRVIEW_NORTH]), ['Tala Malaria']);
  assert.deepEqual(offered([], [PENAFRANCIA]), []);
  const takenOut = [{ ...SM, isTakenOut: true }, MALARIA];
  assert.deepEqual(offered([], [TALA, FAIRVIEW_NORTH], takenOut), ['Tala Malaria']);
});

test('the library is searched by name or hotspot, accents and case aside', () => {
  const pena = signboard('Naga', ['n.svg'], ['pena']);
  const found = (typed) => matchingSignboards([...LIBRARY, pena], HOTSPOTS, typed).map((s) => s.id);
  assert.deepEqual(found('  sm FAIR '), ['SM Fairview']);
  assert.deepEqual(found('babaan'), []);
  assert.deepEqual(found('SM main'), ['SM Fairview']);
  assert.deepEqual(found('penafrancia'), ['Naga']);
  assert.equal(found('').length, 4);
  // By its city too, which neither its name nor its hotspot says.
  const cityOf = (s) => (s === pena ? 'Parañaque' : undefined);
  const inCity = matchingSignboards([...LIBRARY, pena], HOTSPOTS, 'paranaque', cityOf);
  assert.deepEqual(
    inCity.map((s) => s.id),
    ['Naga'],
  );
});

const cityBox = (id, name, [west, south, east, north]) => ({
  id,
  name,
  outline: {
    type: 'MultiPolygon',
    coordinates: [
      [
        [
          [west, south],
          [east, south],
          [east, north],
          [west, north],
          [west, south],
        ],
      ],
    ],
  },
});

test('a signboard is in the city most of its hotspots stand in, and in no other', () => {
  const at = (id, lng) => hotspot(id, id, { point: { type: 'Point', coordinates: [lng, 14] } });
  const hotspots = [at('w1', 1), at('w2', 2), at('e1', 11), at('far', 50)];
  const cities = [
    cityBox('west', 'West', [0, 13, 5, 15]),
    cityBox('east', 'East', [10, 13, 15, 15]),
  ];
  const boards = [
    signboard('mostly west', ['a'], ['e1', 'w1', 'w2']),
    signboard('as many in each', ['b'], ['w1', 'e1']),
    signboard('outside', ['c'], ['far']),
    signboard('no area', ['d']),
  ];
  const cityOf = citiesOfSignboards(boards, hotspots, cities);
  assert.deepEqual(
    boards.map((board) => cityOf.get(board.id)?.name ?? null),
    ['West', 'East', null, null],
  );
});

test('cities go by how many boards they have, then by name, and those with none are last', () => {
  const boards = ['a', 'b', 'c', 'd', 'e'].map((id) => ({ signboard: { id } }));
  const city = (name) => ({ id: name.toLowerCase(), name });
  const cityOf = new Map([
    ['b', city('Pasig')],
    ['c', city('Makati')],
    ['d', city('Quezon City')],
    ['e', city('Quezon City')],
  ]);
  const shape = (groups) => groups.map((g) => [g.key, g.boards.map((b) => b.signboard.id)]);
  assert.deepEqual(shape(groupedByCity(boards, cityOf)), [
    ['quezon city', ['d', 'e']],
    ['makati', ['c']],
    ['pasig', ['b']],
    ['no-city', ['a']],
  ]);
  assert.deepEqual(shape(groupedByCity(boards.slice(1, 2), cityOf)), [['pasig', ['b']]]);
});

test("a card says a board's first area, how many more, and its routes", () => {
  assert.equal(boardDetail(['sm-n', 'sm-s', 'tala'], HOTSPOTS, 3), 'SM Fairview +1 · 3 routes');
  assert.equal(boardDetail(['sm-n', 'sm-s'], HOTSPOTS, 1), 'SM Fairview · 1 route');
  assert.match(boardDetail([], HOTSPOTS, 2), /^No area yet · 2 routes$/);
});

test("a signboard's places are named once each, however many boxes they have", () => {
  assert.equal(placesLine(['sm-n', 'sm-s', 'tala'], HOTSPOTS), 'SM Fairview, Tala');
  assert.equal(placesLine(['sm-n'], HOTSPOTS), 'SM Fairview · 1 terminal, 1 hintuan');
  assert.equal(placesLine(['tala'], HOTSPOTS), 'Tala');
  assert.equal(placesLine([], HOTSPOTS), 'No area yet');
});

test('a place is chosen and taken off whole', () => {
  const places = groupPlaces(HOTSPOTS);
  const [fairview] = matchingPlaces(places, new Set(), 'fairview');
  assert.deepEqual(withPlaceToggled(['tala'], fairview), ['tala', 'sm-n', 'sm-s']);
  assert.deepEqual(withPlaceToggled(['tala', 'sm-n', 'sm-s'], fairview), ['tala']);
  // One of its boxes stands for all of them: a box drawn since is not in the list yet.
  assert.deepEqual(withPlaceToggled(['tala', 'sm-s'], fairview), ['tala']);
  assert.deepEqual(matchingPlaces(places, new Set(['sm-s']), 'fairview'), []);
  assert.deepEqual(
    areaBoxes(['sm-s'], HOTSPOTS).map((h) => h.id),
    ['sm-n', 'sm-s'],
  );
});

test("an area's outline holds every box of it, a little outside, and nothing with no box", () => {
  const boxes = [
    hotspot('a', 'A', { point: { type: 'Point', coordinates: [121, 14] } }),
    hotspot('b', 'B', { point: { type: 'Point', coordinates: [121.002, 14] } }),
    hotspot('c', 'C', { point: { type: 'Point', coordinates: [121.001, 14.001] } }),
  ];
  const ring = areaRing(boxes);
  assert.deepEqual(ring[0], ring.at(-1));
  for (const box of [
    ...boxes,
    hotspot('mid', 'Mid', { point: { coordinates: [121.001, 14.0002] } }),
  ])
    assert.ok(pointInRing(box.point.coordinates, ring), box.id);
  assert.ok(!pointInRing([121, 14.0005], ring));
  const west = Math.min(...ring.map(([lng]) => lng));
  assert.ok(haversine([west, 14], [121, 14]) > 10 && haversine([west, 14], [121, 14]) < 30);
  assert.equal(areaRing([]), null);
});

test('the map has one mark a place, its other signboards counted', () => {
  const second = signboard('SM Ikot', ['ikot.svg'], ['sm-s', 'sm-n']);
  const marks = boardsByPlace([SM, second, MALARIA, CENTRIS], HOTSPOTS);
  assert.deepEqual(
    marks.map((mark) => [mark.hotspot.id, mark.signboards.map((s) => s.id)]),
    [
      ['sm-n', ['SM Fairview', 'SM Ikot']],
      ['tala', ['Tala Malaria']],
    ],
  );
});

test('a signboard is pointed out where the way passes it, else at its own hotspot', () => {
  assert.equal(boxToPointAt(SM, [TALA, FAIRVIEW_SOUTH], HOTSPOTS)?.id, 'sm-s');
  assert.equal(boxToPointAt(SM, [TALA], HOTSPOTS)?.id, 'sm-n');
  assert.equal(boxToPointAt(CENTRIS, [TALA], HOTSPOTS), null);
});

const way = (id, routeId, reversed, signboards, over = {}) => ({
  id,
  routeId,
  reversed,
  signboards,
  name: reversed ? `Bayan → ${routeId}` : `${routeId} → Bayan`,
  shape: {
    type: 'LineString',
    coordinates: reversed
      ? [
          [121, 14.1],
          [121, 14],
        ]
      : [
          [121, 14],
          [121, 14.1],
        ],
  },
  route: { name: routeId, mode: 'jeepney', routeCode: null, isLoop: false },
  ...over,
});

test('the routes that list a signboard, each once by its ends, with which way round', () => {
  const ways = [
    way('1', 'Tala', false, ['sm.svg']),
    way('2', 'Tala', true, ['sm-old.svg']),
    way('3', 'Buendia', false, []),
    way('4', 'Buendia', true, ['malaria.svg', 'sm.svg']),
    way('5', 'Ikot', false, ['sm.svg'], {
      name: 'Ikot',
      route: { name: 'Ikot', mode: 'bus', routeCode: null, isLoop: true },
    }),
  ];
  assert.deepEqual(routesListing(SM, ways), [
    {
      routeId: 'Buendia',
      name: 'Bayan to Buendia',
      ways: 'Southbound',
      ride: { mode: 'jeepney', routeCode: null },
    },
    { routeId: 'Ikot', name: 'Ikot', ways: 'Ikot', ride: { mode: 'bus', routeCode: null } },
    {
      routeId: 'Tala',
      name: 'Tala to Bayan',
      ways: 'Both ways',
      ride: { mode: 'jeepney', routeCode: null },
    },
  ]);
  assert.deepEqual(
    byRoutes(LIBRARY, ways).map(({ signboard: { id }, routes }) => [id, routes]),
    [
      ['SM Fairview', 3],
      ['Tala Malaria', 1],
      ['Centris', 0],
    ],
  );
});

test('whom the boards are shown to is named as the tabs name the way', () => {
  assert.equal(shownTo('Northbound'), 'Shown to commuters going northbound');
  assert.equal(shownTo('To SM Fairview'), 'Shown to commuters going to SM Fairview');
  assert.equal(shownTo(undefined), 'Shown to commuters');
});

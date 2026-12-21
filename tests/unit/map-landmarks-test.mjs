// The map's landmarks at city zoom (scripts/map-landmarks/): which of OpenStreetMap's big places
// the map names and from which zoom, kept once each, and the file the build writes and checks.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/map-landmarks-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  MAP_LANDMARK_FILE_MAX_BYTES,
  mapLandmarkCountsTable,
  mapLandmarkFileProblems,
  mapLandmarkFileText,
} from '../../scripts/map-landmarks/map-landmark-file.mjs';
import { mapLandmarksFrom } from '../../scripts/map-landmarks/map-landmark-list.mjs';
import {
  MAP_LANDMARK_KINDS,
  areaHa,
  fromZoomOf,
  isInside,
  mapLandmarkKind,
} from '../../scripts/map-landmarks/map-landmark-pick.mjs';

const BOX = { west: 120.6, south: 13.6, east: 121.5, north: 15.05 };
/** About 1.197 ha: a square 0.001° a side at Manila's latitude. */
const ONE_SQUARE_HA = 1.197;

/** A square outline `side` degrees wide, its south-west corner at [lng, lat]. */
const square = (lng, lat, side) => ({
  type: 'Polygon',
  coordinates: [
    [
      [lng, lat],
      [lng + side, lat],
      [lng + side, lat + side],
      [lng, lat + side],
      [lng, lat],
    ],
  ],
});
/** A square of about `ha` hectares. */
const squareOfHa = (lng, lat, ha) => square(lng, lat, 0.001 * Math.sqrt(ha / ONE_SQUARE_HA));
const feature = (id, geometry, properties) => ({ type: 'Feature', id, geometry, properties });
const point = (lng, lat) => ({ type: 'Point', coordinates: [lng, lat] });

test('the kinds the map names, and what it leaves out', () => {
  assert.equal(mapLandmarkKind({ shop: 'mall', name: 'SM Megamall' }), 'mall');
  assert.equal(mapLandmarkKind({ amenity: 'college', name: 'Miriam College' }), 'university');
  assert.equal(mapLandmarkKind({ amenity: 'hospital', name: 'PGH' }), 'hospital');
  assert.equal(mapLandmarkKind({ leisure: 'park', name: 'Quezon Memorial Circle' }), 'park');
  assert.equal(mapLandmarkKind({ aeroway: 'aerodrome', iata: 'MNL' }), 'airport');
  assert.equal(
    mapLandmarkKind({ aeroway: 'terminal', name: 'NAIA Terminal 3' }),
    'airport-terminal',
  );
  assert.equal(mapLandmarkKind({ aeroway: 'aerodrome', iata: 'SGL', name: 'Sangley' }), null);
  assert.equal(mapLandmarkKind({ leisure: 'park', name: 'Village Park', access: 'private' }), null);
  assert.equal(mapLandmarkKind({ shop: 'mall' }), null);
  assert.equal(mapLandmarkKind({ shop: 'mall', name: 'Old Mall', disused: 'yes' }), null);
  assert.equal(mapLandmarkKind({ amenity: 'school', name: 'A School' }), null);
});

test('a place first shows by its size, sooner when Wikidata knows it', () => {
  const mall = (areaHa, isKnown) => fromZoomOf({ id: 'w1', kind: 'mall', areaHa, isKnown });
  assert.equal(mall(10, true), 11);
  assert.equal(mall(10, false), 12);
  assert.equal(mall(5, false), 12);
  assert.equal(mall(3, false), 13);
  assert.equal(mall(1.5, true), 13);
  assert.equal(mall(1.4, true), null);
  assert.equal(mall(2.9, false), null);
  assert.equal(fromZoomOf({ id: 'r1', kind: 'airport', areaHa: 0, isKnown: false }), 11);
});

test('a college counts only when big and known; the promoted list overrides the rules', () => {
  const college = (areaHa, isKnown) =>
    fromZoomOf({ id: 'w2', kind: 'university', areaHa, isKnown, isCollege: true });
  assert.equal(college(6, true), 12);
  assert.equal(college(6, false), null);
  assert.equal(college(4, true), null);
  assert.equal(fromZoomOf({ id: 'w5131460', kind: 'mall', areaHa: 3.7, isKnown: false }), 11);
});

test('an outline has its area in hectares, less its holes, and holds its points', () => {
  const outline = square(121, 14.5, 0.001);
  assert.ok(Math.abs(areaHa(outline) - ONE_SQUARE_HA) < 0.02);
  const hole = square(121.00025, 14.50025, 0.0005).coordinates[0];
  const withHole = { type: 'Polygon', coordinates: [outline.coordinates[0], hole] };
  assert.ok(Math.abs(areaHa(withHole) - ONE_SQUARE_HA * 0.75) < 0.02);
  assert.equal(areaHa(point(121, 14.5)), 0);
  assert.ok(isInside([121.0005, 14.5005], outline));
  assert.ok(!isInside([121.002, 14.5005], outline));
});

test('each place once: a repeat of its name, a part of a bigger one and the box left out', () => {
  const features = [
    feature('a2', squareOfHa(121.05, 14.58, 11), {
      shop: 'mall',
      name: 'SM Megamall',
      wikidata: 'Q1',
    }),
    feature('n3', point(121.0505, 14.5805), { shop: 'mall', name: 'SM Megamall' }),
    feature('a5', squareOfHa(121.07, 14.63, 80), {
      amenity: 'university',
      name: 'Ateneo',
      wikidata: 'Q2',
    }),
    feature('a7', squareOfHa(121.0705, 14.6305, 16), {
      amenity: 'college',
      name: 'Loyola Schools',
      wikidata: 'Q3',
    }),
    feature('a9', squareOfHa(121.2, 14.4, 0.5), { amenity: 'hospital', name: 'A Small Clinic' }),
    feature('a11', squareOfHa(122, 14.5, 40), { leisure: 'park', name: 'Outside the Box' }),
  ];
  const landmarks = mapLandmarksFrom(features, BOX);
  assert.deepEqual(
    landmarks.map(({ id, kind, fromZoom, name }) => [id, kind, fromZoom, name]),
    [
      ['w1', 'mall', 11, 'SM Megamall'],
      ['r2', 'university', 11, 'Ateneo'],
    ],
  );
  assert.ok(Math.abs(landmarks[0].areaHa - 11) < 0.2);
});

test('the airport is NAIA, with one terminal per number, the largest part of each', () => {
  const features = [
    feature('a3', squareOfHa(121.0, 14.5, 500), {
      aeroway: 'aerodrome',
      iata: 'MNL',
      name: 'Ninoy Aquino International Airport',
    }),
    feature('a4', squareOfHa(121.01, 14.51, 3.4), { aeroway: 'terminal', name: 'NAIA Terminal 1' }),
    feature('a6', squareOfHa(121.0, 14.52, 1.6), {
      aeroway: 'terminal',
      name: 'Terminal 2 South Wing',
    }),
    feature('a8', squareOfHa(121.0, 14.523, 0.2), {
      aeroway: 'terminal',
      name: 'Terminal 2 North Wing Bus Gate',
    }),
    feature('a10', squareOfHa(121.02, 14.52, 6.7), {
      aeroway: 'terminal',
      name: 'NAIA Terminal 3',
    }),
    feature('a12', squareOfHa(120.9, 14.49, 1), { aeroway: 'terminal', name: 'Far Terminal 4' }),
  ];
  assert.deepEqual(
    mapLandmarksFrom(features, BOX).map(({ id, kind, fromZoom, name }) => [
      id,
      kind,
      fromZoom,
      name,
    ]),
    [
      ['r1', 'airport', 11, 'NAIA'],
      ['w2', 'airport-terminal', 13, 'NAIA Terminal 1'],
      ['w3', 'airport-terminal', 13, 'NAIA Terminal 2'],
      ['w5', 'airport-terminal', 13, 'NAIA Terminal 3'],
    ],
  );
});

/** Enough rows of every kind for the file's checks. */
const SOUND_LANDMARKS = MAP_LANDMARK_KINDS.flatMap((kind) =>
  Array.from({ length: 20 }, (_, index) => ({
    id: `w${MAP_LANDMARK_KINDS.indexOf(kind) * 100 + index}`,
    kind,
    point: [121 + index / 1000, 14.5],
    fromZoom: 13,
    areaHa: 3.2,
    name: `${kind} ${index}`,
  })),
);

test('the file reads back as written, one landmark a line, and a sound one has no problems', () => {
  const text = mapLandmarkFileText({
    extractAt: '2026-11-23T21:21:17Z',
    landmarks: SOUND_LANDMARKS,
  });
  const file = JSON.parse(text);
  assert.equal(file.attribution, '© OpenStreetMap contributors');
  assert.deepEqual(file.kinds, MAP_LANDMARK_KINDS);
  assert.deepEqual(file.landmarks[0], ['w0', 'airport', 121, 14.5, 13, 3.2, 'airport 0']);
  assert.equal(text.split('\n').filter((line) => line.startsWith('    [')).length, 120);
  assert.deepEqual(mapLandmarkFileProblems(text), []);
  assert.ok(text.length < MAP_LANDMARK_FILE_MAX_BYTES);
});

test('a broken file is refused, a row at a time and a kind at a time', () => {
  assert.deepEqual(mapLandmarkFileProblems('{'), ['It is not JSON.']);
  const few = SOUND_LANDMARKS.filter(({ kind }) => kind !== 'park');
  const bad = [...few, { ...few[0], id: 'x1', fromZoom: 9 }];
  const problems = mapLandmarkFileProblems(mapLandmarkFileText({ extractAt: 'x', landmarks: bad }));
  assert.ok(problems.some((problem) => problem.includes('1 landmarks are not')));
  assert.ok(problems.some((problem) => problem.includes('0 of kind park')));
});

test('the refresh table counts each kind and each first zoom, before and after', () => {
  const before = mapLandmarkFileText({ extractAt: 'x', landmarks: SOUND_LANDMARKS.slice(1) });
  const after = mapLandmarkFileText({ extractAt: 'y', landmarks: SOUND_LANDMARKS });
  const table = mapLandmarkCountsTable(before, after);
  assert.match(table, /\| airport \| 19 \| 20 \| \+1 \|/);
  assert.match(table, /\| from z13 \| 119 \| 120 \| \+1 \|/);
  assert.match(mapLandmarkCountsTable('', after), /\| \*\*All\*\* \| 0 \| 120 \| \+120 \|/);
});

test('only terminals 1 to 3 are NAIA, however near a terminal 4 is', () => {
  const features = [
    feature('a3', squareOfHa(121.0, 14.5, 500), { aeroway: 'aerodrome', iata: 'MNL' }),
    feature('a4', squareOfHa(121.01, 14.51, 3.4), { aeroway: 'terminal', name: 'NAIA Terminal 1' }),
    feature('a14', squareOfHa(121.012, 14.512, 3), {
      aeroway: 'terminal',
      name: 'NAIA Terminal 4',
    }),
  ];
  assert.deepEqual(
    mapLandmarksFrom(features, BOX).map(({ name }) => name),
    ['NAIA', 'NAIA Terminal 1'],
  );
});

test('a promoted place is named even inside a bigger one of its kind', () => {
  const features = [
    feature('a1000', squareOfHa(121.02, 14.55, 40), { shop: 'mall', name: 'Ayala Center' }),
    feature('a80381800', squareOfHa(121.0205, 14.5505, 2), { shop: 'mall', name: 'Glorietta' }),
    feature('a1002', squareOfHa(121.0206, 14.5506, 2), { shop: 'mall', name: 'Some Other Mall' }),
  ];
  assert.deepEqual(
    mapLandmarksFrom(features, BOX).map(({ id, name, fromZoom }) => [id, name, fromZoom]),
    [
      ['w500', 'Ayala Center', 12],
      ['w40190900', 'Glorietta', 12],
    ],
  );
});

test('a name of only blanks is skipped, not written as an empty one', () => {
  assert.equal(mapLandmarkKind({ shop: 'mall', name: '   ' }), null);
  const features = [feature('a2', squareOfHa(121.05, 14.58, 11), { shop: 'mall', name: '  ' })];
  assert.deepEqual(mapLandmarksFrom(features, BOX), []);
});

test('the same name is one place only within its kind', () => {
  const features = [
    feature('a2', squareOfHa(121.05, 14.58, 30), {
      amenity: 'university',
      name: 'Santo Tomas',
      wikidata: 'Q1',
    }),
    feature('a4', squareOfHa(121.055, 14.585, 12), { amenity: 'hospital', name: 'Santo Tomas' }),
  ];
  assert.deepEqual(
    mapLandmarksFrom(features, BOX).map(({ kind }) => kind),
    ['university', 'hospital'],
  );
});

test('the list does not depend on the order the features come in', () => {
  const features = [
    feature('a3', squareOfHa(121.0, 14.5, 500), { aeroway: 'aerodrome', iata: 'MNL' }),
    feature('a4', squareOfHa(121.01, 14.51, 3.4), { aeroway: 'terminal', name: 'NAIA Terminal 1' }),
    feature('a6', squareOfHa(121.0, 14.52, 1.6), { aeroway: 'terminal', name: 'Terminal 2 West' }),
    feature('a8', squareOfHa(121.0, 14.523, 1.6), { aeroway: 'terminal', name: 'Terminal 2 East' }),
    feature('a10', squareOfHa(121.2, 14.4, 12), { shop: 'mall', name: 'Mall One' }),
    feature('n20', point(121.2005, 14.4005), { shop: 'mall', name: 'Mall One' }),
    feature('a12', squareOfHa(121.3, 14.4, 12), { shop: 'mall', name: 'Mall Two' }),
    feature('a14', squareOfHa(121.3, 14.45, 12), { shop: 'mall', name: 'Mall Two' }),
  ];
  const expected = mapLandmarksFrom(features, BOX);
  assert.ok(expected.length >= 5);
  const rotated = [...features.slice(3), ...features.slice(0, 3)];
  const interleaved = [0, 2, 4, 6, 1, 3, 5, 7].map((index) => features[index]);
  for (const order of [[...features].reverse(), rotated, interleaved])
    assert.deepEqual(mapLandmarksFrom(order, BOX), expected);
});

test('a file over its size, or with an OSM id twice, is refused', () => {
  const long = SOUND_LANDMARKS.map((row) => ({ ...row, name: `${row.name} ${'x'.repeat(700)}` }));
  const big = mapLandmarkFileText({ extractAt: 'x', landmarks: long });
  assert.ok(big.length > MAP_LANDMARK_FILE_MAX_BYTES);
  assert.ok(mapLandmarkFileProblems(big).some((problem) => problem.includes('bytes is over')));
  const twice = mapLandmarkFileText({
    extractAt: 'x',
    landmarks: [...SOUND_LANDMARKS, SOUND_LANDMARKS[0]],
  });
  assert.ok(mapLandmarkFileProblems(twice).includes('An OSM id is listed twice.'));
});

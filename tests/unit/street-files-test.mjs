// The studio's street files as scripts/search/ builds them: which ways are streets, the ways of one
// name and city joined where they meet (within 150 m) and kept apart where they don't, a road
// through two cities two streets, each street in the file of every word of its names, and the
// check that fails a broken file. With the committed files, the check over them too.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/street-files-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const { roadSizeOf, streetsOf } = await import('../../scripts/search/street-ways.mjs');
const { SAME_STREET_M } = await import('../../scripts/search/street-join.mjs');
const { FEWEST_STREETS, STREET_DIRECTORY, streetFiles } =
  await import('../../scripts/search/street-file.mjs');
const { streetFilesProblems } = await import('../../scripts/search/street-check.mjs');

/** About a metre in degrees, near Manila. */
const M = 1 / 111_000;
const way = (id, name, line, roadSize = 2, otherNames = []) => ({
  id,
  name,
  otherNames,
  roadSize,
  line,
});
const QC = { id: 'r1', displayName: 'Quezon City' };
const MARIKINA = { id: 'r2', displayName: 'Marikina' };
/** West of 121.1 is Quezon City, east of it Marikina. */
const cityOf = ([lng]) => (lng < 121.1 ? QC : MARIKINA);

test('a footway, a path or a way with no name is no street; a road is, by its size', () => {
  assert.equal(roadSizeOf({ highway: 'footway', name: 'A walk' }), null);
  assert.equal(roadSizeOf({ highway: 'residential' }), null);
  assert.equal(roadSizeOf({ highway: 'residential', name: 'Mabini St.' }), 2);
  assert.equal(roadSizeOf({ highway: 'tertiary', name: 'Mabini St.' }), 1);
  assert.equal(roadSizeOf({ highway: 'primary_link', name: 'EDSA' }), 0);
});

test('ways of one name that meet, end to end or end to middle, are one street', () => {
  const streets = streetsOf(
    [
      way('w3', 'Gen. Luna St.', [
        [121.0, 14.6],
        [121.001, 14.6],
      ]),
      way(
        'w1',
        'General Luna Street',
        [
          [121.001, 14.6],
          [121.002, 14.6],
          [121.003, 14.6],
        ],
        1,
      ),
      // A branch whose end meets the middle of w1.
      way('w2', 'General Luna Street', [
        [121.002, 14.6 + 50 * M],
        [121.002, 14.601],
      ]),
    ],
    cityOf,
  );
  assert.equal(streets.length, 1);
  const [street] = streets;
  assert.equal(street.id, 'w1');
  assert.equal(street.name, 'General Luna Street');
  // "Gen. Luna St." folds as the name does: the same name, not another.
  assert.deepEqual(street.otherNames, []);
  assert.equal(street.roadSize, 1);
  assert.equal(street.city, QC);
});

test('a branch meeting the middle of a long segment joins it, though no point of it is near', () => {
  const streets = streetsOf(
    [
      way('w1', 'Rizal St.', [
        [121.0, 14.6],
        [121.01, 14.6],
      ]),
      way('w2', 'Rizal St.', [
        [121.005, 14.6 + 100 * M],
        [121.005, 14.602],
      ]),
    ],
    cityOf,
  );
  assert.equal(streets.length, 1);
});

test('ends a little under 150 m apart east to west, in cells apart, still join', () => {
  // At 14.6°N a degree of longitude is about 107.7 km: 0.00138° is about 149 m.
  for (const start of [121.0, 121.00065, 121.0013]) {
    const streets = streetsOf(
      [
        way('w1', 'Rizal St.', [
          [start - 0.001, 14.6],
          [start, 14.6],
        ]),
        way('w2', 'Rizal St.', [
          [start + 0.00138, 14.6],
          [start + 0.003, 14.6],
        ]),
      ],
      cityOf,
    );
    assert.equal(streets.length, 1, `from ${start}`);
  }
});

test('one name far apart, or in two cities, is two streets', () => {
  const gap = (SAME_STREET_M + 20) * M;
  const apart = streetsOf(
    [
      way('w1', 'Rizal St.', [
        [121.0, 14.6],
        [121.001, 14.6],
      ]),
      way('w2', 'Rizal St.', [
        [121.001 + gap, 14.6],
        [121.003, 14.6],
      ]),
    ],
    cityOf,
  );
  assert.equal(apart.length, 2);
  const across = streetsOf(
    [
      way(
        'w1',
        'Marcos Highway',
        [
          [121.098, 14.6],
          [121.0999, 14.6],
        ],
        0,
      ),
      way(
        'w2',
        'Marcos Highway',
        [
          [121.0999, 14.6],
          [121.102, 14.6],
        ],
        0,
      ),
    ],
    cityOf,
  );
  assert.deepEqual(across.map((s) => s.city.displayName).sort(), ['Marikina', 'Quezon City']);
});

const street = (id, name, otherNames = []) => ({
  id,
  name,
  otherNames,
  roadSize: 2,
  city: 'Quezon City',
  barangay: id === 'w1' ? 'Cubao' : null,
  positions: [
    [121.05, 14.62],
    [121.051, 14.621],
  ],
  point: [121.05, 14.62],
});

test('a street is in the file of each word of its names; the index lists the files', () => {
  const files = streetFiles(
    [street('w1', 'Gen. Luna St.', ['Heneral Luna']), street('w2', 'Aurora Blvd')],
    'T',
  );
  const index = JSON.parse(files.get('index.json'));
  assert.deepEqual(index.keys, ['au', 'ge', 'he', 'lu']);
  assert.equal(index.attribution, '© OpenStreetMap contributors');
  const lu = JSON.parse(files.get('lu.json'));
  assert.deepEqual(lu.places, ['Cubao', 'Quezon City']);
  assert.deepEqual(lu.streets, [
    [
      'w1',
      'Gen. Luna St.',
      2,
      1,
      0,
      121.05,
      14.62,
      121.051,
      14.621,
      121.05,
      14.62,
      ['Heneral Luna'],
    ],
  ]);
  assert.deepEqual(JSON.parse(files.get('au.json')).streets[0].slice(3, 5), [0, -1]);
});

test('the check passes sound files but for their count, and names a broken row', () => {
  const files = streetFiles([street('w1', 'Aurora Blvd')], 'T');
  assert.deepEqual(streetFilesProblems(files), [
    `1 streets is fewer than the ${FEWEST_STREETS} expected.`,
  ]);
  const broken = new Map(files);
  broken.set('au.json', files.get('au.json').replace('"w1"', '"n1"'));
  assert.ok(streetFilesProblems(broken).some((p) => p.includes('the first has no way id')));
  broken.delete('au.json');
  assert.ok(streetFilesProblems(broken).includes('There is no au.json.'));
});

test('the committed street files are sound', { skip: !existsSync(STREET_DIRECTORY) }, () => {
  const files = new Map(
    readdirSync(STREET_DIRECTORY).map((name) => [
      name,
      readFileSync(join(STREET_DIRECTORY, name), 'utf8'),
    ]),
  );
  assert.deepEqual(streetFilesProblems(files), []);
});

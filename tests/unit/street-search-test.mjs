// The streets place search lists (src/features/routes/search/street-*.ts; the studio's
// street-spots.ts and street-rows.ts): short forms written out the same in a name and a query,
// the file a query reads holding every street it matches from a word's start, the ranking
// (whole, start, word, inside, typo; own name; bigger road; nearest), the files read once and
// "still looking" meanwhile, and a major street the landmarks hold listed once.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/street-search-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

const { foldStreetName, streetQueryForms, streetNameKeys, streetQueryKey } =
  await import('../../src/features/routes/search/street-names.ts');
const { searchableStreets, searchStreets } =
  await import('../../src/features/routes/search/street-search.ts');
const { neededKeys, streetsFor } =
  await import('../../src/features/routes/search/street-reader.ts');
const { searchWithStreets, spotsStatus } =
  await import('../../src/features/studio/maps/street-spots.ts');
const { withoutRepeatedStreets } = await import('../../src/features/routes/search/street-rows.ts');
const { groupOf } = await import('../../src/features/studio/maps/search-groups.ts');

test('short forms are written out, by where they stand, accents and dots dropped', () => {
  assert.equal(foldStreetName('Gen. Luna St.'), 'general luna street');
  assert.equal(foldStreetName('General Luna Street'), 'general luna street');
  assert.equal(foldStreetName('Sto. Niño'), 'santo nino');
  assert.equal(foldStreetName('Sta. Mesa Blvd'), 'santa mesa boulevard');
  assert.equal(foldStreetName('St. Paul Rd.'), 'saint paul road');
  assert.equal(foldStreetName('Dr. A. Santos Ave.'), 'doctor a santos avenue');
  assert.equal(foldStreetName('Sunset Dr'), 'sunset drive');
  assert.equal(foldStreetName('C-5 Road'), 'c5 road');
  assert.equal(foldStreetName('J. P. Rizal Ave.'), 'jp rizal avenue');
  assert.equal(foldStreetName('M.H. del Pilar'), 'mh del pilar');
  assert.equal(foldStreetName('Dr. A. Santos'), 'doctor a santos');
});

test('initials joined into one word are not a short form: "A. V." is "av", not "avenue"', () => {
  assert.equal(foldStreetName('A. V. Cruz'), 'av cruz');
  assert.equal(foldStreetName('a v cruz'), 'av cruz');
  assert.equal(foldStreetName('M. T. Halili'), 'mt halili');
  assert.equal(foldStreetName('S. T. Cruz'), 'st cruz');
  assert.equal(foldStreetName('J. P. Rizal'), 'jp rizal');
  assert.equal(foldStreetName('St. Paul'), 'saint paul');
  assert.equal(foldStreetName('Av. Cruz'), 'avenue cruz');
  assert.deepEqual(streetQueryForms('a v cruz'), ['av cruz']);
});

test('a query is tried written out, and as typed when its last word may be half a word', () => {
  assert.deepEqual(streetQueryForms('gen'), ['general', 'gen']);
  assert.deepEqual(streetQueryForms('Gen. Luna'), ['general luna']);
  assert.deepEqual(streetQueryForms('mabini st'), ['mabini street', 'mabini st']);
  assert.deepEqual(streetQueryForms('  '), []);
  assert.deepEqual(streetQueryForms('c 5'), ['c5']);
});

test('a name is kept under each word’s first two letters, road words only when nothing else', () => {
  assert.deepEqual(streetNameKeys('general luna street'), ['ge', 'lu']);
  assert.deepEqual(streetNameKeys('doctor a santos avenue'), ['do', 'sa']);
  assert.deepEqual(streetNameKeys('road 1'), ['ro']);
  assert.equal(streetQueryKey('general luna'), 'ge');
  assert.equal(streetQueryKey('p burgos'), 'bu');
  assert.equal(streetQueryKey('street 5'), 'st');
  assert.equal(streetQueryKey('p'), null);
});

test('every query that matches a name from a word’s start reads a file the name is in', () => {
  const names = [
    'Gen. Luna St.',
    'P. Burgos Street',
    'Epifanio de los Santos Avenue',
    'Road 1',
    'J. P. Rizal Avenue',
    'M. H. del Pilar Street',
  ];
  const queries = [
    ...['luna', 'gen luna', 'gen. luna st', 'burgos', 'p burgos', 'de los', 'santos av'],
    ...['jp rizal', 'j.p. rizal', 'j p rizal', 'mh del pilar', 'm.h. del pilar', 'rizal'],
  ];
  let matched = 0;
  for (const name of names) {
    const folded = foldStreetName(name);
    const keys = streetNameKeys(folded);
    for (const form of queries.flatMap(streetQueryForms)) {
      if (!` ${folded}`.includes(` ${form}`)) continue;
      matched++;
      assert.ok(keys.includes(streetQueryKey(form)), `“${form}” reads a file “${name}” is in`);
    }
  }
  assert.ok(matched >= 14, `${matched} query and name pairs matched`);
});

/** A street file's row: [id, name, road size, city, barangay, box, point, other names]. */
const row = (id, name, roadSize, [lng, lat], others) => [
  id,
  name,
  roadSize,
  0,
  1,
  lng - 0.001,
  lat - 0.001,
  lng + 0.001,
  lat + 0.001,
  lng,
  lat,
  ...(others ? [others] : []),
];
const file = (rows) => ({
  schema: 1,
  attribution: '© OSM',
  places: ['Quezon City', 'Cubao'],
  streets: rows,
});
const STREETS = searchableStreets(
  file([
    row('w1', 'Aurora Street', 2, [121.2, 14.7]),
    row('w2', 'Aurora Boulevard', 0, [121.05, 14.62]),
    row('w3', 'Aurora', 2, [121.0, 14.6]),
    row('w4', 'Lower Aurora Street', 2, [121.0, 14.6]),
    row('w5', 'Epifanio de los Santos Avenue', 0, [121.05, 14.62], ['EDSA']),
  ]),
);
const labels = (matches) => matches.map((match) => match.spot.label);

test('streets rank whole, start, word; then the bigger road, then nearest', () => {
  const found = searchStreets(streetQueryForms('aurora'), STREETS, [121.2, 14.7]);
  assert.deepEqual(labels(found), [
    'Aurora',
    'Aurora Boulevard',
    'Aurora Street',
    'Lower Aurora Street',
  ]);
  assert.equal(found[1].spot.detail, 'Cubao, Quezon City');
  assert.deepEqual(found[1].spot.box, [
    121.05 - 0.001,
    14.62 - 0.001,
    121.05 + 0.001,
    14.62 + 0.001,
  ]);
});

test('a street found by another name says it; a short form finds the long one', () => {
  const [edsa] = searchStreets(streetQueryForms('edsa'), STREETS, null);
  assert.equal(edsa.spot.detail, 'Cubao, Quezon City · EDSA');
  assert.deepEqual(labels(searchStreets(streetQueryForms('aurora blvd'), STREETS, null)), [
    'Aurora Boulevard',
  ]);
});

test('a query needs the file of its first word, and of its half-typed short form too', () => {
  const keys = new Set(['ge', 'jp', 'ri']);
  assert.deepEqual([...neededKeys('gen', keys)], ['ge']);
  assert.deepEqual([...neededKeys('st', new Set(['sa', 'st']))], ['sa', 'st']);
  assert.deepEqual([...neededKeys('j.p. rizal', keys)], ['jp']);
  assert.deepEqual([...neededKeys('zz', keys)], []);
});

test('a file is read once, and the query is still looking until it is in', () => {
  const asked = [];
  const keys = new Set(['au']);
  assert.equal(
    streetsFor('aurora', null, keys, new Map(), (key) => asked.push(key)),
    null,
  );
  assert.deepEqual(asked, ['au']);
  const files = new Map([['au', STREETS]]);
  assert.equal(streetsFor('aurora', null, keys, files, () => assert.fail()).length, 4);
  assert.deepEqual(
    streetsFor('zz top', null, keys, files, () => assert.fail()),
    [],
  );
  assert.deepEqual(
    streetsFor('aurora', null, keys, new Map([['au', 'failed']]), () => {}),
    [],
  );
});

test('the stores and the streets answer as one, and say which is loading or failed', () => {
  const none = () => [];
  const waiting = () => null;
  const some = () => [
    { spot: { id: 'street:w1', label: 'x', detail: '', point: [0, 0] }, distanceM: null },
  ];
  assert.equal(searchWithStreets(waiting, none)('q', null), null);
  assert.equal(searchWithStreets(waiting, some)('q', null).length, 1);
  assert.deepEqual(spotsStatus('failed', 'ready'), { status: 'failed', name: 'stores' });
  assert.deepEqual(spotsStatus('loading', 'loading'), {
    status: 'loading',
    name: 'stores and streets',
  });
  assert.equal(spotsStatus('ready', 'ready').status, 'ready');
});

test('a landmark street a street row covers is left out; one it does not, kept', () => {
  const [aurora] = searchStreets(streetQueryForms('aurora boulevard'), STREETS, null);
  const landmark = (id, name, point) => ({
    type: 'landmark',
    match: { landmark: { id, name, kind: 'street', point, aliases: [] }, quality: 'start' },
  });
  const rows = [
    landmark('w9', 'Aurora Blvd.', [121.0505, 14.6205]),
    landmark('w8', 'Aurora Boulevard', [121.3, 14.9]),
    { type: 'spot', match: aurora },
  ];
  const kept = withoutRepeatedStreets(rows);
  assert.deepEqual(
    kept.map((r) => (r.type === 'landmark' ? r.match.landmark.id : 'street')),
    ['w8', 'street'],
  );
  assert.equal(groupOf(kept[1]), 'streets');
});

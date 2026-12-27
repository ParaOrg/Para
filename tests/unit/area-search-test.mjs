// Area search (src/features/routes/model/area-search.ts and the rows of
// src/features/routes/search/search-rows.ts; the owner, 2026-12-11 and 2026-12-15): the reader
// takes the committed area files, a city or municipality comes before a barangay of the same
// match, each barangay row names its city, and the area index takes the landmark file's barangays'
// place in the rows, after Para's places and before the landmarks.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/area-search-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  areaLabel,
  searchAreas,
  searchableAreas,
} from '../../src/features/routes/model/area-search.ts';
import {
  areaIndexSchema,
  areaOutlineSchema,
} from '../../src/features/routes/published/area-file-schema.ts';
import {
  AREA_FILES_URL,
  fetchAreaIndex,
  fetchAreaOutline,
} from '../../src/features/routes/published/fetch-areas.ts';
import {
  areaDetail,
  landmarksBesideAreas,
  osmCreditWords,
  rowKey,
  searchRowsOf,
} from '../../src/features/routes/search/search-rows.ts';

const AREA_DIRECTORY = 'public/data/areas/v1';
const indexJson = JSON.parse(readFileSync(`${AREA_DIRECTORY}/index.json`, 'utf8'));
const { areas } = areaIndexSchema.parse(indexJson);
const searchable = searchableAreas(areas);
const first = (query, from = null) => searchAreas(query, searchable, from)[0];

/** The committed files served as the site serves them, and a count of what was asked. */
function serveCommitted({ failing = false } = {}) {
  const asked = [];
  globalThis.fetch = async (url) => {
    asked.push(url);
    if (failing) return new Response('', { status: 503 });
    const path = `${AREA_DIRECTORY}/${url.slice(AREA_FILES_URL.length)}`;
    return new Response(readFileSync(path, 'utf8'), { status: 200 });
  };
  return asked;
}

test('the committed index and an outline parse, with the licence credit', () => {
  const index = areaIndexSchema.parse(indexJson);
  assert.equal(index.attribution, '© OpenStreetMap contributors');
  assert.equal(index.licenseNote.length > 0, true);
  assert.equal(areas.length, indexJson.areas.length);
  const marikina = areas.find((area) => area.name === 'Marikina' && area.kind === 'city');
  const outline = areaOutlineSchema.parse(
    JSON.parse(readFileSync(`${AREA_DIRECTORY}/${marikina.id}.json`, 'utf8')),
  );
  assert.equal(outline.geometry.type, 'MultiPolygon');
});

test('the schema refuses an area of an unknown kind or with no box', () => {
  const bad = (area) => ({ ...indexJson, areas: [area] });
  const good = indexJson.areas[0];
  assert.equal(areaIndexSchema.safeParse(bad({ ...good, kind: 'province' })).success, false);
  assert.equal(areaIndexSchema.safeParse(bad({ ...good, bbox: undefined })).success, false);
  assert.equal(areaIndexSchema.safeParse(bad(good)).success, true);
});

test('the reader reads the index once, and a failure is not kept', async () => {
  serveCommitted({ failing: true });
  await assert.rejects(fetchAreaIndex(), /HTTP 503/);
  const asked = serveCommitted();
  const read = await fetchAreaIndex();
  await fetchAreaIndex();
  assert.deepEqual(asked, [`${AREA_FILES_URL}index.json`]);
  assert.equal(read.areas.length, areas.length);
  const tumana = read.areas.find((area) => area.name === 'Tumana');
  const outline = await fetchAreaOutline(tumana.id);
  assert.equal(outline.type, 'MultiPolygon');
  assert.equal(asked.at(-1), `${AREA_FILES_URL}${tumana.id}.json`);
});

test('a city comes first for its own name, before the barangays named after it', () => {
  const matches = searchAreas('marikina', searchable);
  assert.deepEqual(
    matches.slice(0, 2).map((match) => [match.label, match.area.kind]),
    [
      ['Marikina', 'city'],
      ['Marikina Heights', 'barangay'],
    ],
  );
  assert.equal(areaDetail(matches[0]), 'City');
  assert.equal(areaDetail(matches[1]), 'Barangay · Marikina');
});

test('a barangay row names its city, so two of one name tell apart', () => {
  const tumana = first('tumana');
  assert.equal(tumana.parentName, 'Marikina');
  const pasay = [121.0, 14.54];
  const near = searchAreas('barangay 45', searchable, pasay).filter(
    (m) => m.label === 'Barangay 45',
  );
  assert.deepEqual(
    near.map((match) => areaDetail(match)),
    ['Barangay · Pasay', 'Barangay · Cavite City'],
  );
});

test("a barangay named by its number alone reads as 'Barangay 1', and is found so", () => {
  const one = areas.find((area) => area.name === '1');
  assert.equal(areaLabel(one), 'Barangay 1');
  assert.ok(searchAreas('barangay 1', searchable).some((match) => match.area.id === one.id));
  assert.equal(areaLabel({ ...one, kind: 'city', name: '1' }), '1');
});

test('at one match, a city or municipality comes before a barangay, then the nearest', () => {
  const sanJuan = searchAreas('san juan', searchable, [121.03, 14.6]);
  assert.deepEqual(
    sanJuan.slice(0, 3).map((match) => match.area.kind),
    ['city', 'municipality', 'barangay'],
  );
  assert.equal(first('marikna').label, 'Marikina', 'a typo still finds it');
  assert.deepEqual(searchAreas('  ', searchable), []);
});

test("a landmark that is an area gives way to the area's row; any other stays", () => {
  const landmark = (id, kind, name) => ({ landmark: { id, kind, name }, terms: [] });
  const tumana = areas.find((area) => area.name === 'Tumana');
  const kept = landmarksBesideAreas(
    [
      landmark(tumana.id, 'barangay', 'Tumana'),
      // The landmark build calls a street on an admin_level=10 boundary a barangay too.
      landmark('w22988196', 'barangay', '11th Avenue'),
      // A barangay the area index leaves out.
      landmark('r17951406', 'barangay', 'Anglas'),
      landmark('w1', 'mall', 'Ayala Malls TriNoma'),
    ],
    new Set(areas.map((area) => area.id)),
  );
  assert.deepEqual(
    kept.map(({ landmark: { name } }) => name),
    ['11th Avenue', 'Anglas', 'Ayala Malls TriNoma'],
  );
});

test('rows list places, then areas, then landmarks, then spots; the credit names what is listed', () => {
  const place = { key: 'marikina', label: 'Marikina', hotspots: [], terms: [] };
  const rows = searchRowsOf(
    {
      places: [{ place, quality: 'whole', matchedTerm: 'Marikina', distanceM: null }],
      landmarks: [{ landmark: { id: 'w1' }, quality: 'start', matchedTerm: 'x', distanceM: null }],
    },
    [first('marikina')],
    [{ spot: { id: 's1' }, distanceM: null }],
    () => ({ vehicles: ['jeep'], note: null }),
  );
  assert.deepEqual(
    rows.map((row) => row.type),
    ['place', 'area', 'landmark', 'spot'],
  );
  assert.deepEqual(rows[0].vehicles, ['jeep']);
  assert.equal(rowKey(rows[1]), `area:${first('marikina').area.id}`);
  assert.equal(osmCreditWords(true, true), 'Landmarks and areas');
  assert.equal(osmCreditWords(false, true), 'Areas');
  assert.equal(osmCreditWords(true, false), 'Landmarks');
  assert.equal(osmCreditWords(false, false), null);
});

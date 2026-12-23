// Commuter search, ticket 05: the "kind · area" words under a row, from the area index's boxes.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/area-words-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  areaWordsAt,
  kindAndArea,
  kindWords,
} from '../../src/features/routes/search/area-words.ts';
import { areaIndexSchema } from '../../src/features/routes/published/area-file-schema.ts';

const area = (id, name, kind, bbox, parent) => ({
  id,
  name,
  kind,
  ...(parent ? { parent } : {}),
  bbox,
  label: [(bbox[0] + bbox[2]) / 2, (bbox[1] + bbox[3]) / 2],
});
const qc = area('r1', 'Quezon City', 'city', [121.0, 14.6, 121.15, 14.8]);
const manila = area('r2', 'Manila', 'city', [120.95, 14.55, 121.0, 14.65]);
const cubao = area('r3', 'Cubao', 'barangay', [121.04, 14.61, 121.06, 14.63], 'r1');
const bigNeighbour = area('r4', 'Socorro', 'barangay', [121.03, 14.6, 121.08, 14.65], 'r1');
const number45 = area('r5', '45', 'barangay', [120.97, 14.58, 120.98, 14.59], 'r2');
const areas = [qc, manila, bigNeighbour, cubao, number45];

test('a point inside one barangay names it and its city', () => {
  const words = areaWordsAt([121.07, 14.64], areas);
  assert.deepEqual(words, {
    barangay: 'Socorro',
    city: 'Quezon City',
    text: 'Socorro, Quezon City',
  });
});

test('inside two overlapping boxes the smaller wins', () => {
  assert.equal(areaWordsAt([121.05, 14.62], areas)?.barangay, 'Cubao');
});

test('outside every barangay but inside a city gives the city alone', () => {
  assert.deepEqual(areaWordsAt([121.12, 14.75], areas), {
    barangay: null,
    city: 'Quezon City',
    text: 'Quezon City',
  });
});

test('outside all gives null', () => {
  assert.equal(areaWordsAt([125, 10], areas), null);
});

test('a barangay named by its number is labelled as the area search labels it', () => {
  assert.equal(areaWordsAt([120.975, 14.585], areas)?.text, 'Barangay 45, Manila');
});

test('a barangay whose city is missing from the index is named alone', () => {
  assert.equal(areaWordsAt([121.05, 14.62], [cubao])?.text, 'Cubao');
});

test('nested boxes: the smaller wins whichever is listed first', () => {
  const inner = area('r10', 'Inner', 'barangay', [121.04, 14.61, 121.05, 14.62], 'r1');
  const outer = area('r11', 'Outer', 'barangay', [121.03, 14.6, 121.07, 14.65], 'r1');
  const point = [121.045, 14.615];
  assert.equal(areaWordsAt(point, [inner, outer, qc])?.barangay, 'Inner');
  assert.equal(areaWordsAt(point, [outer, inner, qc])?.barangay, 'Inner');
});

test('two boxes touching only at an edge: a point on the edge goes to the smaller, equal boxes to the lower id', () => {
  const small = area('r21', 'Small', 'barangay', [122, 14.2, 122.5, 14.4], 'r1');
  const big = area('r20', 'Big', 'barangay', [121, 14, 122, 15], 'r1');
  const edge = [122, 14.3];
  assert.equal(areaWordsAt(edge, [big, small])?.barangay, 'Small');
  const left = area('r31', 'Left', 'barangay', [121, 14, 122, 15], 'r1');
  const right = area('r30', 'Right', 'barangay', [122, 14, 123, 15], 'r1');
  assert.equal(areaWordsAt([122, 14.5], [left, right])?.barangay, 'Right');
  assert.equal(areaWordsAt([122, 14.5], [right, left])?.barangay, 'Right');
  assert.equal(areaWordsAt([121.5, 14.5], [right, left])?.barangay, 'Left');
});

test('with no barangay, nested cities give the smallest city, whichever is listed first', () => {
  const metro = area('r40', 'Metro', 'city', [120.9, 14.4, 121.3, 14.9]);
  const town = area('r41', 'Town', 'municipality', [121.0, 14.5, 121.1, 14.6]);
  assert.equal(areaWordsAt([121.05, 14.55], [town, metro])?.text, 'Town');
  assert.equal(areaWordsAt([121.05, 14.55], [metro, town])?.text, 'Town');
});

test('the row says its kind alone until the index is read', () => {
  assert.equal(kindAndArea('Hintuan', null), 'Hintuan');
  assert.equal(
    kindAndArea('Hintuan', areaWordsAt([121.05, 14.62], areas)),
    'Hintuan · Cubao, Quezon City',
  );
});

const box = (kind, line = null) => ({
  id: 'h',
  name: 'X',
  informal: null,
  aliases: [],
  kind,
  line,
});
const place = (...hotspots) => ({ type: 'place', match: { place: { hotspots } } });

test("each kind's words", () => {
  assert.equal(kindWords(place(box('hintuan'))), 'Hintuan');
  assert.equal(kindWords(place(box('hintuan'), box('terminal'))), 'Terminal');
  assert.equal(kindWords(place(box('hintuan', 'LRT-2'))), 'LRT-2 station');
  assert.equal(kindWords(place(box('hintuan', 'PRFS'))), 'Ferry terminal');
  assert.equal(kindWords({ type: 'landmark', match: { landmark: { kind: 'mall' } } }), 'Mall');
  assert.equal(
    kindWords({ type: 'landmark', match: { landmark: { kind: 'university' } } }),
    'University',
  );
  assert.equal(kindWords({ type: 'landmark', match: { landmark: { kind: 'street' } } }), 'Street');
  assert.equal(kindWords({ type: 'route', match: { vehicle: 'Jeepney' } }), 'Jeep');
  assert.equal(kindWords({ type: 'route', match: { vehicle: null } }), 'Route');
});

test('a stop on the busway reads as a Carousel station, not a hintuan', () => {
  assert.equal(kindWords(place(box('hintuan', 'EDSA-C'))), 'Carousel station');
});

test('over the published hotspots a row takes well under 1 ms', () => {
  const { areas: published } = areaIndexSchema.parse(
    JSON.parse(
      readFileSync(new URL('../../public/data/areas/v1/index.json', import.meta.url), 'utf8'),
    ),
  );
  const { stops } = JSON.parse(
    readFileSync(new URL('../../public/data/index.v6.json', import.meta.url), 'utf8'),
  );
  const points = stops.map((stop) => stop.point.coordinates);
  // The quickest round, up to 20 of them until one is under the limit: a busy machine slows a
  // stretch of rounds, a slower search slows them all.
  let perRowMs = Infinity;
  for (let round = 0; round < 20 && perRowMs >= 1; round++) {
    const started = performance.now();
    for (const point of points) areaWordsAt(point, published);
    perRowMs = Math.min(perRowMs, (performance.now() - started) / points.length);
  }
  console.error(`areaWordsAt over ${published.length} areas: ${perRowMs.toFixed(3)} ms a row`);
  assert.ok(perRowMs < 1, `${perRowMs} ms a row`);
  const named = points.filter((point) => areaWordsAt(point, published)?.barangay).length;
  assert.ok(named > points.length / 2, `${named} of ${points.length} hotspots name a barangay`);
});

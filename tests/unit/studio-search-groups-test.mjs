// The studio search's grouped results (Studio search proposal, Figma 5114:2707): which group
// each row goes in, the groups' order and caps, the scope chips, what each row says, the bold
// part of a name, and the combobox's keys.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/studio-search-groups-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  groupOf,
  groupRows,
  listedRows,
  ROWS_PER_GROUP,
  ROWS_PER_SCOPE,
  scopeNoun,
} from '../../src/features/studio/maps/search-groups.ts';
import { searchRowFacts } from '../../src/features/studio/maps/search-row-facts.ts';
import { nameParts } from '../../src/features/routes/search/name-parts.ts';
import { searchKeyAction } from '../../src/features/studio/maps/search-keys.ts';
import { studioSearchAnnouncement } from '../../src/features/studio/maps/studio-search-announcement.ts';

const hotspot = (id, name, extra = {}) => ({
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
const place = (label, hotspots, matchedTerm = label, note = null) => ({
  type: 'place',
  match: {
    place: { key: label.toLowerCase(), label, hotspots, terms: [label] },
    quality: 'start',
    matchedTerm,
    distanceM: null,
  },
  vehicles: [],
  note,
});
const area = (id, name, kind, parentName = null) => ({
  type: 'area',
  match: {
    area: { id, name, kind, bbox: [121, 14.6, 121.1, 14.7], label: [121.05, 14.65] },
    label: name,
    parentName,
    quality: 'start',
    distanceM: null,
  },
});
const landmark = (id, name, kind, matchedTerm = name) => ({
  type: 'landmark',
  match: {
    landmark: { id, name, kind, point: [121.05, 14.62], reach: [[121.05, 14.62]], aliases: [] },
    quality: 'start',
    matchedTerm,
    distanceM: null,
  },
});
const spot = (id, label, detail) => ({
  type: 'spot',
  match: { spot: { id, label, detail, point: [121.05, 14.62] }, distanceM: null },
});

const station = place('Araneta Center–Cubao', [
  hotspot('s1', 'Araneta Center–Cubao', { line: 'LRT-2' }),
]);
const terminal = place('Cubao', [hotspot('t1', 'Cubao Farmers', { kind: 'terminal' })]);
const barangay = area('r1', 'Cubao', 'barangay', 'Quezon City');
const mall = landmark('w1', 'Gateway Mall', 'mall');
const street = landmark('w2', 'Aurora Boulevard', 'street');
const store = spot('overture:1', 'Mercury Drug Cubao', 'Pharmacy · Overture');
const pasted = spot('pasted-location', 'Go to this spot', '14.61970, 121.05320');

test('each row goes in its group: Para’s places Transit, areas and barangays Areas', () => {
  assert.equal(groupOf(station), 'transit');
  assert.equal(groupOf(barangay), 'areas');
  assert.equal(groupOf(landmark('r9', 'Tumana', 'barangay')), 'areas');
  assert.equal(groupOf(mall), 'places');
  assert.equal(groupOf(landmark('n1', 'Cubao Station', 'station')), 'places');
  assert.equal(groupOf(store), 'places');
  assert.equal(groupOf(street), 'streets');
  assert.equal(groupOf(pasted), 'go-to');
});

test('the groups come Transit, Areas, Places, Streets, whatever order the rows were in', () => {
  const groups = groupRows([street, store, mall, barangay, terminal, station], 'all');
  assert.deepEqual(
    groups.map((group) => group.kind),
    ['transit', 'areas', 'places', 'streets'],
  );
  assert.deepEqual(groups[0].rows, [terminal, station], 'a group keeps the rows’ own order');
  assert.deepEqual(groups[2].rows, [store, mall]);
});

test('under All a group lists ROWS_PER_GROUP rows and counts them all', () => {
  const malls = Array.from({ length: 7 }, (_, n) => landmark(`w${n}`, `Mall ${n}`, 'mall'));
  const [places] = groupRows(malls, 'all');
  assert.equal(places.rows.length, ROWS_PER_GROUP);
  assert.equal(places.total, 7);
});

test('a chip lists its own group, up to ROWS_PER_SCOPE, and counts it all', () => {
  const malls = Array.from({ length: 7 }, (_, n) => landmark(`w${n}`, `Mall ${n}`, 'mall'));
  const streets = Array.from({ length: ROWS_PER_SCOPE + 5 }, (_, n) =>
    landmark(`s${n}`, `Street ${n}`, 'street'),
  );
  const [onlyStreets] = groupRows([...malls, ...streets], 'streets');
  assert.equal(onlyStreets.rows.length, ROWS_PER_SCOPE);
  assert.equal(onlyStreets.total, ROWS_PER_SCOPE + 5);

  const groups = groupRows([station, barangay, ...malls, street], 'places');
  assert.deepEqual(
    groups.map((group) => group.kind),
    ['places'],
  );
  assert.equal(groups[0].rows.length, 7);
  assert.deepEqual(groupRows([station, street], 'areas'), [], 'no areas: no groups');
});

test('pasted coordinates show first, under every chip, with no heading', () => {
  const groups = groupRows([mall, pasted], 'streets');
  assert.deepEqual(
    groups.map((group) => group.kind),
    ['go-to'],
  );
  assert.deepEqual(groupRows([mall, pasted], 'all')[0].rows, [pasted]);
});

test('the arrows go through the listed rows group after group', () => {
  const rows = listedRows(groupRows([street, mall, station], 'all'));
  assert.deepEqual(rows, [station, mall, street]);
});

test('a station says its line; a terminal and a hintuan say their kind', () => {
  assert.deepEqual(searchRowFacts(station), {
    icon: 'station',
    label: 'Araneta Center–Cubao',
    detail: 'LRT-2 station',
    line: 'LRT-2',
    note: null,
  });
  const ferry = place('Escolta', [hotspot('f1', 'Escolta', { line: 'PRFS' })]);
  assert.equal(searchRowFacts(ferry).icon, 'ferry');
  assert.equal(searchRowFacts(ferry).detail, 'Ferry station');
  assert.equal(searchRowFacts(terminal).icon, 'terminal');
  assert.equal(searchRowFacts(terminal).detail, 'Terminal');
  const draft = place('Litex', [hotspot('d1', 'Litex Market')], 'Litex Market', 'Draft');
  assert.equal(searchRowFacts(draft).detail, 'Hintuan · Litex Market', 'the name that matched');
  assert.equal(searchRowFacts(draft).note, 'Draft');
});

test('an area says its kind and city; a landmark its kind; a spot its own detail', () => {
  assert.equal(searchRowFacts(barangay).icon, 'barangay');
  assert.equal(searchRowFacts(barangay).detail, 'Barangay · Quezon City');
  assert.equal(searchRowFacts(area('r2', 'Marikina', 'city')).icon, 'city');
  assert.equal(searchRowFacts(mall).detail, 'Mall');
  assert.equal(searchRowFacts(mall).icon, 'place');
  assert.equal(searchRowFacts(street).icon, 'street');
  assert.equal(
    searchRowFacts(landmark('w3', 'TriNoma', 'mall', 'Trinoma')).detail,
    'Mall · Trinoma',
  );
  assert.equal(searchRowFacts(store).detail, 'Pharmacy · Overture');
  assert.equal(searchRowFacts(pasted).icon, 'pin');
});

test('the typed text is bold where it first appears in the name', () => {
  assert.deepEqual(nameParts('Araneta Center–Cubao', 'cubao'), [
    { text: 'Araneta Center–', isMatch: false },
    { text: 'Cubao', isMatch: true },
  ]);
  assert.deepEqual(nameParts('Cubao terminal', ' CUBAO '), [
    { text: 'Cubao', isMatch: true },
    { text: ' terminal', isMatch: false },
  ]);
});

test('the bold part ignores accents, and a name matched otherwise has none', () => {
  assert.deepEqual(nameParts('Parañaque', 'paran'), [
    { text: 'Parañ', isMatch: true },
    { text: 'aque', isMatch: false },
  ]);
  assert.deepEqual(nameParts('Ayala Malls TriNoma', 'trinona'), [
    { text: 'Ayala Malls TriNoma', isMatch: false },
  ]);
  assert.deepEqual(nameParts('Cubao', ''), [{ text: 'Cubao', isMatch: false }]);
});

const keys = (key, state) =>
  searchKeyAction(key, {
    isOpen: true,
    count: 3,
    activeIndex: -1,
    hasText: true,
    canForget: false,
    ...state,
  });

test('↓ and ↑ go round the rows, and open the list once it is closed', () => {
  assert.deepEqual(keys('ArrowDown', {}), { type: 'move', index: 0 });
  assert.deepEqual(keys('ArrowDown', { activeIndex: 2 }), { type: 'move', index: 0 });
  assert.deepEqual(keys('ArrowUp', {}), { type: 'move', index: 2 });
  assert.deepEqual(keys('ArrowUp', { activeIndex: 1 }), { type: 'move', index: 0 });
  assert.deepEqual(keys('ArrowDown', { isOpen: false }), { type: 'open' });
  assert.equal(keys('ArrowDown', { count: 0 }), null);
});

test('↵ picks the row the arrows are on, else the first result, never a recent unchosen', () => {
  assert.deepEqual(keys('Enter', { activeIndex: 1 }), { type: 'pick', index: 1 });
  assert.deepEqual(keys('Enter', {}), { type: 'pick', index: 0 });
  assert.equal(keys('Enter', { hasText: false }), null);
  assert.equal(keys('Enter', { isOpen: false }), null);
});

test('Esc closes the list, then clears the field; Delete forgets a recent search', () => {
  assert.deepEqual(keys('Escape', {}), { type: 'close' });
  assert.deepEqual(keys('Escape', { isOpen: false }), { type: 'clear' });
  assert.equal(keys('Escape', { isOpen: false, hasText: false }), null);
  assert.deepEqual(keys('Delete', { canForget: true, activeIndex: 2, hasText: false }), {
    type: 'forget',
    index: 2,
  });
  assert.equal(keys('Delete', { activeIndex: 2 }), null, 'a result is no recent search');
  assert.equal(keys('a', {}), null);
});

test('Backspace forgets a recent search too, but never with text or with no row chosen', () => {
  const recents = { canForget: true, hasText: false };
  assert.deepEqual(keys('Backspace', { ...recents, activeIndex: 0 }), { type: 'forget', index: 0 });
  assert.equal(keys('Backspace', recents), null, 'no row chosen: the key is the field’s');
  assert.equal(keys('Backspace', { activeIndex: 0 }), null, 'typed text: Backspace deletes it');
});

test('Esc with nothing typed and nothing listed is let through', () => {
  assert.equal(keys('Escape', { hasText: false, count: 0 }), null);
  assert.deepEqual(keys('Escape', { hasText: false, count: 2 }), { type: 'close' });
  assert.deepEqual(keys('Escape', { count: 0 }), { type: 'close' }, '“No results” closes');
});

test('under a chip, nothing found names the chip’s group, not every kind', () => {
  assert.equal(scopeNoun('all'), 'results');
  assert.equal(scopeNoun('streets'), 'streets');
  assert.equal(scopeNoun('transit'), 'transit');
});

test('the announcement counts the results, or says nothing was found under the chip', () => {
  const facts = { query: 'ortigas ', scope: 'all', isEmpty: false, resultCount: 0 };
  const said = (more) =>
    studioSearchAnnouncement({ ...facts, hasLandmarksFailed: false, notice: '', ...more });
  assert.equal(said({ resultCount: 1 }), '1 result');
  assert.equal(said({ resultCount: 12 }), '12 results');
  assert.equal(said({ scope: 'streets', isEmpty: true }), 'No streets for “ortigas”');
  assert.equal(said({}), '');
});

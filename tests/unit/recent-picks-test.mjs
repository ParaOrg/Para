// Commuter search, ticket 03: the commuter's recent picks, kept on this phone only, newest first,
// eight at most, read back only when they are what Para wrote.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/recent-picks-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  MAX_RECENT_PICKS,
  RECENT_PICKS_KEY,
  listRecentPicks,
  readRecentPicks,
  recentPickOf,
  rowOfRecentPick,
  withRecentPick,
  withoutRecentPick,
  writeRecentPicks,
} from '../../src/features/routes/search/recent-picks.ts';

/** localStorage as a map, as the module reads and writes it through its getter. */
function memoryStorage() {
  const items = new Map();
  const storage = {
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => items.set(key, String(value)),
    removeItem: (key) => items.delete(key),
  };
  const get = () => storage;
  get.items = items;
  return get;
}

/** Runs a check whose storage warns, without the warning in the output. */
function quietly(check) {
  const warn = console.warn;
  console.warn = () => undefined;
  try {
    check();
  } finally {
    console.warn = warn;
  }
}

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

const hotspotPick = (id, name = id) => ({
  key: `hotspot:${id}`,
  name,
  detail: 'Hintuan',
  open: { kind: 'hotspot', hotspotId: id },
});

const mallPick = (id, name = id) => ({
  key: `landmark:${id}`,
  name,
  detail: 'Mall',
  open: {
    kind: 'landmark',
    id,
    landmarkKind: 'mall',
    point: [121.03, 14.65],
    reach: [[121.03, 14.65]],
  },
});

test('a pick is put first', () => {
  const list = withRecentPick([mallPick('w1'), mallPick('w2')], mallPick('w3'));
  assert.deepEqual(
    list.map(({ key }) => key),
    ['landmark:w3', 'landmark:w1', 'landmark:w2'],
  );
});

test('a pick already on the list moves to the top, never twice', () => {
  const list = withRecentPick([mallPick('w1'), mallPick('w2'), mallPick('w3')], mallPick('w2'));
  assert.deepEqual(
    list.map(({ key }) => key),
    ['landmark:w2', 'landmark:w1', 'landmark:w3'],
  );
});

test('eight at most: the oldest goes', () => {
  let list = [];
  for (let i = 1; i <= 10; i += 1) list = withRecentPick(list, mallPick(`w${i}`));
  assert.equal(MAX_RECENT_PICKS, 8);
  assert.equal(list.length, 8);
  assert.equal(list[0].key, 'landmark:w10');
  assert.equal(list.at(-1).key, 'landmark:w3');
});

test('a list written reads back as it was, under its own key', () => {
  const storage = memoryStorage();
  const list = [hotspotPick('h1', 'Cubao'), mallPick('w1', 'Gateway Mall')];
  writeRecentPicks(storage, list);
  assert.ok(storage.items.has(RECENT_PICKS_KEY));
  assert.deepEqual(readRecentPicks(storage), list);
});

test('a list that is not JSON reads as none', () => {
  const storage = memoryStorage();
  storage().setItem(RECENT_PICKS_KEY, '{not json');
  quietly(() => assert.deepEqual(readRecentPicks(storage), []));
});

test('a list that fails the schema reads as none', () => {
  const storage = memoryStorage();
  storage().setItem(RECENT_PICKS_KEY, JSON.stringify([{ key: 'x', name: 'Cubao' }]));
  assert.deepEqual(readRecentPicks(storage), []);
  storage().setItem(RECENT_PICKS_KEY, JSON.stringify({ key: 'x' }));
  assert.deepEqual(readRecentPicks(storage), []);
});

test('storage the browser blocks reads as none', () => {
  const blocked = () => {
    throw new Error('SecurityError');
  };
  quietly(() => assert.deepEqual(readRecentPicks(blocked), []));
});

test('Clear removes the key, as does taking the last one off', () => {
  const storage = memoryStorage();
  writeRecentPicks(storage, [mallPick('w1')]);
  writeRecentPicks(storage, []);
  assert.equal(storage.items.has(RECENT_PICKS_KEY), false);
  writeRecentPicks(storage, [mallPick('w1')]);
  writeRecentPicks(storage, withoutRecentPick([mallPick('w1')], 'landmark:w1'));
  assert.equal(storage.items.has(RECENT_PICKS_KEY), false);
});

test('one whose hotspot is gone from the published map is dropped; the rest open as rows', () => {
  const hotspots = new Map([['h1', box('h1', 'Cubao Farmers')]]);
  const byId = (id) => hotspots.get(id);
  assert.equal(rowOfRecentPick(hotspotPick('h9'), byId), null);
  const row = rowOfRecentPick(hotspotPick('h1', 'Cubao'), byId);
  assert.equal(row?.type, 'place');
  assert.equal(row.match.place.hotspots[0].id, 'h1');
  const mall = rowOfRecentPick(mallPick('w1', 'Gateway Mall'), byId);
  assert.equal(mall?.type, 'landmark');
  assert.equal(mall.match.landmark.name, 'Gateway Mall');
});

test('a pick whose box is gone is pruned, and takes none of the 8 a new pick joins', () => {
  const live = new Map(['h1', 'h2', 'h3', 'h4', 'h5', 'h6'].map((id) => [id, box(id, id)]));
  const byId = (id) => live.get(id);
  // Eight kept, two of them boxes since taken off the published map.
  const kept = [
    hotspotPick('h1'),
    hotspotPick('gone1'),
    hotspotPick('h2'),
    hotspotPick('h3'),
    hotspotPick('gone2'),
    hotspotPick('h4'),
    hotspotPick('h5'),
    hotspotPick('h6'),
  ];
  const listed = listRecentPicks(kept, byId);
  assert.deepEqual(
    listed.map(({ recent }) => recent.open.hotspotId),
    ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'],
  );
  const next = withRecentPick(
    listed.map(({ recent }) => recent),
    mallPick('w1'),
  );
  // Seven: every box still on the map stays; only the gone ones made room.
  assert.equal(next.length, 7);
  assert.equal(next.at(-1).open.hotspotId, 'h6');
});

test('a picked row is kept by what it opens, with its kind as the row said it', () => {
  const station = box('s1', 'Araneta Center–Cubao', { line: 'LRT-2' });
  const place = { key: 'araneta', label: 'Araneta Center–Cubao', hotspots: [station], terms: [] };
  const row = {
    type: 'place',
    match: { place, quality: 'whole', matchedTerm: place.label, distanceM: null },
    vehicles: [],
    note: null,
  };
  const pick = recentPickOf(row);
  assert.deepEqual(pick, {
    key: 'hotspot:s1',
    name: 'Araneta Center–Cubao',
    detail: 'LRT-2 station',
    open: { kind: 'hotspot', hotspotId: 's1' },
  });
  // Picked again from Recents, it is the same entry, not a second one.
  const again = recentPickOf(rowOfRecentPick(pick, () => station));
  assert.equal(again.key, pick.key);
});

test('a picked route is kept, opens again, and is dropped once off the map', () => {
  const match = {
    routeId: 'r1',
    name: 'Cubao – Divisoria',
    vehicle: 'Jeepney',
    directionCount: 2,
    quality: 'start',
    matchedTerm: 'Cubao',
  };
  const pick = recentPickOf({ type: 'route', match });
  assert.deepEqual(pick, {
    key: 'route:r1',
    name: 'Cubao – Divisoria',
    detail: 'Route · Jeep',
    open: { kind: 'route', routeId: 'r1' },
  });
  const storage = memoryStorage();
  writeRecentPicks(storage, [pick]);
  assert.deepEqual(readRecentPicks(storage), [pick]);
  const onMap = (id) => (id === 'r1' ? match : null);
  const noBox = () => undefined;
  assert.deepEqual(
    listRecentPicks([pick], noBox, onMap).map(({ row }) => row),
    [{ type: 'route', match }],
  );
  assert.deepEqual(
    listRecentPicks([pick], noBox, () => null),
    [],
  );
});

// The studio search's recent searches (Studio search proposal, question 5): each editor's own,
// in this browser, newest first, a short list, read back only when it is what Para wrote.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/studio-recent-searches-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  MAX_RECENT_SEARCHES,
  readRecentSearches,
  recentSearchOf,
  recentSearchesKey,
  withRecentSearch,
  withoutRecentSearch,
  writeRecentSearches,
} from '../../src/features/studio/maps/recent-searches.ts';

/** localStorage as a map, as the module reads and writes it. */
function memoryStorage() {
  const items = new Map();
  const storage = {
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => items.set(key, String(value)),
    removeItem: (key) => items.delete(key),
  };
  // The module is given a way to reach the storage, as it reaches localStorage.
  const get = () => storage;
  get.items = items;
  get.setItem = storage.setItem;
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

const recent = (key, label = key) => ({
  key,
  icon: 'place',
  label,
  detail: 'Mall',
  line: null,
  point: [121.05, 14.62],
  target: { type: 'point' },
});

test('a list written for an editor reads back for that editor only', () => {
  const storage = memoryStorage();
  const list = [recent('landmark:w1', 'Gateway Mall'), recent('landmark:w2', 'Ali Mall')];
  writeRecentSearches(storage, 'editor-a', list);
  assert.deepEqual(readRecentSearches(storage, 'editor-a'), list);
  assert.deepEqual(readRecentSearches(storage, 'editor-b'), []);
  assert.ok(storage.items.has(recentSearchesKey('editor-a')));
});

test('an empty list takes the key away', () => {
  const storage = memoryStorage();
  writeRecentSearches(storage, 'editor-a', [recent('landmark:w1')]);
  writeRecentSearches(storage, 'editor-a', []);
  assert.equal(storage.items.size, 0);
});

test('what is not Para’s list reads as none', () => {
  const storage = memoryStorage();
  storage.setItem(recentSearchesKey('editor-a'), 'not json');
  quietly(() => assert.deepEqual(readRecentSearches(storage, 'editor-a'), []));
  storage.setItem(recentSearchesKey('editor-a'), JSON.stringify([{ key: 'x', label: 1 }]));
  assert.deepEqual(readRecentSearches(storage, 'editor-a'), []);
  storage.setItem(
    recentSearchesKey('editor-a'),
    JSON.stringify([{ ...recent('x'), target: { type: 'somewhere' } }]),
  );
  assert.deepEqual(readRecentSearches(storage, 'editor-a'), []);
});

test('a storage that throws reads as none, and a write to it is let go', () => {
  const broken = () => ({
    getItem: () => {
      throw new Error('denied');
    },
    setItem: () => {
      throw new Error('full');
    },
    removeItem: () => undefined,
  });
  quietly(() => {
    assert.deepEqual(readRecentSearches(broken, 'editor-a'), []);
    assert.doesNotThrow(() => writeRecentSearches(broken, 'editor-a', [recent('x')]));
  });
});

test('site data blocked: reaching the storage throws, and reads as none', () => {
  const blocked = () => {
    throw Object.assign(new Error('The operation is insecure.'), { name: 'SecurityError' });
  };
  quietly(() => {
    assert.deepEqual(readRecentSearches(blocked, 'editor-a'), []);
    assert.doesNotThrow(() => writeRecentSearches(blocked, 'editor-a', [recent('x')]));
  });
});

test('a pick goes first, once, and the list keeps MAX_RECENT_SEARCHES', () => {
  let list = [];
  for (let n = 0; n < MAX_RECENT_SEARCHES + 3; n++) list = withRecentSearch(list, recent(`k${n}`));
  assert.equal(list.length, MAX_RECENT_SEARCHES);
  assert.equal(list[0].key, `k${MAX_RECENT_SEARCHES + 2}`);
  list = withRecentSearch(list, recent('k5', 'picked again'));
  assert.equal(list[0].label, 'picked again');
  assert.equal(list.filter((entry) => entry.key === 'k5').length, 1);
  assert.equal(withoutRecentSearch(list, 'k5').length, MAX_RECENT_SEARCHES - 1);
});

test('a longer list than the cap, written by hand, reads back cut', () => {
  const storage = memoryStorage();
  const long = Array.from({ length: MAX_RECENT_SEARCHES + 2 }, (_, n) => recent(`k${n}`));
  storage.setItem(recentSearchesKey('editor-a'), JSON.stringify(long));
  assert.equal(readRecentSearches(storage, 'editor-a').length, MAX_RECENT_SEARCHES);
});

const box = {
  id: 'h1',
  name: 'Cubao Farmers',
  informal: 'Cubao',
  aliases: [],
  kind: 'terminal',
  point: { type: 'Point', coordinates: [121.054, 14.619] },
  area: null,
  note: null,
  createdAt: '2026-01-01T00:00:00Z',
  line: null,
};

test('a picked row is kept with what picking it again does', () => {
  const placeRow = {
    type: 'place',
    match: {
      place: { key: 'cubao', label: 'Cubao', hotspots: [box], terms: ['Cubao'] },
      quality: 'whole',
      matchedTerm: 'Cubao',
      distanceM: null,
    },
    vehicles: [],
    note: null,
  };
  assert.deepEqual(recentSearchOf(placeRow), {
    key: 'place:cubao',
    icon: 'terminal',
    label: 'Cubao',
    detail: 'Terminal',
    line: null,
    point: [121.054, 14.619],
    target: { type: 'hotspot', hotspotId: 'h1' },
  });
  const area = {
    id: 'r1',
    name: 'Marikina',
    kind: 'city',
    bbox: [121, 14.6, 121.1, 14.7],
    label: [121.1, 14.64],
  };
  const areaRow = {
    type: 'area',
    match: { area, label: 'Marikina', parentName: null, quality: 'whole', distanceM: null },
  };
  assert.deepEqual(recentSearchOf(areaRow).target, { type: 'area', area });
  const pasted = {
    type: 'spot',
    match: {
      spot: {
        id: 'pasted-location',
        label: 'Go to this spot',
        detail: '14.60000, 121.00000',
        point: [121, 14.6],
      },
      distanceM: null,
    },
  };
  assert.deepEqual(
    recentSearchOf(pasted),
    {
      key: 'pasted:14.60000, 121.00000',
      icon: 'pin',
      label: '14.60000, 121.00000',
      detail: 'A pasted spot',
      line: null,
      point: [121, 14.6],
      target: { type: 'point' },
    },
    'pasted coordinates are kept by what they are, each spot its own',
  );
});

test('a kept area reads back whole, so picking it outlines it again', () => {
  const storage = memoryStorage();
  const area = {
    id: 'r1',
    name: 'Marikina',
    kind: 'city',
    bbox: [121, 14.6, 121.1, 14.7],
    label: [121.1, 14.64],
  };
  const kept = { ...recent('area:r1', 'Marikina'), icon: 'city', target: { type: 'area', area } };
  writeRecentSearches(storage, 'editor-a', [kept]);
  assert.deepEqual(readRecentSearches(storage, 'editor-a'), [kept]);
});

test('a street picked keeps its box, so picking it again fits the camera to it', () => {
  const spot = {
    id: 'street:w1',
    label: 'Aurora Boulevard',
    detail: 'Cubao, Quezon City',
    point: [121.05, 14.62],
    box: [121.03, 14.61, 121.11, 14.63],
  };
  const recent = recentSearchOf({ type: 'spot', match: { spot, distanceM: null } });
  assert.equal(recent.icon, 'street');
  assert.deepEqual(recent.target, { type: 'point', box: spot.box });
});

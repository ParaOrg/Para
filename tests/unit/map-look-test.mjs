// How the studio's map is drawn (src/features/studio/common/map-look.ts): one store for the map
// tools' card and Settings, over the keys the studio always kept its map style and labels under.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/map-look-test.mjs
import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';

import { STUDIO_BASEMAPS } from '../../src/features/studio/drawing/studio-basemaps.ts';

const STYLE_KEY = 'para.studio.basemap.v1';
const LABELS_KEY = 'para.studio.location-labels.v1';
const items = new Map();
const refuse = () => {
  throw new Error('blocked');
};
const useStorage = (value) =>
  Object.defineProperty(globalThis, 'localStorage', { value, configurable: true });

beforeEach(() => {
  items.clear();
  useStorage({
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => items.set(key, value),
    removeItem: (key) => items.delete(key),
  });
});

let visits = 0;
/** The studio opened afresh: the module read again, as a new page reads it. */
const openStudio = () => {
  visits += 1;
  return import(`../../src/features/studio/common/map-look.ts?visit=${visits}`);
};
const design = (id) => STUDIO_BASEMAPS.find((b) => b.id === id);
/** The map, as far as a switch asks it: which style files it was told to draw. */
const fakeMap = () => {
  const drawn = [];
  const container = { dataset: {} };
  return {
    drawn,
    setStyle: (url) => drawn.push(url),
    getTerrain: () => null,
    setTerrain() {},
    getContainer: () => container,
  };
};
const seen = ({ basemap, areLabelsShown }) => [basemap.id, areLabelsShown];

test('it opens on what the device kept', async () => {
  items.set(STYLE_KEY, 'fiord');
  items.set(LABELS_KEY, 'hidden');
  const { readMapLook } = await openStudio();
  assert.deepEqual(seen(readMapLook()), ['fiord', false]);
});

test('a kept value it cannot read, or none, opens on Warm with its names', async () => {
  assert.deepEqual(seen((await openStudio()).readMapLook()), ['warm', true]);
  items.set(STYLE_KEY, '{"id":"fiord"}');
  items.set(LABELS_KEY, 'false');
  assert.deepEqual(seen((await openStudio()).readMapLook()), ['warm', true]);
});

test('a change is drawn, kept, and seen by both who read it', async () => {
  const { readMapLook, subscribeMapLook, pickBasemap, setLabelsShown } = await openStudio();
  const card = [];
  const settings = [];
  subscribeMapLook(() => card.push(seen(readMapLook())));
  const leave = subscribeMapLook(() => settings.push(seen(readMapLook())));
  const map = fakeMap();

  assert.equal(pickBasemap(map, design('liberty')), true);
  assert.equal(setLabelsShown(map, false), true);
  const changes = [
    ['liberty', true],
    ['liberty', false],
  ];
  assert.deepEqual(card, changes);
  assert.deepEqual(settings, changes);
  assert.deepEqual(map.drawn, [design('liberty').url, design('liberty').url]);
  assert.equal(items.get(STYLE_KEY), 'liberty');
  assert.equal(items.get(LABELS_KEY), 'hidden');

  leave();
  setLabelsShown(map, true);
  assert.equal(settings.length, 2);
  assert.equal(items.has(LABELS_KEY), false);
});

test('the design already drawn is not drawn again', async () => {
  const { pickBasemap, setLabelsShown } = await openStudio();
  const map = fakeMap();
  assert.equal(pickBasemap(map, design('warm')), true);
  assert.equal(setLabelsShown(map, true), true);
  assert.deepEqual(map.drawn, []);
});

test('with storage blocked a change is drawn and says it was not kept', async () => {
  useStorage({ getItem: refuse, setItem: refuse, removeItem: refuse });
  const { readMapLook, pickBasemap } = await openStudio();
  assert.equal(pickBasemap(fakeMap(), design('fiord')), false);
  assert.deepEqual(seen(readMapLook()), ['fiord', true]);
});

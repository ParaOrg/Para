// The design a page opens on (src/features/routes/map/basemap.ts, readBasemap and rememberBasemap):
// one key a device, shared by the public map, the contributor page and the studio, whose defaults
// differ. Each page opens on its own default until a design it offers was picked.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/remembered-basemap-test.mjs
import { afterEach, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';

import { BASEMAPS, readBasemap, rememberBasemap } from '../../src/features/routes/map/basemap.ts';
import { STUDIO_BASEMAPS } from '../../src/features/studio/drawing/studio-basemaps.ts';

const KEY = 'para.basemap.v1';
const items = new Map();
const saved = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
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
afterEach(() => {
  if (saved) Object.defineProperty(globalThis, 'localStorage', saved);
  else delete globalThis.localStorage;
});

const openedOn = (offered) => readBasemap(offered).id;
const pick = (id, offered) =>
  rememberBasemap(
    offered.find((b) => b.id === id),
    offered,
  );

test('with nothing picked the studio opens on Warm, the public map on Monochrome', () => {
  assert.equal(openedOn(STUDIO_BASEMAPS), 'warm');
  assert.equal(openedOn(BASEMAPS), 'positron');
});

test('Monochrome picked in the studio stays picked there, and is the public map’s default still', () => {
  pick('positron', STUDIO_BASEMAPS);
  assert.equal(items.get(KEY), 'positron');
  assert.equal(openedOn(STUDIO_BASEMAPS), 'positron');
  assert.equal(openedOn(BASEMAPS), 'positron');
});

test('every other design picked in the studio stays picked, Warm again after one too', () => {
  for (const { id } of STUDIO_BASEMAPS) {
    pick(id, STUDIO_BASEMAPS);
    assert.equal(openedOn(STUDIO_BASEMAPS), id);
  }
  pick('warm', STUDIO_BASEMAPS);
  assert.equal(openedOn(STUDIO_BASEMAPS), 'warm');
});

test('a studio design kept on the device opens the public map on its own default', () => {
  for (const id of ['warm', 'terrain', 'satellite']) {
    items.set(KEY, id);
    assert.equal(openedOn(BASEMAPS), 'positron', id);
  }
});

test('a pick on the public map is kept as before: its default as nothing', () => {
  pick('fiord', BASEMAPS);
  assert.equal(items.get(KEY), 'fiord');
  assert.equal(openedOn(STUDIO_BASEMAPS), 'fiord');
  pick('positron', BASEMAPS);
  assert.equal(items.has(KEY), false);
});

test('with storage blocked each page opens on its default, and a pick is not an error', () => {
  const refuse = () => {
    throw new Error('blocked');
  };
  useStorage({ getItem: refuse, setItem: refuse, removeItem: refuse });
  assert.equal(openedOn(STUDIO_BASEMAPS), 'warm');
  assert.equal(openedOn(BASEMAPS), 'positron');
  pick('fiord', STUDIO_BASEMAPS);
});

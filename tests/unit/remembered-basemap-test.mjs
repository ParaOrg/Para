// The design a page opens on (src/features/routes/map/basemap.ts, readBasemap and rememberBasemap):
// the public map and the contributor page share one key, the studio has its own, started once from
// the shared one (src/features/studio/drawing/studio-basemap-start.ts).
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/remembered-basemap-test.mjs
import { afterEach, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';

import { BASEMAPS, readBasemap, rememberBasemap } from '../../src/features/routes/map/basemap.ts';
import { startStudioBasemap } from '../../src/features/studio/drawing/studio-basemap-start.ts';
import {
  STUDIO_BASEMAP_KEY,
  STUDIO_BASEMAPS,
} from '../../src/features/studio/drawing/studio-basemaps.ts';

const SHARED_KEY = 'para.basemap.v1';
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

const publicOpensOn = () => readBasemap(BASEMAPS).id;
/** The studio opened: its own key started, then read. */
const studioOpensOn = () => {
  startStudioBasemap();
  return readBasemap(STUDIO_BASEMAPS).id;
};
const pick = (id, offered) =>
  rememberBasemap(
    offered.find((b) => b.id === id),
    offered,
  );

test('with nothing picked the studio opens on Warm, the public pages on Monochrome', () => {
  assert.equal(studioOpensOn(), 'warm');
  assert.equal(publicOpensOn(), 'positron');
  assert.equal(items.has(SHARED_KEY), false);
});

test('a style picked while the pages shared a key is the studio’s first, and stays the public map’s', () => {
  for (const id of ['liberty', 'fiord', 'terrain', 'satellite']) {
    items.clear();
    items.set(SHARED_KEY, id);
    assert.equal(studioOpensOn(), id);
    assert.equal(items.get(SHARED_KEY), id);
  }
});

test('the shared key is read once: a pick on the public map never changes the studio’s', () => {
  assert.equal(studioOpensOn(), 'warm');
  pick('fiord', BASEMAPS);
  assert.equal(items.get(SHARED_KEY), 'fiord');
  assert.equal(studioOpensOn(), 'warm');
  pick('positron', BASEMAPS);
  assert.equal(items.has(SHARED_KEY), false);
  assert.equal(studioOpensOn(), 'warm');
});

test('every style picked in the studio stays picked there, and leaves the public map’s alone', () => {
  items.set(SHARED_KEY, 'fiord');
  assert.equal(studioOpensOn(), 'fiord');
  for (const { id } of [...STUDIO_BASEMAPS, STUDIO_BASEMAPS[0]]) {
    pick(id, STUDIO_BASEMAPS);
    assert.equal(studioOpensOn(), id);
    assert.equal(publicOpensOn(), 'fiord');
  }
});

test('a style no longer offered, or a word that is none, opens each page on its default', () => {
  for (const id of ['gone', 'warm', 'terrain', 'satellite']) {
    items.set(SHARED_KEY, id);
    assert.equal(publicOpensOn(), 'positron', id);
  }
  items.set(STUDIO_BASEMAP_KEY, 'gone');
  assert.equal(studioOpensOn(), 'warm');
});

test('with storage blocked each page opens on its default, and a pick is not an error', () => {
  const refuse = () => {
    throw new Error('blocked');
  };
  useStorage({ getItem: refuse, setItem: refuse, removeItem: refuse });
  assert.equal(studioOpensOn(), 'warm');
  assert.equal(publicOpensOn(), 'positron');
  pick('fiord', STUDIO_BASEMAPS);
});

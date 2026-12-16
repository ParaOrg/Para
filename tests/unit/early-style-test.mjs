// The opening design's style, asked for by index.html's own script as the page
// is read (scripts/node/vite-plugins/basemap-style-early.ts), and taken by
// initialStyle (basemap.ts) in place of its own fetch (early-style.ts). The
// script runs here in a sandbox, with a stand-in fetch and localStorage, so
// what it asks for is checked against what readBasemap picks from the same
// storage: the two cannot drift.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/early-style-test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

import {
  MAP_LABELS_STORAGE_KEY,
  OPENING_FONTS,
  basemapStyleEarlyScript,
} from '../../scripts/node/vite-plugins/basemap-style-early.ts';
import {
  BASEMAPS,
  COLOUR,
  DEFAULT_BASEMAP,
  MONOCHROME,
  initialStyle,
  readBasemap,
  styleToDraw,
} from '../../src/features/routes/map/basemap.ts';
import { rememberLocationLabels } from '../../src/features/routes/map/location-labels.ts';
import { loadDressings } from '../../src/features/routes/map/dressings-loader.ts';
import { OPENING_ZOOM } from '../../src/features/routes/map/opening-view.ts';
import {
  BASEMAP_STORAGE_KEY,
  EARLY_STYLE,
  PUBLIC_BASEMAP_IDS,
  takeEarlyStyle,
} from '../../src/features/routes/map/early-style.ts';
import { OPENFREEMAP_GLYPHS, glyphsAddress } from '../../src/shared/config/basemap-glyphs.ts';

const HOST = DEFAULT_BASEMAP.url.slice(0, DEFAULT_BASEMAP.url.indexOf('/styles/'));
const STYLE = { version: 8, sources: {}, layers: [] };

/** A stand-in localStorage holding `stored` (null: nothing), or throwing as a blocked one does. */
function storage(stored) {
  return {
    getItem: () => {
      if (stored === 'blocked') throw new Error('SecurityError');
      return stored;
    },
    setItem() {},
    removeItem() {},
  };
}

/** A stand-in document with the build's preconnect to `host` (null: none); a link's href is absolute. */
function page(host) {
  return {
    querySelector: (selector) =>
      selector === 'link[rel=preconnect]' && host ? { href: new URL(host).href } : null,
  };
}

/** Runs index.html's script with `stored` remembered and `answer` as the network's; what it asked and left. */
function runEarlyScript(stored, answer = { ok: true, json: async () => STYLE }) {
  const asked = [];
  const window = {
    fetch: (url, init) => {
      asked.push({ url, init });
      return Promise.resolve(answer);
    },
  };
  window.window = window;
  window.localStorage = storage(stored);
  window.document = page(HOST);
  vm.runInNewContext(basemapStyleEarlyScript(), window);
  return { asked, early: window[EARLY_STYLE] };
}

/** readBasemap's pick with `stored` remembered. */
function picked(stored) {
  const saved = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { value: storage(stored), configurable: true });
  try {
    return readBasemap(BASEMAPS);
  } finally {
    if (saved) Object.defineProperty(globalThis, 'localStorage', saved);
    else delete globalThis.localStorage;
  }
}

test("the early script knows the public map's designs, the default first", () => {
  assert.deepEqual(
    PUBLIC_BASEMAP_IDS,
    BASEMAPS.map((b) => b.id),
  );
  assert.equal(PUBLIC_BASEMAP_IDS[0], DEFAULT_BASEMAP.id);
});

test('the early script asks for the design readBasemap picks, once, as initialStyle asks', () => {
  for (const stored of [null, 'positron', 'liberty', 'fiord', 'satellite', 'nonsense', 'blocked']) {
    const { asked, early } = runEarlyScript(stored);
    assert.equal(asked.length, 1, String(stored));
    assert.equal(asked[0].url, picked(stored).url, String(stored));
    // No options: the same request initialStyle's own fetch(b.url) makes.
    assert.equal(asked[0].init, undefined, String(stored));
    assert.equal(early.url, asked[0].url);
  }
});

test('the early script asks nothing in a browser without fetch, or on a page with no preconnect', () => {
  const fetch = () => assert.fail('asked');
  for (const window of [
    { localStorage: storage(null), document: page(HOST) },
    { localStorage: storage(null), document: page(null), fetch },
  ]) {
    window.window = window;
    vm.runInNewContext(basemapStyleEarlyScript(), window);
    assert.equal(window[EARLY_STYLE], undefined);
  }
});

test('the script is the same text whatever the host, so its hash in the content policy holds', () => {
  // OpenFreeMap's glyph address is the one it names: the same in every build, whatever the host.
  const script = basemapStyleEarlyScript().replaceAll(OPENFREEMAP_GLYPHS, '');
  assert.doesNotMatch(script, /https?:/);
});

test('the early answer is taken once, and only for the design it asked for', async () => {
  const { early } = runEarlyScript(null);
  globalThis[EARLY_STYLE] = early;
  assert.equal(takeEarlyStyle(COLOUR.url), null, 'another design: not this answer');
  assert.equal(globalThis[EARLY_STYLE], undefined, 'taken all the same');
  globalThis[EARLY_STYLE] = early;
  assert.deepEqual(await takeEarlyStyle(MONOCHROME.url), STYLE);
  assert.equal(takeEarlyStyle(MONOCHROME.url), null, 'taken once');
  globalThis[EARLY_STYLE] = { url: MONOCHROME.url, style: 'not a promise' };
  assert.equal(takeEarlyStyle(MONOCHROME.url), null);
});

/** initialStyle with `early` left by index.html and the page's own fetch counted. */
async function initialWith(early, b) {
  const own = [];
  const saved = globalThis.fetch;
  globalThis.fetch = async (url) => {
    own.push(url);
    return { ok: true, json: async () => STYLE };
  };
  try {
    if (early) globalThis[EARLY_STYLE] = early;
    return { style: await initialStyle(b, true), own };
  } finally {
    globalThis.fetch = saved;
    delete globalThis[EARLY_STYLE];
  }
}

test("initialStyle draws index.html's answer and asks for nothing itself", async () => {
  const { style, own } = await initialWith(runEarlyScript(null).early, MONOCHROME);
  assert.equal(typeof style, 'object');
  assert.deepEqual(own, []);
});

test('initialStyle asks for its own when index.html asked for another design, or nothing', async () => {
  for (const early of [runEarlyScript('liberty').early, null]) {
    const { style, own } = await initialWith(early, MONOCHROME);
    assert.equal(typeof style, 'object');
    assert.deepEqual(own, [MONOCHROME.url]);
  }
});

test('an early answer that is not a style, or failed, hands MapLibre the URL, as its own would', async () => {
  const notOk = runEarlyScript(null, { ok: false, json: async () => STYLE }).early;
  assert.equal((await initialWith(notOk, MONOCHROME)).style, MONOCHROME.url);
  const failed = { url: MONOCHROME.url, style: Promise.reject(new TypeError('offline')) };
  failed.style.catch(() => {});
  assert.equal((await initialWith(failed, MONOCHROME)).style, MONOCHROME.url);
});

// The opening view's letters, asked for with the style, beside the tiles (MapLibre asks only
// once a tile is unpacked).

const GLYPHS = 'https://tiles.example/assets/fonts/{fontstack}/{range}.pbf';
const settle = () => new Promise((resolve) => setImmediate(resolve));

/**
 * The early script on a page `readyState` far, with `style` as the network's answer for the
 * style, and `remembered` in storage (key → value); `failing` makes every letter's fetch fail.
 */
function runWithLetters(style, readyState, { remembered = {}, failing = false } = {}) {
  const asked = [];
  const loads = [];
  const window = {
    fetch: (url) => {
      asked.push(url);
      if (failing && asked.length > 1) return Promise.reject(new TypeError('offline'));
      return Promise.resolve({ ok: true, json: async () => style, arrayBuffer: async () => null });
    },
    addEventListener: (type, listener) => type === 'load' && loads.push(listener),
    localStorage: { ...storage(null), getItem: (key) => remembered[key] ?? null },
    document: { ...page(HOST), readyState },
  };
  window.window = window;
  vm.runInNewContext(basemapStyleEarlyScript(), window);
  return { asked, load: () => loads.forEach((listener) => listener()) };
}

const letters = (fonts) =>
  fonts.map((f) => GLYPHS.replace('{fontstack}', f).replace('{range}', '0-255'));
const WITH_GLYPHS = { ...STYLE, glyphs: GLYPHS };

test("with the style in and the page loaded, the first range of each opening face is asked, as MapLibre's glyph manager names it", async () => {
  const { asked } = runWithLetters(WITH_GLYPHS, 'complete');
  await settle();
  assert.deepEqual(asked.slice(1), letters(OPENING_FONTS[DEFAULT_BASEMAP.id]));
  assert.match(asked[1], / /, 'the face name as MapLibre puts it in, its spaces left to fetch');
});

test("each design's own faces, for the design the device remembers", async () => {
  for (const id of PUBLIC_BASEMAP_IDS) {
    const { asked } = runWithLetters(WITH_GLYPHS, 'complete', {
      remembered: { [BASEMAP_STORAGE_KEY]: id },
    });
    await settle();
    assert.deepEqual(asked.slice(1), letters(OPENING_FONTS[id]), id);
  }
});

test("from OpenFreeMap, which answers no stack, each stack's last font alone, once, as the map asks there", async () => {
  const glyphs = `${OPENFREEMAP_GLYPHS}{fontstack}/{range}.pbf`;
  const { asked } = runWithLetters({ ...STYLE, glyphs }, 'complete');
  await settle();
  const asMapAsks = OPENING_FONTS[DEFAULT_BASEMAP.id].map((f) =>
    glyphsAddress(glyphs.replace('{fontstack}', f).replace('{range}', '0-255')),
  );
  assert.deepEqual(asked.slice(1), [...new Set(asMapAsks)]);
  assert.ok(
    OPENING_FONTS[DEFAULT_BASEMAP.id].some((f) => f.includes(',')),
    'the default has a pair',
  );
  assert.ok(
    asked.slice(1).every((url) => !url.includes(',')),
    asked.join(' '),
  );
});

test("the letters wait for the page's load: the app's code keeps the link until then", async () => {
  const { asked, load } = runWithLetters(WITH_GLYPHS, 'interactive');
  await settle();
  assert.equal(asked.length, 1, 'the style alone');
  load();
  await settle();
  assert.deepEqual(asked.slice(1), letters(OPENING_FONTS[DEFAULT_BASEMAP.id]));
});

test('no letters are asked for a style with no glyphs, or no style', async () => {
  for (const style of [STYLE, undefined, { ...STYLE, glyphs: 42 }]) {
    const { asked, load } = runWithLetters(style, 'complete');
    load();
    await settle();
    assert.equal(asked.length, 1, JSON.stringify(style));
  }
});

test('no letters are asked once the commuter hid the labels, as location-labels.ts remembers it', async () => {
  const remembered = {};
  const saved = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    value: { setItem: (key, value) => (remembered[key] = value), removeItem() {} },
    configurable: true,
  });
  try {
    rememberLocationLabels('map', false);
  } finally {
    if (saved) Object.defineProperty(globalThis, 'localStorage', saved);
    else delete globalThis.localStorage;
  }
  assert.deepEqual(Object.keys(remembered), [MAP_LABELS_STORAGE_KEY]);
  const { asked } = runWithLetters(WITH_GLYPHS, 'complete', { remembered });
  await settle();
  assert.equal(asked.length, 1, 'the style alone');
});

test('a letter that fails to come leaves no unhandled rejection', async () => {
  const unhandled = [];
  const note = (e) => unhandled.push(e);
  process.on('unhandledRejection', note);
  try {
    const { asked } = runWithLetters(WITH_GLYPHS, 'complete', { failing: true });
    await settle();
    await settle();
    assert.equal(asked.length, 1 + OPENING_FONTS[DEFAULT_BASEMAP.id].length);
    assert.deepEqual(unhandled, []);
  } finally {
    process.off('unhandledRejection', note);
  }
});

/** The faces of `b`'s labels shown at the opening zoom, as the map draws `b` (dressed, labels shown). */
function openingFaces(b) {
  const raw = JSON.parse(
    readFileSync(new URL(`../e2e/fixtures/basemap/${b.id}.json`, import.meta.url), 'utf8'),
  );
  const faces = new Set();
  for (const layer of styleToDraw(b, raw, true).layers) {
    if (layer.type !== 'symbol' || !layer.layout?.['text-field']) continue;
    if (layer.layout.visibility === 'none') continue;
    // The public map's opening zoom (opening-view.ts), where the first letters are asked for.
    if ((layer.minzoom ?? 0) > OPENING_ZOOM || (layer.maxzoom ?? 24) <= OPENING_ZOOM) continue;
    // One stack, as MapLibre names it: a pair is one file to ask for, not two.
    if (layer.layout['text-font']) faces.add(layer.layout['text-font'].join(','));
  }
  return [...faces].sort();
}

test("each design's opening faces are the ones its labels are drawn in at the opening zoom", async () => {
  // Monochrome's names in their tiers, fetched beside the opening style (initialStyle).
  await loadDressings();
  for (const b of BASEMAPS) {
    assert.deepEqual([...OPENING_FONTS[b.id]].sort(), openingFaces(b), b.id);
  }
});

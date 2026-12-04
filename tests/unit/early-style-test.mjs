// The opening design's style, asked for by index.html's own script as the page
// is read (scripts/node/vite-plugins/basemap-style-early.ts), and taken by
// initialStyle (basemap.ts) in place of its own fetch (early-style.ts). The
// script runs here in a sandbox, with a stand-in fetch and localStorage, so
// what it asks for is checked against what readBasemap picks from the same
// storage: the two cannot drift.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/early-style-test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';

import { basemapStyleEarlyScript } from '../../scripts/node/vite-plugins/basemap-style-early.ts';
import {
  BASEMAPS,
  COLOUR,
  DEFAULT_BASEMAP,
  MONOCHROME,
  initialStyle,
  readBasemap,
} from '../../src/features/routes/map/basemap.ts';
import {
  EARLY_STYLE,
  PUBLIC_BASEMAP_IDS,
  takeEarlyStyle,
} from '../../src/features/routes/map/early-style.ts';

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
  assert.doesNotMatch(basemapStyleEarlyScript(), /https?:/);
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

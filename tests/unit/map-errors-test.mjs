// What an error on the map means (src/features/routes/map/map-errors.ts): before the first style
// is in, the style's own, which the opening may fall back from and which otherwise fails the map
// at once; after it, a basemap tile, glyph or sprite that did not come, which only the console
// hears, the load's time deciding a map that never draws (map-load-state.ts). And who is shown
// the failure box's diagnostics: the studio alone.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/map-errors-test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { watchMapErrors } from '../../src/features/routes/map/map-errors.ts';

/** A stand-in for the map, its 'error' and its first 'style.load' fired by hand, and what was done with each. */
const watched = (t, over = {}) => {
  const warn = t.mock.method(console, 'warn', () => {});
  const error = t.mock.method(console, 'error', () => {});
  const failures = [];
  const askedToFallBack = [];
  let fire = () => {};
  let styleLoads = () => {};
  watchMapErrors(
    {
      on(type, listener) {
        assert.equal(type, 'error');
        fire = listener;
      },
      once(type, listener) {
        // 'remove' is the refused tiles' (refused-read-test.mjs).
        if (type === 'style.load') styleLoads = listener;
      },
    },
    {
      fallBack: (message) => {
        askedToFallBack.push(message);
        return false;
      },
      onFailure: (message) => failures.push(message),
      ...over,
    },
  );
  return { fire, styleLoads: () => styleLoads(), failures, askedToFallBack, warn, error };
};
const tile = { error: new Error('Failed to fetch (0): https://tiles.example/14/13712/7566.pbf') };
const glyphs = {
  error: new Error('Failed to fetch (0): https://tiles.example/fonts/Noto/0-255.pbf'),
};
const sprite = { error: new Error('Failed to fetch (0): https://tiles.example/sprites/ofm.json') };

test('once the style is in, a passing tile, glyph or sprite error raises nothing: the console hears it', (t) => {
  const map = watched(t);
  map.styleLoads();
  for (const passing of [glyphs, sprite, tile]) map.fire(passing);
  assert.deepEqual(map.failures, [], 'nothing drawn yet, and still no failure: the time decides');
  assert.deepEqual(map.askedToFallBack, [], 'a style has come: nothing to fall back from');
  assert.equal(map.warn.mock.callCount(), 3);
  assert.equal(map.error.mock.callCount(), 0);
});

test('before the style is in, the opening may take its error on and fall back', (t) => {
  const map = watched(t, { fallBack: () => true });
  map.fire({ error: new Error('Failed to fetch') });
  assert.deepEqual(map.failures, []);
  assert.equal(map.error.mock.callCount(), 0);
});

test('before the style is in and with nowhere to fall back, the map failed, and says what', (t) => {
  const map = watched(t);
  map.fire({ error: new Error('Failed to fetch') });
  assert.deepEqual(map.askedToFallBack, ['Failed to fetch']);
  assert.deepEqual(map.failures, ['Failed to fetch']);
  assert.equal(map.error.mock.callCount(), 1);

  map.fire({});
  assert.deepEqual(map.failures, ['Failed to fetch', 'unknown map error']);
});

// ------------------------------------------------------------- who sees the diagnostics
// Read as text: these are components Node cannot load, and no browser suite looks at a failed map's words.
const source = (path) => readFileSync(new URL(`../../src/${path}`, import.meta.url), 'utf8');
/** The props a file hands its one <MapView> (the studio's, memoized: app/studio/memoized-parts.ts). */
const mapViewProps = (path) => {
  const text = source(path);
  const tags = [...text.matchAll(/<(?:Memoized)?MapView\b[\s\S]*?\n\s*\/?>/g)];
  assert.equal(tags.length, 1, `${path} draws one MapView`);
  return tags[0][0];
};

test("the studio's map shows the loader's failure with every diagnostic; the public map's and the contributor page's do not", () => {
  // The studio hands its MapView a loader of its own and the diagnostics (studio-map-marks.ts).
  assert.match(mapViewProps('app/studio/workshop.tsx'), /\{\.\.\.STUDIO_MAP_VIEW\}/);
  const marks = source('app/studio/studio-map-marks.ts');
  assert.match(marks, /loader: makeStudioMapLoader,/);
  assert.match(marks, /diagnostics: mapDiagnostics,/, 'a factory: each map made gets its own');
  for (const path of [
    'app/public-map/public-map-app.tsx',
    'features/contribute/map/contribute-map.tsx',
  ]) {
    assert.doesNotMatch(mapViewProps(path), /diagnostics|STUDIO_MAP_VIEW/, path);
  }
  // None unless a page asks; MapView says a failure to the loader, which shows them under it.
  const mapView = source('features/routes/map/map-view.tsx');
  assert.match(mapView, /watchMapErrors\(map, \{ fallBack, onFailure: fail \}\)/);
  assert.match(mapView, /const watcher = diagnostics\?\.\(\);/);
  assert.match(mapView, /watcher\.explain\(failure, basemap\.url\)\.then\(setDetails\)/);
  assert.match(mapView, /<MapFailureActions details=\{details\} \/>/);
});

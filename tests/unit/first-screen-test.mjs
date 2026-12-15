// What a first visit leaves until the map's opening is drawn (.scratch/commuter-load/report.md,
// fix 3): the offline worker's registration waits for the map's first screen drawn
// (src/features/published-map/after-first-screen.ts; when, tests/unit/opening-drawn-test.mjs),
// the establishments' chunk for a zoom near the lowest its layers show at, and on the public map
// for its first `idle` (src/features/routes/map/establishment-loader.ts), and the terminals' file
// for the zoom their markers show from (terminal-markers.ts).
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/first-screen-test.mjs
import { mock, test } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

import {
  FIRST_SCREEN_WAIT_MS,
  afterFirstScreen,
  firstScreenSignal,
} from '../../src/features/published-map/after-first-screen.ts';
import {
  ESTABLISHMENT_ANCHOR,
  ESTABLISHMENTS_NEAR_ZOOM,
  drawEstablishments,
} from '../../src/features/routes/map/establishment-loader.ts';

// The markers' glyphs are imported as `.svg?raw`, which only Vite reads: here each is an empty
// module (as establishments-test does), so the chunk's layers can be read for their zooms.
registerHooks({
  resolve: (specifier, context, next) =>
    specifier.endsWith('.svg?raw')
      ? { url: 'data:text/javascript,export default "";', shortCircuit: true }
      : next(specifier, context),
});
const { establishmentLayer } = await import('../../src/features/routes/map/establishments.ts');
const { EXTRA_LAYER } = await import('../../src/features/routes/map/establishment-extra.ts');
const { OVERTURE_LAYER } = await import('../../src/features/routes/map/establishment-overture.ts');
const { LANDMARK_LAYER, LANDMARK_MIN_ZOOM } =
  await import('../../src/features/routes/map/landmark-markers.ts');
const { NAMES_FROM } = await import('../../src/features/routes/map/saved-hotspots-labels.ts');
const { TERMINAL_SOURCE } = await import('../../src/features/routes/map/terminal-points.ts');
const { TERMINAL_LAYER, drawTerminals } =
  await import('../../src/features/routes/map/terminal-markers.ts');

test('the first screen drawn runs what waits for it once, and what comes later at once', () => {
  const signal = firstScreenSignal();
  const ran = [];
  signal.after(() => ran.push('a'));
  signal.after(() => ran.push('b'));
  assert.deepEqual(ran, []);
  signal.mark();
  signal.mark();
  assert.deepEqual(ran, ['a', 'b']);
  signal.after(() => ran.push('c'));
  assert.deepEqual(ran, ['a', 'b', 'c']);
});

test("a return visit's worker starts at once; a first visit's once the first screen is drawn", () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  try {
    let returns = 0;
    afterFirstScreen(
      false,
      () => returns++,
      () => assert.fail('a return visit waits for nothing'),
    );
    assert.equal(returns, 1);

    const signal = firstScreenSignal();
    let firsts = 0;
    afterFirstScreen(true, () => firsts++, signal.after);
    assert.equal(firsts, 0);
    signal.mark();
    assert.equal(firsts, 1);
    mock.timers.tick(FIRST_SCREEN_WAIT_MS);
    assert.equal(firsts, 1, 'not again at the cap');
  } finally {
    mock.timers.reset();
  }
});

test('a first visit whose map is never drawn starts the worker at the cap, once', () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  try {
    const signal = firstScreenSignal();
    let firsts = 0;
    afterFirstScreen(true, () => firsts++, signal.after);
    mock.timers.tick(FIRST_SCREEN_WAIT_MS - 1);
    assert.equal(firsts, 0);
    mock.timers.tick(1);
    assert.equal(firsts, 1);
    signal.mark();
    assert.equal(firsts, 1, 'not again at a late drawing');
  } finally {
    mock.timers.reset();
  }
});

test("the establishments' chunk is asked for under the lowest zoom any of its layers shows at", () => {
  const layers = [
    LANDMARK_LAYER,
    TERMINAL_LAYER,
    EXTRA_LAYER,
    OVERTURE_LAYER,
    ...[0, 1, 2, 3].map((tier) => establishmentLayer(tier)),
  ];
  for (const layer of layers)
    assert.ok(
      typeof layer.minzoom === 'number' && ESTABLISHMENTS_NEAR_ZOOM < layer.minzoom,
      `${layer.id} from ${layer.minzoom}`,
    );
});

/**
 * A map as drawEstablishments meets it, at `zoom`, with no anchor: it counts the times it is asked
 * for the anchor, which it is only when the layers would be added (and the chunk fetched).
 */
const fakeMap = (zoom) => {
  const handlers = new Map();
  const map = {
    zoom,
    anchorAsks: 0,
    getZoom: () => map.zoom,
    getLayer: (id) => {
      if (id === ESTABLISHMENT_ANCHOR.id) map.anchorAsks++;
      return undefined;
    },
    on: (type, f) => handlers.set(type, [...(handlers.get(type) ?? []), f]),
    off: (type, f) =>
      handlers.set(
        type,
        (handlers.get(type) ?? []).filter((g) => g !== f),
      ),
    once: (type, f) => {
      const g = (event) => {
        map.off(type, g);
        f(event);
      };
      map.on(type, g);
    },
    fire: (type) => [...(handlers.get(type) ?? [])].forEach((f) => f({ id: '' })),
  };
  return map;
};

test('a map with no zoom of its own, further out, asks for none of the chunk until zoomed near', () => {
  const map = fakeMap(9.2);
  drawEstablishments(map, { hasTerminalMarkers: true });
  map.fire('styledata');
  map.fire('styledata');
  assert.equal(map.anchorAsks, 0, 'at the opening');
  map.zoom = 9.9;
  map.fire('zoom');
  assert.equal(map.anchorAsks, 0, 'still further out');
  map.zoom = ESTABLISHMENTS_NEAR_ZOOM;
  map.fire('zoom');
  assert.equal(map.anchorAsks, 1, 'near');
  map.zoom = 12;
  map.fire('zoom');
  assert.equal(map.anchorAsks, 1, 'the zoom no longer followed');
  map.zoom = 8;
  map.fire('styledata');
  assert.equal(map.anchorAsks, 2, 'a later style, zoomed out again, drawn at once');
});

test('a map that opens near (the studio, at 11) draws them as its style arrives', () => {
  const map = fakeMap(11);
  drawEstablishments(map, { hasTerminalMarkers: false });
  map.fire('styledata');
  assert.equal(map.anchorAsks, 1);
});

test('the public map asks for none of the chunk before its first idle, then at once', () => {
  const map = fakeMap(12.89);
  drawEstablishments(map, { hasTerminalMarkers: true, shouldWaitForIdle: true });
  map.fire('styledata');
  map.fire('zoom');
  map.fire('styledata');
  assert.equal(map.anchorAsks, 0, 'its opening');
  map.fire('idle');
  assert.equal(map.anchorAsks, 1, 'its first idle, for the landmarks it names from city zoom');
  map.fire('idle');
  assert.equal(map.anchorAsks, 1, 'not again at the next idle');
  map.fire('styledata');
  assert.equal(map.anchorAsks, 2, 'a later style');
});

test("the terminals' file is read only from the zoom their markers show at", async () => {
  const reads = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = (url) => {
    reads.push(url);
    return Promise.reject(new Error('not served here'));
  };
  const warn = mock.method(console, 'warn', () => {});
  try {
    // The public map at its opening, with its Location Labels: the anchor, and the markers' images in.
    const sources = new Set();
    const map = Object.assign(fakeMap(12.89), {
      getLayer: (id) => (id === ESTABLISHMENT_ANCHOR.id ? ESTABLISHMENT_ANCHOR : undefined),
      getSource: (id) => (sources.has(id) ? {} : undefined),
      addSource: (id) => sources.add(id),
      addLayer: () => {},
      hasImage: () => true,
    });
    drawTerminals(map);
    assert.ok(sources.has(TERMINAL_SOURCE), 'the layer added at once');
    assert.deepEqual(reads, [], 'no file at the opening');
    map.zoom = NAMES_FROM;
    map.fire('zoom');
    map.fire('zoom');
    assert.equal(reads.length, 1, "read once, at the markers' zoom");
    await new Promise((resolve) => setTimeout(resolve, 0));
  } finally {
    globalThis.fetch = realFetch;
    warn.mock.restore();
  }
});

test("the landmarks alone show farther out than the hintuans' names, from city zoom on both maps", () => {
  for (const layer of [
    TERMINAL_LAYER,
    EXTRA_LAYER,
    OVERTURE_LAYER,
    ...[0, 1, 2, 3].map((tier) => establishmentLayer(tier)),
  ])
    assert.ok(NAMES_FROM <= layer.minzoom, `${layer.id} from ${layer.minzoom}`);
  assert.equal(LANDMARK_LAYER.minzoom, LANDMARK_MIN_ZOOM);
  assert.ok(LANDMARK_MIN_ZOOM < NAMES_FROM, 'the landmarks from their city zoom');
});

// The map's framing (src/features/routes/map/framing.ts): the studio's map is
// framed on the routes as they come; the public map opens on a view of its own
// (opening-view.ts) and is never framed on the routes. The map's 12 s to load,
// which on the public map counts again from its style, when its routes go on.
// And the loader, which on the public map goes with the first frame that draws
// its routes, or at its 'load' if that comes first; on the others at 'load'.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/framing-test.mjs
import { mock, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  OPENING_WAIT_MS,
  ROUTES_FRAMING,
  framesRoutes,
  loadClock,
  loadingLifts,
  openedOn,
  routesBounds,
  within,
} from '../../src/features/routes/map/framing.ts';
import { ROUTES_LINE } from '../../src/features/routes/map/rail-rest-layers.ts';
import { routesDrawn } from '../../src/features/routes/map/saved-routes-layers.ts';
import { routesOnMap } from '../../scripts/research/phone-speed-parts.mjs';

const source = (name) =>
  readFileSync(new URL(`../../src/features/routes/map/${name}`, import.meta.url), 'utf8');

const line = (...coordinates) => ({ type: 'LineString', coordinates });
const direction = (id, shape) => ({ id, routeId: id, shape });

test('routesBounds is the box round every line', () => {
  const two = [
    direction('a', line([121, 14.6], [121.1, 14.7])),
    direction('b', line([120.9, 14.65], [121.05, 14.8])),
  ];
  assert.deepEqual(routesBounds(two), [
    [120.9, 14.6],
    [121.1, 14.8],
  ]);
  // A slot (a return not drawn yet) carries no line and adds nothing.
  assert.deepEqual(routesBounds([...two, direction('c', null)]), [
    [120.9, 14.6],
    [121.1, 14.8],
  ]);
});

test('fewer than two points frame nothing', () => {
  assert.equal(routesBounds([]), null);
  assert.equal(routesBounds([direction('a', null)]), null);
  assert.equal(routesBounds([direction('a', line([121, 14.6]))]), null);
});

test("the studio's framing is the fit's: 100 px clear of the edges, zoom 13 at most", () => {
  assert.deepEqual({ ...ROUTES_FRAMING }, { padding: 100, maxZoom: 13 });
  // Read as text: the hook needs React and a map, and no browser suite looks at the studio's opening view.
  assert.match(
    source('use-saved-routes.ts'),
    /map\.fitBounds\(bounds, \{ \.\.\.ROUTES_FRAMING, duration: 0 \}\)/,
  );
});

/** As much of a MapLibre map as the clocks use, firing events by hand. */
function eventedMap() {
  const listeners = new Map();
  return {
    on(type, f) {
      listeners.set(type, [...(listeners.get(type) ?? []), f]);
    },
    off(type, f) {
      listeners.set(
        type,
        (listeners.get(type) ?? []).filter((g) => g !== f),
      );
    },
    fire(type, e = {}) {
      for (const f of [...(listeners.get(type) ?? [])]) f(e);
    },
    count: () => [...listeners.values()].reduce((n, fs) => n + fs.length, 0),
  };
}

test("the studio's map, never opened through openedOn, is framed as it always was", () => {
  assert.equal(framesRoutes({}), true);
});

test('the public map, opened on its own view, is never framed on the routes', () => {
  const map = {};
  openedOn(map);
  assert.equal(framesRoutes(map), false);
  assert.equal(framesRoutes({}), true, 'another map is not');
});

test('within: the value that comes in time; none for one that fails or comes late', async () => {
  assert.equal(OPENING_WAIT_MS, 1000);
  assert.equal(await within(Promise.resolve('framing'), 50, null), 'framing');
  assert.equal(await within(Promise.reject(new Error('no store')), 50, null), null);
  let late;
  const slow = new Promise((done) => {
    late = done;
  });
  const t0 = Date.now();
  assert.equal(await within(slow, 30, null), null);
  assert.ok(Date.now() - t0 >= 25, 'waited for the time given');
  late('too late');
  assert.equal(
    await within(new Promise(() => {}), 10, 'none'),
    'none',
    'a store that never answers',
  );
});

// MapView's "did not finish loading" clock. The public map's routes go on at
// its style's load, so its 'load' waits for them too: its clock starts again
// from the style, the others' do not.
/** A map whose events are fired by hand: `once` as MapLibre's, one call each. */
function styledMap() {
  const once = new Map();
  return {
    once(type, f) {
      once.set(type, [...(once.get(type) ?? []), f]);
    },
    fire(type) {
      const fs = once.get(type) ?? [];
      once.delete(type);
      for (const f of fs) f();
    },
  };
}

test("the map's load clock: 12 s from its making, and the public map's 12 s again from its style", (t) => {
  t.after(() => mock.timers.reset());
  mock.timers.enable({ apis: ['setTimeout'] });
  /**
   * When the clock ran, in ms from the map's making, over 30 s by whole
   * seconds: its style in at each of `styles` (a basemap switch's after the
   * first), and stopped at `stopAt`.
   */
  const run = (fromStyle, styles, stopAt = null) => {
    const map = styledMap();
    let now = 0;
    const ran = [];
    const stop = loadClock(map, fromStyle, 12_000, () => ran.push(now));
    for (let ms = 1000; ms <= 30_000; ms += 1000) {
      now = ms;
      mock.timers.tick(1000);
      if (styles.includes(ms)) map.fire('style.load');
      if (ms === stopAt) stop();
    }
    return ran;
  };
  // The studio's: from the making, whenever its style comes.
  assert.deepEqual(run(false, [3000]), [12_000]);
  assert.deepEqual(run(false, []), [12_000]);
  // The public map's: a style that never comes is said so at 12 s, as before.
  assert.deepEqual(run(true, []), [12_000]);
  // Its style in at 3 s: 12 s from then, for its tiles and its routes.
  assert.deepEqual(run(true, [3000]), [15_000]);
  // A style later than the 12 s has been said already, and is not said again.
  assert.deepEqual(run(true, [13_000]), [12_000]);
  // Stopped (the map gone): never.
  assert.deepEqual(run(true, [3000], 10_000), []);
  assert.deepEqual(run(false, [], 11_000), []);
  // Only the first style starts it again: a basemap switch's is not the map's opening.
  assert.deepEqual(run(true, [2000, 9000]), [14_000]);
});

// The loader: on the public map it goes at the first frame that draws the
// routes, or at the map's 'load' if that comes first; on the others at 'load'.

/**
 * A map whose events are fired by hand (eventedMap), with the routes'
 * source and layer as `state` has them, saying what it was asked. Like
 * MapLibre's, its isSourceLoaded fires an 'error' for a source it lacks.
 */
function renderedMap(state = {}) {
  const map = eventedMap();
  map.state = { source: false, layer: false, loaded: false, features: 0, ...state };
  map.asked = [];
  map.errors = 0;
  map.getSource = (id) => (map.asked.push(['getSource', id]), map.state.source ? {} : undefined);
  map.getLayer = (id) => (map.asked.push(['getLayer', id]), map.state.layer ? {} : undefined);
  map.isSourceLoaded = (id) => {
    map.asked.push(['isSourceLoaded', id]);
    if (!map.state.source) return void map.errors++;
    return map.state.loaded;
  };
  map.querySourceFeatures = (id) => (
    map.asked.push(['querySourceFeatures', id]),
    Array.from({ length: map.state.features }, () => ({}))
  );
  return map;
}
/** The routes on the map, in the source the map file filled, laid out and drawn. */
const ROUTES_IN = { source: true, layer: true, loaded: true, features: 80 };

test("routesDrawn: the routes' line layer, their loaded source and a route in its tiles, the cheap-phone timer's own test", () => {
  for (const source of [false, true])
    for (const layer of [false, true])
      for (const loaded of [false, true])
        for (const features of [0, 80]) {
          const state = { source, layer, loaded, features };
          const map = renderedMap(state);
          const yes = routesDrawn(map);
          assert.equal(yes, source && layer && loaded && features > 0, JSON.stringify(state));
          assert.equal(
            routesOnMap(renderedMap(state)),
            yes,
            `the timer's routesOnMap says the same: ${JSON.stringify(state)}`,
          );
          // Never a source the map lacks: MapLibre's isSourceLoaded fires
          // an 'error' for it, which MapView takes for "The map failed to load".
          assert.equal(map.errors, 0, JSON.stringify(state));
          // The tiles read only once they are all in.
          if (!(source && layer && loaded))
            assert.ok(!map.asked.some(([k]) => k === 'querySourceFeatures'), JSON.stringify(state));
        }
  const map = renderedMap(ROUTES_IN);
  routesDrawn(map);
  assert.deepEqual(map.asked, [
    ['getSource', 'saved-routes'],
    ['getLayer', ROUTES_LINE],
    ['isSourceLoaded', 'saved-routes'],
    ['querySourceFeatures', 'saved-routes'],
  ]);
});

test('the public map: "Loading map…" goes at the first frame with the routes drawn, before its \'load\'', () => {
  const map = renderedMap();
  const lifts = [];
  let frame = 0;
  loadingLifts(map, routesDrawn, () => lifts.push(frame));
  const render = (state) => {
    Object.assign(map.state, state);
    frame++;
    map.fire('render');
  };
  // The style in, the routes' source not added yet.
  render({});
  // Added empty, the map file still on its way: loaded, and nothing in it.
  render({ source: true, layer: true, loaded: true });
  render({});
  // The map file's routes with MapLibre's worker.
  render({ loaded: false, features: 80 });
  assert.deepEqual(lifts, []);
  // Laid out: the frame that draws them.
  render({ loaded: true });
  assert.deepEqual(lifts, [5]);
  // And once: not again at a later frame, nor at the map's 'load'.
  const asked = map.asked.length;
  render({});
  map.fire('load');
  assert.deepEqual(lifts, [5]);
  assert.equal(map.asked.length, asked, 'nothing asked of the map once it has gone');
  assert.equal(map.count(), 0, 'every listener gone with it');
});

test("the public map: its 'load' first, \"Loading map…\" goes at the 'load', and the routes drawn later lift nothing", () => {
  const map = renderedMap({ source: true, layer: true, loaded: true });
  const lifts = [];
  loadingLifts(map, routesDrawn, () => lifts.push('lift'));
  map.fire('render');
  map.fire('load');
  assert.deepEqual(lifts, ['lift']);
  Object.assign(map.state, ROUTES_IN);
  const asked = map.asked.length;
  map.fire('render');
  assert.deepEqual(lifts, ['lift']);
  assert.equal(map.asked.length, asked);
  assert.equal(map.count(), 0);
});

test("the public map with no routes to draw (a map file empty, failed or held up): at its 'load', as before", () => {
  const map = renderedMap({ source: true, layer: true, loaded: true, features: 0 });
  const lifts = [];
  loadingLifts(map, routesDrawn, () => lifts.push('lift'));
  for (let i = 0; i < 20; i++) map.fire('render');
  assert.deepEqual(lifts, []);
  map.fire('load');
  assert.deepEqual(lifts, ['lift']);
  // A test of the routes that throws inside MapLibre's frame counts as a
  // frame without them, and does not throw into it: 'load' still lifts it.
  const odd = renderedMap(ROUTES_IN);
  const oddLifts = [];
  loadingLifts(
    odd,
    () => {
      throw new Error('no tiles to read');
    },
    () => oddLifts.push('lift'),
  );
  assert.doesNotThrow(() => odd.fire('render'));
  assert.deepEqual(oddLifts, []);
  odd.fire('load');
  assert.deepEqual(oddLifts, ['lift']);
});

test("the studio's map: \"Loading map…\" goes at its 'load', routes drawn or not", () => {
  const map = renderedMap(ROUTES_IN);
  const lifts = [];
  loadingLifts(map, null, () => lifts.push('lift'));
  for (let i = 0; i < 5; i++) map.fire('render');
  assert.deepEqual(lifts, []);
  assert.deepEqual(map.asked, [], 'no frame of its is asked about the routes');
  map.fire('load');
  assert.deepEqual(lifts, ['lift']);
  assert.equal(map.count(), 0);
});

test('"Loading map…" stopped (the map gone): never lifted', () => {
  for (const drawn of [routesDrawn, null]) {
    const map = renderedMap(ROUTES_IN);
    const lifts = [];
    const stop = loadingLifts(map, drawn, () => lifts.push('lift'));
    stop();
    map.fire('render');
    map.fire('load');
    assert.deepEqual(lifts, []);
    assert.equal(map.count(), 0);
  }
});

// Read as text: Node cannot load MapView (Vite's `?worker&url`), and no browser suite waits out the
// clock, watches what a map taken off its page leaves running, or looks for the contributor page's
// "Loading map…".
test('MapView runs the clock from the style and tests for the routes on the public map alone, and stops both as the map goes', () => {
  const view = source('map-view.tsx');
  assert.match(view, /stopClock = loadClock\(map, !!openOn, LOAD_TIMEOUT_MS, \(\) => \{/);
  assert.match(
    view,
    /stopLift = loadingLifts\(map, openOn \? routesDrawn : null, \(\) => \{\s*setLifted\(true\);/,
  );
  assert.match(view, /\n\s*stopClock\(\);\n\s*stopLift\(\);\n/);
  // The contributor page's words, until the lift or a failure; the 'load' takes a failure back.
  // They lie over the whole map, so they let every tap through to it.
  assert.match(
    view,
    /\{!loader && !lifted && !error && \(\s*<div className="pointer-events-none[^>]*>\s*<p[^>]*>Loading map…<\/p>/,
  );
  assert.equal(view.match(/setLifted\(/g).length, 1, 'lifted by loadingLifts alone');
  assert.match(
    view,
    /map\.on\('load', \(\) => \{\s*isLoaded = true;\s*setError\(null\);\s*follow\?\.note\('isLoaded'\);/,
  );
});

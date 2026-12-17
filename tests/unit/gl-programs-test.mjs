// The GL programs a tap would compile (the cheap-phone plan, steps 2-4,
// 2026-10-04): a first-use program stalls a cheap phone's main thread for
// 5-50 ms, and the harness's (SwiftShader's) for up to a second and more, so
// the layers a tap lights are painted to share the programs the map compiles
// at load. These checks read the layers as MapLibre would, from the style
// spec; the suites (phone-test, commuter-test) and the cheap-phone timer read
// the programs the map really compiles, by their keys.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/gl-programs-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  Color,
  createPropertyExpression,
  featureFilter,
  latest,
} from '@maplibre/maplibre-gl-style-spec';
import { PASS_LAYER } from '../../src/features/routes/map/pass-stretches.ts';
import { RIDE_REST_LAYER } from '../../src/features/routes/map/ride-rest.ts';
import {
  WARM_SOURCE,
  afterIdle,
  warmPrograms,
  warmSoon,
} from '../../src/features/routes/map/warm-programs.ts';
import { twinsOf } from '../../src/features/routes/map/layer-switch.ts';
import { addSavedRoutes } from '../../src/features/routes/map/saved-routes-layers.ts';
import { addSavedHotspots } from '../../src/features/routes/map/saved-hotspots-layers.ts';
import { hiddenHotspotFilters } from '../../src/features/routes/map/saved-hotspots-layers.ts';
import { namePaint } from '../../src/features/routes/map/saved-hotspots-labels.ts';
import { HOTSPOT_CONTENT } from '../../src/features/routes/map/colours.ts';
import { litOpacity } from '../../src/features/routes/map/lighting.ts';
import { litWidth } from '../../src/features/routes/map/line-style.ts';
import { MAP_COLOURS } from '../../src/design-system/foundation/map-colours.ts';
import { RESTING_FILTER, RESTING_LAYERS } from '../../src/features/routes/map/rail-rest-layers.ts';
import { routesData } from '../../src/features/routes/map/saved-routes-data.ts';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');

/**
 * A twin over a point, as the end circles' was until they became DOM markers
 * (EndTitles, 2026-10-12) and no layer of ours drew circles: warmPrograms'
 * Point speck, drawn clear.
 */
const POINT_TWIN = {
  type: 'circle',
  paint: { 'circle-color': 'rgba(0, 0, 0, 0)', 'circle-stroke-color': 'rgba(0, 0, 0, 0)' },
};

/**
 * The part of a layer's GL program key its paint decides, as MapLibre 6.7
 * builds it (program_configuration.ts): for each paint property that can
 * vary by feature, u when it is one value for the layer — a constant, or of
 * the zoom alone, worked out each frame — a when it varies by feature, and z
 * by feature and zoom (a cross-faded one, a pattern, is a then too). Two
 * layers of one type with the same answer are drawn by one program. `only`
 * picks the properties: a symbol layer's text and icons are programs apart.
 */
function programOf(layer, only = () => true) {
  const spec = latest[`paint_${layer.type}`];
  return Object.entries(spec)
    .filter(([name, p]) => only(name) && /data-driven$/.test(p['property-type']))
    .map(([name, p]) => {
      const value = layer.paint?.[name];
      if (value === undefined) return `u_${name}`;
      // A constant array (a dash's) is a literal to MapLibre, not an expression.
      const isConstantArray = Array.isArray(value) && typeof value[0] !== 'string';
      const e = createPropertyExpression(isConstantArray ? ['literal', value] : value, 'paint', p);
      assert.equal(e.result, 'success', `${layer.id ?? layer.type}: ${name}`);
      const kind = e.value.kind;
      const crossFaded = p['property-type'] === 'cross-faded-data-driven';
      return `${kind === 'constant' || kind === 'camera' ? 'u' : kind === 'source' || crossFaded ? 'a' : 'z'}_${name}`;
    })
    .sort()
    .join('/');
}

test('programOf reads a paint as MapLibre keys it: a constant or the zoom alone is u, a feature a, both z', () => {
  const lit = ['case', ['boolean', ['feature-state', 'lit'], false], 1, 0];
  const key = (opacity) =>
    programOf({
      type: 'line',
      paint: { 'line-color': '#123456', 'line-width': litWidth(), 'line-opacity': opacity },
    });
  assert.match(key(1), /(^|\/)u_line-opacity(\/|$)/);
  assert.match(key(lit), /(^|\/)a_line-opacity(\/|$)/);
  // The orange stretches' opacity before 2026-10-04: the key the harness saw a tap compile.
  assert.match(key(['step', ['zoom'], 0, 15, lit]), /(^|\/)z_line-opacity(\/|$)/);
  assert.match(key(1), /(^|\/)u_line-width(\/|$)/, 'a width of the zoom alone is u');
});

// ------------------------------------------------------------ step 2

test("the orange stretches are drawn by the lit line's program, from zoom 15", () => {
  // The lit line and its casing as saved-routes-layers.ts paints them: a
  // colour for the layer, litWidth() and litOpacity(). Read off the file, so
  // a change there is a change here.
  const routes = read('../../src/features/routes/map/saved-routes-layers.ts');
  const selected = routes.match(
    /id: SELECTED,[\s\S]*?paint: \{([\s\S]*?)\n\s*\},\n\s*\},\n\s*before,/,
  );
  assert.ok(selected, 'saved-routes-layers.ts adds SELECTED with a paint');
  assert.match(selected[1], /'line-width': litWidth\(\),/);
  assert.match(selected[1], /'line-opacity': litOpacity\(\),/);
  const litLine = {
    type: 'line',
    paint: { 'line-color': '#000000', 'line-width': litWidth(), 'line-opacity': litOpacity() },
  };
  assert.equal(programOf(PASS_LAYER), programOf(litLine));
  assert.doesNotMatch(programOf(PASS_LAYER), /z_/, 'no paint of the zoom and a feature at once');
  // Shown from 15 by the layer, and lit as the line is: a switch, never a shade.
  assert.equal(PASS_LAYER.minzoom, 15);
  assert.deepEqual(PASS_LAYER.paint['line-opacity'], litOpacity());
});

test('the same pixels as the step it replaces: nothing below 15, the lit stretches whole from 15', () => {
  // The step's opacity, evaluated as MapLibre does, against the layer's
  // minzoom (a layer is hidden below it) and litOpacity, at the zooms
  // either side and on the edge, for a stretch lit and one not.
  const lit = ['case', ['boolean', ['feature-state', 'lit'], false], 1, 0];
  const step = createPropertyExpression(
    ['step', ['zoom'], 0, 15, lit],
    'paint',
    latest.paint_line['line-opacity'],
  ).value;
  const now = createPropertyExpression(
    PASS_LAYER.paint['line-opacity'],
    'paint',
    latest.paint_line['line-opacity'],
  ).value;
  for (const zoom of [10, 14, 14.9, 14.999, 15, 15.1, 16, 18, 22]) {
    for (const state of [{ lit: true }, { lit: false }, {}]) {
      const before = step.evaluate({ zoom }, { properties: {} }, state);
      const after =
        zoom < PASS_LAYER.minzoom ? 0 : now.evaluate({ zoom }, { properties: {} }, state);
      assert.equal(after, before, `zoom ${zoom}, ${JSON.stringify(state)}`);
    }
  }
});

// ------------------------------------------------------------ the rest of a ride (2026-10-12)

// The owner's route-line rule: at rest every road route is one pale, the brand's, and every train
// its line's pale, with no rim; lit, a line wears its colour on the neutral-800 casing.
test('at rest one pale line and no rim; lit, the neutral-800 casing', () => {
  const layers = [
    { id: 'background', type: 'background' },
    { id: 'road-label', type: 'symbol' },
  ];
  const map = {
    addSource: () => {},
    addLayer: (spec, before) =>
      layers.splice(before ? layers.findIndex((l) => l.id === before) : layers.length, 0, spec),
    getLayer: (id) => layers.find((l) => l.id === id),
    getLayersOrder: () => layers.map((l) => l.id),
  };
  addSavedRoutes(map);
  assert.equal(
    map.getLayer('saved-routes-line').paint['line-color'],
    MAP_COLOURS['Map/RouteLine/surface-default'],
  );
  assert.deepEqual(
    layers.filter((l) => l.id.startsWith('saved-routes-road-')).map((l) => l.id),
    [],
    'no road mode rests in a colour of its own',
  );
  // The resting casing is there, for what is laid under it, and drawn by no one.
  assert.equal(map.getLayer('saved-routes-casing').layout.visibility, 'none');
  const lit = map.getLayer('saved-routes-selected-casing');
  assert.equal(lit.paint['line-color'], MAP_COLOURS['Map/RouteLine/casing']);
  assert.equal(lit.layout.visibility, undefined);
});

// The owner's ask of 2026-10-13: a train line rests in its own line's pale.
// A layer a line, each one colour, so the opening frames compile no program
// for them that the light blue's does not; and between them every route is
// drawn at rest once, by the line its feature names.
test("a train line at rest is drawn by the resting line's program, one layer a line", () => {
  const layers = [
    { id: 'background', type: 'background' },
    { id: 'road-label', type: 'symbol' },
  ];
  const map = {
    addSource: () => {},
    addLayer: (spec, before) =>
      layers.splice(before ? layers.findIndex((l) => l.id === before) : layers.length, 0, spec),
    getLayer: (id) => layers.find((l) => l.id === id),
    getLayersOrder: () => layers.map((l) => l.id),
  };
  addSavedRoutes(map);
  const resting = map.getLayer('saved-routes-line');
  const rails = ['lrt-1', 'lrt-2', 'mrt-3'].map((l) => map.getLayer(`saved-routes-rail-${l}`));
  for (const rail of rails) {
    assert.ok(rail, 'a resting layer for each train line');
    assert.equal(programOf(rail), programOf(resting));
  }
  // Over the light blue, under the lit lines.
  const order = map.getLayersOrder();
  for (const rail of rails) {
    assert.ok(order.indexOf(rail.id) > order.indexOf('saved-routes-line'));
    assert.ok(order.indexOf(rail.id) < order.indexOf('saved-routes-selected-casing'));
  }
  assert.deepEqual(resting.filter, ['==', ['get', 'line'], '']);
  assert.deepEqual(
    rails.map((r) => r.filter),
    ['LRT-1', 'LRT-2', 'MRT-3'].map((l) => ['==', ['get', 'line'], l]),
  );
});

// Every route is drawn at rest exactly once: every road route, whatever its mode, by the one pale
// line, each train by its line's pale; and the studio's filter for the direction it is editing
// hides it from every one of them.
test('every route rests in exactly one resting layer, and the edited one in none', () => {
  const line = {
    type: 'LineString',
    coordinates: [
      [121, 14.6],
      [121.01, 14.61],
    ],
  };
  const route = (mode, routeCode = null) => ({ id: `${mode}${routeCode ?? ''}`, mode, routeCode });
  const rows = [
    route('jeepney'),
    route('tricycle'),
    route('p2p'),
    route('uv_express'),
    route('e_jeepney'),
    route('bus'),
    route('ferry'),
    route('lrt', 'LRT-1'),
    route('lrt', 'LRT-2'),
    route('mrt', 'MRT-3'),
  ].map((r) => ({ id: r.id, routeId: r.id, route: r, shape: line }));
  const features = routesData(rows).features.map((f) => ({ type: 2, properties: f.properties }));
  assert.equal(features.length, rows.length);
  const drawnBy = (extra) => (feature) =>
    RESTING_LAYERS.filter((id) =>
      featureFilter(
        extra ? ['all', RESTING_FILTER[id], extra] : RESTING_FILTER[id],
        `layers.${id}.filter`,
      ).filter({ zoom: 15 }, feature),
    );
  const expected = {
    jeepney: ['saved-routes-line'],
    tricycle: ['saved-routes-line'],
    p2p: ['saved-routes-line'],
    uv_express: ['saved-routes-line'],
    e_jeepney: ['saved-routes-line'],
    bus: ['saved-routes-line'],
    ferry: ['saved-routes-line'],
    'lrtLRT-1': ['saved-routes-rail-lrt-1'],
    'lrtLRT-2': ['saved-routes-rail-lrt-2'],
    'mrtMRT-3': ['saved-routes-rail-mrt-3'],
  };
  for (const f of features)
    assert.deepEqual(drawnBy(null)(f), expected[f.properties.id], f.properties.id);
  // As use-saved-routes-layers hides the direction the studio is editing.
  for (const f of features)
    assert.deepEqual(
      drawnBy(['!=', ['get', 'id'], f.properties.id])(f),
      [],
      `${f.properties.id} hidden`,
    );
});

test("the rest of a ride past a picked hintuan is drawn by the resting line's program, compiled at load", () => {
  const layers = [
    { id: 'background', type: 'background' },
    { id: 'road-label', type: 'symbol' },
  ];
  const map = {
    addSource: () => {},
    addLayer: (spec, before) =>
      layers.splice(before ? layers.findIndex((l) => l.id === before) : layers.length, 0, spec),
    getLayer: (id) => layers.find((l) => l.id === id),
    getLayersOrder: () => layers.map((l) => l.id),
  };
  addSavedRoutes(map);
  // A colour for the layer, a width of the zoom alone and no opacity of the
  // feature state: every paint one value for the layer, as the resting
  // line's and its casing's are, so the program the opening frames compiled
  // draws it, and the tap that picks the first hintuan compiles none.
  assert.equal(programOf(RIDE_REST_LAYER), programOf(map.getLayer('saved-routes-line')));
  assert.equal(programOf(RIDE_REST_LAYER), programOf(map.getLayer('saved-routes-casing')));
  assert.doesNotMatch(programOf(RIDE_REST_LAYER), /(^|\/)[az]_/);
  assert.equal(RIDE_REST_LAYER.paint['line-opacity'], undefined);
  // No switch either: its source is empty while nothing is picked, and an
  // empty source draws nothing.
  assert.ok(
    !Object.keys(RIDE_REST_LAYER.paint).some((k) => k.includes('layer-opacity')),
    'no layer opacity',
  );
  // The lit line's width, square ends — the paint starts at the pick and
  // stops at the line's end, under its circle — and a new colour in its
  // own frame, as the lit line's.
  assert.deepEqual(RIDE_REST_LAYER.paint['line-width'], litWidth());
  assert.equal(RIDE_REST_LAYER.layout['line-cap'], 'butt');
  assert.deepEqual(RIDE_REST_LAYER.paint['line-color-transition'], { duration: 0, delay: 0 });
});

// ------------------------------------------------------------ step 3

/** A map with the calls warmPrograms makes, its style a list of layers over sources, and its events fired by hand. */
function fakeMap(
  order = [
    'background',
    'saved-stops-fill',
    'saved-routes-casing',
    'direction-arrow-chevrons',
    'saved-routes-hit',
  ],
) {
  const sources = new Map([
    ['direction-arrows', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } }],
  ]);
  const layers = order.map((id) => ({ id }));
  const once = new Map();
  const log = [];
  return {
    log,
    layers,
    sources,
    style: {},
    getSource: (id) => sources.get(id),
    addSource: (id, s) => {
      assert.ok(!sources.has(id), `source ${id} added twice`);
      sources.set(id, s);
      log.push(`+source ${id}`);
    },
    removeSource: (id) => {
      assert.ok(!layers.some((l) => l.source === id), `source ${id} removed under its layers`);
      sources.delete(id);
      log.push(`-source ${id}`);
    },
    getLayer: (id) => layers.find((l) => l.id === id),
    addLayer: (layer, before) => {
      assert.ok(sources.has(layer.source), `layer ${layer.id} on no source`);
      const at = before === undefined ? layers.length : layers.findIndex((l) => l.id === before);
      layers.splice(at, 0, layer);
      log.push(`+layer ${layer.id} before ${before}`);
    },
    removeLayer: (id) => {
      layers.splice(
        layers.findIndex((l) => l.id === id),
        1,
      );
      log.push(`-layer ${id}`);
    },
    getLayersOrder: () => layers.map((l) => l.id),
    getCenter: () => ({ toArray: () => [121.05, 14.65] }),
    getZoom: () => 10,
    once(type, fn) {
      once.set(type, [...(once.get(type) ?? []), fn]);
      return this;
    },
    off(type, fn) {
      once.set(
        type,
        (once.get(type) ?? []).filter((f) => f !== fn),
      );
      return this;
    },
    fire(type) {
      const fns = once.get(type) ?? [];
      once.delete(type);
      for (const fn of fns) fn();
    },
    waiting: (type) => (once.get(type) ?? []).length,
  };
}

test('a warm-up: a speck at the middle of the view, each twin over its own at the bottom of the stack, gone with the first move after the idle', () => {
  const map = fakeMap();
  const line = {
    type: 'line',
    paint: { 'line-color': '#000000', 'line-width': litWidth(), 'line-opacity': litOpacity() },
  };
  assert.equal(warmPrograms(map, [POINT_TWIN, line]), true);
  const src = map.getSource(WARM_SOURCE);
  // A point, a line and a box, 16 px each way at the zoom (512 px tiles): no tile simplifies them away.
  const d = (16 * 360) / (512 * 2 ** 10);
  assert.deepEqual(
    src.data.features.map((f) => f.geometry),
    [
      { type: 'Point', coordinates: [121.05, 14.65] },
      {
        type: 'LineString',
        coordinates: [
          [121.05 - d, 14.65],
          [121.05 + d, 14.65],
        ],
      },
      {
        type: 'Polygon',
        coordinates: [
          [
            [121.05 - d, 14.65 - d],
            [121.05 + d, 14.65 - d],
            [121.05 + d, 14.65 + d],
            [121.05 - d, 14.65 + d],
            [121.05 - d, 14.65 - d],
          ],
        ],
      },
    ],
  );
  // Over the background, under everything of ours, each over the speck its type draws.
  assert.deepEqual(map.getLayersOrder(), [
    'background',
    'warm-programs-0',
    'warm-programs-1',
    'saved-stops-fill',
    'saved-routes-casing',
    'direction-arrow-chevrons',
    'saved-routes-hit',
  ]);
  assert.deepEqual(map.getLayer('warm-programs-0').paint, POINT_TWIN.paint);
  assert.deepEqual(map.getLayer('warm-programs-0').filter, ['==', ['geometry-type'], 'Point']);
  assert.deepEqual(map.getLayer('warm-programs-1').paint, line.paint);
  assert.deepEqual(map.getLayer('warm-programs-1').filter, ['==', ['geometry-type'], 'LineString']);
  // Its own source and ids: none of the editor's, and the chevrons' untouched.
  assert.ok(map.getLayersOrder().every((id) => !id.startsWith('draw-')));
  assert.deepEqual(map.getSource('direction-arrows').data.features, []);
  // No twins: nothing.
  assert.equal(warmPrograms(map, []), false);
  assert.equal(map.log.length, 3);
  // The idle takes nothing away: that would be a frame of the whole map of its own.
  map.fire('idle');
  assert.equal(map.log.length, 3);
  assert.equal(map.waiting('movestart'), 1);
  // The first move does, in the frames it draws anyway.
  map.fire('movestart');
  assert.deepEqual(map.getLayersOrder(), [
    'background',
    'saved-stops-fill',
    'saved-routes-casing',
    'direction-arrow-chevrons',
    'saved-routes-hit',
  ]);
  assert.equal(map.getSource(WARM_SOURCE), undefined);
  assert.deepEqual(map.log, [
    '+source warm-programs',
    '+layer warm-programs-0 before saved-stops-fill',
    '+layer warm-programs-1 before saved-stops-fill',
    '-layer warm-programs-0',
    '-layer warm-programs-1',
    '-source warm-programs',
  ]);
  // And again, as after a lost GL context: the same once more.
  assert.equal(warmPrograms(map, [POINT_TWIN]), true);
  map.fire('idle');
  map.fire('movestart');
  assert.equal(map.getSource(WARM_SOURCE), undefined);
});

test('a warm-up still on the map is joined: beside its twins, over its specks, and all go with the move after the next idle', () => {
  const map = fakeMap();
  warmPrograms(map, [POINT_TWIN]);
  map.fire('idle');
  // Asked again before a move: on beside the first, the source as it was.
  const fill = {
    type: 'fill',
    paint: {
      'fill-color': '#000000',
      'fill-opacity': ['case', ['boolean', ['feature-state', 'lit'], false], 1, 0],
    },
  };
  assert.equal(warmPrograms(map, [fill]), true);
  assert.deepEqual(map.getLayersOrder().slice(0, 3), [
    'background',
    'warm-programs-1',
    'warm-programs-0',
  ]);
  assert.deepEqual(map.getLayer('warm-programs-1').filter, ['==', ['geometry-type'], 'Polygon']);
  assert.equal(map.log.filter((l) => l.startsWith('+source')).length, 1);
  // A move before the joined twin's idle takes nothing: it may not be drawn yet.
  map.fire('movestart');
  assert.ok(map.getLayer('warm-programs-1'));
  map.fire('idle');
  map.fire('movestart');
  assert.ok(!map.getLayersOrder().some((id) => id.startsWith('warm-programs')));
  assert.equal(map.getSource(WARM_SOURCE), undefined);
});

test('a basemap switch while the twin is there: it goes by its id all the same, or is already gone', () => {
  // Carried across, in another place among the new basemap's layers (basemap.ts's transform).
  const map = fakeMap();
  warmPrograms(map, [POINT_TWIN]);
  const twin = map.layers.splice(1, 1)[0];
  map.layers.splice(3, 0, { id: 'road' }, twin);
  map.fire('idle');
  map.fire('movestart');
  assert.ok(!map.getLayersOrder().includes('warm-programs-0'));
  assert.equal(map.getSource(WARM_SOURCE), undefined);
  // A style rebuilt without it: nothing to take away, no error.
  const bare = fakeMap();
  warmPrograms(bare, [POINT_TWIN]);
  bare.layers.splice(1, 1);
  bare.sources.delete(WARM_SOURCE);
  bare.fire('idle');
  assert.doesNotThrow(() => bare.fire('movestart'));
});

/** A browser's idle callbacks and timers, run by hand. */
function fakeBrowser({ idle = true } = {}) {
  const queue = [];
  const cancel = (n) => {
    b.cancelled.push(n);
    queue[n - 1].cancelled = true;
  };
  const b = {
    queue,
    asked: [],
    cancelled: [],
    setTimeout: (run, ms) => (queue.push({ run, ms, kind: 'timer' }), queue.length),
    clearTimeout: cancel,
    /** Runs what is waiting and not cancelled. */
    flush: () =>
      queue.filter((q) => !q.done && !q.cancelled).forEach((q) => ((q.done = true), q.run())),
  };
  if (idle) {
    b.requestIdleCallback = (run, options) => (
      b.asked.push(options),
      queue.push({ run, kind: 'idle' }),
      queue.length
    );
    b.cancelIdleCallback = cancel;
  }
  return b;
}

test("afterIdle waits for the map's next idle, then for the browser's spare moment", () => {
  const map = fakeMap();
  const browser = fakeBrowser();
  let runs = 0;
  afterIdle(map, () => runs++, browser);
  assert.equal(browser.queue.length, 0, 'nothing before the idle');
  map.fire('idle');
  assert.equal(runs, 0, 'not in the idle itself');
  assert.equal(browser.queue[0].kind, 'idle');
  assert.ok(browser.asked[0].timeout > 0, 'a busy page still gets it, in time');
  browser.flush();
  assert.equal(runs, 1);
  map.fire('idle');
  browser.flush();
  assert.equal(runs, 1, 'once');
});

test('afterIdle without requestIdleCallback (Safari): a timer', () => {
  const map = fakeMap();
  const browser = fakeBrowser({ idle: false });
  let runs = 0;
  afterIdle(map, () => runs++, browser);
  map.fire('idle');
  assert.equal(browser.queue[0].kind, 'timer');
  browser.flush();
  assert.equal(runs, 1);
});

test('afterIdle cancelled before the idle, or after it, runs nothing; nor on a map whose style is gone', () => {
  const map = fakeMap();
  const browser = fakeBrowser();
  let runs = 0;
  const cancel = afterIdle(map, () => runs++, browser);
  cancel();
  assert.equal(map.waiting('idle'), 0);
  map.fire('idle');
  assert.equal(browser.queue.length, 0);
  const later = afterIdle(map, () => runs++, browser);
  map.fire('idle');
  later();
  assert.deepEqual(browser.cancelled, [1]);
  // A lost context: MapLibre has no style until it is given back.
  const lost = fakeMap();
  afterIdle(lost, () => runs++, browser);
  lost.fire('idle');
  lost.style = null;
  browser.flush();
  assert.equal(runs, 0);
});

test('warmSoon: the hooks that ask before the idle are one warm-up, asked as it comes; one that asks later is the next', () => {
  const map = fakeMap();
  const browser = fakeBrowser();
  const line = { type: 'line', paint: { 'line-color': '#000000', 'line-opacity': litOpacity() } };
  let ends = 0;
  warmSoon(map, () => (ends === 0 ? [POINT_TWIN] : []), browser);
  warmSoon(map, () => [line], browser);
  assert.equal(browser.queue.length, 0, 'nothing before the idle');
  map.fire('idle');
  // Asked after the idle: the next warm-up's, not this one's.
  let later = 0;
  warmSoon(map, () => (later++, [line]), browser);
  assert.equal(browser.queue.length, 1, 'one warm-up for the two that asked before the idle');
  browser.flush();
  assert.deepEqual(
    map.getLayersOrder().filter((id) => id.startsWith('warm-programs')),
    ['warm-programs-0', 'warm-programs-1'],
  );
  assert.equal(later, 0);
  // The next one, at the next idle: it joins what is still on the map.
  map.fire('idle');
  browser.flush();
  assert.equal(later, 1);
  assert.equal(map.getLayersOrder().filter((id) => id.startsWith('warm-programs')).length, 3);
  // A provider with nothing to warm by then adds nothing; a warm-up with nothing adds no source.
  const quiet = fakeMap();
  ends = 1;
  warmSoon(quiet, () => (ends === 0 ? [POINT_TWIN] : []), browser);
  quiet.fire('idle');
  browser.flush();
  assert.equal(quiet.getSource(WARM_SOURCE), undefined);
});

test('warmSoon cancelled: the last one cancels the warm-up, before the idle or after it; one of two leaves the other', () => {
  const browser = fakeBrowser();
  const a = fakeMap();
  const cancel = warmSoon(a, () => [POINT_TWIN], browser);
  cancel();
  assert.equal(a.waiting('idle'), 0);
  a.fire('idle');
  assert.equal(browser.queue.length, 0);
  const b = fakeMap();
  const one = warmSoon(b, () => [POINT_TWIN], browser);
  const line = { type: 'line', paint: { 'line-color': '#000000', 'line-opacity': litOpacity() } };
  warmSoon(b, () => [line], browser);
  one();
  b.fire('idle');
  browser.flush();
  assert.deepEqual(
    b.getLayersOrder().filter((id) => id.startsWith('warm-programs')),
    ['warm-programs-0'],
  );
  assert.deepEqual(b.getLayer('warm-programs-0').paint, line.paint);
  const c = fakeMap();
  const after = warmSoon(c, () => [POINT_TWIN], browser);
  c.fire('idle');
  after();
  browser.flush();
  assert.equal(c.getSource(WARM_SOURCE), undefined);
  // Asked again after a cancel: a warm-up of its own.
  warmSoon(c, () => [POINT_TWIN], browser);
  c.fire('idle');
  browser.flush();
  assert.ok(c.getLayer('warm-programs-0'));
});

test("the switched layers' twins: each layer's type and paint but its switch, drawn by its program, unseen", () => {
  // The five as the hooks add them: off from the start (layer-switch.ts).
  const sources = new Map();
  const layers = [
    { id: 'background', type: 'background' },
    { id: 'road-label', type: 'symbol' },
  ];
  const map = {
    addSource: (id, spec) => sources.set(id, spec),
    addLayer: (spec, before) =>
      layers.splice(before ? layers.findIndex((l) => l.id === before) : layers.length, 0, spec),
    getLayer: (id) => layers.find((l) => l.id === id),
    getLayersOrder: () => layers.map((l) => l.id),
    hasImage: () => false,
    addImage: () => {},
  };
  addSavedRoutes(map);
  addSavedHotspots(map);
  layers.push(PASS_LAYER);
  const switched = [
    'saved-routes-selected-casing',
    'saved-routes-selected',
    'saved-routes-selected-pass',
    'saved-stops-siblings',
    'saved-stops-hatch',
  ];
  const twins = twinsOf(map, [...switched, 'not-added']);
  assert.equal(twins.length, switched.length, 'one a layer on the map; none for one not there');
  twins.forEach((twin, i) => {
    const layer = map.getLayer(switched[i]);
    assert.equal(twin.type, layer.type, layer.id);
    assert.equal(programOf(twin), programOf(layer), `${layer.id}: the same program`);
    assert.ok(
      !Object.keys(twin.paint).some((k) => k.includes('layer-opacity')),
      `${layer.id}: drawn, at 1 as when lit`,
    );
    const rest = Object.fromEntries(
      Object.entries(layer.paint).filter(([k]) => !k.includes('layer-opacity')),
    );
    assert.deepEqual(twin.paint, rest, `${layer.id}: the rest of its paint as it is`);
    // Unseen: what it shows is what the feature state lights, and a speck has none.
    const prop = `${layer.type}-opacity`;
    const e = createPropertyExpression(
      layer.paint[prop],
      'paint',
      latest[`paint_${layer.type}`][prop],
    );
    assert.equal(e.result, 'success', layer.id);
    assert.equal(
      e.value.evaluate(
        { zoom: 15 },
        { type: layer.type === 'line' ? 2 : 3, properties: { kind: 'hintuan' } },
        {},
      ),
      0,
      `${layer.id}: nothing to see`,
    );
  });
  // A MapLibre layer is read as it serializes: its paint as set now.
  const live = {
    getLayer: () => ({
      serialize: () => ({
        id: 'x',
        type: 'line',
        source: 's',
        paint: {
          'line-color': '#123456',
          'line-layer-opacity': 1,
          'line-layer-opacity-transition': { duration: 0 },
        },
      }),
    }),
  };
  assert.deepEqual(twinsOf(live, ['x']), [{ type: 'line', paint: { 'line-color': '#123456' } }]);
});

// ------------------------------------------------------------ step 4

test("hotspot names are one colour a layer: the basemap's names' program, the same pixels as the match on the kind", () => {
  // The colour as it was: the boxes' content colour by kind, one expression for both layers.
  const match = [
    'match',
    ['get', 'kind'],
    'terminal',
    HOTSPOT_CONTENT.terminal,
    HOTSPOT_CONTENT.hintuan,
  ];
  const was = createPropertyExpression(match, 'paint', latest.paint_symbol['text-color']).value;
  const text = (name) => name.startsWith('text-');
  assert.match(
    programOf({ type: 'symbol', paint: { 'text-color': match } }, text),
    /(^|\/)a_text-color(\/|$)/,
    'the match was a program of its own',
  );
  // Each layer holds one kind's names (its filter, as the layer is added: none hidden).
  const filters = Object.fromEntries(hiddenHotspotFilters(''));
  const layers = { 'saved-stops-label': 'terminal', 'saved-stops-label-hintuan': 'hintuan' };
  for (const [id, kind] of Object.entries(layers)) {
    const paint = namePaint(kind);
    assert.doesNotMatch(
      programOf({ type: 'symbol', paint }, text),
      /(^|\/)[az]_/,
      `${id}: one value for the layer`,
    );
    const f = featureFilter(filters[id], `layers.${id}.filter`);
    for (const other of ['terminal', 'hintuan']) {
      const name = { type: 1, properties: { id: 'x', ids: 'x', kind: other, name: 'A' } };
      const shown = f.filter({ zoom: 17 }, name);
      assert.equal(shown, other === kind, `${id} shows ${other} names: ${shown}`);
      // Where a name is shown, the colour it gets is the colour the match gave it.
      if (shown)
        assert.deepEqual(
          Color.parse(paint['text-color']),
          was.evaluate({ zoom: 17 }, name),
          `${id}, a ${other}'s name`,
        );
    }
    assert.deepEqual(paint['text-halo-width'], 1);
  }
});

// ------------------------------------------------------------ the mode stripes (route lines by mode, 02)

test('the stripes and their casings are drawn by one program, and the twins compile it and the dash', async () => {
  const { STRIPE_LAYERS, STRIPE_TWINS } =
    await import('../../src/features/routes/map/mode-stripes.ts');
  const dash = STRIPE_LAYERS.find((l) => l.id.endsWith('-dash'));
  const stripes = STRIPE_LAYERS.filter((l) => l !== dash && l.id !== 'mode-stripe-violet');
  const stripe = programOf(stripes[0]);
  for (const l of stripes) assert.equal(programOf(l), stripe, l.id);
  assert.match(stripe, /(^|\/)z_line-offset(\/|$)/, 'the offset is by feature and zoom');
  assert.deepEqual(
    STRIPE_TWINS.map((twin) => programOf(twin)),
    [stripe, programOf(dash)],
  );
  // A dashed line is drawn by MapLibre's dash program (lineSDF), which programOf does not tell
  // apart: its twin carries the dash, the stripe's none.
  const [stripeTwin, dashTwin] = STRIPE_TWINS;
  assert.equal(stripeTwin.paint['line-dasharray'], undefined);
  assert.deepEqual(dashTwin.paint['line-dasharray'], dash.paint['line-dasharray']);
});

test("the violet line keeps its program as it fades, and the ferry's street-zoom line shares it", async () => {
  const { STRIPE_LAYERS } = await import('../../src/features/routes/map/mode-stripes.ts');
  const { VIOLET_FADE } = await import('../../src/features/routes/map/stripe-paint.ts');
  const layers = [
    { id: 'background', type: 'background' },
    { id: 'road-label', type: 'symbol' },
  ];
  const map = {
    addSource: () => {},
    addLayer: (spec, before) =>
      layers.splice(before ? layers.findIndex((l) => l.id === before) : layers.length, 0, spec),
    getLayer: (id) => layers.find((l) => l.id === id),
    getLayersOrder: () => layers.map((l) => l.id),
  };
  addSavedRoutes(map);
  const resting = map.getLayer('saved-routes-line');
  const faded = { ...resting, paint: { ...resting.paint, 'line-opacity': VIOLET_FADE } };
  assert.equal(programOf(faded), programOf(resting));
  const ferry = STRIPE_LAYERS.find((l) => l.id === 'mode-stripe-violet');
  assert.equal(programOf(ferry), programOf(resting));
});

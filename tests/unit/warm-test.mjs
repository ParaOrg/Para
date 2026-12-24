// Warm (src/features/studio/drawing/warm.ts), the studio's own map style: Monochrome's drawing in
// the owner's palette, with no gray of Monochrome's left behind, an edge along Para's train lines
// (warm-train-edge.ts), and what Para draws on it told apart from its yellow roads.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/warm-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  createPropertyExpression,
  featureFilter,
  latest,
  validateStyleMin,
} from '@maplibre/maplibre-gl-style-spec';

import { MAP_COLOURS } from '../../src/design-system/foundation/map-colours.ts';
import { WARM_LEAN, WARM_PAINT } from '../../src/design-system/foundation/warm-colours.ts';
import { MONOCHROME, styleToDraw } from '../../src/features/routes/map/basemap.ts';
import { loadDressings } from '../../src/features/routes/map/dressings-loader.ts';
import { litWidth, roadWidth } from '../../src/features/routes/map/line-style.ts';
import { RAIL_AT_REST } from '../../src/features/routes/map/rail-rest-layers.ts';
import { addSavedRoutes } from '../../src/features/routes/map/saved-routes-layers.ts';
import { STUDIO_BASEMAPS } from '../../src/features/studio/drawing/studio-basemaps.ts';
import { warmStyle } from '../../src/features/studio/drawing/warm.ts';
import {
  edgeFilter,
  keepTrainEdge,
  TRAIN_EDGE,
} from '../../src/features/studio/drawing/warm-train-edge.ts';

await loadDressings();

const positron = JSON.parse(
  readFileSync(new URL('./fixtures/basemap-styles/positron.json', import.meta.url), 'utf8'),
);
const monochrome = styleToDraw(MONOCHROME, positron, true);
const [WARM] = STUDIO_BASEMAPS;
const warm = styleToDraw(WARM, positron, true);

const EMPTY = { type: 'geojson', data: { type: 'FeatureCollection', features: [] } };
const layerOf = (style, id) => {
  const layer = style.layers.find((l) => l.id === id);
  assert.ok(layer, id);
  return layer;
};
const paint = (name) => WARM_PAINT[`Paint/warm-${name}`];
const hexOf = ({ r, g, b }) =>
  '#' +
  [r, g, b]
    .map((c) =>
      Math.round(c * 255)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('');
/** What a paint or its expression gives a feature with `properties` at `zoom`. */
const valueOf = (type, property, value, zoom, properties = {}) =>
  createPropertyExpression(value, 'paint', latest[`paint_${type}`][property]).value.evaluate(
    { zoom },
    { type: 2, properties },
  );
/** What Warm paints `property` of the layer `id` with, for a road or place of class `cls`. */
const colourOf = (id, property, cls, zoom = 16) => {
  const layer = layerOf(warm, id);
  return hexOf(valueOf(layer.type, property, layer.paint[property], zoom, { class: cls }));
};
const lineColour = (id, cls, zoom) => colourOf(id, 'line-color', cls, zoom);
const widthOf = (value, zoom) => valueOf('line', 'line-width', value, zoom);

test('Warm is a style the spec takes, and Monochrome is left as it was', () => {
  assert.equal(WARM.id, 'warm');
  assert.deepEqual(validateStyleMin(warm), []);
  const before = structuredClone(monochrome);
  warmStyle(monochrome);
  assert.deepEqual(monochrome, before);
});

test("the e2e suites' bare style, with no tiles, keeps its layers", () => {
  const bare = {
    version: 8,
    sources: {},
    layers: [{ id: 'bg', type: 'background', paint: { 'background-color': '#eeeeee' } }],
  };
  assert.deepEqual(
    warmStyle(bare).layers.map((l) => l.id),
    ['bg'],
  );
});

test('the main roads are yellow with an orange edge, every other street white with a gray one', () => {
  for (const cls of ['trunk', 'primary', 'secondary']) {
    assert.equal(lineColour('highway_major_inner', cls), paint('road'), cls);
    assert.equal(lineColour('highway_major_casing', cls), paint('road-edge'), cls);
  }
  assert.equal(lineColour('highway_motorway_inner', 'motorway'), paint('road'));
  // Far out the edge is the road's own yellow, so a route's thin pale line reads on it.
  assert.equal(lineColour('highway_major_casing', 'primary', 11.5), paint('road'));
  assert.equal(lineColour('highway_motorway_casing', 'motorway', 11.5), paint('road'));
  assert.equal(lineColour('highway_major_inner', 'tertiary'), paint('street'));
  assert.equal(lineColour('highway_major_casing', 'tertiary'), paint('street-edge'));
  assert.equal(lineColour('highway_minor', 'minor'), paint('street'));
  // A flyover is its road's colour, whatever its level.
  for (const level of [1, 2, 3, 4]) {
    assert.equal(lineColour(`detail-bridge-${level}`, 'primary'), paint('road'), `${level}`);
    assert.equal(lineColour(`detail-bridge-${level}`, 'minor'), paint('street'), `${level}`);
  }
});

test("no gray of Monochrome's violet is left: all is the palette's, or olive's hue", () => {
  const palette = new Set(Object.values(WARM_PAINT));
  // The rail stations' names are blue, not a gray, and stay as Monochrome has them.
  const paints = warm.layers.filter((l) => l.id !== 'detail-rail-stops').map((l) => l.paint ?? {});
  const colours = JSON.stringify(paints).match(/#[0-9a-f]{3,8}|(?:rgb|hsl)a?\([^)]*\)/gi);
  const olive = `hsla(${WARM_LEAN.hue.toFixed(1)}, ${WARM_LEAN.saturation.toFixed(1)}%,`;
  assert.deepEqual(
    [...new Set(colours)].filter((c) => !palette.has(c) && !c.startsWith(olive)),
    [],
  );
});

test('Warm keeps every layer, filter and zoom of Monochrome, the tracks’ too', () => {
  const plain = (style) => style.layers.map(({ paint: _, ...rest }) => rest);
  assert.deepEqual(plain(warm), plain(monochrome));
});

// ------------------------------------------------------------ told apart from the yellow roads

const linear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const luminance = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => linear(parseInt(hex.slice(i, i + 2), 16) / 255));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

// ----------------------------------------------------------------- the train lines' edge

/** The map as useWarmTrainEdge finds it: a style's ground, a label and the saved routes. */
function mapOn(land) {
  const layers = [
    { id: 'background', type: 'background', paint: { 'background-color': land } },
    { id: 'road-label', type: 'symbol' },
  ];
  const calls = [];
  const map = {
    layers,
    calls,
    addSource: () => {},
    getLayersOrder: () => layers.map((l) => l.id),
    getLayer: (id) => layers.find((l) => l.id === id),
    addLayer: (layer, before) =>
      layers.splice(
        layers.findIndex((l) => l.id === before),
        0,
        structuredClone(layer),
      ),
    getPaintProperty: (id, property) => map.getLayer(id).paint?.[property],
    getLayoutProperty: (id, property) => map.getLayer(id).layout?.[property],
    setLayoutProperty: (id, property, value) => {
      calls.push([id, property, value]);
      map.getLayer(id).layout[property] = value;
    },
  };
  return map;
}
const edgeShown = (map) => map.getLayer(TRAIN_EDGE.id).layout.visibility;

test('the train lines have an edge on Warm alone, under all three, through every switch', () => {
  const map = mapOn(paint('land'));
  keepTrainEdge(map); // The routes are not there yet.
  assert.equal(map.getLayer(TRAIN_EDGE.id), undefined);
  addSavedRoutes(map);
  keepTrainEdge(map);
  assert.equal(edgeShown(map), 'visible');
  const order = map.getLayersOrder();
  const trains = Object.values(RAIL_AT_REST).map(({ id }) => order.indexOf(id));
  assert.equal(order.indexOf(TRAIN_EDGE.id), Math.min(...trains) - 1);

  // Monochrome picked, and Warm again: told once each, and never added twice.
  const ground = map.getLayer('background').paint;
  ground['background-color'] = layerOf(monochrome, 'background').paint['background-color'];
  keepTrainEdge(map);
  keepTrainEdge(map);
  assert.equal(edgeShown(map), 'none');
  assert.equal(map.calls.length, 2);
  ground['background-color'] = paint('land');
  keepTrainEdge(map);
  assert.equal(edgeShown(map), 'visible');
  assert.equal(map.getLayersOrder().filter((id) => id === TRAIN_EDGE.id).length, 1);
});

test('the edge is each train line’s own, drawn from Para’s line and no other’s', () => {
  assert.deepEqual(
    validateStyleMin({ version: 8, sources: { 'saved-routes': EMPTY }, layers: [TRAIN_EDGE] }),
    [],
  );
  const drawn = (rule, id, line) =>
    featureFilter(rule, 'filter').filter({ zoom: 14 }, { type: 2, properties: { id, line } });
  for (const [line, isDrawn] of [
    ['', false],
    ['LRT-1', true],
    ['LRT-2', true],
    ['MRT-3', true],
  ]) {
    assert.equal(drawn(TRAIN_EDGE.filter, 'd1', line), isDrawn, line);
    // The direction being edited has none; every other keeps its own.
    assert.equal(drawn(edgeFilter('d1'), 'd1', line), false, `${line}, edited`);
    assert.equal(drawn(edgeFilter('d2'), 'd1', line), isDrawn, `${line}, another edited`);
  }
  for (const [line, name] of [
    ['LRT-1', 'LightRailWayOne'],
    ['LRT-2', 'LightRailWayTwo'],
    ['MRT-3', 'MetroRailWayThree'],
  ]) {
    const edge = hexOf(valueOf('line', 'line-color', TRAIN_EDGE.paint['line-color'], 14, { line }));
    assert.equal(edge, MAP_COLOURS[`Map/Rail/${name}/surface`]);
  }
});

test('the edge shows either side of a line at rest, and a lit line covers it', () => {
  const edge = TRAIN_EDGE.paint['line-width'];
  for (let zoom = 9; zoom <= 20; zoom += 0.5)
    for (const line of ['LRT-1', 'LRT-2', 'MRT-3']) {
      const width = valueOf('line', 'line-width', edge, zoom, { line });
      assert.ok(width - widthOf(roadWidth(0), zoom) >= 2.9, `${line} at z${zoom}`);
      assert.ok(width <= widthOf(litWidth(2), zoom), `${line} under a lit line at z${zoom}`);
    }
});

test('every name reads on what it is written over', () => {
  for (const ground of ['land', 'street', 'road']) {
    assert.ok(contrast(paint('road-name'), paint(ground)) >= 7, `a road's on ${ground}`);
    assert.ok(contrast(paint('area-name'), paint(ground)) >= 7, `an area's on ${ground}`);
  }
  assert.ok(contrast(paint('park-name'), paint('park')) >= 4.5);
  assert.ok(contrast(paint('house-number'), paint('land')) >= 4.5);
  // Water's names are Monochrome's sizes, 14 px and up, on a white halo.
  assert.ok(contrast(paint('water-name'), paint('halo')) >= 4.5);
});

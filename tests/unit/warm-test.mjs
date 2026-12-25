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

import {
  MAP_COLOURS,
  MAP_OPACITY,
  MODE_COLOURS,
} from '../../src/design-system/foundation/map-colours.ts';
import { STUDIO_PAINT } from '../../src/design-system/foundation/studio-map-colours.ts';
import { WARM_LEAN, WARM_PAINT } from '../../src/design-system/foundation/warm-colours.ts';
import { MONOCHROME, styleToDraw } from '../../src/features/routes/map/basemap.ts';
import { loadDressings } from '../../src/features/routes/map/dressings-loader.ts';
import { litWidth, roadWidth } from '../../src/features/routes/map/line-style.ts';
import { addSavedRoutes } from '../../src/features/routes/map/saved-routes-layers.ts';
import { STUDIO_BASEMAPS } from '../../src/features/studio/drawing/studio-basemaps.ts';
import { warmStyle } from '../../src/features/studio/drawing/warm.ts';
import { PAINT_BY_LAYER } from '../../src/features/studio/drawing/warm-paints.ts';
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

test('every layer the palette names is one of Monochrome’s', () => {
  const drawn = new Set(monochrome.layers.map((l) => l.id));
  assert.deepEqual(
    [...PAINT_BY_LAYER.keys()].filter((id) => !drawn.has(id)),
    [],
  );
});

test('each part of the map is painted in its own colour of the palette', () => {
  const [fill, line, text] = ['fill-color', 'line-color', 'text-color'];
  for (const [id, property, name, cls] of [
    ['background', 'background-color', 'land'],
    ['landuse_residential', fill, 'land'],
    ['road_area_pier', fill, 'land'],
    ['road_pier', line, 'land'],
    ['water', fill, 'water'],
    ['waterway', line, 'water'],
    ['park', fill, 'park'],
    ['landcover_wood', fill, 'park'],
    ['building', fill, 'building'],
    ['building', 'fill-outline-color', 'building-edge'],
    ['detail-buildings-3d', 'fill-extrusion-color', 'building'],
    ['highway_path', line, 'path'],
    ['detail-street-edge', line, 'street-edge'],
    ['highway_minor', line, 'street'],
    ['highway_major_subtle', line, 'road-far', 'primary'],
    ['highway_major_subtle', line, 'street-edge', 'tertiary'],
    ['highway_motorway_subtle', line, 'road-far'],
    ['highway_motorway_casing', line, 'road-edge', 'motorway'],
    ['tunnel_motorway_casing', line, 'road-edge', 'motorway'],
    ['tunnel_motorway_inner', line, 'tunnel'],
    ['detail-tunnel-edge', line, 'road-edge', 'primary'],
    ['detail-tunnel-edge', line, 'bridge-edge', 'minor'],
    ['detail-tunnel', line, 'tunnel', 'primary'],
    ['detail-tunnel', line, 'land', 'minor'],
    ['detail-bridge-1-edge', line, 'bridge-edge'],
    ['detail-bridge-2-edge', line, 'bridge-edge'],
    ['detail-bridge-3-edge', line, 'skyway-edge'],
    ['detail-bridge-4-edge', line, 'skyway-edge'],
    ['railway', line, 'rail'],
    ['railway_dashline', line, 'land'],
    ['railway_service', line, 'rail'],
    ['railway_service_dashline', line, 'land'],
    ['railway_transit', line, 'rail'],
    ['railway_transit_dashline', line, 'land'],
    ['highway-name-major', text, 'road-name'],
    ['highway-name-minor', text, 'road-name'],
    ['highway-name-path', text, 'road-name'],
    ['label_other', text, 'area-name'],
    ['label_barangays', text, 'area-name'],
    ['label_village', text, 'area-name'],
    ['label_town', text, 'city-name'],
    ['label_city', text, 'city-name'],
    ['label_city_capital', text, 'city-name'],
    ['waterway_line_label', text, 'water-name'],
    ['water_name_point_label', text, 'water-name'],
    ['water_name_line_label', text, 'water-name'],
    ['detail-house-numbers', text, 'house-number'],
    ['detail-places', text, 'area-name'],
    ['detail-landmarks', text, 'area-name'],
    ['detail-landmarks-minor', text, 'area-name', 'place_of_worship'],
    ['detail-landmarks-minor', text, 'park-name', 'park'],
  ]) {
    assert.equal(colourOf(id, property, cls), paint(name), `${id} ${property} ${cls ?? ''}`);
    if (property === text) assert.equal(colourOf(id, 'text-halo-color'), paint('halo'), id);
  }
});

test('the main roads are yellow with an orange edge, every other street white with a gray one', () => {
  for (const cls of ['trunk', 'primary', 'secondary']) {
    assert.equal(lineColour('highway_major_inner', cls), paint('road'), cls);
    assert.equal(lineColour('highway_major_casing', cls), paint('road-edge'), cls);
  }
  assert.equal(lineColour('highway_motorway_inner', 'motorway'), paint('road'));
  // From zoom 13 out it is a softer yellow, its edge too, so a route's thin pale line reads on it.
  for (const zoom of [11.5, 13]) {
    for (const part of ['inner', 'casing']) {
      assert.equal(lineColour(`highway_major_${part}`, 'primary', zoom), paint('road-soft'));
      assert.equal(lineColour(`highway_motorway_${part}`, 'motorway', zoom), paint('road-soft'));
    }
    assert.equal(lineColour('detail-bridge-1', 'primary', zoom), paint('road-soft'));
    assert.equal(lineColour('highway_major_inner', 'tertiary', zoom), paint('street'));
    assert.equal(lineColour('highway_major_casing', 'tertiary', zoom), paint('street-edge'));
  }
  // Close in is from zoom 15.
  assert.equal(lineColour('highway_major_inner', 'primary', 15), paint('road'));
  assert.equal(lineColour('highway_major_casing', 'primary', 15), paint('road-edge'));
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

/** `hex` at `opacity` over `ground`. */
const over = (hex, opacity, ground) =>
  '#' +
  [1, 3, 5]
    .map((i) => {
      const [top, under] = [hex, ground].map((c) => parseInt(c.slice(i, i + 2), 16));
      return Math.round(top * opacity + under * (1 - opacity))
        .toString(16)
        .padStart(2, '0');
    })
    .join('');

// The measured contrast of what Para draws, on the land, a street, a main road close in, its
// thin line far out and its softer yellow zoomed out: no figure may fall below these. The pale ones are low on every map style; a lit
// line of theirs has the dark casing. MRT-3's are the reason for the edge below.
test('every line Para draws stays as readable as it was measured', () => {
  const rail = (line, role) => MAP_COLOURS[`Map/Rail/${line}/${role}`];
  for (const [what, hex, ...floors] of [
    [
      'a route or draft at rest',
      MAP_COLOURS['Map/RouteLine/surface-default'],
      1.5,
      1.7,
      1.5,
      1.5,
      1.6,
    ],
    ['a lit route', MAP_COLOURS['Map/RouteLine/surface-selected'], 9, 10, 9, 9, 9.6],
    ['a lit line’s casing', MAP_COLOURS['Map/RouteLine/casing'], 13, 15, 13, 13, 14],
    ['the line being drawn', STUDIO_PAINT['Paint/draw-line'], 4.7, 5.2, 4.7, 4.7, 4.85],
    ['a stretch drawn by hand', STUDIO_PAINT['Paint/draw-by-hand'], 4.7, 5.2, 4.6, 4.6, 4.8],
    ['a hotspot being drawn', STUDIO_PAINT['Paint/draw-outline'], 9, 10, 9, 9, 9.6],
    ['a curve’s handle', STUDIO_PAINT['Paint/draw-handle-dot'], 4.3, 4.7, 4.2, 4.2, 4.4],
    ['a selected point’s halo', STUDIO_PAINT['Paint/draw-line-halo'], 1.6, 1.8, 1.6, 1.6, 1.65],
    ['a join that turns back', STUDIO_PAINT['Paint/draw-uturn'], 1.9, 2.1, 1.9, 1.9, 1.95],
    ['Jeep', MODE_COLOURS['Card/Jeep/Jeep-surface'], 6, 6.5, 6, 6, 6.3],
    [
      'UV Express',
      MODE_COLOURS['Card/UVExpress/UVExpress-surface-border'],
      2.3,
      2.5,
      2.3,
      2.3,
      2.4,
    ],
    ['E-Jeep', MODE_COLOURS['Card/Ejeep/Ejeep-surface-border'], 1.3, 1.4, 1.3, 1.3, 1.35],
    ['Bus', MODE_COLOURS['Card/Bus/Bus-surface'], 4.5, 5, 4.5, 4.5, 4.8],
    ['Carousel', MODE_COLOURS['Card/Red/Red-surface'], 7, 8, 7, 7, 7.7],
    ['Carousel’s pale', MODE_COLOURS['Card/Red/Red-surface-pale'], 1.7, 1.9, 1.7, 1.7, 1.75],
    ['Ferry', MAP_COLOURS['Map/Ferry/surface'], 9.5, 10.5, 9.5, 9.5, 10],
    ['LRT-1 lit', rail('LightRailWayOne', 'surface'), 5, 5.5, 5, 5, 5.2],
    ['LRT-2 lit', rail('LightRailWayTwo', 'surface'), 9, 9.9, 8.9, 8.9, 9.2],
    ['MRT-3 lit', rail('MetroRailWayThree', 'surface'), 1.5, 1.65, 1.5, 1.5, 1.55],
    [
      'a hintuan stretch',
      MAP_COLOURS['Map/RouteLine/Hintuan/surface-default'],
      1.6,
      1.7,
      1.55,
      1.55,
      1.65,
    ],
  ])
    for (const [i, ground] of ['land', 'street', 'road', 'road-far', 'road-soft'].entries()) {
      const ratio = contrast(hex, paint(ground));
      assert.ok(ratio >= floors[i], `${what} on ${ground}: ${ratio.toFixed(2)}`);
    }
});

test('a hotspot’s box shows on every ground, and its name reads on the box', () => {
  for (const kind of ['Hintuan', 'Terminal']) {
    const [surface, content] = [
      `Map/OverlayCard/${kind}/surface`,
      `Map/OverlayCard/${kind}/content`,
    ];
    for (const ground of ['land', 'street', 'road', 'road-soft', 'building']) {
      const box = over(MAP_COLOURS[surface], MAP_OPACITY[surface], paint(ground));
      assert.ok(contrast(box, paint(ground)) >= 1.2, `${kind}'s box on ${ground}`);
      assert.ok(contrast(MAP_COLOURS[content], box) >= 4.5, `${kind}'s name on ${ground}`);
      // The box's edge is in the name's colour.
      assert.ok(
        contrast(MAP_COLOURS[content], paint(ground)) >= 4.5,
        `${kind}'s edge on ${ground}`,
      );
    }
  }
});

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

test('the edge is under every route’s line and every hotspot, whichever came first', () => {
  const box = { id: 'saved-stops-fill', type: 'fill' };
  for (const isHotspotFirst of [true, false]) {
    const map = mapOn(paint('land'));
    const addBox = () => map.addLayer(box, 'saved-routes-casing');
    addSavedRoutes(map);
    if (isHotspotFirst) addBox();
    keepTrainEdge(map);
    if (!isHotspotFirst) addBox();
    const order = map.getLayersOrder();
    assert.deepEqual(order.slice(1, 4), [TRAIN_EDGE.id, box.id, 'saved-routes-casing']);
  }
});

test('the train lines have an edge on Warm alone, through every switch', () => {
  const map = mapOn(paint('land'));
  keepTrainEdge(map); // The routes are not there yet.
  assert.equal(map.getLayer(TRAIN_EDGE.id), undefined);
  addSavedRoutes(map);
  keepTrainEdge(map);
  assert.equal(edgeShown(map), 'visible');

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
      const shown = width - widthOf(roadWidth(0), zoom);
      if (zoom <= 13.5) assert.ok(shown >= 1.5 && shown <= 1.65, `${line} thin at z${zoom}`);
      if (zoom >= 15) assert.ok(shown >= 2.9, `${line} full at z${zoom}`);
      assert.ok(width <= widthOf(litWidth(2), zoom), `${line} under a lit line at z${zoom}`);
    }
  const opacity = (zoom) => valueOf('line', 'line-opacity', TRAIN_EDGE.paint['line-opacity'], zoom);
  assert.deepEqual([10, 13, 15, 18].map(opacity), [0.55, 0.55, 1, 1]);
});

test('every name reads on what it is written over', () => {
  for (const ground of ['land', 'street', 'road', 'road-soft']) {
    assert.ok(contrast(paint('road-name'), paint(ground)) >= 7, `a road's on ${ground}`);
    assert.ok(contrast(paint('area-name'), paint(ground)) >= 7, `an area's on ${ground}`);
  }
  assert.ok(contrast(paint('park-name'), paint('park')) >= 4.5);
  assert.ok(contrast(paint('house-number'), paint('land')) >= 4.5);
  // Water's names are Monochrome's sizes, 14 px and up, on a white halo.
  assert.ok(contrast(paint('water-name'), paint('halo')) >= 4.5);
});

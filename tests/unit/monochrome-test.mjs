// Monochrome (src/features/routes/map/monochrome.ts): Positron's detail and its gray leaning violet,
// its roads quiet far out (quiet-roads.ts), and a style without OpenFreeMap's tiles left as it is.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/monochrome-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { createPropertyExpression, latest } from '@maplibre/maplibre-gl-style-spec';

import { BASEMAPS, styleToDraw } from '../../src/features/routes/map/basemap.ts';
import { monochromeStyle } from '../../src/features/routes/map/monochrome.ts';
import { quietRoad } from '../../src/features/routes/map/quiet-roads.ts';
import {
  PARK_DOT_ZOOM,
  STREET_DETAIL_ZOOM,
} from '../../src/features/routes/map/street-detail-zoom.ts';
import { MONOCHROME_LEAN } from '../../src/design-system/foundation/monochrome-colours.ts';

const line = (id, cls, extra = {}) => ({
  id,
  type: 'line',
  source: 'openmaptiles',
  'source-layer': 'transportation',
  filter: ['==', ['get', 'class'], cls],
  paint: { 'line-color': '#fff' },
  ...extra,
});

/** Enough of Positron for every addition to find its place. */
const positron = () => ({
  version: 8,
  sources: { openmaptiles: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' } },
  layers: [
    { id: 'background', type: 'background', paint: { 'background-color': 'rgb(242,243,240)' } },
    { id: 'building', type: 'fill', source: 'openmaptiles', 'source-layer': 'building', paint: {} },
    line('tunnel_motorway_casing', 'motorway'),
    line('highway_path', 'path'),
    line('highway_minor', 'minor'),
    line('highway_major_casing', 'primary'),
    line('highway_major_inner', 'primary'),
    line('highway_motorway_bridge_casing', 'motorway'),
    line('highway_motorway_bridge_inner', 'motorway'),
    {
      id: 'label_city',
      type: 'symbol',
      source: 'openmaptiles',
      'source-layer': 'place',
      layout: {},
    },
  ],
});

test("the e2e suites' bare style, with no OpenFreeMap tiles, is left as it is", () => {
  const bare = {
    version: 8,
    sources: {},
    layers: [{ id: 'bg', type: 'background', paint: { 'background-color': '#eeeeee' } }],
  };
  assert.equal(monochromeStyle(bare), bare);
});

test('Positron gets the detail where its layers are, the input untouched', () => {
  const input = positron();
  const before = structuredClone(input);
  const ids = monochromeStyle(input).layers.map((l) => l.id);
  assert.deepEqual(input, before, 'the style handed in is left alone');
  // Underpasses under everything, the bridges in place of Positron's motorway ones, lowest first.
  assert.ok(ids.indexOf('detail-tunnel') < ids.indexOf('tunnel_motorway_casing'));
  assert.ok(!ids.includes('highway_motorway_bridge_casing'));
  assert.ok(ids.indexOf('detail-bridge-1') < ids.indexOf('detail-bridge-4'));
  // The 3D buildings and the arrows before the first label; the places last, rail stations on top.
  assert.ok(ids.indexOf('detail-buildings-3d') < ids.indexOf('label_city'));
  assert.ok(ids.indexOf('detail-one-way') < ids.indexOf('label_city'));
  assert.equal(ids.at(-1), 'detail-rail-stops');
  // No busway of the basemap's own (the owner, 2026-10-15).
  assert.ok(!ids.includes('detail-busway'));
});

test("a gray the palette does not name leans to parabrand/600's hue, keeping its lightness", () => {
  const input = positron();
  // Positron's warm halo on path names: 36 saturated in HSL, yet a gray.
  input.layers.push({
    id: 'highway-name-path',
    type: 'symbol',
    source: 'openmaptiles',
    'source-layer': 'transportation_name',
    paint: { 'text-halo-color': '#f8f4f0' },
  });
  // Positron's blue water names: a colour, not a gray.
  input.layers.push({
    id: 'water_name_point_label',
    type: 'symbol',
    source: 'openmaptiles',
    'source-layer': 'water_name',
    paint: { 'text-color': '#495e91' },
  });
  const styled = monochromeStyle(input);
  const paintOf = (id, property) =>
    styled.layers
      .find((l) => l.id === id)
      .paint[property].match(/[\d.]+/g)
      .map(Number);

  const [haloHue, haloSaturation, haloLightness] = paintOf('highway-name-path', 'text-halo-color');
  assert.ok(Math.abs(haloHue - 252.5) < 0.1, `${haloHue}`);
  assert.equal(haloSaturation, MONOCHROME_LEAN.saturation);
  assert.ok(haloSaturation > 0 && haloSaturation <= 10, 'near-neutral, not a violet');
  assert.ok(Math.abs(haloLightness - 95.7) < 0.2, `${haloLightness}`);

  const [waterHue, waterSaturation] = paintOf('water_name_point_label', 'text-color');
  assert.ok(Math.abs(waterHue - 222.5) < 0.2, `${waterHue}`);
  assert.ok(waterSaturation > 30, `${waterSaturation}`);
});

/** OpenFreeMap's Positron as it is served, so the street's own width and opacity are Positron's. */
const servedPositron = () =>
  JSON.parse(
    readFileSync(new URL('./fixtures/openfreemap-positron-style.json', import.meta.url), 'utf8'),
  );

/** A line layer's paint property at `zoom`, on a road of `roadClass`; the layer's default when unset. */
const paintAt = (layer, property, zoom, roadClass = 'minor') => {
  const spec = latest.paint_line[property];
  const value = layer.paint[property] ?? spec.default;
  const made = createPropertyExpression(value, 'paint', spec);
  assert.equal(made.result, 'success', `${layer.id} ${property}: ${JSON.stringify(made.value)}`);
  return made.value.evaluate({ zoom }, { type: 2, properties: { class: roadClass } });
};

// Figma, "Proposal: Monochrome map colours" (5249:2708), palette C's colour table, written out
// from the page: this holds what Monochrome draws to it, so MONOCHROME_PAINT cannot drift from it.
const PALETTE_C = [
  ['background', 'background-color', '#edecee'],
  ['landuse_residential', 'fill-color', '#edecee'],
  ['park', 'fill-color', '#e6e5e8'],
  ['landcover_wood', 'fill-color', '#dfdfe2'],
  ['water', 'fill-color', '#c4c1cd'],
  ['waterway', 'line-color', '#c4c1cd'],
  ['building', 'fill-color', '#cfcdd8'],
  ['detail-buildings-3d', 'fill-extrusion-color', '#cfcdd8'],
  ['building', 'fill-outline-color', '#bbb8c7'],
  ['highway_minor', 'line-color', '#ffffff'],
  ['detail-street-edge', 'line-color', '#dddce0'],
  ['highway_major_inner', 'line-color', 'hsla(252.5, 6.0%, 100.0%, 1)'],
  ['highway_major_casing', 'line-color', '#dad9dd'],
  ['highway_motorway_casing', 'line-color', '#dad9dd'],
  ['detail-bridge-1-edge', 'line-color', '#aba9b2'],
  ['detail-bridge-1', 'line-color', '#ffffff'],
  ['detail-bridge-4-edge', 'line-color', '#908d9a'],
  ['detail-tunnel', 'line-color', '#e5e4e7'],
  ['tunnel_motorway_inner', 'line-color', '#e5e4e7'],
  ['highway_path', 'line-color', '#bab9c1'],
  ['railway', 'line-color', '#d7d6db'],
  ['railway_transit', 'line-color', '#d7d6db'],
  ['detail-landmarks', 'text-color', '#4f4c57'],
  ['detail-places', 'text-color', '#4f4c57'],
  ['detail-house-numbers', 'text-color', '#868391'],
  ['detail-rail-stops', 'text-color', '#3d5a73'],
];

test("Positron as Monochrome draws palette C's colours: white streets, violet-gray buildings", () => {
  const styled = monochromeStyle(servedPositron());
  for (const [id, property, colour] of PALETTE_C) {
    const layer = styled.layers.find((l) => l.id === id);
    assert.ok(layer, id);
    assert.equal(layer.paint[property], colour, `${id} ${property}`);
  }
});

// ------------------------------------------------------------ quiet roads

const near = (actual, expected, why) =>
  assert.ok(Math.abs(actual - expected) < 0.02, `${why}: ${actual}, not ${expected}`);

test("far out the streets are thinner and fainter, and white at every zoom; from z14 Positron's, edged", () => {
  const served = servedPositron();
  const layerOf = (style, id) => style.layers.find((l) => l.id === id);
  const styled = monochromeStyle(served);
  const street = layerOf(styled, 'highway_minor');
  const positron = layerOf(served, 'highway_minor');

  for (const zoom of [14, 16, 18, 20]) {
    const at = `z${zoom}`;
    near(paintAt(street, 'line-width', zoom), paintAt(positron, 'line-width', zoom), at);
    near(paintAt(street, 'line-opacity', zoom), paintAt(positron, 'line-opacity', zoom), at);
    assert.equal(paintAt(street, 'line-color', zoom).r, 1, `${at}: white`);
  }
  for (const zoom of [11, 12, 13]) {
    const at = `z${zoom}`;
    assert.ok(paintAt(street, 'line-width', zoom) < paintAt(positron, 'line-width', zoom), at);
    assert.ok(paintAt(street, 'line-opacity', zoom) < paintAt(positron, 'line-opacity', zoom), at);
  }
  for (const zoom of [8, 11, 12, 13, 13.5, 13.75]) {
    const { r, g, b } = paintAt(street, 'line-color', zoom);
    assert.deepEqual([r, g, b], [1, 1, 1], `z${zoom}: white, not gray`);
  }
  // The edge comes in over z13.5 to z14.
  const edge = layerOf(styled, 'detail-street-edge');
  assert.equal(edge.minzoom, 13.5);
  assert.equal(paintAt(edge, 'line-opacity', 13.5), 0);
  assert.equal(paintAt(edge, 'line-opacity', 14), 1);
});

test('a tertiary road fades far out; secondary, primary and trunk keep their strength', () => {
  const styled = monochromeStyle(servedPositron());
  for (const id of ['highway_major_casing', 'highway_major_inner']) {
    const road = styled.layers.find((l) => l.id === id);
    for (const zoom of [11, 12, 13]) {
      assert.ok(paintAt(road, 'line-opacity', zoom, 'tertiary') < 1, `${id} z${zoom} tertiary`);
      for (const roadClass of ['secondary', 'primary', 'trunk']) {
        assert.equal(paintAt(road, 'line-opacity', zoom, roadClass), 1, `${id} ${roadClass}`);
      }
    }
    assert.equal(paintAt(road, 'line-opacity', 14, 'tertiary'), 1, `${id} z14 tertiary`);
  }
  // Their names, from z12.2, are Positron's.
  const name = (style) => style.layers.find((l) => l.id === 'highway-name-major');
  assert.equal(name(styled).minzoom, name(servedPositron()).minzoom);
  assert.deepEqual(name(styled).filter, name(servedPositron()).filter);
});

test('a bridge or an underpass fades with its road, and is whole from z14', () => {
  const styled = monochromeStyle(servedPositron());
  const layerOf = (id) => styled.layers.find((l) => l.id === id);
  const decks = styled.layers.filter((l) => /^detail-(bridge|tunnel)/.test(l.id));
  assert.equal(decks.length, 10, 'four levels of bridges and the underpasses, each with its edge');
  const mainRoad = layerOf('highway_major_inner');
  const streetEdge = layerOf('detail-street-edge');
  for (const deck of decks) {
    for (const zoom of [11, 12, 13, 13.5]) {
      const at = `${deck.id} z${zoom}`;
      const tertiary = paintAt(deck, 'line-opacity', zoom, 'tertiary');
      near(tertiary, paintAt(mainRoad, 'line-opacity', zoom, 'tertiary'), `${at} tertiary`);
      assert.ok(paintAt(deck, 'line-opacity', zoom, 'minor') < 1, `${at} street`);
      if (deck.id.endsWith('-edge') && zoom >= 13) {
        // A street's bridge is edged as the street is: from z13.5, never firmer than the street.
        const street = paintAt(streetEdge, 'line-opacity', zoom);
        assert.equal(paintAt(deck, 'line-opacity', zoom, 'minor'), street, `${at} street edge`);
      }
      assert.equal(paintAt(deck, 'line-opacity', zoom, 'motorway'), 1, `${at} motorway`);
      assert.equal(paintAt(deck, 'line-opacity', zoom, 'secondary'), 1, `${at} secondary`);
    }
    for (const roadClass of ['minor', 'service', 'tertiary', 'motorway']) {
      assert.equal(paintAt(deck, 'line-opacity', 14, roadClass), 1, `${deck.id} z14 ${roadClass}`);
    }
  }
});

// ------------------------------------------------------------- wide roads

/** A line layer's width at `zoom` on a road with these `properties`. */
const widthAt = (layer, zoom, properties) => {
  const spec = latest.paint_line['line-width'];
  const made = createPropertyExpression(layer.paint['line-width'], 'paint', spec);
  assert.equal(made.result, 'success', `${layer.id}: ${JSON.stringify(made.value)}`);
  return made.value.evaluate({ zoom }, { type: 2, properties });
};

// Figma, "Proposal: Wide roads and name weight" (5265:2708), option 2's widths table: the white
// fill, and the casing both sides together beyond it. The main roads, as option 1 has them:
const WIDE = [
  [14, 7.5, 2],
  [16, 16, 3],
  [18, 44, 4],
];
// and the secondary and tertiary roads a step under them, with the same casing.
const SECOND = [
  [14, 5.5, 2],
  [16, 10.5, 3],
  [18, 25, 4],
];

test('close in, the main roads are wide and the secondary and tertiary a step under, bridges and underpasses too', () => {
  const served = servedPositron();
  const styled = monochromeStyle(served);
  const layerOf = (style, id) => style.layers.find((l) => l.id === id);
  const pairs = [
    ['highway_motorway_inner', 'highway_motorway_casing', 'motorway', WIDE],
    ['tunnel_motorway_inner', 'tunnel_motorway_casing', 'motorway', WIDE],
    ['highway_major_inner', 'highway_major_casing', 'trunk', WIDE],
    ['highway_major_inner', 'highway_major_casing', 'primary', WIDE],
    ['highway_major_inner', 'highway_major_casing', 'secondary', SECOND],
    ['highway_major_inner', 'highway_major_casing', 'tertiary', SECOND],
    ['detail-bridge-1', 'detail-bridge-1-edge', 'primary', WIDE],
    ['detail-bridge-2', 'detail-bridge-2-edge', 'secondary', SECOND],
    ['detail-bridge-4', 'detail-bridge-4-edge', 'motorway', WIDE],
    ['detail-tunnel', 'detail-tunnel-edge', 'trunk', WIDE],
    ['detail-tunnel', 'detail-tunnel-edge', 'tertiary', SECOND],
  ];
  for (const [fillId, casingId, roadClass, table] of pairs) {
    const fill = layerOf(styled, fillId);
    const casing = layerOf(styled, casingId);
    for (const [zoom, wide, edge] of table) {
      const at = `${fillId} ${roadClass} z${zoom}`;
      near(widthAt(fill, zoom, { class: roadClass }), wide, at);
      near(widthAt(casing, zoom, { class: roadClass }), wide + edge, `${at} casing`);
    }
  }
  // Up to z13, and a ramp at every zoom, are as they were.
  const before = {
    highway_major_inner: layerOf(served, 'highway_major_inner'),
    highway_major_casing: layerOf(served, 'highway_major_casing'),
    highway_motorway_inner: layerOf(served, 'highway_motorway_inner'),
    highway_motorway_casing: layerOf(served, 'highway_motorway_casing'),
  };
  for (const [id, layer] of Object.entries(before)) {
    const now = layerOf(styled, id);
    const roads = id.includes('motorway')
      ? [{ class: 'motorway', ramp: 1 }]
      : [
          { class: 'trunk', ramp: 1 },
          { class: 'secondary', ramp: 1 },
          { class: 'tertiary', ramp: 1 },
        ];
    for (const zoom of [8, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20]) {
      for (const road of roads) {
        const at = `${id} ${JSON.stringify(road)} z${zoom}`;
        near(widthAt(now, zoom, road), widthAt(layer, zoom, road), at);
      }
    }
    const wides = id.includes('motorway') ? ['motorway'] : ['primary', 'secondary', 'tertiary'];
    for (const zoom of [8, 11, 12, 13]) {
      for (const roadClass of wides) {
        const road = { class: roadClass };
        near(widthAt(now, zoom, road), widthAt(layer, zoom, road), `${id} ${roadClass} z${zoom}`);
      }
    }
  }
  // A casing's corners are rounded, so a wide bend does not notch.
  assert.equal(layerOf(styled, 'highway_major_casing').layout['line-join'], 'round');
});

/** A paint property of a fill or an extrusion layer at `zoom`. */
const fillPaintAt = (layer, property, zoom) => {
  const spec = latest[`paint_${layer.type}`][property];
  const made = createPropertyExpression(layer.paint[property], 'paint', spec);
  assert.equal(made.result, 'success', `${layer.id} ${property}: ${JSON.stringify(made.value)}`);
  return made.value.evaluate({ zoom });
};

test('the buildings, flat or raised, come in once the scale bar reads 50 m, fading in over half a zoom', () => {
  const styled = monochromeStyle(servedPositron());
  const layerOf = (id) => styled.layers.find((l) => l.id === id);
  for (const [id, property, full] of [
    ['building', 'fill-opacity', 1],
    ['detail-buildings-3d', 'fill-extrusion-opacity', 0.7],
  ]) {
    const layer = layerOf(id);
    assert.equal(layer.minzoom, STREET_DETAIL_ZOOM, id);
    const at = (zoom) => fillPaintAt(layer, property, STREET_DETAIL_ZOOM + zoom);
    near(at(0), 0, `${id}: none as they start`);
    near(at(0.25), full / 2, `${id}: halfway`);
    near(at(0.5), full, `${id}: in`);
    near(fillPaintAt(layer, property, 20), full, `${id}: z20`);
  }
  // The churches, the small parks and the charging points (the schools and fuel stations are the
  // establishments' from z15) from the street detail's first whole zoom, 17, where a big park's
  // landmark name gives way; the anchors and the rail stations stay sooner.
  assert.equal(layerOf('detail-landmarks-minor').minzoom, PARK_DOT_ZOOM);
  assert.equal(PARK_DOT_ZOOM, 17);
  assert.equal(layerOf('detail-landmarks').minzoom, 15);
  assert.equal(layerOf('detail-rail-stops').minzoom, 13);
});

test('quietRoad changes paint alone: every layer stays, in its place, with all else as it was', () => {
  // One layer out for each in, with its id: monochromeStyle's `.map(quietRoad)` keeps the order
  // and the count of the layers dress() gives it.
  const styled = monochromeStyle(servedPositron());
  for (const layer of [...servedPositron().layers, ...styled.layers]) {
    const quiet = { ...quietRoad(layer) };
    const before = { ...layer };
    delete quiet.paint;
    delete before.paint;
    assert.deepEqual(quiet, before, layer.id);
  }
  assert.deepEqual(
    styled.layers.map(quietRoad).map((l) => l.id),
    styled.layers.map((l) => l.id),
  );
});

test("Dark draws Fiord's roads as Fiord does: the quiet is Monochrome's alone", () => {
  const fiord = JSON.parse(
    readFileSync(new URL('../e2e/fixtures/basemap/fiord.json', import.meta.url), 'utf8'),
  );
  const dark = BASEMAPS.find((b) => b.id === 'fiord');
  const drawn = styleToDraw(dark, structuredClone(fiord), true);
  for (const road of fiord.layers.filter((l) => l.type === 'line')) {
    assert.deepEqual(drawn.layers.find((l) => l.id === road.id).paint, road.paint, road.id);
  }
});

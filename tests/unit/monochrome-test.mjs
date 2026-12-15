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

test("every gray leans to parabrand/600's hue, keeping its lightness; a blue name keeps its own", () => {
  const input = positron();
  // Positron's warm halo on path names: 36 saturated in HSL, yet a gray.
  input.layers.push({
    id: 'highway-name-path',
    type: 'symbol',
    source: 'openmaptiles',
    'source-layer': 'transportation_name',
    paint: { 'text-halo-color': '#f8f4f0' },
  });
  const styled = monochromeStyle(input);
  const paintOf = (id, property) =>
    styled.layers
      .find((l) => l.id === id)
      .paint[property].match(/[\d.]+/g)
      .map(Number);

  const [hue, saturation, lightness] = paintOf('background', 'background-color');
  assert.ok(Math.abs(hue - 252.5) < 0.1, `${hue}`);
  assert.equal(saturation, MONOCHROME_LEAN.saturation);
  assert.ok(saturation > 0 && saturation <= 30, 'a gray, not a violet');
  assert.ok(Math.abs(lightness - 94.7) < 0.2, `${lightness}`);

  const [haloHue, haloSaturation] = paintOf('highway-name-path', 'text-halo-color');
  assert.ok(Math.abs(haloHue - 252.5) < 0.1, `${haloHue}`);
  assert.equal(haloSaturation, MONOCHROME_LEAN.saturation);

  // The rail stations' names, MAP_PAINT's basemap-transit #3d5a73: blue, kept.
  const [railHue, railSaturation] = paintOf('detail-rail-stops', 'text-color');
  assert.ok(Math.abs(railHue - 207.8) < 0.2, `${railHue}`);
  assert.ok(railSaturation > 30, `${railSaturation}`);
});

// ------------------------------------------------------------ quiet roads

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

const near = (actual, expected, why) =>
  assert.ok(Math.abs(actual - expected) < 0.02, `${why}: ${actual}, not ${expected}`);

test("far out the streets are thinner and fainter; from z14 they are Positron's, white and edged", () => {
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
  // Gray up to z13.5, white by z14, and on its way between; the edge comes in over the same half zoom.
  const red = (zoom) => paintAt(street, 'line-color', zoom).r;
  assert.ok(red(13.5) < 0.9, 'z13.5: gray');
  assert.ok(red(13.5) < red(13.75) && red(13.75) < red(14), 'z13.75: between gray and white');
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

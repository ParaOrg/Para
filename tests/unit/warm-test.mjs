// Warm (src/features/studio/drawing/warm.ts), the studio's own map style: Monochrome's drawing in
// the owner's palette, with no gray of Monochrome's left behind, the light rail's tracks a rim
// under a train line at rest, and what Para draws on it told apart from its yellow roads.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/warm-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  createPropertyExpression,
  latest,
  validateStyleMin,
} from '@maplibre/maplibre-gl-style-spec';

import { MAP_COLOURS } from '../../src/design-system/foundation/map-colours.ts';
import { WARM_LEAN, WARM_PAINT } from '../../src/design-system/foundation/warm-colours.ts';
import { MONOCHROME, styleToDraw } from '../../src/features/routes/map/basemap.ts';
import { loadDressings } from '../../src/features/routes/map/dressings-loader.ts';
import { roadWidth } from '../../src/features/routes/map/line-style.ts';
import { STUDIO_BASEMAPS } from '../../src/features/studio/drawing/studio-basemaps.ts';
import { warmStyle } from '../../src/features/studio/drawing/warm.ts';

await loadDressings();

const positron = JSON.parse(
  readFileSync(new URL('./fixtures/basemap-styles/positron.json', import.meta.url), 'utf8'),
);
const monochrome = styleToDraw(MONOCHROME, positron, true);
const [WARM] = STUDIO_BASEMAPS;
const warm = styleToDraw(WARM, positron, true);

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
/** What a line layer paints a feature of `cls` with at `zoom`. */
const lineValue = (value, property, zoom, cls) =>
  createPropertyExpression(value, 'paint', latest.paint_line[property]).value.evaluate(
    { zoom },
    { type: 2, properties: { class: cls } },
  );
const lineColour = (id, cls, zoom = 16) =>
  hexOf(lineValue(layerOf(warm, id).paint['line-color'], 'line-color', zoom, cls));
const widthOf = (value, zoom) => lineValue(value, 'line-width', zoom);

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

test('Warm keeps every layer, zoom and size of Monochrome but the light rail’s', () => {
  const plain = (style) =>
    style.layers
      .filter((l) => !l.id.startsWith('railway_transit'))
      .map(({ paint: _, ...rest }) => rest);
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

test('a train line at rest has a dark rim at every zoom its tracks are drawn, MRT-3’s yellow above all', () => {
  const tracks = layerOf(warm, 'railway_transit');
  assert.equal(tracks.minzoom, 11);
  assert.ok(!warm.layers.some((l) => l.id === 'railway_transit_dashline'));
  for (let zoom = 11; zoom <= 20; zoom += 0.5) {
    const rim = widthOf(tracks.paint['line-width'], zoom) - widthOf(roadWidth(0), zoom);
    assert.ok(rim >= 2, `${rim} px at z${zoom}`);
  }
  const resting = MAP_COLOURS['Map/Rail/MetroRailWayThree/surface-pale'];
  assert.ok(contrast(resting, lineColour('railway_transit', 'transit', 12)) >= 3, 'far out');
  assert.ok(contrast(resting, lineColour('railway_transit', 'transit', 16)) >= 2, 'close in');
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

// Monochrome's own place and road names in the label tiers (src/features/routes/map/basemap-names.ts):
// each name layer's zooms, the places and roads its filter keeps at a zoom, its size and look, all
// valid under the spec, and the other designs left alone.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/basemap-names-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  createPropertyExpression,
  featureFilter,
  latest,
  validateStyleMin,
} from '@maplibre/maplibre-gl-style-spec';

import { BASEMAP_COLOURS } from '../../src/design-system/foundation/basemap-colours.ts';
import { NAME_TIERS } from '../../src/features/routes/map/basemap-name-tiers.ts';
import { tierBasemapNames } from '../../src/features/routes/map/basemap-names.ts';
import { monochromeStyle } from '../../src/features/routes/map/monochrome.ts';

const readStyle = (name) =>
  JSON.parse(
    readFileSync(new URL(`./fixtures/basemap-styles/${name}.json`, import.meta.url), 'utf8'),
  );

/** A map holding `style`'s layers, its setters writing into them as MapLibre's do. */
const standInMap = (style) => {
  const layers = structuredClone(style.layers);
  const byId = (id) => layers.find((l) => l.id === id);
  return {
    style: { ...style, layers },
    getLayer: byId,
    setLayerZoomRange: (id, minzoom, maxzoom) => Object.assign(byId(id), { minzoom, maxzoom }),
    setFilter: (id, filter) => Object.assign(byId(id), { filter }),
    setLayoutProperty: (id, name, value) => {
      const layer = byId(id);
      layer.layout = { ...layer.layout, [name]: value };
    },
    setPaintProperty: (id, name, value) => {
      const layer = byId(id);
      layer.paint = { ...layer.paint, [name]: value };
    },
  };
};

const tiered = () => {
  const map = standInMap(monochromeStyle(readStyle('positron')));
  tierBasemapNames(map);
  return map;
};

const layerOf = (map, id) => map.getLayer(id);

/** Whether `id` keeps a feature of these properties at `zoom` (2: a line, 1: a point). */
const keeps = (layer, zoom, properties, type = 1) =>
  zoom >= layer.minzoom &&
  zoom < (layer.maxzoom ?? 24) &&
  featureFilter(layer.filter, 'filter').filter({ zoom }, { type, properties });

/** A layout property's value for a feature of these properties. */
const valueOf = (layer, name, properties, zoom = 14) =>
  createPropertyExpression(layer.layout[name], 'layout', latest.layout_symbol[name]).value.evaluate(
    { zoom },
    { type: 1, properties },
  );

test('every name layer the tiers name is in Positron, and the result reads as the spec says', () => {
  const map = tiered();
  for (const id of Object.keys(NAME_TIERS)) assert.ok(map.getLayer(id), id);
  const errors = validateStyleMin(map.style).map((e) => e.message);
  assert.deepEqual(errors, []);
});

test('tier 1: the cities from z8 until z15, the important ones larger, all bold on the halo', () => {
  const map = tiered();
  const city = layerOf(map, 'label_city');
  assert.deepEqual([city.minzoom, city.maxzoom], [8, 15]);
  assert.deepEqual(city.layout['text-font'], ['Noto Sans Bold']);
  assert.equal(valueOf(city, 'text-size', { class: 'city', rank: 7 }), 20, 'Quezon City');
  assert.equal(valueOf(city, 'text-size', { class: 'city', rank: 12 }), 17);
  assert.equal(city.paint['text-halo-color'], BASEMAP_COLOURS['Map/Label/halo']);
  assert.equal(city.paint['text-halo-width'], 2);
  for (const id of ['label_city_capital', 'label_town']) {
    const layer = layerOf(map, id);
    assert.deepEqual([layer.minzoom, layer.maxzoom], [8, 15], id);
    assert.deepEqual(layer.layout['text-size'], city.layout['text-size'], id);
  }
});

test('tier 3: the biggest districts from z11, every one from z13, barangays from z14, puroks from z16', () => {
  const areas = layerOf(tiered(), 'label_other');
  const cubao = { class: 'suburb', rank: 13 };
  const smaller = { class: 'suburb', rank: 20 };
  const barangay = { class: 'quarter', rank: 40 };
  const purok = { class: 'neighbourhood', rank: 60 };
  assert.ok(!keeps(areas, 10, cubao), 'not before z11');
  assert.ok(keeps(areas, 11, cubao));
  assert.ok(!keeps(areas, 12, smaller));
  assert.ok(keeps(areas, 13, smaller));
  assert.ok(!keeps(areas, 13, barangay));
  assert.ok(keeps(areas, 14, barangay));
  assert.ok(!keeps(areas, 15, purok));
  assert.ok(keeps(areas, 16, purok));
  assert.ok(!keeps(areas, 14, { class: 'town', rank: 10 }), 'a town is tier 1');
  assert.equal(valueOf(areas, 'text-size', cubao), 13);
  assert.equal(valueOf(areas, 'text-size', purok), 11);
  assert.equal(areas.layout['text-transform'], 'uppercase');
  assert.equal(areas.paint['text-color'], BASEMAP_COLOURS['Map/Label/District/content']);
});

test('roads: motorways and trunks from z12, primary and secondary from z13, tertiary z15, streets z16', () => {
  const map = tiered();
  const major = layerOf(map, 'highway-name-major');
  const minor = layerOf(map, 'highway-name-minor');
  const road = (cls) => ({ class: cls, name: 'EDSA' });
  assert.ok(keeps(major, 12, road('trunk'), 2));
  assert.ok(!keeps(major, 12, road('primary'), 2));
  assert.ok(keeps(major, 13, road('secondary'), 2));
  assert.ok(!keeps(major, 15, road('tertiary'), 2), 'tertiary is a street name now');
  assert.ok(!keeps(minor, 14, road('tertiary'), 2));
  assert.ok(keeps(minor, 15, road('tertiary'), 2));
  assert.ok(!keeps(minor, 15, road('minor'), 2));
  assert.ok(keeps(minor, 16, road('service'), 2));
  assert.equal(valueOf(major, 'text-size', road('trunk')), 11);
  assert.equal(valueOf(minor, 'text-size', road('minor')), 10);
  assert.equal(valueOf(major, 'symbol-sort-key', road('motorway')), 0, 'a motorway first');
  assert.equal(valueOf(major, 'symbol-sort-key', road('primary')), 1);
  assert.equal(major.paint['text-color'], BASEMAP_COLOURS['Map/Label/Street/content-major']);
  assert.equal(minor.paint['text-color'], BASEMAP_COLOURS['Map/Label/Street/content-minor']);
});

test('a design without Monochrome is left as it is: the photo labels Satellite paints keep theirs', () => {
  const positron = readStyle('positron');
  const map = standInMap(positron);
  tierBasemapNames(map);
  assert.deepEqual(map.style.layers, positron.layers);
});

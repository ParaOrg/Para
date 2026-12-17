// Monochrome's own place and road names in the label tiers (src/features/routes/map/basemap-names.ts,
// basemap-name-tiers.ts), in the style the map is made with once their chunk is in
// (dressings-loader.ts): each name layer's zooms, the places and roads its filter keeps at a zoom,
// its size and look, the numbered barangays left unnamed, the road names placed before the area
// names, all valid under the spec, and the other designs left alone.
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
import { MONOCHROME_PAINT } from '../../src/design-system/foundation/monochrome-colours.ts';
import { BASEMAPS, MONOCHROME, styleToDraw } from '../../src/features/routes/map/basemap.ts';
import { NAME_TIERS } from '../../src/features/routes/map/basemap-name-tiers.ts';
import { loadDressings } from '../../src/features/routes/map/dressings-loader.ts';

const readStyle = (name) =>
  JSON.parse(
    readFileSync(new URL(`./fixtures/basemap-styles/${name}.json`, import.meta.url), 'utf8'),
  );

/** Each design's style as the map is made with it, its Location Labels shown. */
const drawn = (b, name = b.id) => styleToDraw(b, readStyle(name), true);
const untiered = Object.fromEntries(BASEMAPS.map((b) => [b.id, drawn(b)]));
await loadDressings();

/** Monochrome as the map is made with it, its names in their tiers. */
const tiered = () => {
  const style = drawn(MONOCHROME);
  return { style, getLayer: (id) => style.layers.find((l) => l.id === id) };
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

test('before their chunk is in, Monochrome keeps the names Positron gives it, in Livvic', () => {
  // A city in SemiBold, as on every design (map-fonts.ts).
  assert.deepEqual(
    untiered[MONOCHROME.id].layers.find((l) => l.id === 'label_city').layout['text-font'],
    ['Livvic SemiBold', 'Noto Sans Bold'],
  );
});

test('every name layer the tiers name is in Positron, and the result reads as the spec says', () => {
  const map = tiered();
  for (const id of Object.keys(NAME_TIERS)) assert.ok(map.getLayer(id), id);
  const errors = validateStyleMin(map.style).map((e) => e.message);
  assert.deepEqual(errors, []);
});

test('tier 1: the cities from z8 until z15, the important ones larger, all SemiBold on the halo', () => {
  const map = tiered();
  const city = layerOf(map, 'label_city');
  assert.deepEqual([city.minzoom, city.maxzoom], [8, 15]);
  assert.deepEqual(city.layout['text-font'], ['Livvic SemiBold', 'Noto Sans Bold']);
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

test('tier 3: the biggest districts from z11, every one from z13, barangays from z15, puroks from z16', () => {
  const areas = layerOf(tiered(), 'label_other');
  const cubao = { class: 'suburb', rank: 13 };
  const smaller = { class: 'suburb', rank: 20 };
  const barangay = { class: 'quarter', rank: 40, name: 'Gagalangin' };
  const purok = { class: 'neighbourhood', rank: 60 };
  assert.ok(!keeps(areas, 10, cubao), 'not before z11');
  assert.ok(keeps(areas, 11, cubao));
  assert.ok(!keeps(areas, 12, smaller));
  assert.ok(keeps(areas, 13, smaller));
  assert.ok(!keeps(areas, 14, barangay));
  assert.ok(keeps(areas, 15, barangay));
  assert.ok(!keeps(areas, 15, purok));
  assert.ok(keeps(areas, 16, purok));
  assert.ok(!keeps(areas, 14, { class: 'town', rank: 10 }), 'a town is tier 1');
  assert.ok(!keeps(areas, 14, { class: 'village', rank: 10 }), 'a village has its own layer');
  assert.equal(valueOf(areas, 'text-size', cubao), 13);
  assert.equal(valueOf(areas, 'text-size', barangay), 13);
  assert.equal(valueOf(areas, 'text-size', purok), 11);
  assert.equal(areas.layout['text-transform'], 'uppercase');
  assert.equal(areas.paint['text-color'], BASEMAP_COLOURS['Map/Label/District/content']);
});

test('every other place the areas layer names is tier 5, from z16: a hamlet, a locality, an island', () => {
  const areas = layerOf(tiered(), 'label_other');
  for (const place of [
    'hamlet',
    'isolated_dwelling',
    'locality',
    'island',
    'province',
    'borough',
  ]) {
    const properties = { class: place, rank: 5 };
    assert.ok(!keeps(areas, 15, properties), `no ${place} before z16`);
    assert.ok(keeps(areas, 16, properties), place);
    assert.equal(valueOf(areas, 'text-size', properties), 11, place);
  }
});

test('a village is a barangay out of town: from z15, in the districts\u2019 look', () => {
  const map = tiered();
  const village = layerOf(map, 'label_village');
  const areas = layerOf(map, 'label_other');
  assert.equal(village.minzoom, 15);
  assert.ok(keeps(village, 15, { class: 'village', rank: 10, name: 'Pulo' }));
  assert.ok(!keeps(village, 14, { class: 'village', rank: 10, name: 'Pulo' }));
  assert.ok(!keeps(village, 15, { class: 'town', rank: 10, name: 'Pulo' }), 'a village alone');
  assert.equal(village.layout['text-size'], 13);
  for (const name of ['text-font', 'text-transform', 'text-letter-spacing'])
    assert.deepEqual(village.layout[name], areas.layout[name], name);
  for (const name of ['text-color', 'text-halo-color', 'text-halo-width'])
    assert.deepEqual(village.paint[name], areas.paint[name], name);
});

test('roads: motorways and trunks from z12, primary and secondary from z13, tertiary z14, streets z15', () => {
  const map = tiered();
  const major = layerOf(map, 'highway-name-major');
  const minor = layerOf(map, 'highway-name-minor');
  const road = (cls) => ({ class: cls, name: 'EDSA' });
  assert.ok(keeps(major, 12, road('trunk'), 2));
  assert.ok(!keeps(major, 12, road('primary'), 2));
  assert.ok(keeps(major, 13, road('secondary'), 2));
  assert.ok(!keeps(major, 15, road('tertiary'), 2), 'tertiary is a street name now');
  assert.ok(!keeps(minor, 13, road('tertiary'), 2));
  assert.ok(keeps(minor, 14, road('tertiary'), 2));
  assert.ok(!keeps(minor, 14, road('minor'), 2));
  assert.ok(keeps(minor, 15, road('minor'), 2));
  assert.ok(keeps(minor, 15, road('service'), 2));
  assert.equal(valueOf(major, 'text-size', road('trunk')), 12);
  assert.equal(valueOf(minor, 'text-size', road('minor')), 11);
  // Livvic Medium, a pixel larger; the cities and the districts in SemiBold, the top tier.
  for (const layer of [major, minor])
    assert.deepEqual(layer.layout['text-font'], ['Livvic Medium', 'Noto Sans Regular'], layer.id);
  assert.deepEqual(layerOf(map, 'label_other').layout['text-font'], [
    'Livvic SemiBold',
    'Noto Sans Bold',
  ]);
  assert.equal(valueOf(major, 'symbol-sort-key', road('motorway')), 0, 'a motorway first');
  assert.equal(valueOf(major, 'symbol-sort-key', road('primary')), 1);
  assert.equal(major.paint['text-color'], BASEMAP_COLOURS['Map/Label/Street/content-major']);
  assert.equal(minor.paint['text-color'], BASEMAP_COLOURS['Map/Label/Street/content-minor']);
});

test('a barangay named only by its number is not named; one with a name of its own is', () => {
  const map = tiered();
  const areas = layerOf(map, 'label_other');
  const village = layerOf(map, 'label_village');
  const place = (name, cls = 'quarter', more = {}) => ({ class: cls, rank: 40, name, ...more });
  for (const name of ['Barangay 165', 'Barangay 663-A', 'Barangay 1']) {
    assert.ok(!keeps(areas, 16, place(name)), name);
    assert.ok(!keeps(areas, 16, place(name, 'neighbourhood')), `${name}, a neighbourhood`);
    assert.ok(!keeps(village, 16, place(name, 'village')), `${name}, a village`);
  }
  // As the label writes it: the English name first.
  assert.ok(!keeps(areas, 16, place('Barangay 1', 'quarter', { name_en: 'Barangay 20' })));
  assert.ok(keeps(areas, 16, place('Barangay 20', 'quarter', { name_en: 'Gagalangin' })));
  for (const name of ['Gagalangin', 'Intramuros', 'Barangay', 'Barangay ', 'Barangay San Jose']) {
    assert.ok(keeps(areas, 16, place(name)), name);
    assert.ok(keeps(village, 16, place(name, 'village')), `${name}, a village`);
  }
  assert.ok(keeps(areas, 16, { class: 'quarter', rank: 40 }), 'a place without a name');
  // The districts keep theirs.
  for (const name of ['Tondo', 'Sampaloc'])
    assert.ok(keeps(areas, 13, place(name, 'suburb')), name);
});

test('the road names are placed before the area names, and the cities before both', () => {
  const ids = tiered().style.layers.map((l) => l.id);
  const at = (id) => ids.indexOf(id);
  // MapLibre places the top layer's names first: the later in the style, the sooner placed.
  for (const area of ['label_other', 'label_village']) {
    assert.ok(at(area) < at('highway-name-minor'), `${area} under the streets`);
    assert.ok(at(area) < at('highway-name-major'), `${area} under the main roads`);
    assert.ok(at(area) > at('highway-name-path'), `${area} over the footpaths`);
    for (const city of ['label_town', 'label_city', 'label_city_capital'])
      assert.ok(at(city) > at('highway-name-major'), city);
  }
  assert.deepEqual(
    ids.filter((id) => id.startsWith('label_') || id.startsWith('highway-name-')),
    [
      'highway-name-path',
      'label_other',
      'label_village',
      'highway-name-minor',
      'highway-name-major',
      'label_town',
      'label_state',
      'label_city',
      'label_city_capital',
      'label_country_3',
      'label_country_2',
      'label_country_1',
    ],
  );
  // Every other design keeps its names in its own order.
  const nameOrder = (style) => style.layers.filter((l) => l.type === 'symbol').map((l) => l.id);
  for (const b of BASEMAPS.filter((b) => b !== MONOCHROME))
    assert.deepEqual(nameOrder(drawn(b)), nameOrder(untiered[b.id]), b.label);
});

const luminance = (hex) => {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

// The names are small (11 to 13 px) and the gray ground took them in, so each holds WCAG's
// enhanced 7:1 on the ground and on a white street, darkest first: the main roads, the streets,
// the districts and barangays, then the italic places (monochrome.ts) the lightest.
test('every Monochrome name holds 7:1 on the ground and on a white street, in its tier order', () => {
  const ground = MONOCHROME_PAINT['Paint/basemap-land'];
  const street = MONOCHROME_PAINT['Paint/basemap-street'];
  const names = [
    BASEMAP_COLOURS['Map/Label/Street/content-major'],
    BASEMAP_COLOURS['Map/Label/Street/content-minor'],
    BASEMAP_COLOURS['Map/Label/District/content'],
    MONOCHROME_PAINT['Paint/basemap-place-name'],
  ];
  assert.equal(BASEMAP_COLOURS['Map/Label/halo'], ground, 'the halo is the ground');
  for (const name of names) {
    assert.ok(contrast(name, ground) >= 7, `${name} on the ground`);
    assert.ok(contrast(name, street) >= 7, `${name} on a white street`);
  }
  for (let i = 1; i < names.length; i += 1)
    assert.ok(luminance(names[i - 1]) < luminance(names[i]), `${names[i - 1]} before ${names[i]}`);
});

test('the other designs keep their names: Coloured, Dark, and the photo labels Satellite paints', () => {
  // Their names as they were before the chunk came in (in Livvic, as every design's are):
  // Coloured's palette only recolours them.
  const names = (style) =>
    style.layers
      .filter((l) => l.type === 'symbol')
      .map(({ id, minzoom, maxzoom, filter, layout }) => ({
        id,
        minzoom,
        maxzoom,
        filter,
        layout,
      }));
  for (const b of BASEMAPS.filter((b) => b !== MONOCHROME))
    assert.deepEqual(names(drawn(b)), names(untiered[b.id]), b.label);
  const fiord = drawn(BASEMAPS.find((b) => b.id === 'fiord'));
  assert.ok(
    fiord.layers.every((l) => !(l.id in NAME_TIERS)),
    'Dark names its layers otherwise',
  );
  const satellite = {
    id: 'satellite',
    label: 'Satellite',
    url: MONOCHROME.url,
    imagery: { tiles: 'https://photo.example/{z}/{x}/{y}', attribution: '', isLabelled: true },
  };
  const photo = drawn(satellite, 'positron');
  const city = photo.layers.find((l) => l.id === 'label_city');
  assert.deepEqual(city.layout, {
    ...readStyle('positron').layers.find((l) => l.id === 'label_city').layout,
    'text-font': ['Livvic SemiBold', 'Noto Sans Bold'],
  });
});

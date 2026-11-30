// The establishments the map draws from the basemap's own places (src/features/routes/map/
// establishments.ts, establishment-kinds.ts): which places each tier's layer takes, which marker
// and colour each place gets, that a design's own place labels give them up, and that every
// family's colour holds against the light grounds and under a white glyph.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/establishments-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';

import {
  Color,
  createPropertyExpression,
  featureFilter,
  latest,
} from '@maplibre/maplibre-gl-style-spec';

import { drawEstablishmentExtras } from '../../src/features/routes/map/establishment-extra.ts';
import {
  ESTABLISHMENT_KINDS,
  FAMILY_COLOUR,
  MALL_ZOOM,
  TIER_ZOOM,
} from '../../src/features/routes/map/establishment-kinds.ts';
import { ESTABLISHMENT_ANCHOR } from '../../src/features/routes/map/establishment-loader.ts';
import { EVERYDAY_PLACE_LAYOUT } from '../../src/features/routes/map/establishment-spacing.ts';
import {
  addEstablishmentLayers,
  establishmentLayer,
  withEstablishments,
} from '../../src/features/routes/map/establishments.ts';
import { RAIL_STOPS } from '../../src/features/routes/map/monochrome.ts';

/** A place as the tiles give it: OpenMapTiles' class and subclass, a name and a rank. */
const place = (klass, subclass = klass) => ({
  type: 1,
  properties: { class: klass, subclass, name: 'A place', rank: 3 },
});

const takes = (tier, feature, zoom = 18) =>
  featureFilter(establishmentLayer(tier).filter, 'filter').filter({ zoom }, feature);

const evaluate = (layer, group, property, feature, zoom = 18) => {
  const spec = latest[`${group}_symbol`][property];
  const made = createPropertyExpression(layer[group][property], group, spec);
  assert.equal(made.result, 'success', `${property}: ${JSON.stringify(made.value)}`);
  return made.value.evaluate({ zoom }, feature);
};

test('the kinds never overlap: a class or subclass is one kind, and a kind is matched one way', () => {
  for (const key of ['classes', 'subclasses']) {
    const values = ESTABLISHMENT_KINDS.flatMap((kind) => kind[key] ?? []);
    assert.equal(new Set(values).size, values.length, `a repeated value in ${key}`);
  }
  for (const kind of ESTABLISHMENT_KINDS) {
    assert.ok(!(kind.classes && kind.subclasses), `${kind.glyph} has both`);
  }
});

test('each place goes to its tier alone, with its marker and its family colour', () => {
  const cases = [
    [place('shop', 'mall'), 0, 'establishment-shop', 'shopping'],
    [place('grocery', 'department_store'), 1, 'establishment-shop', 'shopping'],
    [place('hospital', 'hospital'), 1, 'establishment-hospital', 'health'],
    [place('atm'), 2, 'establishment-atm', 'money'],
    [place('shop', 'chemist'), 2, 'establishment-pharmacy', 'health'],
    [place('shop', 'general'), 2, 'establishment-convenience', 'shopping'],
    [place('fuel', 'fuel'), 2, 'establishment-fuel', 'transport'],
    [place('police'), 2, 'establishment-police', 'safety'],
    [place('hospital', 'clinic'), 3, 'establishment-doctor', 'health'],
    [place('fast_food', 'food_court'), 3, 'establishment-fast-food', 'food'],
    [place('toilets'), 3, 'establishment-toilet', 'services'],
  ];
  for (const [feature, tier, image, family] of cases) {
    const at = feature.properties.subclass;
    for (const t of [0, 1, 2, 3]) assert.equal(takes(t, feature), t === tier, `${at} in tier ${t}`);
    const layer = establishmentLayer(tier);
    assert.equal(evaluate(layer, 'layout', 'icon-image', feature).toString(), image, at);
    assert.equal(
      evaluate(layer, 'paint', 'text-color', feature).toString(),
      Color.parse(FAMILY_COLOUR[family]).toString(),
      at,
    );
  }
});

test('not ours: a station, a bus stop, a hotel, a charging point, a nursing home, a nameless ATM', () => {
  const nameless = { type: 1, properties: { class: 'atm', subclass: 'atm' } };
  for (const feature of [
    place('railway', 'station'),
    place('bus', 'bus_stop'),
    place('lodging', 'hotel'),
    place('fuel', 'charging_station'),
    place('hospital', 'nursing_home'),
    nameless,
  ]) {
    for (const t of [0, 1, 2, 3]) assert.equal(takes(t, feature), false, JSON.stringify(feature));
  }
});

test('every tier: the marker full size and its name together, from the tier’s zoom', () => {
  const places = [
    [0, place('shop', 'mall')],
    [1, place('grocery', 'department_store')],
    [2, place('atm')],
    [3, place('cafe')],
  ];
  for (const [tier, feature] of places) {
    const layer = establishmentLayer(tier);
    const at = TIER_ZOOM[tier];
    assert.equal(layer.minzoom, at);
    assert.equal(takes(tier, feature, at), true);
    assert.equal(evaluate(layer, 'layout', 'text-field', feature, at).toString(), 'A place');
    assert.equal('icon-size' in layer.layout, false, `tier ${tier}: MapLibre's full size, 1`);
  }
});

test('a big place keeps its marker without its name; an everyday place gives way, with room', () => {
  for (const tier of [0, 1]) {
    const { layout } = establishmentLayer(tier);
    assert.equal(layout['text-optional'], true, `tier ${tier}: a name that won't fit goes alone`);
    assert.equal('icon-padding' in layout, false, `tier ${tier}: MapLibre's default room`);
  }
  for (const tier of [2, 3]) {
    const { layout } = establishmentLayer(tier);
    assert.equal(layout['text-optional'], false, `tier ${tier}: shown only with its name`);
    assert.equal(layout['icon-padding'], 30, `tier ${tier}: about 12 to 15 places a screen`);
  }
  assert.deepEqual(EVERYDAY_PLACE_LAYOUT, { 'icon-padding': 30, 'text-optional': false });
});

test('the markers first show where they did: the malls and the big places, then the errands, then the rest', () => {
  assert.equal(MALL_ZOOM, 14);
  assert.deepEqual(TIER_ZOOM, { 0: MALL_ZOOM, 1: 14, 2: 15, 3: 16 });
});

/** A map that keeps its layers' order, as MapLibre's addLayer and moveLayer make it. */
const orderedMap = (style) => {
  const ids = style.layers.map((l) => l.id);
  const at = (before) => (before === undefined ? ids.length : ids.indexOf(before));
  return {
    ids,
    getStyle: () => style,
    getSource: (id) => (id in style.sources ? style.sources[id] : undefined),
    getLayer: (id) => (ids.includes(id) ? { id } : undefined),
    setFilter: () => {},
    addSource: () => {},
    addLayer: (layer, before) => ids.splice(at(before), 0, layer.id),
    moveLayer: (id, before) => {
      ids.splice(ids.indexOf(id), 1);
      ids.splice(at(before), 0, id);
    },
    on: () => {},
  };
};

test('on the map, rail station names are placed before every establishment, and pawnshops after the malls', () => {
  const map = orderedMap({
    version: 8,
    sources: { openmaptiles: { type: 'vector', url: 'https://tiles.example/planet' } },
    layers: [{ id: 'background', type: 'background' }, RAIL_STOPS, ESTABLISHMENT_ANCHOR],
  });
  addEstablishmentLayers(map);
  drawEstablishmentExtras(map);
  // MapLibre places the top layer's symbols first: the later in this list, the sooner placed.
  assert.deepEqual(map.ids, [
    'background',
    'establishments-3',
    'establishments-2',
    'establishments-1',
    'establishments-extra',
    'establishments-0',
    RAIL_STOPS.id,
    ESTABLISHMENT_ANCHOR.id,
  ]);
});

test("a design's place labels give the establishments up, and theirs are drawn last", () => {
  const style = {
    version: 8,
    sources: { openmaptiles: { type: 'vector', url: 'https://tiles.example/planet' } },
    layers: [
      { id: 'background', type: 'background' },
      {
        id: 'detail-places',
        type: 'symbol',
        source: 'openmaptiles',
        'source-layer': 'poi',
        filter: ['==', ['geometry-type'], 'Point'],
      },
      RAIL_STOPS,
    ],
  };
  const drawn = withEstablishments(style);
  assert.deepEqual(
    drawn.layers.map((l) => l.id),
    [
      'background',
      'detail-places',
      'establishments-3',
      'establishments-2',
      'establishments-1',
      'establishments-0',
      RAIL_STOPS.id,
    ],
  );
  const places = featureFilter(drawn.layers[1].filter, 'filter');
  assert.equal(places.filter({ zoom: 17 }, place('atm')), false, 'the ATM is ours now');
  assert.equal(places.filter({ zoom: 17 }, place('shop', 'mall')), false, 'so is the mall');
  assert.equal(places.filter({ zoom: 17 }, place('lodging', 'hotel')), true, 'the hotel is not');
  const photo = { version: 8, sources: {}, layers: [] };
  assert.equal(withEstablishments(photo), photo, 'a style without the tiles is left alone');
  // Coloured's ranked place layer, as Liberty has it: an icon by the place's class.
  const liberty = {
    ...style,
    layers: [
      ...style.layers,
      {
        id: 'poi_r1',
        type: 'symbol',
        source: 'openmaptiles',
        'source-layer': 'poi',
        layout: {
          'icon-image': ['match', ['get', 'subclass'], ['florist'], 'x', ['get', 'class']],
        },
      },
    ],
  };
  assert.equal(withEstablishments(liberty), liberty, 'Coloured keeps its own place icons');
});

test('every glyph has its file and its licence', () => {
  const icons = new URL('../../src/features/routes/map/establishment-icons/', import.meta.url);
  for (const { glyph } of ESTABLISHMENT_KINDS) {
    const set = glyph === 'atm' ? 'temaki' : 'maki';
    assert.ok(existsSync(new URL(`${set}/${glyph}.svg`, icons)), glyph);
  }
  assert.ok(existsSync(new URL('maki/LICENSE.txt', icons)));
  assert.ok(existsSync(new URL('temaki/LICENSE.md', icons)));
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

test('each family holds 3:1 on the light grounds and its white glyph and name halo 4.5:1', () => {
  // Monochrome's ground (Positron's) and a building on it, and Coloured's ground (daylight.ts).
  const grounds = { monochrome: '#f2f3f0', building: '#e0e0db', coloured: '#f7f3eb' };
  for (const [family, colour] of Object.entries(FAMILY_COLOUR)) {
    for (const [name, ground] of Object.entries(grounds)) {
      assert.ok(contrast(colour, ground) >= 3, `${family} on ${name}`);
    }
    assert.ok(contrast(colour, '#ffffff') >= 4.5, `${family} under white`);
  }
});

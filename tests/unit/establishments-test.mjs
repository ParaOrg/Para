// The establishments the map draws from the basemap's own places (src/features/routes/map/
// establishments.ts, establishment-kinds.ts): which places each tier's layer takes, which marker
// and colour each place gets, that a design's own place labels give them up, and that every
// family's colour holds in its white rim and under its white glyph, and its name on its halo; and
// that their layers are in the same order after a design switch as on a map opened on that design.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/establishments-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';

import {
  Color,
  createPropertyExpression,
  featureFilter,
  latest,
} from '@maplibre/maplibre-gl-style-spec';

import { BASEMAP_COLOURS } from '../../src/design-system/foundation/basemap-colours.ts';
import { MAP_PAINT } from '../../src/design-system/foundation/map-colours.ts';
import {
  BASEMAPS,
  COLOUR,
  MONOCHROME,
  applyBasemap,
  styleToDraw,
} from '../../src/features/routes/map/basemap.ts';
import { drawEstablishmentExtras } from '../../src/features/routes/map/establishment-extra.ts';
import { FAMILY_COLOUR } from '../../src/features/routes/map/establishment-families.ts';
import {
  ESTABLISHMENT_KINDS,
  MALL_ZOOM,
  TIER_ZOOM,
} from '../../src/features/routes/map/establishment-kinds.ts';
import { BARANGAY_NAMES } from '../../src/features/routes/map/basemap-name-tiers.ts';
import { loadDressings } from '../../src/features/routes/map/dressings-loader.ts';
import { ESTABLISHMENT_ANCHOR } from '../../src/features/routes/map/establishment-loader.ts';
import { FAMILY_TEXT_COLOUR } from '../../src/features/routes/map/establishment-name-colour.ts';
import { EVERYDAY_PLACE_LAYOUT } from '../../src/features/routes/map/establishment-spacing.ts';
import {
  addEstablishmentLayers,
  establishmentLayer,
  withEstablishments,
} from '../../src/features/routes/map/establishments.ts';
import { RAIL_STOPS } from '../../src/features/routes/map/monochrome.ts';
import { SCALE_RULE_LAT } from '../../src/features/routes/map/saved-hotspots-labels.ts';
import { STREET_DETAIL_ZOOM } from '../../src/features/routes/map/street-detail-zoom.ts';
import { TERMINAL_SOURCE } from '../../src/features/routes/map/terminal-points.ts';
import { metresPerPixel, SCALE_PX } from '../../src/shared/utils/geo.ts';

// The establishments' chunk (establishment-drawing.ts) as the page loads it, the terminals with
// it. Their markers' glyphs are imported as `.svg?raw`, which only Vite reads: here each is an empty
// module, as the stand-in map below has every image already. The terminals' file is never read:
// its fetch stays pending, and the layer empty.
registerHooks({
  resolve: (specifier, context, next) =>
    specifier.endsWith('.svg?raw')
      ? { url: 'data:text/javascript,export default "";', shortCircuit: true }
      : next(specifier, context),
});
globalThis.fetch = () => new Promise(() => {});
const { addEstablishmentLayers: drawEveryPlace } =
  await import('../../src/features/routes/map/establishment-drawing.ts');
// Monochrome's dressings, its names in their tiers (basemap-names.ts), as the page awaits them
// before it makes the map: the order below is the one the map draws.
await loadDressings();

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
    [place('school'), 2, 'establishment-school', 'education'],
    [place('grocery', 'supermarket'), 2, 'establishment-grocery', 'shopping'],
    [place('police'), 2, 'establishment-police', 'safety'],
    // Label tier 5 from the street detail: the banks, pharmacies and convenience stores, and the rest.
    [place('atm'), 3, 'establishment-atm', 'money'],
    [place('bank'), 3, 'establishment-bank', 'money'],
    [place('shop', 'chemist'), 3, 'establishment-pharmacy', 'health'],
    [place('shop', 'general'), 3, 'establishment-convenience', 'shopping'],
    [place('fuel', 'fuel'), 2, 'establishment-fuel', 'transport'],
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
      Color.parse(FAMILY_TEXT_COLOUR[family]).toString(),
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

test('every tier: the marker and its name together, from the tier’s zoom, sized by its label tier', () => {
  // [tier, a place of it, its label tier's name size, its marker's scale, either side of it]
  const places = [
    [0, place('shop', 'mall'), 15, 1.2, true],
    [1, place('grocery', 'department_store'), 13, 1, false],
    [2, place('school'), 13, 1, false],
    [3, place('cafe'), 12, 0.8, false],
  ];
  for (const [tier, feature, textSize, iconSize, isEitherSide] of places) {
    const layer = establishmentLayer(tier);
    const at = TIER_ZOOM[tier];
    assert.equal(layer.minzoom, at);
    assert.equal(takes(tier, feature, at), true);
    assert.equal(evaluate(layer, 'layout', 'text-field', feature, at).toString(), 'A place');
    assert.equal(layer.layout['text-size'], textSize, `tier ${tier}`);
    assert.equal(layer.layout['icon-size'], iconSize, `tier ${tier}`);
    assert.deepEqual(layer.layout['text-font'], ['Livvic Medium', 'Noto Sans Regular']);
    assert.equal('text-variable-anchor' in layer.layout, isEitherSide, `tier ${tier}`);
    assert.equal(layer.paint['text-halo-width'], 1.5);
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

test('the malls and the big places show from z14, the errands from z15, the rest once the scale bar reads 50 m', () => {
  assert.equal(MALL_ZOOM, 14);
  assert.deepEqual(TIER_ZOOM, { 0: MALL_ZOOM, 1: 14, 2: 15, 3: STREET_DETAIL_ZOOM });
  // Over Metro Manila the scale bar's 100 px cover 100 m there; closer in, less, and it reads 50 m.
  assert.ok(Math.abs(STREET_DETAIL_ZOOM - 16.21) < 0.005, `${STREET_DETAIL_ZOOM}`);
  assert.ok(Math.abs(metresPerPixel(SCALE_RULE_LAT, STREET_DETAIL_ZOOM) * SCALE_PX - 100) < 1e-6);
});

/**
 * The designs' style files, as small as the dressings and the establishments take them: the
 * basemap's tiles, a place label, and Coloured's places by an icon of their own (Liberty's).
 */
const TILES = { openmaptiles: { type: 'vector', url: 'https://tiles.example/planet' } };
const placeLabel = { id: 'poi', type: 'symbol', source: 'openmaptiles', 'source-layer': 'poi' };
const plainStyle = () => ({
  version: 8,
  sources: TILES,
  layers: [{ id: 'background', type: 'background' }, placeLabel],
});
const DARK = BASEMAPS.find((b) => b.id === 'fiord');
const STYLE_FILES = {
  [MONOCHROME.url]: plainStyle,
  [DARK.url]: plainStyle,
  [COLOUR.url]: () => ({
    ...plainStyle(),
    layers: [
      ...plainStyle().layers,
      { ...placeLabel, id: 'poi_r1', layout: { 'icon-image': ['get', 'class'] } },
    ],
  }),
};

/**
 * A map that keeps its style as MapLibre does: its layers' order as addLayer and moveLayer make
 * it, its sources, and a design switch through setStyle's transformStyle, with the design's file
 * from STYLE_FILES. `styledata()` runs what listens for it; `moves` counts moveLayer's calls.
 */
const orderedMap = (style) => {
  let sources = { ...style.sources };
  let layers = [...style.layers];
  const listeners = [];
  const at = (before) =>
    before === undefined ? layers.length : layers.findIndex((l) => l.id === before);
  const map = {
    get ids() {
      return layers.map((l) => l.id);
    },
    moves: 0,
    getStyle: () => ({ version: 8, sources, layers }),
    getLayersOrder: () => map.ids,
    getSource: (id) => sources[id],
    // As MapLibre's StyleLayer, which names its source layer `sourceLayer`.
    getLayer: (id) => {
      const layer = layers.find((l) => l.id === id);
      return layer && { ...layer, sourceLayer: layer['source-layer'] };
    },
    setFilter: () => {},
    addSource: (id, source) => {
      sources = { ...sources, [id]: source };
    },
    removeSource: (id) => {
      sources = Object.fromEntries(Object.entries(sources).filter(([key]) => key !== id));
    },
    addLayer: (layer, before) => layers.splice(at(before), 0, layer),
    // The establishments add through the style, unchecked, then lay it out (unchecked-adds.ts).
    style: { addLayer: (layer, before) => map.addLayer(layer, before) },
    _update: () => map,
    moveLayer: (id, before) => {
      map.moves += 1;
      const layer = layers.find((l) => l.id === id);
      layers = layers.filter((l) => l !== layer);
      layers.splice(at(before), 0, layer);
    },
    removeLayer: (id) => {
      layers = layers.filter((l) => l.id !== id);
    },
    hasImage: () => true,
    addImage: () => {},
    getZoom: () => 0,
    getTerrain: () => null,
    getContainer: () => ({ dataset: {} }),
    on: (type, listener) => {
      if (type === 'styledata') listeners.push(listener);
    },
    setStyle: (url, { transformStyle }) => {
      const next = transformStyle(map.getStyle(), STYLE_FILES[url]());
      sources = { ...next.sources };
      layers = [...next.layers];
    },
    styledata: () => {
      for (const listener of [...listeners]) listener();
    },
  };
  return map;
};

/**
 * A map opened on `b` with its labels shown, its establishments and terminals drawn on each style
 * as the page's are (establishment-loader.ts), and a label of Para's own over them.
 */
const openedOn = (b) => {
  const map = orderedMap(styleToDraw(b, STYLE_FILES[b.url](), true));
  map.on('styledata', () => {
    if (!map.getLayer(ESTABLISHMENT_ANCHOR.id)) return;
    drawEveryPlace(map, { hasTerminalMarkers: true });
  });
  map.styledata();
  map.addSource('routes', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  map.addLayer({ id: 'route-names', type: 'symbol', source: 'routes' });
  return map;
};

const switchTo = (map, b) => {
  applyBasemap(map, b, true);
  map.styledata();
};

test('after a design switch, and back, the layers are in the order of a map opened on the design', () => {
  for (const [first, next] of [
    [MONOCHROME, DARK],
    [MONOCHROME, COLOUR],
    [COLOUR, MONOCHROME],
    [DARK, COLOUR],
  ]) {
    const map = openedOn(first);
    switchTo(map, next);
    assert.deepEqual(map.ids, openedOn(next).ids, `${first.label} to ${next.label}`);
    switchTo(map, first);
    assert.deepEqual(map.ids, openedOn(first).ids, `${first.label} to ${next.label} and back`);
    const moves = map.moves;
    map.styledata();
    assert.equal(map.moves, moves, 'in place, the next styledata moves nothing');
  }
  const map = openedOn(MONOCHROME);
  switchTo(map, DARK);
  switchTo(map, MONOCHROME);
  assert.deepEqual(
    map.ids.filter(
      (id) => id.startsWith('establishments') || [RAIL_STOPS.id, TERMINAL_SOURCE].includes(id),
    ),
    [
      'establishments-overture',
      'establishments-3',
      'establishments-extra',
      'establishments-2',
      'establishments-1',
      RAIL_STOPS.id,
      'establishments-0',
      TERMINAL_SOURCE,
      ESTABLISHMENT_ANCHOR.id,
    ],
    'Monochrome to Dark and back: the places in their label tiers again, and the terminals over them',
  );
});

/** The served styles, as the tiles server has them (tests/unit/fixtures/basemap-styles). */
const servedStyle = (name) =>
  JSON.parse(
    readFileSync(new URL(`fixtures/basemap-styles/${name}.json`, import.meta.url), 'utf8'),
  );
/** A design as the app draws it, its Location Labels shown: the anchor last. */
const drawnStyle = (b, name) => styleToDraw(b, servedStyle(name), true);

/** The layers the label tiers place: the design's names and its own places (Monochrome's). */
const TIER_NAMES = new Set([
  BARANGAY_NAMES,
  'highway-name-minor',
  'highway-name-major',
  'label_other',
  'label_village',
  'label_town',
  'label_city',
  'highway_name_other',
  'place_suburb',
  'place_village',
  'place_town',
  'place_city',
  'detail-house-numbers',
  'detail-places',
  'detail-landmarks-minor',
  'detail-landmarks',
  RAIL_STOPS.id,
]);
/** `ids` in order, kept to the design's names and places, the establishments and the anchor. */
const tierOrder = (ids) =>
  ids.filter((id) => id.startsWith('establishments') || TIER_NAMES.has(id));

/**
 * Monochrome (Positron's names, in their tiers): its barangay and village names under its street
 * names; the places of tiers 4 and 5 and its own places over the streets, under its main road
 * names; its district names over those; its rail stations over the districts, under the malls
 * (tier 2) under its town names.
 */
const MONOCHROME_IN_TIERS = [
  BARANGAY_NAMES,
  'label_village',
  'highway-name-minor',
  'detail-house-numbers',
  'detail-places',
  'detail-landmarks-minor',
  'detail-landmarks',
  'establishments-3',
  'establishments-2',
  'establishments-1',
  'highway-name-major',
  'label_other',
  RAIL_STOPS.id,
  'establishments-0',
  'label_town',
  'label_city',
  ESTABLISHMENT_ANCHOR.id,
];
/**
 * Dark (Fiord's names), whose one road names layer names the side streets too: the places of tiers
 * 4 and 5 at the anchor, the malls under its town names.
 */
const DARK_IN_TIERS = [
  'highway_name_other',
  'place_suburb',
  'place_village',
  'establishments-0',
  'place_town',
  'place_city',
  'establishments-3',
  'establishments-2',
  'establishments-1',
  ESTABLISHMENT_ANCHOR.id,
];

test('on the map, the places go among the names by label tier: the malls under the towns, the rest under the main roads', () => {
  for (const [b, name, expected] of [
    [MONOCHROME, 'positron', MONOCHROME_IN_TIERS],
    [DARK, 'fiord', DARK_IN_TIERS],
  ]) {
    const map = orderedMap(drawnStyle(b, name));
    addEstablishmentLayers(map);
    drawEstablishmentExtras(map);
    const withExtras = [...expected];
    // The pawnshops are tier 5: under the schools, markets and police, over the shops.
    withExtras.splice(withExtras.indexOf('establishments-2'), 0, 'establishments-extra');
    assert.deepEqual(tierOrder(map.ids), withExtras, b.label);
  }
});

test("a design's place labels give the establishments up, and theirs go among its names by label tier", () => {
  for (const [b, name, expected] of [
    [MONOCHROME, 'positron', MONOCHROME_IN_TIERS],
    [DARK, 'fiord', DARK_IN_TIERS],
  ]) {
    const drawn = withEstablishments(drawnStyle(b, name));
    assert.deepEqual(tierOrder(drawn.layers.map((l) => l.id)), expected, b.label);
  }
  const drawn = withEstablishments(drawnStyle(MONOCHROME, 'positron'));
  const places = featureFilter(drawn.layers.find((l) => l.id === 'detail-places').filter, 'filter');
  assert.equal(places.filter({ zoom: 17 }, place('atm')), false, 'the ATM is ours now');
  assert.equal(places.filter({ zoom: 17 }, place('shop', 'mall')), false, 'so is the mall');
  assert.equal(places.filter({ zoom: 17 }, place('lodging', 'hotel')), true, 'the hotel is not');
  const photo = { version: 8, sources: {}, layers: [] };
  assert.equal(withEstablishments(photo), photo, 'a style without the tiles is left alone');
  const liberty = drawnStyle(COLOUR, 'liberty');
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

// A marker and its white glyph are graphics, so WCAG's non-text contrast (1.4.11) asks 3:1 of
// each against the colour next to it. Every establishment's marker, the pawnshops', Overture's
// and the terminals' too, is the one image markerImage draws (establishment-images.ts): the
// family's disc inside a white rim, Paint/casing. So what is next to the disc is that rim, never
// the ground under the marker, and the glyph sits on the disc. The rim and the glyph are both
// Paint/casing, so one 3:1 against it holds the disc to both. A name is text, small at 12px, so
// WCAG's text contrast (1.4.3) asks 4.5:1 of it against what is behind it: its white halo, and
// Map/Label/halo, the basemap names' own.

test('each family marker holds 3:1 against its white rim and under its white glyph', () => {
  for (const [family, colour] of Object.entries(FAMILY_COLOUR)) {
    assert.ok(contrast(colour, MAP_PAINT['Paint/casing']) >= 3, family);
  }
});

test("each family's name holds 4.5:1 on its white halo and on the basemap names' halo", () => {
  for (const [family, colour] of Object.entries(FAMILY_TEXT_COLOUR)) {
    assert.ok(contrast(colour, MAP_PAINT['Paint/casing']) >= 4.5, `${family}'s name on white`);
    assert.ok(
      contrast(colour, BASEMAP_COLOURS['Map/Label/halo']) >= 4.5,
      `${family}'s name on Map/Label/halo`,
    );
  }
});

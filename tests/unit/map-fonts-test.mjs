// The map's names in Livvic (map-fonts.ts): each font stack asked for as its host can answer it
// (basemap-glyphs.ts), and each stack made of fonts the hosts hold.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/map-fonts-test.mjs
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';

import {
  BASEMAPS,
  COLOUR,
  MONOCHROME,
  styleToDraw,
} from '../../src/features/routes/map/basemap.ts';
import { loadDressings } from '../../src/features/routes/map/dressings-loader.ts';
import {
  MAP_FONTS,
  glyphsAsHostsAnswer,
  inMapFonts,
} from '../../src/features/routes/map/map-fonts.ts';
import { OPENFREEMAP_GLYPHS, glyphsAddress } from '../../src/shared/config/basemap-glyphs.ts';

const OWN = 'https://tiles.para-commute.org/assets/fonts/';
const PAIR = 'Livvic SemiBold,Noto Sans Bold';

test('our host is asked for the whole stack: it answers from the first font it holds', () => {
  const url = `${OWN}${PAIR}/0-255.pbf`;
  assert.equal(glyphsAddress(url), url);
});

test("OpenFreeMap is asked for a stack's last font alone, the range kept", () => {
  assert.equal(
    glyphsAddress(`${OPENFREEMAP_GLYPHS}${PAIR}/8192-8447.pbf`),
    `${OPENFREEMAP_GLYPHS}Noto Sans Bold/8192-8447.pbf`,
  );
  const single = `${OPENFREEMAP_GLYPHS}Noto Sans Italic/0-255.pbf`;
  assert.equal(glyphsAddress(single), single);
  const tile = 'https://tiles.openfreemap.org/planet/20261201/14/13700/7500.pbf';
  assert.equal(glyphsAddress(tile), tile);
});

test("the map's requests: glyphs rewritten for OpenFreeMap, then handed to the map's own transform", () => {
  const plain = glyphsAsHostsAnswer();
  assert.equal(plain(`${OWN}${PAIR}/0-255.pbf`, 'Glyphs'), undefined, 'nothing to change');
  assert.deepEqual(plain(`${OPENFREEMAP_GLYPHS}${PAIR}/0-255.pbf`, 'Glyphs'), {
    url: `${OPENFREEMAP_GLYPHS}Noto Sans Bold/0-255.pbf`,
  });

  const seen = [];
  const cached = glyphsAsHostsAnswer((url) => {
    seen.push(url);
    return url.startsWith(OWN) ? { url: `cache:${url}` } : undefined;
  });
  assert.deepEqual(cached(`${OWN}${PAIR}/0-255.pbf`, 'Glyphs'), {
    url: `cache:${OWN}${PAIR}/0-255.pbf`,
  });
  assert.deepEqual(cached(`${OPENFREEMAP_GLYPHS}${PAIR}/0-255.pbf`, 'Glyphs'), {
    url: `${OPENFREEMAP_GLYPHS}Noto Sans Bold/0-255.pbf`,
  });
  assert.equal(
    seen[1],
    `${OPENFREEMAP_GLYPHS}Noto Sans Bold/0-255.pbf`,
    'the transform sees the rewrite',
  );
});

test('each stack is a Livvic face our host holds, then a Noto Sans both hosts hold', () => {
  for (const [weight, [livvic, noto, ...rest]] of Object.entries(MAP_FONTS)) {
    assert.deepEqual(rest, [], weight);
    const own = new URL(`../../scripts/tiles/fonts/${livvic}/0-255.pbf`, import.meta.url);
    assert.ok(existsSync(own), `${weight}: ${livvic}`);
    const openFreeMap = new URL(`../e2e/fixtures/basemap/fonts/${noto}/0-255.pbf`, import.meta.url);
    assert.ok(existsSync(openFreeMap), `${weight}: ${noto}`);
  }
});

/** Every design's city and town layers, by the ids Positron, Liberty and Fiord give them. */
const CITY_IDS = [
  'label_city',
  'label_city_capital',
  'label_town',
  'place_city',
  'place_city_large',
  'place_town',
];

/** A served style, as tests/unit/fixtures/basemap-styles keeps it. */
const served = (id) =>
  JSON.parse(
    readFileSync(new URL(`./fixtures/basemap-styles/${id}.json`, import.meta.url), 'utf8'),
  );

test('every name on every design, public and studio, is in Livvic: none is left in Noto Sans', async () => {
  // Monochrome's names in their tiers, as the page has them once its dressings are in.
  await loadDressings();
  // The studio's two of its own, as studio-basemaps.ts makes them (its module brings pictures
  // Node cannot read): Coloured with the hills, and Monochrome's names over a photo.
  const terrain = {
    ...COLOUR,
    id: 'terrain',
    elevation: { tiles: 'https://hills.example/{z}/{x}/{y}', maxzoom: 15, attribution: '' },
  };
  const satellite = {
    id: 'satellite',
    label: 'Satellite',
    url: MONOCHROME.url,
    imagery: { tiles: 'https://photo.example/{z}/{x}/{y}', attribution: '', isLabelled: true },
  };
  for (const b of [...BASEMAPS, terrain, satellite]) {
    const id = BASEMAPS.find((p) => p.url === b.url)?.id;
    assert.ok(id, `${b.id} is drawn from a served style`);
    for (const areLabelsShown of [true, false]) {
      const style = styleToDraw(b, served(id), areLabelsShown);
      const fonts = style.layers.filter((l) => l.type === 'symbol' && l.layout?.['text-font']);
      assert.ok(fonts.length > 0, b.id);
      for (const layer of fonts) {
        const [first] = layer.layout['text-font'];
        assert.ok(String(first).startsWith('Livvic '), `${b.id} ${layer.id}: ${first}`);
      }
      // The cities and towns SemiBold on every design: Monochrome's tiers, the others' own layers.
      const cities = fonts.filter((l) => CITY_IDS.includes(l.id));
      assert.ok(cities.length >= 2, `${b.id} names its cities`);
      for (const layer of cities) {
        assert.deepEqual(layer.layout['text-font'], MAP_FONTS.semiBold, `${b.id} ${layer.id}`);
      }
    }
  }
});

test('the Noto Sans faces become their Livvic stacks; anything else is left as it is', () => {
  const layer = (id, font, type = 'symbol') => ({
    id,
    type,
    source: 's',
    layout: { 'text-font': font },
  });
  const style = {
    version: 8,
    sources: {},
    layers: [
      layer('regular', ['Noto Sans Regular']),
      layer('italic', ['Noto Sans Italic']),
      layer('bold', ['Noto Sans Bold']),
      layer('ours', MAP_FONTS.semiBold),
      layer('label_city', ['Noto Sans Regular']),
      layer('expression', ['literal', ['Noto Sans Regular']]),
    ],
  };
  const fonts = inMapFonts(style).layers.map((l) => l.layout['text-font']);
  assert.deepEqual(fonts, [
    MAP_FONTS.medium,
    MAP_FONTS.mediumItalic,
    MAP_FONTS.semiBold,
    MAP_FONTS.semiBold,
    MAP_FONTS.semiBold,
    ['literal', ['Noto Sans Regular']],
  ]);
  assert.equal(
    style.layers[0].layout['text-font'][0],
    'Noto Sans Regular',
    'the style given is kept',
  );
});

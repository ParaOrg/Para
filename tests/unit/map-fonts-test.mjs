// The map's names in Livvic (map-fonts.ts): each font stack asked for as its host can answer it
// (basemap-glyphs.ts), and each stack made of fonts the hosts hold.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/map-fonts-test.mjs
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import test from 'node:test';

import { MAP_FONTS, glyphsAsHostsAnswer } from '../../src/features/routes/map/map-fonts.ts';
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

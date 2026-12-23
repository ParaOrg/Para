import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { mapAttribution } from '../../src/features/routes/map/map-attribution.ts';
import { BASEMAPS } from '../../src/features/routes/map/basemap.ts';
import {
  OPENFREEMAP_HOST,
  basemapStyleUrl,
  parseBasemapHost,
} from '../../src/shared/config/basemap-host.ts';
import { basemapCacheRules, withBasemapPreconnect } from '../../scripts/node/basemap-offline.ts';

const OWN = 'https://para-tiles.para-ph-info.workers.dev';

test('no host, or an empty one, is OpenFreeMap', () => {
  for (const unset of [undefined, '', '   '])
    assert.equal(parseBasemapHost(unset), OPENFREEMAP_HOST);
});

test('a host is read as an origin, with no trailing slash', () => {
  assert.equal(parseBasemapHost(OWN), OWN);
  assert.equal(parseBasemapHost(`${OWN}/`), OWN);
  assert.equal(parseBasemapHost(' http://localhost:8787 '), 'http://localhost:8787');
});

test('a host that is not an http(s) origin throws instead of falling back', () => {
  for (const bad of ['para-tiles', 'ftp://tiles.example', `${OWN}/styles`, `${OWN}?x=1`, 42]) {
    assert.throws(() => parseBasemapHost(bad), undefined, String(bad));
  }
});

test('both servers serve the styles under /styles/<name>', () => {
  assert.equal(
    basemapStyleUrl(OPENFREEMAP_HOST, 'liberty'),
    'https://tiles.openfreemap.org/styles/liberty',
  );
  assert.equal(basemapStyleUrl(OWN, 'liberty'), `${OWN}/styles/liberty`);
});

test("with no host configured the three designs are OpenFreeMap's", () => {
  assert.deepEqual(
    BASEMAPS.map((b) => b.url),
    ['positron', 'liberty', 'fiord'].map((n) => `https://tiles.openfreemap.org/styles/${n}`),
  );
});

const OFM = 'https://tiles.openfreemap.org';

test('of OpenFreeMap, the styles, sprites, fonts and tile lists are kept as one cache and the tiles as the other', () => {
  const rules = basemapCacheRules(OPENFREEMAP_HOST);
  for (const [href, cache] of [
    [`${OFM}/styles/positron`, 'meta'],
    [`${OFM}/styles/liberty`, 'meta'],
    [`${OFM}/sprites/ofm_f384/ofm.json`, 'meta'],
    [`${OFM}/sprites/ofm_f384/ofm@2x.png`, 'meta'],
    [`${OFM}/fonts/Noto%20Sans%20Regular/0-255.pbf`, 'meta'],
    [`${OFM}/planet`, 'meta'],
    [`${OFM}/planet?v=1`, 'meta'],
    [`${OFM}/planet/20260101_001001_pt/14/13490/7508.pbf`, 'tiles'],
    [`${OFM}/planet/20260101_001001_pt/14/13490/7508.pbf?v=1`, 'tiles'],
    [`${OFM}/planet/20260101_001001_pt/14/13490/7508.png`, 'tiles'],
    [`${OFM}/natural_earth/ne2sr/3/6/3.png`, 'tiles'],
    // Its styles point at the backup while it serves from it.
    [`${OFM}/backup_planet`, 'meta'],
    [`${OFM}/backup_planet/20261122_124456_pt/14/13700/7600.pbf`, 'tiles'],
    [`${OFM}/other_planet`, null],
    [`${OFM}/other_planet/v/14/13700/7600.pbf`, null],
    [`${OFM}/planetary`, null],
    [`${OFM}/12/3/4.pbf`, null],
    [`${OFM}/`, null],
    [`${OWN}/styles/positron`, null],
    [`${OWN}/12/3/4.pbf`, null],
    [`${OWN}/assets/fonts/Noto%20Sans%20Regular/0-255.pbf`, null],
    ['https://tiles.openfreemap.org.evil.example/styles/positron', null],
    ['https://tiles-openfreemap.org/planet', null],
    ['https://example.com/planet', null],
    [`https://example.com/?from=${OFM}/planet`, null],
    ['https://supabase.co/rest/v1/route', null],
  ]) {
    assert.equal(rules.meta.test(href), cache === 'meta', `meta ${href}`);
    assert.equal(rules.tiles.test(href), cache === 'tiles', `tiles ${href}`);
  }
});

test('our own host is cached from its own paths and no other origin', () => {
  const rules = basemapCacheRules(OWN);
  const meta = (href) => rules.meta.test(href);
  const tiles = (href) => rules.tiles.test(href);
  assert.ok(meta(`${OWN}/styles/liberty`));
  assert.ok(meta(`${OWN}/assets/sprites/ofm.json`));
  assert.ok(meta(`${OWN}/assets/fonts/Noto%20Sans%20Regular/0-255.pbf`));
  assert.ok(tiles(`${OWN}/14/13490/7508.pbf`));
  // The style's tile address carries the build (workers/tiles/src/styles.ts).
  assert.ok(tiles(`${OWN}/14/13490/7508.pbf?v=parapo-2026-10-27-1.pmtiles`));
  assert.ok(!tiles(`${OWN}/health`));
  assert.ok(!meta(`${OWN}/health`));
  assert.ok(!meta(`${OWN}.evil.example/styles/liberty`));
  assert.ok(!tiles(`${OFM}/14/13490/7508.pbf`));
  assert.ok(!meta(`${OFM}/styles/liberty`));
});

test("the preconnect follows the host and index.html names OpenFreeMap's", () => {
  const html = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
  const link = (host) => `<link rel="preconnect" href="${host}" crossorigin />`;
  assert.ok(html.includes(link(OPENFREEMAP_HOST)), 'index.html keeps the default');
  assert.equal(withBasemapPreconnect(html, OPENFREEMAP_HOST), html);
  const own = withBasemapPreconnect(html, OWN);
  assert.ok(own.includes(link(OWN)));
  assert.ok(!own.includes(link(OPENFREEMAP_HOST)));
  assert.equal(own.replace(link(OWN), link(OPENFREEMAP_HOST)), html, 'nothing else changes');
});

test('the credits keep OpenStreetMap whoever serves the tiles, and OpenMapTiles too', () => {
  const ofm = mapAttribution(OPENFREEMAP_HOST);
  assert.match(ofm, />© OpenStreetMap contributors<\/a>/);
  assert.match(ofm, />OpenFreeMap</);
  assert.match(ofm, />© OpenMapTiles</);
  const own = mapAttribution(OWN);
  assert.match(own, />© OpenStreetMap contributors<\/a>/);
  assert.match(own, /© OpenMapTiles/);
  assert.ok(!own.includes('OpenFreeMap'));
  assert.match(own, /© Para contributors · ODbL/);
});

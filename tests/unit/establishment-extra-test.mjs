// The establishments the basemap's tiles lack (src/features/routes/map/establishment-extra.ts,
// .scratch/establishments step E3b): which cells a view asks for, which of a cell's places the
// layer draws, and in which marker and name colour.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/establishment-extra-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { cellsIn } from '../../src/features/routes/map/establishment-cell-layer.ts';
import {
  EXTRA_LAYER,
  EXTRA_MIN_ZOOM,
  extraFeatures,
} from '../../src/features/routes/map/establishment-extra.ts';
import {
  EXTRA_FAMILY,
  EXTRA_KIND_GLYPH,
  establishmentImageOf,
} from '../../src/features/routes/map/establishment-kinds.ts';
import { FAMILY_TEXT_COLOUR } from '../../src/features/routes/map/establishment-name-colour.ts';
import { STREET_DETAIL_ZOOM } from '../../src/features/routes/map/street-detail-zoom.ts';

test('a street-level view asks for the cells it touches, and a wide one for none', () => {
  // A phone at z16 over Cubao: about 0.007° across, inside one cell.
  assert.deepEqual(cellsIn(121.05, 14.617, 121.057, 14.624), ['2421-292']);
  // Across a corner of four cells.
  assert.deepEqual(cellsIn(121.048, 14.598, 121.052, 14.602).sort(), [
    '2420-291',
    '2420-292',
    '2421-291',
    '2421-292',
  ]);
  assert.deepEqual(cellsIn(120.9, 14.4, 121.2, 14.8), [], 'too many cells: none');
});

test('a cell gives its pawnshops and remittance centres, nothing else, a nameless one unnamed', () => {
  const cell = {
    schema: 1,
    cell: '2420-292',
    attribution: '© OpenStreetMap contributors',
    establishments: [
      ['n1', 'pawnshop', 121.049, 14.621, 'Palawan Pawnshop'],
      ['n2', 'atm', 121.049, 14.621],
      ['n3', 'remittance', 121.048, 14.622, null, { brand: 'Cebuana Lhuillier' }],
      ['n4', 'restaurant', 121.047, 14.623, 'Jollibee'],
    ],
  };
  assert.deepEqual(
    extraFeatures(cell).map(({ properties, geometry }) => [properties, geometry.coordinates]),
    [
      [{ id: 'n1', kind: 'pawnshop', name: 'Palawan Pawnshop' }, [121.049, 14.621]],
      [{ id: 'n3', kind: 'remittance', name: '' }, [121.048, 14.622]],
    ],
  );
});

test("the layer starts at street level, each marker with its name, in the label tiers' tier 5", () => {
  assert.equal(EXTRA_LAYER.minzoom, EXTRA_MIN_ZOOM);
  assert.equal(EXTRA_MIN_ZOOM, STREET_DETAIL_ZOOM);
  assert.deepEqual(EXTRA_LAYER.layout['text-field'], ['get', 'name']);
  assert.equal(EXTRA_LAYER.layout['icon-size'], 0.8, 'a 16 px marker');
  assert.equal(EXTRA_LAYER.layout['text-size'], 12);
});

test("each marker is its kind's, and its name in its family's content colour", () => {
  assert.deepEqual(EXTRA_LAYER.layout['icon-image'], [
    'match',
    ['get', 'kind'],
    'pawnshop',
    establishmentImageOf(EXTRA_KIND_GLYPH.pawnshop),
    establishmentImageOf(EXTRA_KIND_GLYPH.remittance),
  ]);
  assert.equal(EXTRA_LAYER.paint['text-color'], FAMILY_TEXT_COLOUR[EXTRA_FAMILY]);
});

test('a pawnshop gives way as an everyday place does: shown only with its name, with room', () => {
  assert.equal(EXTRA_LAYER.layout['text-optional'], false);
  assert.equal(EXTRA_LAYER.layout['icon-padding'], 30);
});

// Go here's dashed straight walks (src/features/routes/map/go-here-walk-layers.ts), as frame 11
// draws them: text/secondary, 3 wide, 2 on and 6 off, round caps, on a halo.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/go-here-walks-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { BASEMAP_COLOURS } from '../../src/design-system/foundation/basemap-colours.ts';
import { MAP_PAINT } from '../../src/design-system/foundation/map-colours.ts';
import {
  GO_HERE_WALKS_SRC,
  WALK_HALO_LAYER,
  WALK_LINE_LAYER,
  goHereWalksData,
} from '../../src/features/routes/map/go-here-walk-layers.ts';

const tokens = readFileSync(
  new URL('../../src/design-system/foundation/tokens.css', import.meta.url),
  'utf8',
);

test('the walk is 3 wide, round at its caps and joins', () => {
  assert.equal(WALK_LINE_LAYER.paint['line-width'], 3);
  assert.equal(WALK_LINE_LAYER.layout['line-cap'], 'round');
  assert.equal(WALK_LINE_LAYER.layout['line-join'], 'round');
});

test('its dashes are 2 px on and 6 off, counted in line widths as MapLibre counts them', () => {
  const [on, off] = WALK_LINE_LAYER.paint['line-dasharray'];
  const width = WALK_LINE_LAYER.paint['line-width'];
  assert.ok(Math.abs(on * width - 2) < 1e-9, `on: ${on * width} px`);
  assert.ok(Math.abs(off * width - 6) < 1e-9, `off: ${off * width} px`);
});

test("its colour is text/secondary's primitive", () => {
  const primitive = tokens.match(/--text-secondary:\s*var\(--color-([a-z0-9-]+)\);/)?.[1];
  assert.ok(primitive, 'no --text-secondary in tokens.css');
  const hex = tokens.match(new RegExp(`--color-${primitive}:\\s*(#[0-9a-f]{6});`, 'i'))?.[1];
  assert.equal(WALK_LINE_LAYER.paint['line-color'], hex?.toLowerCase());
  assert.equal(WALK_LINE_LAYER.paint['line-color'], MAP_PAINT['Paint/go-here-walk']);
});

test("the halo lies under it, wider, in the map labels' halo, round as the line", () => {
  assert.equal(WALK_HALO_LAYER.paint['line-color'], BASEMAP_COLOURS['Map/Label/halo']);
  assert.equal(WALK_HALO_LAYER.paint['line-width'], 7);
  assert.equal(WALK_HALO_LAYER.paint['line-opacity'], 0.9);
  assert.equal(WALK_HALO_LAYER.layout['line-cap'], 'round');
  assert.equal(WALK_HALO_LAYER.source, GO_HERE_WALKS_SRC);
  assert.equal(WALK_LINE_LAYER.source, GO_HERE_WALKS_SRC);
  assert.ok(!('line-dasharray' in WALK_HALO_LAYER.paint), 'the halo is solid');
});

test('the data is two straight lines: the start to the boarding hintuan, the stop to the place', () => {
  const data = goHereWalksData({
    start: [121.04, 14.62],
    boardAt: [121.05, 14.61],
    getOffAt: [121.06, 14.6],
    place: [121.07, 14.59],
  });
  assert.deepEqual(
    data.features.map((f) => [f.properties.walk, f.geometry.coordinates]),
    [
      [
        'to-board',
        [
          [121.04, 14.62],
          [121.05, 14.61],
        ],
      ],
      [
        'from-stop',
        [
          [121.06, 14.6],
          [121.07, 14.59],
        ],
      ],
    ],
  );
});

// Makes tests/e2e/fixtures/basemap/stand-in.pbf: the one vector tile the basemap's stand-in
// (tests/e2e/lib/stand-ins.mjs) answers for every z/x/y on a run without PARA_LIVE_SERVICES.
// Built from coordinates, not from OpenFreeMap's data: one `water` polygon over the whole tile
// and one `transportation` line (class primary) across it, in the OpenMapTiles layer names the
// styles read, so the basemap draws a fill and a line as it does live. That compiles MapLibre's
// fill and line programs at load, which the suites' "a first tap compiles no GL program" checks
// expect of a real basemap.
//
// And streets-tile.pbf beside it, for a check that needs streets to walk along: the same water
// under a grid of `minor` streets, about 150 m apart at z14, that meets the next tile's.
//
// Run by hand only, when the tile needs to change: node scripts/research/make-stand-in-tile.mjs.
// The suites read the committed .pbf, never this script.
//
// It imports @maplibre/geojson-vt and @maplibre/vt-pbf, which maplibre-gl depends on: they are in
// node_modules through it, not declared in package.json. If a maplibre-gl update drops them,
// install them for the one run (npm install --no-save @maplibre/geojson-vt @maplibre/vt-pbf),
// or keep the committed tile: it does not change unless this script does.
import { writeFileSync } from 'node:fs';

import { GeoJSONVT } from '@maplibre/geojson-vt';
import { fromGeojsonVt } from '@maplibre/vt-pbf';

const OUT = new URL('../../tests/e2e/fixtures/basemap/stand-in.pbf', import.meta.url);
const STREETS_OUT = new URL('../../tests/e2e/fixtures/basemap/streets-tile.pbf', import.meta.url);
/** Streets each way across the streets tile, its edges' included. */
const BLOCKS = 16;

const layer = (features) =>
  new GeoJSONVT({ type: 'FeatureCollection', features }, { maxZoom: 0, extent: 4096 }).getTile(
    0,
    0,
    0,
  );

const water = layer([
  {
    type: 'Feature',
    properties: { class: 'ocean' },
    geometry: {
      type: 'Polygon',
      coordinates: [
        [
          [-180, -85],
          [180, -85],
          [180, 85],
          [-180, 85],
          [-180, -85],
        ],
      ],
    },
  },
]);
const transportation = layer([
  {
    type: 'Feature',
    properties: { class: 'primary' },
    geometry: {
      type: 'LineString',
      coordinates: [
        [-90, -45],
        [90, 45],
      ],
    },
  },
]);

const street = (from, to) => ({
  type: 'Feature',
  properties: { class: 'minor' },
  geometry: { type: 'LineString', coordinates: [from, to] },
});
/** The latitude `part` of the way down the one tile of z0. */
const latAt = (part) => (Math.atan(Math.sinh(Math.PI * (1 - 2 * part))) * 180) / Math.PI;
const parts = Array.from({ length: BLOCKS + 1 }, (_, i) => i / BLOCKS);
const streets = layer(
  parts.flatMap((part) => [
    street([-180, latAt(part)], [180, latAt(part)]),
    street([part * 360 - 180, latAt(0)], [part * 360 - 180, latAt(1)]),
  ]),
);

for (const [out, layers] of [
  [OUT, { water, transportation }],
  [STREETS_OUT, { water, transportation: streets }],
]) {
  const tile = fromGeojsonVt(layers, { version: 2 });
  writeFileSync(out, tile);
  console.log(`${out.pathname}: ${tile.length} bytes`);
}

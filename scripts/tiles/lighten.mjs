// Lightens a tiles build's far-out tiles (zoom 10 and below, what the map opens on): leaves out
// every feature no basemap style can draw and every property no style reads, so the map downloads
// and unpacks less and nothing on screen changes. Tiles above zoom 10 are copied as they are.
//
// "Can draw" is decided from the styles as the app draws them: the three styles the build serves
// (fetch-assets.mjs), each also dressed by the app's own code (Monochrome's and Colour's additions,
// the place icons), and MapLibre's own filter code over every quarter zoom. A layer's zoom range is
// not consulted: a tile can stand in above or below its zoom while its neighbours load.
//
// Usage (the app's dressing is TypeScript, hence the hook):
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs \
//     scripts/tiles/lighten.mjs <in.pmtiles> <out.pmtiles> <styles dir>
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { BASEMAPS, styleToDraw } from '../../src/features/routes/map/basemap.ts';
import { withEstablishments } from '../../src/features/routes/map/establishments.ts';
import { drawnData } from './drawn-data.mjs';
import { lightenTile } from './lighten-tile.mjs';
import { PmtilesFile, tileIdToZxy } from './pmtiles.mjs';
import { writePmtiles } from './pmtiles-write.mjs';

/** The deepest zoom lightened: the owner approved zoom 10 and below (2026-12-05). */
export const LIGHTEN_MAX_ZOOM = 10;
const COMPRESSION_GZIP = 2;

const [inPath, outPath, stylesDir] = process.argv.slice(2);
if (!inPath || !outPath || !stylesDir) {
  throw new Error('usage: lighten.mjs <in.pmtiles> <out.pmtiles> <styles dir>');
}

const styles = {};
for (const basemap of BASEMAPS) {
  const raw = JSON.parse(readFileSync(join(stylesDir, `${basemap.id}.json`), 'utf8'));
  const drawn = styleToDraw(basemap, structuredClone(raw), true);
  styles[`${basemap.id} as served`] = raw;
  styles[`${basemap.id} as drawn`] = drawn;
  styles[`${basemap.id} with place icons`] = withEstablishments(drawn);
}
const drawn = drawnData(styles);
console.log(`Tile layers the styles draw: ${[...drawn.keys()].sort().join(', ')}`);

const source = new PmtilesFile(inPath);
const isGzip = source.header.tileCompression === COMPRESSION_GZIP;
const totals = { tiles: 0, before: 0, after: 0, features: 0, properties: 0 };
writePmtiles(outPath, source, (tileId, bytes) => {
  const [z] = tileIdToZxy(tileId);
  if (z > LIGHTEN_MAX_ZOOM) return bytes;
  const lightened = lightenTile(bytes, drawn, isGzip);
  totals.tiles += 1;
  totals.before += bytes.length;
  totals.after += lightened.bytes.length;
  totals.features += lightened.featuresDropped;
  totals.properties += lightened.propertiesDropped;
  return lightened.bytes;
});
source.close();

const lighter = new PmtilesFile(outPath);
console.log(
  `Lightened ${totals.tiles} tiles at zoom ${LIGHTEN_MAX_ZOOM} and below: ${totals.before} -> ` +
    `${totals.after} bytes; ${totals.features} features and ${totals.properties} properties left out. ` +
    `${outPath}: ${lighter.bytes} bytes, ${lighter.header.addressedTiles} tiles.`,
);
lighter.close();

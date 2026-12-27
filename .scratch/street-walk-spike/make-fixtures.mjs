// Makes the street-walk spike's test fixtures from raw tiles of tiles.para-commute.org.
// Keeps the `transportation` layer only, as tile integers, so four z14 tiles (about
// 2 MB raw, mostly buildings and places) become small gzipped JSON files (gzipped so Prettier leaves them be).
//
//   node .scratch/street-walk-spike/make-fixtures.mjs <dir with z-x-y.pbf files> <out dir>
//
// Run from the repo root. Reads @mapbox/vector-tile and pbf, which come in through
// maplibre-gl; nothing in the app imports them.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

import { VectorTile } from '@mapbox/vector-tile';
import { PbfReader } from 'pbf';

const KEPT = ['class', 'subclass', 'brunnel', 'layer', 'access', 'foot', 'ramp', 'indoor'];
const [, , inDir, outDir] = process.argv;

for (const name of readdirSync(inDir).filter((n) => n.endsWith('.pbf'))) {
  const [z, x, y] = name.replace('.pbf', '').split('-').map(Number);
  const layer = new VectorTile(new PbfReader(readFileSync(join(inDir, name)))).layers.transportation;
  const features = [];
  let min = Infinity;
  let max = -Infinity;
  for (let i = 0; i < layer.length; i++) {
    const feature = layer.feature(i);
    const p = {};
    for (const key of KEPT) if (feature.properties[key] !== undefined) p[key] = feature.properties[key];
    const g = feature.loadGeometry().map((ring) => ring.flatMap((pt) => [pt.x, pt.y]));
    for (const ring of g) for (const v of ring) { min = Math.min(min, v); max = Math.max(max, v); }
    features.push({ t: feature.type, p, g });
  }
  const out = { z, x, y, extent: layer.extent, features };
  const text = JSON.stringify(out);
  writeFileSync(join(outDir, `transportation-${z}-${x}-${y}.json.gz`), gzipSync(text, { level: 9 }));
  console.log(name, features.length, 'features', text.length, 'bytes', 'coords', min, max);
}

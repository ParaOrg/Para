// Reads raw z14 tiles (kept out of git) into the module's WalkWay shape, and the
// street names beside them, for the spike's exploration scripts.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

import { VectorTile } from '@mapbox/vector-tile';
import { PbfReader } from 'pbf';

export function readTiles(dir) {
  const ways = [];
  const names = [];
  for (const file of readdirSync(dir).filter((n) => /^14-.*\.pbf$/.test(n))) {
    const [z, x, y] = file.replace('.pbf', '').split('-').map(Number);
    const tile = new VectorTile(new PbfReader(readFileSync(join(dir, file))));
    for (const [layerName, out] of [['transportation', ways], ['transportation_name', names]]) {
      const layer = tile.layers[layerName];
      for (let i = 0; i < layer.length; i++) {
        const f = layer.feature(i);
        const g = f.toGeoJSON(x, y, z).geometry;
        const lines =
          g.type === 'LineString' ? [g.coordinates]
          : g.type === 'MultiLineString' || g.type === 'Polygon' ? g.coordinates
          : g.type === 'MultiPolygon' ? g.coordinates.flat()
          : [];
        out.push({ lines, properties: f.properties, tile: { z, x, y } });
      }
    }
  }
  return { ways, names };
}

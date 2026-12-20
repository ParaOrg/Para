// The spike's failure cases on raw tiles: the footbridges taken away, zoom 13's
// tiles instead of 14's, a start deep in a block, and the timing split.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { VectorTile } from '@mapbox/vector-tile';
import { PbfReader } from 'pbf';

import { readTiles } from './tiles.mjs';
import { streetWalk } from '../../src/features/routes/geo/street-walk.ts';
import { walkGraph } from '../../src/features/routes/geo/walk-graph.ts';
import { walkPath } from '../../src/features/routes/geo/walk-path.ts';
import { planeAround } from '../../src/features/routes/geo/walk-plane.ts';
import { haversine } from '../../src/shared/utils/geo.ts';

const [, , dir, z13dir] = process.argv;
const { ways } = readTiles(dir);
const show = (label, w, a, b) => console.log(`${label}: straight ${haversine(a, b).toFixed(0)} m, walk ${w.metres.toFixed(0)} m, ${w.coordinates.length} pts, straight because ${w.straightBecause}`);

const cubao = [[121.05, 14.62], [121.053, 14.6196]];
show('cubao, all ways', streetWalk(...cubao, ways), ...cubao);
const noBridges = ways.filter((w) => !(w.properties.class === 'path' && ((w.properties.layer ?? 0) >= 1 || w.properties.brunnel === 'bridge')));
show('cubao, footbridges taken away', streetWalk(...cubao, noBridges), ...cubao);

// zoom 13 tile instead (covers Quiapo and Lawton)
const file = '13-6849-3760.pbf';
const tile = new VectorTile(new PbfReader(readFileSync(join(z13dir, file)))).layers.transportation;
const z13 = [];
for (let i = 0; i < tile.length; i++) {
  const g = tile.feature(i).toGeoJSON(6849, 3760, 13).geometry;
  const lines = g.type === 'LineString' ? [g.coordinates] : g.type === 'MultiLineString' || g.type === 'Polygon' ? g.coordinates : g.type === 'MultiPolygon' ? g.coordinates.flat() : [];
  z13.push({ lines, properties: tile.feature(i).properties, tile: { z: 13, x: 6849, y: 3760 } });
}
for (const [label, a, b] of [
  ['quiapo church → quezon blvd', [120.9837, 14.5987], [120.98463, 14.6009]],
  ['quiapo church → rizal ave', [120.9837, 14.5987], [120.98142, 14.59955]],
  ['lawton plaza → villegas', [120.9805, 14.5947], [120.98188, 14.59255]],
]) {
  show(`${label} z14`, streetWalk(a, b, ways), a, b);
  show(`${label} z13`, streetWalk(a, b, z13), a, b);
}

// a start deep in a block: the middle of the UST field, and a point in Manila Bay
show('UST field', streetWalk([120.9897, 14.6095], [120.98951, 14.60679], ways), [120.9897, 14.6095], [120.98951, 14.60679]);
show('Pasig river', streetWalk([120.9790, 14.5975], [120.98188, 14.59255], ways), [120.9790, 14.5975], [120.98188, 14.59255]);

// timing: graph build vs search, over all four tiles' 3,200 features, 50 runs
const a = [120.9837, 14.5987], b = [120.98463, 14.6009];
const plane = planeAround(a);
const box = [-400, -400, 400, 400];
let tg = 0, ts = 0;
for (let i = 0; i < 50; i++) {
  const t0 = performance.now();
  const g = walkGraph(ways, plane, box);
  const t1 = performance.now();
  walkPath(g, plane.toPlane(a), plane.toPlane(b));
  ts += performance.now() - t1;
  tg += t1 - t0;
}
const g = walkGraph(ways, plane, box);
console.log(`800 m box: ${ways.length} features in, ${g.nodes.length} nodes, ${g.edges.length} edges; build ${(tg / 50).toFixed(1)} ms, search ${(ts / 50).toFixed(2)} ms (mean of 50, Node, this PC)`);
const box6 = [-300, -300, 300, 300];
let t6 = 0;
for (let i = 0; i < 50; i++) { const t0 = performance.now(); walkGraph(ways, plane, box6); t6 += performance.now() - t0; }
const g6 = walkGraph(ways, plane, box6);
console.log(`600 m box: ${g6.nodes.length} nodes, ${g6.edges.length} edges; build ${(t6 / 50).toFixed(1)} ms`);
const near = ways.filter((w) => w.lines.some((l) => l.some(([x, y]) => Math.abs(x - a[0]) < 0.005 && Math.abs(y - a[1]) < 0.005)));
let tn = 0;
for (let i = 0; i < 50; i++) { const t0 = performance.now(); walkGraph(near, plane, box6); tn += performance.now() - t0; }
console.log(`600 m box, features prefiltered by box (${near.length}): build ${(tn / 50).toFixed(1)} ms`);

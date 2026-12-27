// What noding buys: each sample's network with and without it, its pieces, and the walk.
import { readTiles } from './tiles.mjs';
import { graphOf, rawNetwork, JOIN_M } from '../../src/features/routes/geo/walk-graph.ts';
import { nodeNetwork } from '../../src/features/routes/geo/walk-noding.ts';
import { walkPath } from '../../src/features/routes/geo/walk-path.ts';
import { planeAround } from '../../src/features/routes/geo/walk-plane.ts';

const { ways } = readTiles(process.argv[2]);
const samples = {
  'quiapo→quezon': [[120.9837, 14.5987], [120.98463, 14.6009]],
  'quiapo→rizal': [[120.9837, 14.5987], [120.98142, 14.59955]],
  'lawton→villegas': [[120.9805, 14.5947], [120.98188, 14.59255]],
  'ust→españa': [[120.989, 14.6098], [120.98951, 14.60679]],
  'dapitan→lacson': [[120.991, 14.6125], [120.99182, 14.61084]],
  'cubao across edsa': [[121.05, 14.62], [121.053, 14.6196]],
};
function pieces(graph) {
  const seen = new Int32Array(graph.nodes.length).fill(-1);
  const sizes = [];
  for (let s = 0; s < graph.nodes.length; s++) {
    if (seen[s] >= 0) continue;
    const stack = [s];
    seen[s] = sizes.length;
    let n = 0;
    while (stack.length) {
      const v = stack.pop();
      n++;
      for (const e of graph.edgesAt[v]) {
        const { from, to } = graph.edges[e];
        const w = from === v ? to : from;
        if (seen[w] < 0) { seen[w] = sizes.length; stack.push(w); }
      }
    }
    sizes.push(n);
  }
  sizes.sort((a, b) => b - a);
  return `${sizes.length} pieces, largest ${((100 * sizes[0]) / graph.nodes.length).toFixed(0)}% of nodes`;
}
for (const [name, [a, b]] of Object.entries(samples)) {
  const plane = planeAround(a);
  const [p, q] = [plane.toPlane(a), plane.toPlane(b)];
  const box = [Math.min(p.x, q.x) - 200, Math.min(p.y, q.y) - 200, Math.max(p.x, q.x) + 200, Math.max(p.y, q.y) + 200];
  const raw = rawNetwork(ways, plane, box);
  const noded = nodeNetwork(raw, JOIN_M);
  const [without, withNoding] = [graphOf(raw), graphOf(noded)];
  const walk = (g) => { const r = walkPath(g, p, q); return typeof r === 'string' ? r : `${r.metres.toFixed(0)} m`; };
  console.log(`${name}: ${noded.points.length - raw.points.length} junction points added`);
  console.log(`  without noding: ${pieces(without)}; walk ${walk(without)}`);
  console.log(`  with noding:    ${pieces(withNoding)}; walk ${walk(withNoding)}`);
}

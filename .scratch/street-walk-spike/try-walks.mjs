// Runs the spike's sample walks on raw tiles, times them, names the streets
// they take, and draws each as a PNG beside the straight line.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs \
//     .scratch/street-walk-spike/try-walks.mjs <tiles dir> <png out dir>
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { readTiles } from './tiles.mjs';
import { canvas } from './png.mjs';
import { streetWalk } from '../../src/features/routes/geo/street-walk.ts';
import { walkGraph } from '../../src/features/routes/geo/walk-graph.ts';
import { walkKind } from '../../src/features/routes/geo/walk-ways.ts';
import { planeAround } from '../../src/features/routes/geo/walk-plane.ts';
import { haversine, nearestOnSegment, pointToSegmentM } from '../../src/shared/utils/geo.ts';

const [, , dir, out] = process.argv;
const { ways, names } = readTiles(dir);

function onNamed(name, near) {
  let best = { d: Infinity, p: null };
  for (const w of names) {
    if (w.properties.name !== name) continue;
    for (const line of w.lines)
      for (let i = 1; i < line.length; i++) {
        const d = pointToSegmentM(near, line[i - 1], line[i]);
        if (d < best.d) best = { d, p: nearestOnSegment(near, line[i - 1], line[i]).point };
      }
  }
  if (!best.p) throw new Error(`no ${name}`);
  return best.p;
}

function namesAlong(coords) {
  const seq = [];
  for (let i = 1; i < coords.length; i++) {
    const mid = [(coords[i - 1][0] + coords[i][0]) / 2, (coords[i - 1][1] + coords[i][1]) / 2];
    let best = { d: 8, n: null };
    for (const w of names)
      for (const line of w.lines)
        for (let k = 1; k < line.length; k++) {
          const d = pointToSegmentM(mid, line[k - 1], line[k]);
          if (d < best.d) best = { d, n: w.properties.name };
        }
    const n = best.n ?? '·';
    if (seq.at(-1) !== n) seq.push(n);
  }
  return seq.join(' → ');
}

export const SAMPLES = [
  { id: 'quiapo-church-to-quezon-blvd', start: [120.9837, 14.5987], board: ['Quezon Boulevard', [120.9852, 14.6008]] },
  { id: 'quiapo-church-to-rizal-ave', start: [120.9837, 14.5987], board: ['Rizal Avenue', [120.9818, 14.5995]] },
  { id: 'lawton-plaza-to-villegas', start: [120.9805, 14.5947], board: ['Antonio Villegas Street', [120.9817, 14.5925]] },
  { id: 'ust-campus-to-espana', start: [120.989, 14.6098], board: ['España Boulevard', [120.9893, 14.607]] },
  { id: 'dapitan-to-lacson', start: [120.991, 14.6125], board: ['A. H. Lacson Avenue', [120.992, 14.611]] },
  { id: 'port-area-to-bonifacio-drive', start: [120.9705, 14.5875], board: ['Bonifacio Drive', [120.9722, 14.59]] },
  { id: 'cubao-across-edsa', start: [121.05, 14.62], board: ['General Araneta Avenue', [121.0532, 14.6197]] },
];

for (const sample of SAMPLES) {
  const board = onNamed(...sample.board);
  const t0 = performance.now();
  const walk = streetWalk(sample.start, board, ways);
  const t1 = performance.now();
  for (let i = 0; i < 4; i++) streetWalk(sample.start, board, ways);
  const warm = (performance.now() - t1) / 4;
  const plane = planeAround(sample.start);
  const b = [plane.toPlane(sample.start), plane.toPlane(board)];
  const box = [Math.min(b[0].x, b[1].x) - 200, Math.min(b[0].y, b[1].y) - 200, Math.max(b[0].x, b[1].x) + 200, Math.max(b[0].y, b[1].y) + 200];
  const graph = walkGraph(ways, plane, box);
  const crow = haversine(sample.start, board);
  console.log(`\n${sample.id}: board at ${board.map((v) => v.toFixed(5)).join(',')}`);
  console.log(`  straight ${crow.toFixed(0)} m; walk ${walk.metres.toFixed(0)} m (${(walk.metres / crow).toFixed(2)}x), ${walk.coordinates.length} points, straight because: ${walk.straightBecause}`);
  console.log(`  graph ${graph.nodes.length} nodes, ${graph.edges.length} edges, box ${((box[2] - box[0])).toFixed(0)}x${(box[3] - box[1]).toFixed(0)} m; first run ${(t1 - t0).toFixed(1)} ms, warm ${warm.toFixed(1)} ms`);
  console.log(`  via: ${namesAlong(walk.coordinates)}`);

  // Draw: 4 px per metre... fit the box in 900 px.
  const size = 900;
  const drawn = walk.coordinates.map((p) => plane.toPlane(p));
  const view = [Math.min(...drawn.map((p) => p.x)) - 60, Math.min(...drawn.map((p) => p.y)) - 60, Math.max(...drawn.map((p) => p.x)) + 60, Math.max(...drawn.map((p) => p.y)) + 60];
  const scale = size / Math.max(view[2] - view[0], view[3] - view[1]);
  const px = ([lng, lat]) => { const p = plane.toPlane([lng, lat]); return [(p.x - view[0]) * scale, size - (p.y - view[1]) * scale]; };
  const c = canvas(size, size);
  for (const w of ways) {
    const kind = walkKind(w.properties);
    const colour = !kind ? [235, 170, 170] : w.properties.subclass === 'steps' ? [240, 160, 0] : kind.level.startsWith('bridge') ? [120, 150, 230] : kind.level.startsWith('tunnel') ? [190, 120, 220] : [175, 175, 175];
    for (const line of w.lines) for (let i = 1; i < line.length; i++) c.line(px(line[i - 1]), px(line[i]), colour, w.properties.class === 'path' ? 0 : 1);
  }
  c.line(px(sample.start), px(board), [0, 0, 0], 1, 6);
  for (let i = 1; i < walk.coordinates.length; i++) c.line(px(walk.coordinates[i - 1]), px(walk.coordinates[i]), [20, 160, 60], 2);
  c.dot(...px(sample.start), [230, 120, 0], 7);
  c.dot(...px(board), [200, 0, 0], 7);
  writeFileSync(join(out, `${sample.id}.png`), c.png());
}

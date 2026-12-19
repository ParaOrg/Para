// Spike only: where each walk crosses a big road (trunk or primary) and how. Reads the walks'
// OpenStreetMap nodes (walks.jsonl, from walks.mjs) and the walkable ways with their node
// locations (an OPL file from osmium). A ground crossing is a node of a big road the walk passes
// through without walking along that road. It is at a junction when another street meets the big
// road there or within 30 m along it; otherwise it is mid-block. Footbridges: the walk uses a
// footway, path or steps tagged as a bridge.
// Usage: node crossings.mjs <walks.jsonl> <ways.opl> <label>...
// Prints one markdown table row per walk and label.
import { createReadStream, readFileSync } from 'node:fs';
import { createInterface } from 'node:readline';

const [walksFile, oplFile, ...labels] = process.argv.slice(2);
const rows = readFileSync(walksFile, 'utf8')
  .split('\n')
  .filter(Boolean)
  .map((line) => JSON.parse(line))
  .filter((row) => labels.includes(row.label));

const M_PER_DEG_LAT = 110_600;
const M_PER_DEG_LNG = 107_500;
const JUNCTION_METRES = 30;
const SAME_CROSSING_METRES = 60;
const BIG = new Set(['trunk', 'trunk_link', 'primary', 'primary_link']);
const STREETS = new Set([
  'secondary', 'tertiary', 'residential', 'unclassified', 'living_street', 'road', 'service',
  'trunk', 'primary',
]);
const FOOTLIKE = new Set(['footway', 'path', 'steps', 'pedestrian', 'corridor']);

const decode = (text) => text.replace(/%([0-9a-f]+)%/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)));
const metres = ([a, b], [c, d]) => Math.hypot((c - a) * M_PER_DEG_LNG, (d - b) * M_PER_DEG_LAT);

/** Every way, and for each node the ways it is on. */
const ways = [];
const waysOfNode = new Map();
const lines = createInterface({ input: createReadStream(oplFile), crlfDelay: Infinity });
for await (const line of lines) {
  if (!line.startsWith('w')) continue;
  const fields = Object.fromEntries(line.split(' ').map((field) => [field[0], field.slice(1)]));
  const tags = Object.fromEntries(
    (fields.T ?? '')
      .split(',')
      .filter(Boolean)
      .map((pair) => pair.split('=').map(decode)),
  );
  if (!tags.highway) continue;
  const nodes = [];
  const locations = [];
  for (const ref of (fields.N ?? '').split(',').filter(Boolean)) {
    const match = /^n(\d+)x([-\d.]+)y([-\d.]+)$/.exec(ref);
    if (!match) continue;
    nodes.push(Number(match[1]));
    locations.push([Number(match[2]), Number(match[3])]);
  }
  const index = ways.length;
  ways.push({
    id: fields.w,
    highway: tags.highway,
    name: tags.name ?? '',
    isBridge: Boolean(tags.bridge && tags.bridge !== 'no'),
    nodes,
    locations,
  });
  for (const node of nodes) {
    const list = waysOfNode.get(node);
    if (list) list.push(index);
    else waysOfNode.set(node, [index]);
  }
}

const isBigWay = (way) => BIG.has(way.highway) && !way.isBridge;

/** Metres from node position `at` on `way` to the nearest junction with another street, or null. */
function metresToJunction(way, at) {
  const meets = (node) =>
    (waysOfNode.get(node) ?? []).some((index) => {
      const other = ways[index];
      return STREETS.has(other.highway) && other.name !== way.name;
    });
  let best = null;
  for (const direction of [-1, 1]) {
    let walked = 0;
    for (let i = at; i >= 0 && i < way.nodes.length; i += direction) {
      if (i !== at) walked += metres(way.locations[i - direction], way.locations[i]);
      if (walked > JUNCTION_METRES) break;
      if (meets(way.nodes[i])) {
        best = best === null ? walked : Math.min(best, walked);
        break;
      }
    }
  }
  return best;
}

for (const row of rows) {
  const walk = row.nodes ?? [];
  const crossings = [];
  const footbridges = new Set();
  let along = 0;
  let previousLocation = null;
  for (let i = 0; i < walk.length; i++) {
    const node = walk[i];
    const on = (waysOfNode.get(node) ?? []).map((index) => ways[index]);
    const location = on[0]?.locations[on[0].nodes.indexOf(node)] ?? previousLocation;
    if (previousLocation && location) along += metres(previousLocation, location);
    previousLocation = location;
    for (const way of on) {
      if (FOOTLIKE.has(way.highway) && way.isBridge && (walk[i + 1] && way.nodes.includes(walk[i + 1]))) {
        footbridges.add(way.name || `way ${way.id}`);
      }
    }
    if (i === 0 || i === walk.length - 1) continue;
    for (const way of on.filter(isBigWay)) {
      const isAlong = way.nodes.includes(walk[i - 1]) || way.nodes.includes(walk[i + 1]);
      if (isAlong) continue;
      const toJunction = metresToJunction(way, way.nodes.indexOf(node));
      const last = crossings.at(-1);
      if (last && last.road === (way.name || way.highway) && along - last.at < SAME_CROSSING_METRES) {
        last.halves += 1;
        continue;
      }
      crossings.push({ road: way.name || way.highway, at: along, toJunction, halves: 1 });
    }
  }
  const described = crossings.map(({ road, toJunction, halves }) => {
    const where = toJunction === null ? 'mid-block' : `junction, ${Math.round(toJunction)} m`;
    return `${road} (${where}${halves > 1 ? `, ${halves} halves` : ''})`;
  });
  console.log(
    `| ${row.label} | ${row.id} | ${row.metres ?? '-'} | ${row.seconds ?? '-'} | ${described.join('; ') || 'none'} | ${[...footbridges].join('; ') || 'none'} |`,
  );
}

// What the walking profile and the walk suite both need to know of the big roads (trunk and
// primary), worked out from the walkable ways with their node locations (the OPL file
// scripts/router/build-graph.sh writes). OSRM's profile sees one way or one node at a time, so
// these are worked out here, once, for both (.scratch/walking-router/README.md, section 6):
//
//   - The halves of dual carriageways: a one-way big road with another of the same name (or ref)
//     going the other way within DUAL_METRES. A one-way street alone is a whole road. A one-way
//     link (a slip lane) is a half too.
//   - The crossing points: the nodes of a big road where a walk may cross it on the ground. A
//     street (not a service road) of another name meets the road there or within JUNCTION_METRES
//     along it, its pieces followed; or the node has traffic signals.
//
// Written for the profile as lines of `h <way id>` and `c <node id>`:
//
//   node scripts/router/road-facts.mjs <ways.opl> <road-facts.txt>
import { createReadStream, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { pathToFileURL } from 'node:url';

const M_PER_DEG_LAT = 110_600;
const M_PER_DEG_LNG = 107_500; // at about 14.6° N
export const JUNCTION_METRES = 30;
const DUAL_METRES = 80;
// About DUAL_METRES, in degrees, so the halves' search looks at the cells around a point only.
const CELL_DEGREES = 0.0008;
const OPPOSITE = -0.7;
export const BIG = new Set(['trunk', 'trunk_link', 'primary', 'primary_link']);
const LINKS = new Set(['trunk_link', 'primary_link']);
const STREETS = new Set([
  ...BIG,
  'secondary',
  'secondary_link',
  'tertiary',
  'tertiary_link',
  'residential',
  'unclassified',
  'living_street',
  'road',
]);

const decode = (text) =>
  text.replace(/%([0-9a-f]+)%/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)));
const toMetres = ([lng, lat]) => [lng * M_PER_DEG_LNG, lat * M_PER_DEG_LAT];
export const metres = (a, b) => {
  const [[ax, ay], [bx, by]] = [toMetres(a), toMetres(b)];
  return Math.hypot(bx - ax, by - ay);
};

/** Metres from a point to the segment a–b, all [lng, lat]. */
export function metresToSegment(point, a, b) {
  const [[px, py], [ax, ay], [bx, by]] = [toMetres(point), toMetres(a), toMetres(b)];
  const length = (bx - ax) ** 2 + (by - ay) ** 2;
  const t = length
    ? Math.max(0, Math.min(1, ((px - ax) * (bx - ax) + (py - ay) * (by - ay)) / length))
    : 0;
  return Math.hypot(px - (ax + t * (bx - ax)), py - (ay + t * (by - ay)));
}

/** A road is its name; an unnamed one is its kind, so an unnamed street still meets a big road. */
export const roadOf = (way) => way.name || way.highway;

function tagsOf(field = '') {
  return Object.fromEntries(
    field
      .split(',')
      .filter(Boolean)
      .map((pair) => pair.split('=').map(decode)),
  );
}

const isSignalled = (tags) =>
  tags.highway === 'traffic_signals' ||
  tags.crossing === 'traffic_signals' ||
  tags['crossing:signals'] === 'yes';

/** The ways and signalled nodes of an OPL file's lines. */
export async function readWays(lines) {
  const ways = [];
  const waysOfNode = new Map();
  const signalled = new Set();
  for await (const line of lines) {
    const fields = Object.fromEntries(line.split(' ').map((field) => [field[0], field.slice(1)]));
    if (line.startsWith('n')) {
      if (isSignalled(tagsOf(fields.T))) signalled.add(Number(fields.n));
      continue;
    }
    if (!line.startsWith('w')) continue;
    const tags = tagsOf(fields.T);
    if (!tags.highway) continue;
    const nodes = [];
    const locations = [];
    for (const ref of (fields.N ?? '').split(',').filter(Boolean)) {
      const match = /^n(\d+)x([-\d.]+)y([-\d.]+)$/.exec(ref);
      if (!match) continue;
      nodes.push(Number(match[1]));
      locations.push([Number(match[2]), Number(match[3])]);
    }
    // A way drawn against its direction (oneway=-1) is turned round, so its nodes go its way.
    if (tags.oneway === '-1') [nodes, locations].forEach((list) => list.reverse());
    const index = ways.length;
    ways.push({
      id: fields.w,
      highway: tags.highway,
      name: tags.name ?? '',
      ref: tags.ref ?? '',
      isOneway: ['yes', '1', '-1'].includes(tags.oneway ?? ''),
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
  return { ways, waysOfNode, signalled };
}

/** readWays over a file. */
export const readWaysFile = (path) =>
  readWays(createInterface({ input: createReadStream(path), crlfDelay: Infinity }));

/**
 * Metres along the big road from `way`'s node at `at` to the nearest street of another name, its
 * pieces followed where it is drawn in several ways; null when none is within JUNCTION_METRES.
 */
export function metresToJunction({ ways, waysOfNode }, way, at) {
  const road = roadOf(way);
  const waysAt = (node) => (waysOfNode.get(node) ?? []).map((index) => ways[index]);
  const meets = (node) => waysAt(node).some((o) => STREETS.has(o.highway) && roadOf(o) !== road);
  let best = null;
  for (const direction of [-1, 1]) {
    let [piece, i, step, walked] = [way, at, direction, 0];
    for (let hops = 0; hops < 10;) {
      if (meets(piece.nodes[i])) {
        best = best === null ? walked : Math.min(best, walked);
        break;
      }
      const next = i + step;
      if (next < 0 || next >= piece.nodes.length) {
        // The road's next piece, from the node this one ends at.
        const end = piece.nodes[i];
        const following = waysAt(end).find(
          (o) => o !== piece && BIG.has(o.highway) && roadOf(o) === road && o.nodes.length > 1,
        );
        if (!following) break;
        const from = following.nodes.indexOf(end);
        if (from !== 0 && from !== following.nodes.length - 1) break;
        [piece, i, step] = [following, from, from === 0 ? 1 : -1];
        hops += 1;
        continue;
      }
      walked += metres(piece.locations[i], piece.locations[next]);
      if (walked > JUNCTION_METRES) break;
      i = next;
    }
  }
  return best;
}

const cellOf = ([lng, lat]) =>
  `${Math.floor(lng / CELL_DEGREES)},${Math.floor(lat / CELL_DEGREES)}`;
const directionOf = (a, b) => {
  const [[ax, ay], [bx, by]] = [toMetres(a), toMetres(b)];
  const length = Math.hypot(bx - ax, by - ay) || 1;
  return [(bx - ax) / length, (by - ay) / length];
};

/** The ids of the ways that are one half of a dual carriageway. */
export function findHalves({ ways }) {
  const halves = new Set();
  const segments = new Map(); // cell → [way, i] of segments near it
  const candidates = ways.filter((way) => BIG.has(way.highway) && way.isOneway);
  for (const way of candidates) {
    if (LINKS.has(way.highway)) halves.add(way.id);
    if (LINKS.has(way.highway) || !(way.name || way.ref)) continue;
    for (let i = 1; i < way.locations.length; i++) {
      const [a, b] = [way.locations[i - 1], way.locations[i]];
      const samples = Math.ceil(metres(a, b) / (DUAL_METRES / 4)) + 1;
      const cells = new Set();
      for (let s = 0; s <= samples; s++) {
        const t = s / samples;
        cells.add(cellOf([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]));
      }
      for (const cell of cells) {
        const list = segments.get(cell);
        if (list) list.push([way, i]);
        else segments.set(cell, [[way, i]]);
      }
    }
  }
  const isPair = (way, other) =>
    other !== way &&
    !LINKS.has(other.highway) &&
    ((way.name && other.name === way.name) || (way.ref && other.ref === way.ref));
  for (const way of candidates) {
    if (LINKS.has(way.highway) || halves.has(way.id)) continue;
    paired: for (let i = 1; i < way.locations.length; i++) {
      const [a, b] = [way.locations[i - 1], way.locations[i]];
      const middle = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      const [dx, dy] = directionOf(a, b);
      const [cx, cy] = cellOf(middle).split(',').map(Number);
      for (let x = cx - 1; x <= cx + 1; x++) {
        for (let y = cy - 1; y <= cy + 1; y++) {
          for (const [other, j] of segments.get(`${x},${y}`) ?? []) {
            if (!isPair(way, other)) continue;
            const [c, d] = [other.locations[j - 1], other.locations[j]];
            const [ex, ey] = directionOf(c, d);
            if (dx * ex + dy * ey > OPPOSITE) continue;
            if (metresToSegment(middle, c, d) > DUAL_METRES) continue;
            halves.add(way.id);
            halves.add(other.id);
            break paired;
          }
        }
      }
    }
  }
  return halves;
}

/** The nodes of big roads where a walk may cross them on the ground. */
export function findCrossingPoints(index) {
  const points = new Set(index.signalled);
  for (const way of index.ways) {
    if (!BIG.has(way.highway)) continue;
    way.nodes.forEach((node, i) => {
      if (!points.has(node) && metresToJunction(index, way, i) !== null) points.add(node);
    });
  }
  return points;
}

/** Both, as the profile reads them. */
export function roadFactsText(index) {
  const lines = [];
  for (const id of findHalves(index)) lines.push(`h ${id}`);
  for (const node of findCrossingPoints(index)) lines.push(`c ${node}`);
  return `${lines.join('\n')}\n`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [waysFile, out] = process.argv.slice(2);
  const index = await readWaysFile(waysFile);
  const text = roadFactsText(index);
  writeFileSync(out, text);
  const counts = { h: 0, c: 0 };
  for (const line of text.split('\n')) if (line) counts[line[0]] += 1;
  process.stdout.write(`${counts.h} halves of dual carriageways, ${counts.c} crossing points\n`);
}

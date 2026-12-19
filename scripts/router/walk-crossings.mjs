// Where a walk crosses a big road (trunk or primary) and how, from the OpenStreetMap nodes it
// passes (OSRM's `annotations=nodes`) and the walkable ways with their node locations (the OPL file
// scripts/router/build-graph.sh writes). The owner's rules (.scratch/walking-router/README.md,
// section 6): a big road is crossed by a footbridge first, else on the ground at a junction or at
// a crossing with its own signals, never mid-block; a walk never goes along a trunk road.
//
// A ground crossing is a node where a big road the walk does not walk along lies on both sides of
// the walk (a road that only ends there, as lanes merging, is not crossed), or a short step along a
// big road's line, of no more than STEP_METRES, that leaves the walk on the road's other side: a
// walk that steps onto the line from the kerb and off it again to the same kerb (to a footbridge's
// stairs, say) walked along it; or a turn from one big road's line onto another's, as a walk on a
// line may be on either kerb. It is at a junction when another street meets the big road
// there or within JUNCTION_METRES along it, signalled when the node has traffic signals, else
// mid-block. A footbridge is a footway, path or steps tagged as a bridge that the walk goes along.
import { createReadStream } from 'node:fs';
import { createInterface } from 'node:readline';

const M_PER_DEG_LAT = 110_600;
const M_PER_DEG_LNG = 107_500; // at about 14.6° N
export const JUNCTION_METRES = 30;
const STEP_METRES = 30;
const SAME_CROSSING_METRES = 60;
const BIG = new Set(['trunk', 'trunk_link', 'primary', 'primary_link']);
const TRUNK = new Set(['trunk', 'trunk_link']);
const STREETS = new Set([
  'trunk',
  'primary',
  'secondary',
  'tertiary',
  'residential',
  'unclassified',
  'living_street',
  'road',
  'service',
]);
const FOOTLIKE = new Set(['footway', 'path', 'steps', 'pedestrian', 'corridor']);

const decode = (text) =>
  text.replace(/%([0-9a-f]+)%/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)));
const metres = ([a, b], [c, d]) => Math.hypot((c - a) * M_PER_DEG_LNG, (d - b) * M_PER_DEG_LAT);

const angleOf = ([a, b], [c, d]) => Math.atan2((d - b) * M_PER_DEG_LAT, (c - a) * M_PER_DEG_LNG);

/**
 * Each road (by name) that meets `node` on both sides of the walk from `back` to `ahead`, as one of
 * its ways: the walk crosses it there.
 */
function roadsCrossedAt(node, here, back, ahead, passing) {
  const turn = (angle) => (angle + 4 * Math.PI) % (2 * Math.PI);
  const toAhead = angleOf(here, ahead);
  const toBack = turn(angleOf(here, back) - toAhead);
  const sides = new Map(); // road → { way, left, right }
  for (const way of passing) {
    way.nodes.forEach((id, i) => {
      if (id !== node) return;
      for (const leg of [way.locations[i - 1], way.locations[i + 1]]) {
        if (!leg) continue;
        const angle = turn(angleOf(here, leg) - toAhead);
        const road = way.name || way.highway;
        const seen = sides.get(road) ?? { way, left: false, right: false };
        // Counter-clockwise from the way ahead to the way back is the walk's left.
        if (angle > 0 && angle < toBack) seen.left = true;
        if (angle > toBack) seen.right = true;
        sides.set(road, seen);
      }
    });
  }
  return [...sides.values()].filter(({ left, right }) => left && right).map(({ way }) => way);
}

/** Which side of the way's line a point is on, by the line's nearest segment: 1, -1, or 0 on it. */
function sideOf(way, point) {
  const [px, py] = [point[0] * M_PER_DEG_LNG, point[1] * M_PER_DEG_LAT];
  let nearest = null;
  for (let i = 1; i < way.locations.length; i++) {
    const [ax, ay] = [
      way.locations[i - 1][0] * M_PER_DEG_LNG,
      way.locations[i - 1][1] * M_PER_DEG_LAT,
    ];
    const [bx, by] = [way.locations[i][0] * M_PER_DEG_LNG, way.locations[i][1] * M_PER_DEG_LAT];
    const length = (bx - ax) ** 2 + (by - ay) ** 2;
    const t = length
      ? Math.max(0, Math.min(1, ((px - ax) * (bx - ax) + (py - ay) * (by - ay)) / length))
      : 0;
    const distance = Math.hypot(px - (ax + t * (bx - ax)), py - (ay + t * (by - ay)));
    if (!nearest || distance < nearest.distance) {
      nearest = { distance, side: Math.sign((bx - ax) * (py - ay) - (by - ay) * (px - ax)) };
    }
  }
  return nearest ? nearest.side : 0;
}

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
  return { ways, waysOfNode, signalled };
}

/** readWays over a file. */
export const readWaysFile = (path) =>
  readWays(createInterface({ input: createReadStream(path), crlfDelay: Infinity }));

/** Metres along `way` from its node at `at` to the nearest junction with another street. */
function metresToJunction({ ways, waysOfNode }, way, at) {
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

/** The walk's ground crossings of big roads, the footbridges it uses, and metres along trunks. */
export function analyseWalk(index, walk) {
  const { ways, waysOfNode, signalled } = index;
  const waysAt = (node) => (waysOfNode.get(node) ?? []).map((i) => ways[i]);
  const locationOf = (node) => {
    const way = waysAt(node)[0];
    return way ? way.locations[way.nodes.indexOf(node)] : null;
  };
  const crossings = [];
  const footbridges = new Set();
  const onBig = new Map(); // big way → where the walk stepped onto its line, and from which side
  let along = 0;
  let alongTrunkMetres = 0;

  const addCrossing = (way, node) => {
    const road = way.name || way.highway;
    const last = crossings.at(-1);
    if (last && last.road === road && along - last.at < SAME_CROSSING_METRES) {
      last.halves += 1;
      return;
    }
    const toJunction = metresToJunction(index, way, way.nodes.indexOf(node));
    const isSignalledHere = signalled.has(node);
    crossings.push({
      road,
      at: along,
      toJunction: toJunction === null ? null : Math.round(toJunction),
      isSignalled: isSignalledHere,
      isMidBlock: toJunction === null && !isSignalledHere,
      halves: 1,
    });
  };

  for (let i = 0; i < walk.length; i++) {
    const node = walk[i];
    const [previous, next] = [walk[i - 1], walk[i + 1]];
    const here = locationOf(node);
    const there = next === undefined ? null : locationOf(next);
    const step = here && there ? metres(here, there) : 0;
    const shared = waysAt(node).filter((way) => next !== undefined && way.nodes.includes(next));
    if (shared.some((way) => FOOTLIKE.has(way.highway) && way.isBridge)) {
      for (const way of shared) if (way.isBridge) footbridges.add(way.name || `way ${way.id}`);
    }
    if (shared.some((way) => TRUNK.has(way.highway) && !way.isBridge)) alongTrunkMetres += step;
    if (i > 0 && i < walk.length - 1) {
      const passing = [];
      for (const way of waysAt(node).filter((w) => BIG.has(w.highway) && !w.isBridge)) {
        const fromIt = way.nodes.includes(previous);
        const ontoIt = way.nodes.includes(next);
        if (!fromIt && !ontoIt) passing.push(way);
        else if (!fromIt && ontoIt && !onBig.has(way)) {
          const before = locationOf(previous);
          onBig.set(way, { at: along, node, way, side: before ? sideOf(way, before) : 0 });
        } else if (fromIt && !ontoIt && onBig.has(way)) {
          // A short stretch on the big road's line, then off it: a crossing where it began.
          const stepped = onBig.get(way);
          onBig.delete(way);
          // The same road, split into another way: still on its line.
          const sameRoad = shared.find(
            (other) => BIG.has(other.highway) && other.name === way.name,
          );
          if (sameRoad) onBig.set(sameRoad, stepped);
          else if (along - stepped.at <= STEP_METRES) {
            // Judged by the line it stepped onto, so a road drawn in pieces either way agrees.
            const side = there ? sideOf(stepped.way, there) : 0;
            const isSameKerb = side !== 0 && side === stepped.side;
            if (!isSameKerb) addCrossing(stepped.way, stepped.node);
          }
        }
      }
      const roadOf = (way) => way.name || way.highway;
      const fromBig = waysAt(node).filter(
        (way) => BIG.has(way.highway) && !way.isBridge && way.nodes.includes(previous),
      );
      const ontoBig = shared.filter((way) => BIG.has(way.highway) && !way.isBridge);
      const isSameRoad = ontoBig.some((onto) =>
        fromBig.some((from) => roadOf(from) === roadOf(onto)),
      );
      if (fromBig.length && ontoBig.length && !isSameRoad) addCrossing(ontoBig[0], node);
      // The road the walk goes along is not crossed by it, in whatever pieces it is drawn.
      const walkedRoads = new Set([...fromBig, ...ontoBig].map(roadOf));
      const others = passing.filter((way) => !walkedRoads.has(roadOf(way)));
      const back = locationOf(previous);
      if (others.length && here && back && there) {
        for (const way of roadsCrossedAt(node, here, back, there, others)) addCrossing(way, node);
      }
    }
    along += step;
  }
  for (const crossing of crossings) crossing.at = Math.round(crossing.at);
  return {
    crossings,
    footbridges: [...footbridges],
    alongTrunkMetres: Math.round(alongTrunkMetres),
  };
}

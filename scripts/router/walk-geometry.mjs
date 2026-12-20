// Checks on a walk's line, for the walk suite (.scratch/walking-router/README.md, "How we prove it
// works"): how far the walk runs beside a trunk road's line, and how near it passes a named way's
// middle. The walk is its OpenStreetMap nodes; their places come from the ways' index
// (scripts/router/road-facts.mjs).
import { metres, metresToSegment } from './road-facts.mjs';

const TRUNK = new Set(['trunk', 'trunk_link']);
export const NEAR_TRUNK_METRES = 3;
const SAMPLE_METRES = 2;
const CELL_DEGREES = 0.0002; // about 22 m, far more than NEAR_TRUNK_METRES

const cellOf = ([lng, lat]) =>
  `${Math.floor(lng / CELL_DEGREES)},${Math.floor(lat / CELL_DEGREES)}`;
const trunkCells = new WeakMap();

/** The trunk roads' segments, by the cells they pass. */
function trunkSegments({ ways }) {
  const cells = new Map();
  for (const way of ways.filter((w) => TRUNK.has(w.highway))) {
    for (let i = 1; i < way.locations.length; i++) {
      const [a, b] = [way.locations[i - 1], way.locations[i]];
      const samples = Math.ceil(metres(a, b) / 10) + 1;
      const seen = new Set();
      for (let s = 0; s <= samples; s++) {
        const t = s / samples;
        seen.add(cellOf([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]));
      }
      for (const cell of seen) {
        const list = cells.get(cell);
        if (list) list.push([a, b]);
        else cells.set(cell, [[a, b]]);
      }
    }
  }
  return cells;
}

function isNearTrunk(cells, point) {
  const [cx, cy] = cellOf(point).split(',').map(Number);
  for (let x = cx - 1; x <= cx + 1; x++) {
    for (let y = cy - 1; y <= cy + 1; y++) {
      for (const [a, b] of cells.get(`${x},${y}`) ?? []) {
        if (metresToSegment(point, a, b) <= NEAR_TRUNK_METRES) return true;
      }
    }
  }
  return false;
}

/** The walk's steps: each pair of its nodes, their places, and the ways between them. */
function stepsOf({ ways, waysOfNode }, walk) {
  const locationOf = (node) => {
    const index = waysOfNode.get(node)?.[0];
    return index === undefined ? null : ways[index].locations[ways[index].nodes.indexOf(node)];
  };
  return walk.slice(1).map((node, i) => ({
    from: locationOf(walk[i]),
    to: locationOf(node),
    ways: (waysOfNode.get(walk[i]) ?? []).map((j) => ways[j]).filter((w) => w.nodes.includes(node)),
  }));
}

/**
 * The longest stretch of the walk, in metres, within NEAR_TRUNK_METRES of a trunk road's line. A
 * footbridge or underpass above or below one is no stretch beside it.
 */
export function longestBesideTrunk(index, walk) {
  if (!trunkCells.has(index)) trunkCells.set(index, trunkSegments(index));
  const cells = trunkCells.get(index);
  let [run, longest] = [0, 0];
  for (const { from, to, ways } of stepsOf(index, walk)) {
    const isOverOrUnder = ways.some((w) => !TRUNK.has(w.highway) && w.isBridge);
    if (!from || !to || isOverOrUnder) {
      run = 0;
      continue;
    }
    const length = metres(from, to);
    const samples = Math.max(1, Math.ceil(length / SAMPLE_METRES));
    for (let s = 1; s <= samples; s++) {
      const t = s / samples;
      const point = [from[0] + t * (to[0] - from[0]), from[1] + t * (to[1] - from[1])];
      run = isNearTrunk(cells, point) ? run + length / samples : 0;
      longest = Math.max(longest, run);
    }
  }
  return Math.round(longest);
}

/** Metres from the middle of the longest way named `name` to the walk's line; null if none. */
export function metresFromMiddleOf(index, name, walk) {
  const named = index.ways.filter((way) => way.name === name && way.locations.length > 1);
  const lengthOf = (way) =>
    way.locations.slice(1).reduce((sum, b, i) => sum + metres(way.locations[i], b), 0);
  const way = named.sort((a, b) => lengthOf(b) - lengthOf(a))[0];
  if (!way) return null;
  let left = lengthOf(way) / 2;
  let middle = way.locations[0];
  for (let i = 1; i < way.locations.length; i++) {
    const [a, b] = [way.locations[i - 1], way.locations[i]];
    const length = metres(a, b);
    if (left <= length) {
      const t = length ? left / length : 0;
      middle = [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])];
      break;
    }
    left -= length;
  }
  const distances = stepsOf(index, walk)
    .filter(({ from, to }) => from && to)
    .map(({ from, to }) => metresToSegment(middle, from, to));
  return distances.length ? Math.round(Math.min(...distances)) : null;
}

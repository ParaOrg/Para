// How the ways of one street name in one city become streets (street-ways.mjs): joined where an end
// of one comes within SAME_STREET_M of any segment of another, found through a grid so each end is
// measured only against the segments near it.

import { M_PER_DEG, pointToSegmentM } from '../../src/shared/utils/geo.ts';

/** Two ways of one name and city this close, an end of one to any part of the other, are one street. */
export const SAME_STREET_M = 150;
/**
 * A grid cell at least SAME_STREET_M across both ways as far north as the Philippines reach (21°N),
 * where a degree of longitude is shortest: a match is then always in an end's cell or a neighbour.
 */
const CELL_DEG = SAME_STREET_M / (M_PER_DEG * Math.cos((21 * Math.PI) / 180));

const cellOf = (value) => Math.floor(value / CELL_DEG);

/** Each segment of the ways in every grid cell its box touches, beside its way's index. */
function segmentCells(ways) {
  const cells = new Map();
  ways.forEach(({ line }, i) => {
    for (let k = 1; k < line.length; k++) {
      const [a, b] = [line[k - 1], line[k]];
      for (let x = cellOf(Math.min(a[0], b[0])); x <= cellOf(Math.max(a[0], b[0])); x++)
        for (let y = cellOf(Math.min(a[1], b[1])); y <= cellOf(Math.max(a[1], b[1])); y++) {
          const held = cells.get(`${x},${y}`);
          if (held) held.push([i, a, b]);
          else cells.set(`${x},${y}`, [[i, a, b]]);
        }
    }
  });
  return cells;
}

/**
 * The ways of one group joined where an end of one lies within SAME_STREET_M of any segment of the
 * other: end to end, a branch meeting the middle of a long segment, or two carriageways.
 */
export function joinedWays(ways) {
  const parent = ways.map((_, i) => i);
  const root = (i) => (parent[i] === i ? i : (parent[i] = root(parent[i])));
  const cells = segmentCells(ways);
  ways.forEach(({ line }, i) => {
    for (const end of [line[0], line[line.length - 1]]) {
      const [x, y] = [cellOf(end[0]), cellOf(end[1])];
      for (let dx = -1; dx <= 1; dx++)
        for (let dy = -1; dy <= 1; dy++)
          for (const [j, a, b] of cells.get(`${x + dx},${y + dy}`) ?? [])
            if (root(j) !== root(i) && pointToSegmentM(end, a, b) <= SAME_STREET_M)
              parent[root(j)] = root(i);
    }
  });
  const joined = new Map();
  ways.forEach((way, i) => {
    const held = joined.get(root(i));
    if (held) held.push(way);
    else joined.set(root(i), [way]);
  });
  return [...joined.values()];
}

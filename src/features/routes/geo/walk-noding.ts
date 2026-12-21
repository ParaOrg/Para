import type { PlanePoint } from './walk-plane';
import { crossing, nearCells, project, segmentGrid } from './walk-segment-grid';
import { isGroundLevel } from './walk-ways';

/*
 * The tiles keep a junction as a shared point only where simplifying left it:
 * a side street often ends on the middle of a main street's straight segment,
 * and two streets may cross with no point at all where they meet. Noding puts
 * a point there, so the walk can turn. It never does so between levels: a
 * street that passes under a bridge does not meet it.
 */

/** A line's point on the patch. */
export interface RawPoint extends PlanePoint {
  /** The level of the line it is on (walk-ways.ts). */
  level: string;
  /** A line's own end (not one a tile's edge or the search box made): it may meet a way of any level. */
  isFree: boolean;
}

export interface RawSegment {
  a: number;
  b: number;
  level: string;
  costFactor: number;
}

export interface RawNetwork {
  points: RawPoint[];
  segments: RawSegment[];
}

/** `network` with a point wherever a free end meets a segment, or two ways cross, at one level. */
export function nodeNetwork(network: RawNetwork, joinM: number): RawNetwork {
  const points = [...network.points];
  const { segments } = network;
  const grid = segmentGrid(network.points, segments);
  const splits = new Map<number, { t: number; point: number }[]>();
  const split = (segment: number, t: number, point: number) => {
    const list = splits.get(segment);
    if (list) list.push({ t, point });
    else splits.set(segment, [{ t, point }]);
  };

  points.forEach((point, index) => {
    if (!point.isFree) return;
    const seen = new Set<number>();
    for (const segmentIndex of nearCells(grid, point)) {
      const segment = segments[segmentIndex];
      if (seen.has(segmentIndex) || segment.a === index || segment.b === index) continue;
      seen.add(segmentIndex);
      if (!isGroundLevel(segment.level) && segment.level !== point.level) continue;
      const [a, b] = [points[segment.a], points[segment.b]];
      const { t, distance } = project(point, a, b);
      const along = t * Math.hypot(b.x - a.x, b.y - a.y);
      const fromEnd = (1 - t) * Math.hypot(b.x - a.x, b.y - a.y);
      if (distance > joinM || along <= joinM || fromEnd <= joinM) continue;
      points.push({
        x: a.x + t * (b.x - a.x),
        y: a.y + t * (b.y - a.y),
        level: segment.level,
        isFree: false,
      });
      split(segmentIndex, t, points.length - 1);
    }
  });

  const tried = new Set<string>();
  for (const cell of grid.values()) {
    for (let i = 0; i < cell.length; i++) {
      for (let j = i + 1; j < cell.length; j++) {
        const [first, second] = [segments[cell[i]], segments[cell[j]]];
        if (first.level !== second.level || !isGroundLevel(first.level)) continue;
        const pair = `${Math.min(cell[i], cell[j])}:${Math.max(cell[i], cell[j])}`;
        if (tried.has(pair)) continue;
        tried.add(pair);
        const [a, b] = [points[first.a], points[first.b]];
        const at = crossing(a, b, points[second.a], points[second.b]);
        if (!at) continue;
        points.push({
          x: a.x + at[0] * (b.x - a.x),
          y: a.y + at[0] * (b.y - a.y),
          level: first.level,
          isFree: false,
        });
        split(cell[i], at[0], points.length - 1);
        split(cell[j], at[1], points.length - 1);
      }
    }
  }

  const noded = segments.flatMap((segment, index) => {
    const cuts = splits.get(index);
    if (!cuts) return [segment];
    const chain = [segment.a, ...cuts.sort((p, q) => p.t - q.t).map((cut) => cut.point), segment.b];
    return chain.slice(1).map((b, k) => ({ ...segment, a: chain[k], b }));
  });
  return { points, segments: noded };
}

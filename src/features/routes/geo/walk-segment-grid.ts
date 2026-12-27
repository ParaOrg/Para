import type { PlanePoint } from './walk-plane';

/*
 * Segment geometry on the patch for noding and for joining a walk's ends:
 * a grid to find segments near a point, a projection, a crossing.
 */

const CELL_M = 20;

function cellKey(cx: number, cy: number): string {
  return `${cx},${cy}`;
}

/** The segments by the grid cells their boxes touch. */
export function segmentGrid(
  points: readonly PlanePoint[],
  segments: readonly { a: number; b: number }[],
): Map<string, number[]> {
  const grid = new Map<string, number[]>();
  segments.forEach(({ a, b }, index) => {
    const [p, q] = [points[a], points[b]];
    for (
      let cx = Math.floor(Math.min(p.x, q.x) / CELL_M);
      cx <= Math.floor(Math.max(p.x, q.x) / CELL_M);
      cx++
    ) {
      for (
        let cy = Math.floor(Math.min(p.y, q.y) / CELL_M);
        cy <= Math.floor(Math.max(p.y, q.y) / CELL_M);
        cy++
      ) {
        const key = cellKey(cx, cy);
        const cell = grid.get(key);
        if (cell) cell.push(index);
        else grid.set(key, [index]);
      }
    }
  });
  return grid;
}

/** The segments in p's cell and the eight round it, so one that passes just over a cell's edge is met. */
export function nearCells(grid: Map<string, number[]>, p: PlanePoint): number[] {
  const [cx, cy] = [Math.floor(p.x / CELL_M), Math.floor(p.y / CELL_M)];
  const near: number[] = [];
  for (let dx = -1; dx <= 1; dx++) {
    for (let dy = -1; dy <= 1; dy++) near.push(...(grid.get(cellKey(cx + dx, cy + dy)) ?? []));
  }
  return near;
}

/** How far along a–b the point nearest p is (0–1), and how far p is from it. */
export function project(
  p: PlanePoint,
  a: PlanePoint,
  b: PlanePoint,
): { t: number; distance: number } {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const lengthSquared = dx * dx + dy * dy;
  const t = lengthSquared === 0 ? 0 : ((p.x - a.x) * dx + (p.y - a.y) * dy) / lengthSquared;
  const clamped = Math.max(0, Math.min(1, t));
  return { t: clamped, distance: Math.hypot(a.x + clamped * dx - p.x, a.y + clamped * dy - p.y) };
}

/** Where a–b and c–d cross strictly inside both, as a fraction of a–b and of c–d. */
export function crossing(
  a: PlanePoint,
  b: PlanePoint,
  c: PlanePoint,
  d: PlanePoint,
): [number, number] | null {
  const [rx, ry, sx, sy] = [b.x - a.x, b.y - a.y, d.x - c.x, d.y - c.y];
  const denominator = rx * sy - ry * sx;
  if (denominator === 0) return null;
  const t = ((c.x - a.x) * sy - (c.y - a.y) * sx) / denominator;
  const u = ((c.x - a.x) * ry - (c.y - a.y) * rx) / denominator;
  return t > 0 && t < 1 && u > 0 && u < 1 ? [t, u] : null;
}

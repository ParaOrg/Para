import { haversine, nearestOnSegment, type LngLat } from '@/shared/utils/geo';

import { pointAlong } from './passes-along';
import type { Ring } from './ring';

/*
 * The measures the beside rule (beside.ts) takes of a line near a box: where
 * it comes nearest and on which side, what of it is level with the box, and
 * how far it turns.
 */

/** A run of the line within reach of the box, in metres along it. */
export interface Piece {
  from: number;
  to: number;
}

/** Where a leg comes nearest the box: how far along, which side the box is on (1 right, -1 left, 0 on it), and in which piece. */
export interface Approach {
  metres: number;
  side: number;
  piece: Piece;
}

/** The segment `metres` along the line falls on, by its first point's index. */
export function segmentAt(along: readonly number[], metres: number): number {
  let i = 0;
  while (i < along.length - 2 && along[i + 1] <= metres) i++;
  return i;
}

/** A point of a ring's edge, and how far it is from the point asked about, in metres. */
interface RingPoint {
  point: LngLat;
  d: number;
}

/** The point of the ring's edge nearest p, and how far it is in metres. */
function nearestOnRing(p: LngLat, ring: Ring): RingPoint {
  let best = { point: ring[0], d: Infinity };
  for (let j = 0; j < ring.length; j++) {
    const { point } = nearestOnSegment(p, ring[j], ring[(j + 1) % ring.length]);
    const d = haversine(p, point);
    if (d < best.d) best = { point, d };
  }
  return best;
}

/**
 * Where the leg comes nearest the box, walked a metre at a time (a snapped
 * road has a vertex every 20–30 m) and at each of its vertices, and which side
 * of the line the box's nearest point is on there.
 */
export function nearestApproach(
  line: readonly LngLat[],
  along: readonly number[],
  ring: Ring,
  leg: readonly Piece[],
): Approach {
  let best = { d: Infinity, approach: { metres: leg[0].from, side: 0, piece: leg[0] } };
  for (const piece of leg) {
    const steps = Math.max(1, Math.ceil(piece.to - piece.from));
    const grid = Array.from(
      { length: steps + 1 },
      (_, k) => piece.from + ((piece.to - piece.from) * k) / steps,
    );
    // The line's own bends too, where a box outside a corner is nearest it.
    const bends = along.filter((m) => m > piece.from && m < piece.to);
    for (const metres of [...grid, ...bends]) {
      const { point, d } = nearestOnRing(pointAlong(line, along, metres), ring);
      if (d >= best.d) continue;
      const i = segmentAt(along, metres);
      const [a, b] = [line[i], line[i + 1]];
      // The cross product's sign does not change when longitude is scaled, so degrees will do.
      const cross = (b[0] - a[0]) * (point[1] - a[1]) - (b[1] - a[1]) * (point[0] - a[0]);
      best = { d, approach: { metres, side: -Math.sign(cross), piece } };
    }
  }
  return best.approach;
}

/**
 * The part of the approach's piece level with the box: from where the first
 * of its corners falls on the line to where the last does. A box whose
 * corners all fall on one point is level with a metre round it.
 */
export function levelWith(
  line: readonly LngLat[],
  along: readonly number[],
  ring: Ring,
  { metres, piece }: Approach,
): Piece {
  const onPiece = ring.map((corner) => {
    let best = { d: Infinity, metres };
    for (let i = 1; i < line.length; i++) {
      if (along[i] < piece.from || along[i - 1] > piece.to) continue;
      const { point } = nearestOnSegment(corner, line[i - 1], line[i]);
      const d = haversine(corner, point);
      if (d < best.d) best = { d, metres: along[i - 1] + haversine(line[i - 1], point) };
    }
    return Math.min(piece.to, Math.max(piece.from, best.metres));
  });
  const [from, to] = [Math.min(...onPiece), Math.max(...onPiece)];
  if (to - from >= 1) return { from, to };
  return { from: Math.max(piece.from, metres - 0.5), to: Math.min(piece.to, metres + 0.5) };
}

/** How far either side of a place the line's direction there is read, in metres: past a snapping glitch. */
const HEADING_SPAN_M = 2;

/**
 * How far the line's own direction swings, in degrees, from `span` metres
 * before `metres` to `span` after: a bend taken round many short segments
 * counts whole, as turnAt, measured between points farther apart, does not.
 * Each direction is read between points HEADING_SPAN_M either side, so a
 * snapped line's backtrack of a few tenths of a metre is no swing.
 */
export function headingChange(
  line: readonly LngLat[],
  along: readonly number[],
  metres: number,
  span: number,
): number {
  const end = along[along.length - 1];
  const at = (m: number) => pointAlong(line, along, Math.min(end, Math.max(0, m)));
  const directionAt = (m: number) => {
    const [a, b] = [at(m - HEADING_SPAN_M), at(m + HEADING_SPAN_M)];
    return Math.atan2(b[1] - a[1], (b[0] - a[0]) * Math.cos((a[1] * Math.PI) / 180));
  };
  const turn = ((directionAt(metres + span) - directionAt(metres - span)) * 180) / Math.PI;
  return Math.abs(((turn + 540) % 360) - 180);
}

/** How far the line turns at `metres`, in degrees: its heading over `span` metres before against `span` after. */
export function turnAt(
  line: readonly LngLat[],
  along: readonly number[],
  metres: number,
  span: number,
): number {
  const end = along[along.length - 1];
  const p0 = pointAlong(line, along, Math.max(0, metres - span));
  const p1 = pointAlong(line, along, metres);
  const p2 = pointAlong(line, along, Math.min(end, metres + span));
  const heading = (p: LngLat, q: LngLat) =>
    Math.atan2(q[1] - p[1], (q[0] - p[0]) * Math.cos((p[1] * Math.PI) / 180));
  if (haversine(p0, p1) < 1 || haversine(p1, p2) < 1) return 0;
  const turn = ((heading(p1, p2) - heading(p0, p1)) * 180) / Math.PI;
  return Math.abs(((turn + 540) % 360) - 180);
}

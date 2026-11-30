import {
  bboxOf,
  bboxesOverlap,
  lineBounds,
  nearestOnSegment,
  haversine,
  type LngLat,
} from '@/shared/utils/geo';

import { metresOf, passesAlong, pointAlong } from './passes-along';
import type { Ring } from './ring';

/*
 * A box beside the line: a hintuan drawn where people wait, on the kerb, with
 * the line a lane or two out, too far for the 5 m pass (pass.ts) and near
 * enough to board from. The owner's rule, measured on the published map of
 * 2026-11-30 (ADR 0013): within 20 m, on the right of travel, alongside for
 * 15 m at least, and not where the line turns away at a junction.
 */

/** How near a line must come to a box to run beside it, in metres. */
export const BESIDE_WITHIN_M = 20;
/** How far the line must run within that reach, in metres: a corner grazed is not beside. */
export const BESIDE_ALONG_M = 15;
/** The most the line may turn at its nearest approach, in degrees, measured over TURN_SPAN_M each way. */
export const BESIDE_TURN_DEG = 45;
const TURN_SPAN_M = 20;

/** Which side of the line, as drawn, the box must be on: 1 the right, -1 the left. */
export type Side = 1 | -1;

/** Where a line runs beside a box: the segment it comes in on, and the stretch in metres along the line. */
export interface Beside {
  index: number;
  from: number;
  to: number;
}

/**
 * Where the line first runs beside the box on `side`: a stretch within
 * `withinM` of it at least BESIDE_ALONG_M long, the box on that side of the
 * line where the line comes nearest, and the line turning no more than
 * BESIDE_TURN_DEG there. Null when it never does.
 */
export function besideAt(
  line: readonly LngLat[],
  ring: Ring,
  side: Side,
  withinM = BESIDE_WITHIN_M,
): Beside | null {
  if (line.length < 2 || ring.length < 3) return null;
  if (!bboxesOverlap(lineBounds(line), bboxOf(ring, withinM + 1))) return null;
  const along = metresOf(line);
  for (const { from, to } of passesAlong(line, along, ring, withinM)) {
    if (to - from < BESIDE_ALONG_M) continue;
    const near = nearestApproach(line, along, ring, from, to);
    if (near.side !== side || turnAt(line, along, near.metres) > BESIDE_TURN_DEG) continue;
    return { index: segmentAt(along, from), from, to };
  }
  return null;
}

/** The segment `metres` along the line falls on, by its first point's index. */
function segmentAt(along: readonly number[], metres: number): number {
  let i = 0;
  while (i < along.length - 2 && along[i + 1] <= metres) i++;
  return i;
}

/**
 * Where the line between `from` and `to` metres comes nearest the box: how far
 * along it that is, and which side of the line the box's nearest point lies
 * on (1 right, -1 left, 0 on it). Two segments that do not cross are nearest
 * at one of their four ends, as pass.ts measures.
 */
function nearestApproach(
  line: readonly LngLat[],
  along: readonly number[],
  ring: Ring,
  from: number,
  to: number,
): { metres: number; side: number } {
  let best = { d: Infinity, metres: from, side: 0 };
  const n = ring.length;
  for (let i = 1; i < line.length; i++) {
    if (along[i] < from || along[i - 1] > to) continue;
    const [a, b] = [line[i - 1], line[i]];
    for (let j = 0; j < n; j++) {
      const [c, e] = [ring[j], ring[(j + 1) % n]];
      for (const [onLine, onBox] of [
        [nearestOnSegment(c, a, b).point, c],
        [nearestOnSegment(e, a, b).point, e],
        [a, nearestOnSegment(a, c, e).point],
        [b, nearestOnSegment(b, c, e).point],
      ]) {
        const d = haversine(onBox, onLine);
        if (d >= best.d) continue;
        // The cross product's sign does not change when longitude is scaled, so degrees will do.
        const cross = (b[0] - a[0]) * (onBox[1] - a[1]) - (b[1] - a[1]) * (onBox[0] - a[0]);
        const metres = along[i - 1] + haversine(a, onLine);
        best = { d, metres, side: -Math.sign(cross) };
      }
    }
  }
  return { metres: best.metres, side: best.side };
}

/** How far the line turns at `metres`, in degrees: its heading over the TURN_SPAN_M before against the TURN_SPAN_M after. */
function turnAt(line: readonly LngLat[], along: readonly number[], metres: number): number {
  const end = along[along.length - 1];
  const p0 = pointAlong(line, along, Math.max(0, metres - TURN_SPAN_M));
  const p1 = pointAlong(line, along, metres);
  const p2 = pointAlong(line, along, Math.min(end, metres + TURN_SPAN_M));
  const heading = (p: LngLat, q: LngLat) =>
    Math.atan2(q[1] - p[1], (q[0] - p[0]) * Math.cos((p[1] * Math.PI) / 180));
  if (haversine(p0, p1) < 1 || haversine(p1, p2) < 1) return 0;
  const turn = ((heading(p1, p2) - heading(p0, p1)) * 180) / Math.PI;
  return Math.abs(((turn + 540) % 360) - 180);
}

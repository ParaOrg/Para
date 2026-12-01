import { bboxOf, bboxesOverlap, haversine, lineBounds, type LngLat } from '@/shared/utils/geo';

import {
  headingChange,
  levelWith,
  nearestApproach,
  segmentAt,
  turnAt,
  type Piece,
} from './beside-measure';
import { metresOf, passesAlong } from './passes-along';
import type { Ring } from './ring';

/*
 * A box beside the line: a hintuan drawn where people wait, on the kerb, with
 * the line a lane or two out, too far for the 5 m pass (pass.ts) and near
 * enough to board from (ADR 0013): within 20 m, on the right of travel,
 * alongside for 15 m at least, and not where the line turns away at a
 * junction. What the line runs level with the box is its stop.
 */

/** How near a line must come to a box to run beside it, in metres. */
export const BESIDE_WITHIN_M = 20;
/** How far the line must run within that reach, in metres: a corner grazed is not beside. */
export const BESIDE_ALONG_M = 15;
/** The most the line may turn at its nearest approach, in degrees, measured over TURN_SPAN_M each way. */
export const BESIDE_TURN_DEG = 45;
const TURN_SPAN_M = 20;
/**
 * A swing of the line's own direction sharper than this, between LEG_SPAN_M
 * before and LEG_SPAN_M after, ends a leg: a line run out and back past a box
 * is two, whether it turns at a corner or round a tight curve.
 */
const LEG_TURN_DEG = 90;
const LEG_SPAN_M = 10;
/** Ends this near close a line on itself (LOOP_CLOSED_M, routes.ts), so its reach across the seam is one. */
const SEAM_M = 15;

/** Which side of the line, as drawn, the box must be on: 1 the right, -1 the left. */
export type Side = 1 | -1;

/** Where a line stops beside a box: the stretch level with it, in metres along the line, and the segment it starts on. */
export interface Beside {
  index: number;
  from: number;
  to: number;
}

/**
 * Where the line first runs beside the box on `side`: a leg within `withinM`
 * of it at least BESIDE_ALONG_M long, the box on that side of the line where
 * the leg comes nearest, and the line turning no more than BESIDE_TURN_DEG
 * there. The stretch is the part of that leg level with the box. Null when it
 * never does.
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
  for (const leg of legsWithin(line, along, ring, withinM)) {
    const length = leg.reduce((sum, p) => sum + p.to - p.from, 0);
    if (length < BESIDE_ALONG_M) continue;
    const near = nearestApproach(line, along, ring, leg);
    // A turn of exactly 45° is allowed: the margin is for rounding.
    if (
      near.side !== side ||
      turnAt(line, along, near.metres, TURN_SPAN_M) > BESIDE_TURN_DEG + 1e-6
    )
      continue;
    const level = levelWith(line, along, ring, near);
    return { index: segmentAt(along, level.from), ...level };
  }
  return null;
}

/** How far either way of where the line comes nearest a box its level part is looked for, in metres. */
const NEAREST_SPAN_M = 100;

/**
 * The part of the line level with the box where the line comes nearest it,
 * whatever the rule says of it: for a link the publish must still give a
 * stretch (beside-file.ts). Null for a line or a box with too few points.
 */
export function levelNearest(line: readonly LngLat[], ring: Ring): Beside | null {
  if (line.length < 2 || ring.length < 3) return null;
  const along = metresOf(line);
  const end = along[along.length - 1];
  const near = nearestApproach(line, along, ring, [{ from: 0, to: end }]);
  const piece = {
    from: Math.max(0, near.metres - NEAREST_SPAN_M),
    to: Math.min(end, near.metres + NEAREST_SPAN_M),
  };
  const level = levelWith(line, along, ring, { ...near, piece });
  return { index: segmentAt(along, level.from), ...level };
}

/**
 * The legs of the line within `withinM` of the box, each one or more pieces,
 * in travel order: each run of the reach (passesAlong), cut where the line
 * turns back on itself, and on a closed line the run that ends at its end
 * joined to the one that starts at its start. A joined leg's stop is the part
 * level with the box on the piece the line comes nearest it in: a stop is one
 * stretch and a ride's cut one point, so a box across the seam is painted on
 * that side of it only.
 */
function legsWithin(
  line: readonly LngLat[],
  along: readonly number[],
  ring: Ring,
  withinM: number,
): Piece[][] {
  const legs: Piece[][] = [];
  for (const run of passesAlong(line, along, ring, withinM)) {
    let from = run.from;
    for (let i = 1; i < line.length - 1; i++) {
      if (along[i] <= from || along[i] >= run.to) continue;
      if (headingChange(line, along, along[i], LEG_SPAN_M) <= LEG_TURN_DEG) continue;
      legs.push([{ from, to: along[i] }]);
      from = along[i];
    }
    legs.push([{ from, to: run.to }]);
  }
  const end = along[along.length - 1];
  const [first, last] = [legs[0], legs[legs.length - 1]];
  const isClosed = haversine(line[0], line[line.length - 1]) <= SEAM_M;
  if (legs.length > 1 && isClosed && first[0].from < 1 && last[last.length - 1].to > end - 1)
    return [[...last, ...first], ...legs.slice(1, -1)];
  return legs;
}

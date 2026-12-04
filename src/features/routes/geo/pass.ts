import {
  bboxMeetsSegment,
  bboxOf,
  bboxesOverlap,
  lineBounds,
  pointToSegmentM,
  type BBox,
  type LngLat,
} from '@/shared/utils/geo';

import { runClearOf } from './line-index';
import { firstTouchIndex, type Ring } from './ring';

/*
 * The one rule for "this direction passes this hotspot", and its geometry, in
 * one place: the save (both sides: route and hotspot), the save panel, the
 * hotspot panel, the timeline, the orange stretches and the published map's
 * check all ask it.
 */

/**
 * How near a line must come to a box to pass it, in metres. A hintuan is
 * drawn where people stand — the roadside — and the line follows the road, so
 * the two touch without crossing by a metre or less. Five is enough for that
 * and short of the other carriageway, which on Quirino Highway sits seven
 * metres and more from a box on this side. Set from the live boxes.
 */
export const PASS_WITHIN_M = 5;

/**
 * Where along the line this box is passed: the vertex or segment index at
 * which the line first enters the box or comes within PASS_WITHIN_M of it,
 * or -1. The one rule for "this direction passes this hotspot"; the save
 * (both sides: route and hotspot), the save panel and the hotspot panel all
 * ask it, so what is shown is what is stored.
 */
export function passIndex(line: readonly LngLat[], ring: Ring): number {
  return firstNearIndex(line, ring, PASS_WITHIN_M);
}

/**
 * Where the line first enters the polygon or comes within `withinM` metres
 * of its edge: the vertex index, or the index of the segment that does it.
 * -1 if never. Two segments that do not cross are nearest at one of their
 * four ends, so that is all that is measured.
 */
export function firstNearIndex(line: readonly LngLat[], ring: Ring, withinM: number): number {
  const touch = firstTouchIndex(line, ring);
  const n = ring.length;
  if (n < 3 || line.length === 0) return -1;
  // A segment within `withinM` of the ring reaches the ring's box padded by
  // that much. A metre more: the box's longitude is scaled at its middle's
  // latitude, a distance at its own vertex's, and the margin keeps the box
  // from ever being the tighter of the two.
  const box = bboxOf(ring, withinM + 1);
  if (!bboxesOverlap(lineBounds(line), box)) return touch;
  for (let i = 1; i < line.length; i++) {
    if (touch >= 0 && i - 1 >= touch) return touch;
    // A run of the line nowhere near the box has no segment near the ring.
    const clear = runClearOf(line, i - 1, box);
    if (clear) {
      if (touch >= 0 && clear.last - 1 >= touch) return touch;
      i = clear.last;
      continue;
    }
    const [a, b] = [line[i - 1], line[i]];
    if (!bboxMeetsSegment(box, a, b)) continue;
    for (let j = 0; j < n; j++) {
      const [c, d] = [ring[j], ring[(j + 1) % n]];
      const near =
        Math.min(
          pointToSegmentM(a, c, d),
          pointToSegmentM(b, c, d),
          pointToSegmentM(c, a, b),
          pointToSegmentM(d, a, b),
        ) <= withinM;
      if (near) return i - 1;
    }
  }
  return touch;
}

/**
 * The ground a line must reach for any of it to pass this box: the box,
 * `withinM` and two steps wider. A line whose own box (`bboxOf`) does not
 * overlap it has no stretch here, so a caller with many lines and many
 * boxes can skip the pair without walking the line.
 */
export function passBounds(ring: Ring, withinM = PASS_WITHIN_M, stepM = 1): BBox {
  return bboxOf(ring, withinM + 2 * stepM);
}

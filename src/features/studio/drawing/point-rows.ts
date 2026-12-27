import type { LngLat, Segment } from '@/shared/utils/geo';

import type { PointLabel } from './point-mark';
import { distanceAlong, pointPlaces } from './point-places';

/** A point of the line as the points list and its card say it. */
export interface PointFacts {
  /** The point's index in the drawing. */
  index: number;
  label: PointLabel;
  /** Its place in the jeeps' order, from 1. */
  number: number;
  /** The street it stands on, or what stands in for one. */
  name: string;
  /** How far along the line it is, from where the jeeps leave. */
  metres: number;
  distance: string;
}

interface LineOrder {
  /** The points were drawn from where the jeeps arrive: they are read last to first. */
  isBackward: boolean;
  /** The last point stands where the line ends, so it is B. */
  isEndReached: boolean;
  /** An ikot's line has no ends: all its points have numbers. */
  isLoop?: boolean;
}

/** The line's points in the order its jeeps pass them: A, 2, 3 and so on, and B at the end. */
export function pointFacts(
  points: readonly LngLat[],
  segments: readonly (Segment | undefined)[],
  { isBackward, isEndReached, isLoop = false }: LineOrder,
): PointFacts[] {
  const places = pointPlaces(points, segments);
  const total = places.at(-1)?.metres ?? 0;
  const facts = places.map(({ street, metres }, index) => {
    const number = isBackward ? places.length - index : index + 1;
    const along = isBackward ? total - metres : metres;
    return {
      index,
      label: isLoop ? number : labelOf(number, places.length, isEndReached),
      number,
      name: street ?? 'Finding the street…',
      metres: along,
      distance: distanceAlong(along),
    };
  });
  return isBackward ? facts.reverse() : facts;
}

function labelOf(number: number, count: number, isEndReached: boolean): PointLabel {
  if (number === 1) return 'A';
  return number === count && isEndReached ? 'B' : number;
}

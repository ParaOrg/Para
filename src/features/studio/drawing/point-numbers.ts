import type { LngLat } from '@/shared/utils/geo';

import { isOnPoint } from './curves';
import type { FeatureCollection } from './draw-features';
import { NUMBERED_POINTS } from './draw-point-layers';
import type { PointFacts } from './point-rows';

/** A point's number on the map, at the point. */
interface PointNumber {
  type: 'Feature';
  properties: { number: string; selected: boolean };
  geometry: { type: 'Point'; coordinates: LngLat };
}

export type PointNumbers = FeatureCollection<PointNumber>;

interface NumberedLine {
  /** Every point, in the jeeps' order (pointFacts). */
  facts: readonly PointFacts[];
  points: readonly LngLat[];
  selected: readonly number[];
  /** The points A and B stand on, by their index: they have their letter. */
  lettered: readonly number[];
}

/**
 * The numbers on a line's points, as the points list counts them: every point's, or only the
 * selected ones' once there are too many to read. Pure, so tests/unit/point-numbers-test.mjs can
 * hold it.
 */
export function pointNumbers({ facts, points, selected, lettered }: NumberedLine): PointNumbers {
  const isSelected = new Set(selected);
  const isOnFirst = (index: number) => index > 0 && isOnPoint(points[index], points[0]);
  const areAllNumbered = points.length <= NUMBERED_POINTS;
  return {
    type: 'FeatureCollection',
    features: facts
      .filter(({ index }) => areAllNumbered || isSelected.has(index))
      .filter(({ index }) => index < points.length && !lettered.includes(index))
      // An ikot closes on its first point, whose number is there already.
      .filter(({ index }) => isSelected.has(index) || !isOnFirst(index))
      .map(({ index, number }) => ({
        type: 'Feature',
        properties: { number: String(number), selected: isSelected.has(index) },
        geometry: { type: 'Point', coordinates: points[index] },
      })),
  };
}

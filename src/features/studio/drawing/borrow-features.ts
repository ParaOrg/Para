import { directionLine } from '@/features/routes/model/routes';
import { sliceLine, type LngLat } from '@/shared/utils/geo';

import type { Feature, FeatureCollection, LineString, Point } from './draw-features';
import type { Picking } from './drawing-types';

interface BorrowProperties {
  /** The part a Keep button would leave out (Picking's `shownPart`). */
  isLeftOut?: boolean;
}

/**
 * The borrow source: the line being picked for Extend, and the spot picked on it; else nothing.
 * While a Keep button is pointed at, the line is in two there, the part it leaves out marked.
 */
export function borrowFeatures(
  picking: Picking | null,
): FeatureCollection<Feature<LineString | Point, BorrowProperties>> {
  if (!picking) return { type: 'FeatureCollection', features: [] };
  const line = (coordinates: LngLat[], isLeftOut = false) => ({
    type: 'Feature' as const,
    properties: isLeftOut ? { isLeftOut } : {},
    geometry: { type: 'LineString' as const, coordinates },
  });
  const whole = directionLine(picking.direction);
  const { shownPart } = picking;
  const lines =
    picking.spot && shownPart
      ? [
          sliceLine(whole, 0, picking.spot.metres),
          sliceLine(whole, picking.spot.metres, Infinity),
        ].map((part, i) => line(part, (i === 0) !== (shownPart === 'start')))
      : [line(whole)];
  const spot = picking.spot && {
    type: 'Feature' as const,
    properties: {},
    geometry: { type: 'Point' as const, coordinates: picking.spot.point },
  };
  return { type: 'FeatureCollection', features: spot ? [...lines, spot] : lines };
}

import { nearPlaceName } from '@/features/routes/geo/near-place';
import type { LngLat } from '@/shared/utils/geo';

import { FINDING_PLACE } from './stop-place';
import { useHotspotsRead } from './use-hotspots-read';

/**
 * Each flagged stop's place, by the published hotspots. While they, or the stops' own positions
 * (`isTrailReading`), are still being read, each is still finding its place.
 */
export function useStopPlaces(
  points: readonly (LngLat | null)[],
  isTrailReading = false,
): string[] {
  const hotspots = useHotspotsRead();
  if (hotspots === null || isTrailReading) return points.map(() => FINDING_PLACE);
  return points.map((at) => nearPlaceName(at, hotspots));
}

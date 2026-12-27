import { nearestHotspot } from '@/features/routes/geo/near-place';
import { hotspotLabel, type Hotspot } from '@/features/routes/model/hotspots';
import type { LngLat } from '@/shared/utils/geo';

/** What a stop's place says while the published hotspots are being read. */
export const FINDING_PLACE = 'Finding the place…';

/**
 * What Para calls the place a ride began or ended: the nearest hotspot's plain name within
 * NEAR_PLACE_M, never "Near …", as it is saved as the name. Empty with none.
 */
export function endPlaceName(at: LngLat | null, hotspots: readonly Hotspot[]): string {
  const nearest = nearestHotspot(at, hotspots);
  return nearest ? hotspotLabel(nearest.hotspot) : '';
}

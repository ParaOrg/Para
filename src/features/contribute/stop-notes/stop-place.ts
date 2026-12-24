import { distanceToRingM } from '@/features/routes/geo/ring';
import { hotspotLabel, hotspotRing, type Hotspot } from '@/features/routes/model/hotspots';
import type { LngLat } from '@/shared/utils/geo';

/** How far a published hotspot may be from a flagged stop and still name it. */
export const NEAR_PLACE_M = 500;

/** What a stop's place says when no hotspot Para has is near it. */
export const NO_NEARBY_PLACE = 'No nearby place';

/** What a stop's place says while the published hotspots are being read. */
export const FINDING_PLACE = 'Finding the place…';

/** The nearest published hotspot within NEAR_PLACE_M of a place, and how far its box is; or null. */
function nearestHotspot(
  at: LngLat | null,
  hotspots: readonly Hotspot[],
): { hotspot: Hotspot; metres: number } | null {
  if (!at) return null;
  let nearest: { hotspot: Hotspot; metres: number } | null = null;
  for (const hotspot of hotspots) {
    const metres = distanceToRingM(at, hotspotRing(hotspot));
    if (metres <= NEAR_PLACE_M && (!nearest || metres < nearest.metres)) {
      nearest = { hotspot, metres };
    }
  }
  return nearest;
}

/**
 * The nearest published hotspot's name for a flagged stop: its own name inside its box, "Near …"
 * within NEAR_PLACE_M of it, and NO_NEARBY_PLACE beyond that or with no position.
 */
export function stopPlaceName(at: LngLat | null, hotspots: readonly Hotspot[]): string {
  const nearest = nearestHotspot(at, hotspots);
  if (!nearest) return NO_NEARBY_PLACE;
  const name = hotspotLabel(nearest.hotspot);
  return nearest.metres === 0 ? name : `Near ${name}`;
}

/**
 * What Para calls the place a ride began or ended: the nearest hotspot's plain name within
 * NEAR_PLACE_M, never "Near …", as it is saved as the name. Empty with none.
 */
export function endPlaceName(at: LngLat | null, hotspots: readonly Hotspot[]): string {
  const nearest = nearestHotspot(at, hotspots);
  return nearest ? hotspotLabel(nearest.hotspot) : '';
}

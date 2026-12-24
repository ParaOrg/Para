import type { LngLat } from '@/shared/utils/geo';

import { distanceToRingM } from './ring';
import { hotspotLabel, hotspotRing, type Hotspot } from '../model/hotspots';

/** How far a hotspot may be from a place in a recording and still name it. */
export const NEAR_PLACE_M = 500;

/** What a place says when no hotspot Para has is near it. */
export const NO_NEARBY_PLACE = 'No nearby place';

/**
 * What Para calls a place a recording passed: the nearest hotspot's own name inside its box,
 * "Near …" within NEAR_PLACE_M of it, and NO_NEARBY_PLACE beyond that or with no position.
 */
export function nearPlaceName(at: LngLat | null, hotspots: readonly Hotspot[]): string {
  if (!at) return NO_NEARBY_PLACE;
  let nearest: { hotspot: Hotspot; metres: number } | null = null;
  for (const hotspot of hotspots) {
    const metres = distanceToRingM(at, hotspotRing(hotspot));
    if (metres <= NEAR_PLACE_M && (!nearest || metres < nearest.metres))
      nearest = { hotspot, metres };
  }
  if (!nearest) return NO_NEARBY_PLACE;
  const name = hotspotLabel(nearest.hotspot);
  return nearest.metres === 0 ? name : `Near ${name}`;
}

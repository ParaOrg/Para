import { haversine, type LngLat } from '@/shared/utils/geo';

import { hotspotLabel, type Hotspot, type HotspotLink } from './hotspots';
import { placeKey } from './places';

/** One end of a plan in Go here: a place's name and its point. */
export interface PlanEnd {
  name: string;
  at: LngLat;
  /** The Para box it is; none for a landmark, an area or a street, whatever its name. */
  hotspotId?: string;
}

/** A Para place near another, by its nearest box. */
export interface NearestPlace {
  hotspot: Hotspot;
  /** Its name, as its place is called: "SM Fairview". */
  name: string;
  /** Straight-line metres. */
  distanceM: number;
}

/** How many Go here offers when no single ride goes to a place (Figma frame 10). */
const MAX_NEAREST = 3;

/**
 * The Para places nearest to `place`, nearest first: terminals, hintuans and stations a direction
 * stops at, since a ride can only be planned to those. A place with several boxes is listed once,
 * by the nearest, and `place` itself, when it is one, is left out: a landmark that only shares a
 * Para place's name is not that place.
 */
export function nearestParaPlaces(
  place: PlanEnd,
  { hotspots, links }: { hotspots: readonly Hotspot[]; links: readonly HotspotLink[] },
  max: number = MAX_NEAREST,
): NearestPlace[] {
  const served = new Set(links.map(({ hotspotId }) => hotspotId));
  const nearestOf = new Map<string, NearestPlace>();
  for (const hotspot of hotspots) {
    if (!served.has(hotspot.id)) continue;
    const distanceM = haversine(place.at, hotspot.point.coordinates);
    const known = nearestOf.get(placeKey(hotspot));
    if (!known || distanceM < known.distanceM) {
      nearestOf.set(placeKey(hotspot), { hotspot, name: hotspotLabel(hotspot), distanceM });
    }
  }
  const own = hotspots.find(({ id }) => id === place.hotspotId);
  if (own) nearestOf.delete(placeKey(own));
  return [...nearestOf.values()]
    .sort((a, b) => a.distanceM - b.distanceM || a.name.localeCompare(b.name))
    .slice(0, max);
}

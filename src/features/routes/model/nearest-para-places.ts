import { haversine, type LngLat } from '@/shared/utils/geo';

import { hotspotLabel, type Hotspot } from './hotspots';
import { oneRideBetween } from './one-ride-between';
import { ONE_RIDE_REACH_M } from './one-ride-options';
import type { OneRideIndex } from './one-ride-passes';
import { placeKey } from './places';

/** One end of a plan in Go here: a place's name and its point. */
export interface PlanEnd {
  name: string;
  /** Its name inside a sentence, where that differs: "Walk to where you started". */
  inWords?: string;
  at: LngLat;
  /** The Para box it is; none for a landmark, an area or a street, whatever its name. */
  hotspotId?: string;
}

/** A plan's end as a sentence says it. */
export const nameInWords = ({ name, inWords }: PlanEnd): string => inWords ?? name;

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

/** A plan that found no ride: between `place` and `from`, leaving from the place once swapped. */
interface NoRidePlan {
  place: PlanEnd;
  from: LngLat;
  isFromPlace: boolean;
}

/**
 * The Para places nearest to `place` that one ride does go to from the plan's other end (or comes
 * from, once swapped), nearest first: planning to any of them finds a way. Terminals, hintuans and
 * stations a direction stops at. A place with several boxes is listed once, by the nearest a ride
 * reaches, and `place` itself, when it is one, is left out: a landmark that only shares a Para
 * place's name is not that place. So is what is no nearer to `place` than `from` is, as a ride there
 * gets the commuter no closer, and a place with any box within a walk of `from`, its own among them.
 * Empty where no ride goes anywhere nearer.
 */
export function nearestParaPlaces(
  { place, from, isFromPlace }: NoRidePlan,
  index: OneRideIndex,
  max: number = MAX_NEAREST,
): NearestPlace[] {
  const served = new Set(index.links.map(({ hotspotId }) => hotspotId));
  const isReached = oneRideBetween(from, index, isFromPlace);
  const leftOut = index.hotspots.filter(
    ({ id, point }) =>
      id === place.hotspotId || haversine(from, point.coordinates) <= ONE_RIDE_REACH_M,
  );
  const wholeM = haversine(place.at, from);
  const byDistance = index.hotspots
    .filter(({ id }) => served.has(id))
    .map((hotspot) => ({
      hotspot,
      name: hotspotLabel(hotspot),
      distanceM: haversine(place.at, hotspot.point.coordinates),
    }))
    .filter(({ distanceM }) => distanceM < wholeM)
    .sort((a, b) => a.distanceM - b.distanceM || a.name.localeCompare(b.name));
  const listed = new Set(leftOut.map(placeKey));
  const nearest: NearestPlace[] = [];
  // From the nearest out, only as far as it takes.
  for (const one of byDistance) {
    if (nearest.length === max) break;
    const key = placeKey(one.hotspot);
    if (listed.has(key) || !isReached(one.hotspot.point.coordinates)) continue;
    listed.add(key);
    nearest.push(one);
  }
  return nearest;
}

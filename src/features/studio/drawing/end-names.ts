import { hotspotLabel, type Hotspot } from '@/features/routes/model/hotspots';

/*
 * What a drawn route's two ends are named, for the OSM hint and the marks on the map
 * (panels/end-marks.ts): the route's own ends where the drawing is for a route that has them,
 * else the likely ends of the line it was seeded from, else nothing.
 */

/** A route's two ends in the order this direction's jeeps run them (useSaveTarget). */
export interface TravelEnds {
  start: Hotspot;
  end: Hotspot;
}

/** The ends a seeded line names only as a guess (osm-likely-ends.ts). */
export interface LikelyEnds {
  start: string;
  end: string;
  /** The start's note: why its name is only a guess, and where the real one is chosen. */
  startNote: string;
}

/** The names of the two ends; '' for an end not named yet. */
export interface EndNames {
  start: string;
  end: string;
  /** The start's note while the names are only likely; null once they are the route's own. */
  startNote: string | null;
}

/** The ends' names: the route's own win over likely ones. */
export function endNames(travel: TravelEnds | null, likely: LikelyEnds | null): EndNames {
  if (travel) {
    return { start: hotspotLabel(travel.start), end: hotspotLabel(travel.end), startNote: null };
  }
  return likely ?? { start: '', end: '', startNote: null };
}

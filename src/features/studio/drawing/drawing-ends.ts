import { hotspotLabel, type Hotspot } from '@/features/routes/model/hotspots';
import { drawnFromTheEnd } from '@/features/routes/model/timeline';
import type { LngLat } from '@/shared/utils/geo';

/*
 * Where a drawn route's Start and End flags stand, and what they are named (Figma 5132:21190),
 * as the save will make them: named for the route's own ends where the drawing is for a route
 * that has them, else for the likely ends of the line it was seeded from, else unnamed.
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
  /** The Start flag's note: why its name is only a guess, and where the real one is chosen. */
  startNote: string;
}

/** The names on the flags; '' for an end not named yet. */
export interface EndNames {
  start: string;
  end: string;
  /** The Start flag's note while the names are only likely; null once they are the route's own. */
  startNote: string | null;
}

export interface DrawingEnd {
  at: LngLat;
  /** '' for an end with no name yet: the flag says only Start or End. */
  name: string;
  /** The flag's note, for a likely name; null for none. */
  note: string | null;
}

export interface DrawingEnds {
  start: DrawingEnd | null;
  end: DrawingEnd | null;
}

/** The flags' names: the route's own ends win over likely ones. The OSM hint says the same. */
export function endNames(travel: TravelEnds | null, likely: LikelyEnds | null): EndNames {
  if (travel) {
    return { start: hotspotLabel(travel.start), end: hotspotLabel(travel.end), startNote: null };
  }
  return likely ?? { start: '', end: '', startNote: null };
}

const NO_ENDS: DrawingEnds = { start: null, end: null };

const isSamePoint = (a: LngLat, b: LngLat): boolean => a[0] === b[0] && a[1] === b[1];

/**
 * The flags of a drawn line, where the saved direction will start and end. Start is the line's
 * first point, unless the route's own ends say the line was drawn from its far end: the saved
 * direction then runs it the other way round (drawnFromTheEnd, as the save panel's timeline and
 * the maps' travelLine read it). A single point, or a line that closes on its own first point,
 * has a Start alone.
 */
export function drawingEnds(
  line: readonly LngLat[],
  travel: TravelEnds | null,
  names: EndNames,
): DrawingEnds {
  const first = line.at(0);
  const last = line.at(-1);
  if (!first || !last) return NO_ENDS;
  const isOnePlace = isSamePoint(first, last);
  const isBack = !!travel && !isOnePlace && drawnFromTheEnd(first, travel.start, travel.end);
  const [startAt, endAt] = isBack ? [last, first] : [first, last];
  return {
    start: { at: startAt, name: names.start, note: names.startNote },
    end: isOnePlace ? null : { at: endAt, name: names.end, note: null },
  };
}

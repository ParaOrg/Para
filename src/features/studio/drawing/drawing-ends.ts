import { haversine, type LngLat } from '@/shared/utils/geo';

/*
 * Where a drawn route's Start and End flags stand, and what they are named (Figma 5132:21190):
 * the drawing's first and last point, named for the route's own ends where the drawing is for a
 * route that has them, else for the likely ends of the line it was seeded from, else unnamed.
 */

/** An end whose place is known: the hotspot's name and where it is. */
export interface KnownEnd {
  name: string;
  at: LngLat;
}

/** The ends a seeded line names only as a guess (osm-likely-ends.ts). */
export interface LikelyEnds {
  start: string;
  end: string;
  /** The Start flag's tooltip: why its name is only a guess, and where the real one is chosen. */
  startNote: string;
}

export interface DrawingEnd {
  at: LngLat;
  /** '' for an end with no name yet: the flag says only Start or End. */
  name: string;
  /** The flag's tooltip, for a likely name; null for none. */
  note: string | null;
}

export interface DrawingEnds {
  start: DrawingEnd | null;
  end: DrawingEnd | null;
}

const NO_ENDS: DrawingEnds = { start: null, end: null };

const isSamePoint = (a: LngLat, b: LngLat): boolean => a[0] === b[0] && a[1] === b[1];

/**
 * The flags of a drawn line. Known ends win: their Start goes on the line's end nearer the
 * route's start, as the save panel finds its ends (endsByHead), whichever way the line was drawn.
 * Otherwise Start is the first point and End the last. A single point, or a line that closes on
 * its own first point, has a Start alone.
 */
export function drawingEnds(
  line: readonly LngLat[],
  known: { start: KnownEnd; end: KnownEnd } | null,
  likely: LikelyEnds | null,
): DrawingEnds {
  const first = line.at(0);
  const last = line.at(-1);
  if (!first || !last) return NO_ENDS;
  const isOnePlace = isSamePoint(first, last);
  if (known) {
    const startsAtFirst =
      isOnePlace || haversine(first, known.start.at) <= haversine(last, known.start.at);
    const [startAt, endAt] = startsAtFirst ? [first, last] : [last, first];
    return {
      start: { at: startAt, name: known.start.name, note: null },
      end: isOnePlace ? null : { at: endAt, name: known.end.name, note: null },
    };
  }
  return {
    start: { at: first, name: likely?.start ?? '', note: likely?.startNote ?? null },
    end: isOnePlace ? null : { at: last, name: likely?.end ?? '', note: null },
  };
}

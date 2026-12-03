import type { LngLat } from '@/shared/utils/geo';

import type { BesideDot, BesideStretch, TravelEnds } from './beside-source';
import type { Hotspot } from './hotspots';
import type { Direction, ServedRoute } from './routes';

/*
 * The one door to the beside stops (ADR 0013) in the code every page opens
 * with: what reads them is given here, so none of it rides on the opening.
 * The studio gives its reader at its start, the rule behind it; the public
 * page the line files' reader as a trip's timeline is fetched (timeline-
 * chunk.tsx), which is when it first has a row to cut a ride at.
 */

/** What reads a page's beside stops (beside-source.ts, besideReader). */
export interface BesideReader {
  /** A direction's beside stretches where no line file brought them: the studio's own lines. */
  stretches: (v: Direction, hotspots: readonly Hotspot[]) => BesideStretch[];
  /** The dots of a ride's beside stops, of `place`, or of every place when null. */
  dots: (
    v: Direction,
    ride: readonly LngLat[],
    hotspots: readonly Hotspot[],
    place: string | null,
  ) => BesideDot[];
  /** How far along a line being drawn, in travel order, it stops beside a box of the place of the box `hotspotId`. */
  metres: (
    line: readonly LngLat[],
    hotspots: readonly Hotspot[],
    route: ServedRoute,
    ends: TravelEnds,
    hotspotId: string,
  ) => number | null;
}

let given: BesideReader | null = null;

/** Gives this page its beside stops' reader, in place of any before: the studio's start, a check's. */
export function setBeside(reader: BesideReader | null): void {
  given = reader;
}

/** Gives this page the line files' reader, unless it has one already: the public page's timeline. */
export function offerBeside(reader: BesideReader): void {
  given ??= reader;
}

/** What reads this page's beside stops; null until one is given, and then a page has none. */
export function beside(): BesideReader | null {
  return given;
}

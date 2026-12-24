import { hotspotLabel } from '@/features/routes/model/hotspots';
import type { LngLat } from '@/shared/utils/geo';

import type { LineEnd, LineEnds } from './line-ends';
import type { LikelyEnds } from '../drawing/end-names';

/*
 * Where a drawn route's A and B stand on the map, and what they are named (Figma 5448:3365), from
 * the same reading of the line as the points list's (line-ends.ts), so the two always agree.
 */

export interface EndMarkPlace {
  at: LngLat;
  /** '' for an end with no name yet: the mark has only its letter. */
  name: string;
  /** Why the name is only a guess; null for one that is not. */
  note: string | null;
}

export interface EndMarkPlaces {
  start: EndMarkPlace | null;
  end: EndMarkPlace | null;
}

/**
 * An end's name on the map: its place, once that is settled, else the likely name of the line it
 * was seeded from. A place only guessed from far off is not named there: it stands elsewhere.
 */
function nameOf({ box, isSettled }: LineEnd, likely: string | undefined): string {
  return isSettled && box ? hotspotLabel(box) : (likely ?? '');
}

const isSamePoint = (a: LngLat, b: LngLat): boolean => a[0] === b[0] && a[1] === b[1];

/**
 * The marks of a drawn line, where the saved direction will start and end. B stands only once the
 * line has reached it, and a line that closes on its own first point has A alone.
 */
export function endMarks(
  { start, end, isEndReached }: LineEnds,
  likely: LikelyEnds | null,
): EndMarkPlaces {
  if (!start.at) return { start: null, end: null };
  const isStartKnown = start.isSettled && !!start.box;
  return {
    start: {
      at: start.at,
      name: nameOf(start, likely?.start),
      note: isStartKnown ? null : (likely?.startNote ?? null),
    },
    end:
      isEndReached && end.at && !isSamePoint(start.at, end.at)
        ? { at: end.at, name: nameOf(end, likely?.end), note: null }
        : null,
  };
}

import { useCallback, useMemo, useState } from 'react';

import type { WayPoint } from './along-the-way';
import type { LineOffer } from './line-offer';
import { rideMarks } from './way-metres';
import type { ContributionDetail } from '../data/contributions-read';
import { canTakePart, isInPart, withEnd, type PartEnd, type PartRange } from '../strip/part-range';

type OfferedLine = Extract<LineOffer, { kind: 'line' }>;

/**
 * The one ride a part may be taken of, or null: a line whose trail was never read may have walking
 * in it, and a ride under the shortest part has none to take.
 */
export const partOffer = (offer: LineOffer): OfferedLine | null =>
  offer.kind === 'line' && offer.ride !== null && canTakePart(offer.metres) ? offer : null;

/**
 * The part being taken of a ride, whole at first, with what of the ride is in it. While `isLocked`
 * neither end moves, wherever it is held: the drawing being begun has the part as it was pressed.
 */
export function useTakenPart(
  { line, metres: totalM, ride }: OfferedLine,
  way: readonly WayPoint[],
  detail: ContributionDetail,
  isLocked: boolean,
) {
  const [part, setPart] = useState<PartRange>({ fromM: 0, toM: totalM });
  // Memoized: the whole trail is walked for them, and an end moves many times a second.
  const marks = useMemo(
    () => rideMarks(way, { kind: 'line', line, metres: totalM, ride }, detail),
    [way, line, totalM, ride, detail],
  );
  const move = useCallback(
    (end: PartEnd, metres: number) => {
      if (!isLocked) setPart((was) => withEnd(was, end, metres, totalM));
    },
    [totalM, isLocked],
  );
  const inside = marks.filter(({ metres }) => isInPart(metres, part));
  return {
    part,
    move,
    isLocked,
    totalM,
    line,
    marks,
    /** The keys of what is in the part, and how many of each. */
    inside,
    flags: inside.filter(({ kind }) => kind === 'flag').length,
    hintos: inside.filter(({ kind }) => kind === 'hinto').length,
  };
}

export type TakenPart = ReturnType<typeof useTakenPart>;

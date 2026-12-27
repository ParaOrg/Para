import { haversine } from '@/shared/utils/geo';

import type { WayPoint } from './along-the-way';
import type { LineOffer } from './line-offer';
import type { Stretch } from './recording-stretches';
import { splitTrail, type TrailPart } from './trail-parts';
import type { ContributionDetail } from '../data/contributions-read';
import type { TrailPoint } from '../data/point-batches';
import { metresNear } from '../strip/metres-near';

/** How much further from a stop the pass of the line it was made on may be, in metres. */
const SAME_PASS_M = 30;

/** How much of a part of the trail was behind the contributor at a time, from 0 to 1. */
function shareAt(points: readonly TrailPoint[], time: number): number {
  let whole = 0;
  let behind = 0;
  points.slice(1).forEach((to, i) => {
    const from = points[i];
    const metres = haversine(from.at, to.at);
    whole += metres;
    if (time >= to.time) behind += metres;
    else if (time > from.time) behind += (metres * (time - from.time)) / (to.time - from.time);
  });
  return whole > 0 ? behind / whole : 0;
}

const stretchAt = (stretches: readonly Stretch[], time: number): Stretch | undefined =>
  stretches.find(({ to }) => time < to) ?? stretches.at(-1);

/**
 * How far into the recording each thing along it is, in metres, walked and ridden, by its key. By
 * its time, so a road ridden twice is never mistaken for the first time along it.
 */
export function metresOfWay(
  way: readonly WayPoint[],
  stretches: readonly Stretch[],
  { trail, parts }: Pick<ContributionDetail, 'trail' | 'parts'>,
): ReadonlyMap<string, number> {
  const pieces = splitTrail(trail, parts);
  return new Map(
    way.flatMap(({ key, time }): [string, number][] => {
      const stretch = stretchAt(stretches, time);
      if (!stretch) return [];
      const before = stretches
        .filter(({ piece }) => piece < stretch.piece)
        .reduce((sum, { metres }) => sum + metres, 0);
      return [[key, before + stretch.metres * shareAt(pieces[stretch.piece].points, time)]];
    }),
  );
}

/** A stop flagged or a hinto made on the ride offered, by the metres along that ride's line. */
export interface RideMark {
  key: string;
  kind: 'flag' | 'hinto';
  metres: number;
  /** How long a hinto was; 0 for a stop flagged. */
  seconds: number;
}

const partOf = (pieces: readonly TrailPart[], ride: Stretch) => pieces[ride.piece].points;

/** What of the way was on the ride offered, in the order it happened. Nothing walked is. */
export function rideMarks(
  way: readonly WayPoint[],
  offer: Extract<LineOffer, { kind: 'line' }>,
  { trail, parts }: Pick<ContributionDetail, 'trail' | 'parts'>,
): RideMark[] {
  const { ride, line, metres: lineM } = offer;
  if (!ride) return [];
  const points = partOf(splitTrail(trail, parts), ride);
  return way.flatMap(({ key, kind, mode, time, at, seconds }): RideMark[] => {
    if (kind === 'start' || kind === 'end') return [];
    if (mode !== 'ride' || !at || time < ride.from || time > ride.to) return [];
    const guessM = lineM * shareAt(points, time);
    return [{ key, kind, metres: metresNear(line, at, guessM, SAME_PASS_M), seconds }];
  });
}

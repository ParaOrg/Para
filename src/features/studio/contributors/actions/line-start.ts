import type { LngLat } from '@/shared/utils/geo';

import { controlPointsOf, type LineStart } from './contribution-start';
import type { Contribution } from '../../data/contributions-read';
import { isMark, type WayPoint } from '../along-the-way';
import { isRideSaid } from '../contribution-format';
import type { Stretch } from '../recording-stretches';

interface LineTaken {
  line: readonly LngLat[];
  stretches: readonly Stretch[];
  /** What along the recording is on that line, by key (WayPoint). */
  marks: readonly string[];
  /** A part of one of its rides, whose ends are not the recording's own. */
  isPart?: boolean;
}

/** The keys of what was flagged, and the hintos, on one ride, or on the whole of a line all ridden. */
export function marksOnRide(way: readonly WayPoint[], ride: Stretch | null): string[] {
  return way
    .filter(
      (point) =>
        isMark(point) &&
        point.mode === 'ride' &&
        (ride === null || (point.time >= ride.from && point.time <= ride.to)),
    )
    .map(({ key }) => key);
}

/** What of a recording a drawing begun from it goes without, as its card says it. */
function leftBehind(c: Contribution, stretches: readonly Stretch[], isPart: boolean): string[] {
  const walks = stretches.filter(({ mode }) => mode === 'walk').length;
  const rides = stretches.length - walks;
  return [
    ...(isPart ? ['the rest of the ride'] : []),
    ...(walks > 0 && rides > 1 ? ['the other rides'] : []),
    ...(walks > 0 ? ['the walk'] : []),
    ...(c.farePhp !== null ? ['the fare'] : []),
    'the times',
    ...(c.description ? ['the note'] : []),
  ];
}

/** A recording's line, or a part of it, as the start of a drawing, with what comes along to look at. */
export function lineStart(
  c: Contribution,
  { line, stretches, marks, isPart = false }: LineTaken,
): LineStart {
  return {
    kind: 'direction',
    contributionId: c.id,
    points: controlPointsOf(line),
    startName: isPart ? '' : c.startName,
    endName: isPart ? '' : c.endName,
    ride: isRideSaid(c.vehicle) ? c.vehicle : null,
    marks,
    leftBehind: leftBehind(c, stretches, isPart),
  };
}

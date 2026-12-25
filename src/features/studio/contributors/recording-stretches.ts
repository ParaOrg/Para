import type { LngLat } from '@/shared/utils/geo';

import { partLength, rideLines, splitTrail } from './trail-parts';
import type { ContributionMode } from '../data/contribution-events';
import type { Contribution, ContributionDetail } from '../data/contributions-read';

/** One walk or ride of a recording, as the panel lists it. */
export interface Stretch {
  mode: ContributionMode;
  /** Its index among splitTrail's parts: the map draws each part with it. */
  piece: number;
  /** Which ride it is, from 1, in time order; 0 for a walk. */
  ride: number;
  metres: number;
  /** When it began and ended, in milliseconds. */
  from: number;
  to: number;
  milliseconds: number;
  /** The ride as route material; null for a walk, and for a ride too short to use. */
  line: LngLat[] | null;
}

/**
 * The recording's walks and rides, in time order, together exactly as long as the recording: the
 * first runs from its start and the last to its end, whatever the fixes nearest them say.
 */
export function stretchesOf(c: Contribution, detail: ContributionDetail): Stretch[] {
  const pieces = splitTrail(detail.trail, detail.parts);
  const usable = new Map(rideLines(pieces).map((ride) => [ride.piece, ride]));
  let ride = 0;
  let end = c.startedAt;
  return pieces.map((part, piece) => {
    const from = end;
    const to = piece === pieces.length - 1 ? c.endedAt : (part.points.at(-1)?.time ?? from);
    end = to;
    const line = usable.get(piece);
    return {
      mode: part.mode,
      piece,
      ride: part.mode === 'ride' ? (ride += 1) : 0,
      metres: line?.lengthM ?? partLength(part),
      from,
      to,
      milliseconds: Math.max(0, to - from),
      line: line?.line ?? null,
    };
  });
}

/** How long a recording walked and rode, by its stretches; by its parts where it has no trail. */
export function timeByMode(
  detail: ContributionDetail,
  stretches: readonly Stretch[],
): Record<ContributionMode, number> {
  const spans =
    stretches.length > 0
      ? stretches
      : detail.parts.map(({ mode, from, to }) => ({ mode, milliseconds: to - from }));
  const sum = (mode: ContributionMode) =>
    spans.reduce((total, span) => total + (span.mode === mode ? span.milliseconds : 0), 0);
  return { walk: sum('walk'), ride: sum('ride') };
}

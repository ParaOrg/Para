import { lineLength, type LngLat } from '@/shared/utils/geo';

import type { Stretch } from './recording-stretches';
import type { Contribution } from '../data/contributions-read';

/** What of a recording may become a route: one line, a choice of rides, or nothing and why. */
export type LineOffer =
  | {
      kind: 'line';
      line: readonly LngLat[];
      metres: number;
      /** The ride it is; null where the trail told of none, and walking may be in the line. */
      ride: Stretch | null;
    }
  | { kind: 'rides'; count: number }
  | { kind: 'none'; why: string };

/**
 * Only riding becomes a route: with walking in the recording its one ride is offered, or each of
 * them on its own. With no walking, or none known of (a trail that could not be read), the
 * recording's own line is.
 */
export function lineOffer(c: Pick<Contribution, 'line'>, stretches: readonly Stretch[]): LineOffer {
  const rides = stretches.filter((s) => s.mode === 'ride');
  const usable = rides.flatMap((ride) => (ride.line ? [{ ride, line: ride.line }] : []));
  if (stretches.length === rides.length) {
    if (!c.line || c.line.length < 2)
      return { kind: 'none', why: 'This recording has no line to use.' };
    return { kind: 'line', line: c.line, metres: lineLength(c.line), ride: rides[0] ?? null };
  }
  if (rides.length === 0)
    return { kind: 'none', why: 'This recording is all walking: there is no ride to use.' };
  const [first] = usable;
  if (!first) return { kind: 'none', why: 'No ride in this recording is long enough to use.' };
  if (usable.length > 1) return { kind: 'rides', count: usable.length };
  return { kind: 'line', ...first, metres: lineLength(first.line) };
}

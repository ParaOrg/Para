import { lineLength, sliceLine } from '@/shared/utils/geo';

import { isCutAtLimit, type WayPoint } from './along-the-way';
import { minutes } from './contribution-format';
import type { RecordingPin } from './opened-data';
import type { Stretch } from './recording-stretches';
import type { Contribution } from '../data/contributions-read';

/** A ride's name, as its row and its line on the map both say it. */
export const rideName = (ride: number): string => `Ride ${ride}`;

/** The middle of a ride, along it: where its name goes. */
function ridePins(stretches: readonly Stretch[]): RecordingPin[] {
  return stretches.flatMap(({ ride, piece, line }) => {
    if (!line) return [];
    const at = sliceLine(line, 0, lineLength(line) / 2).at(-1);
    return at ? [{ kind: 'ride', at, words: rideName(ride), piece }] : [];
  });
}

/**
 * The opened recording's pins: its two ends with the places they are at, every stop flagged and
 * hinto along the way, and its rides' names where there is more than one to tell apart. An end
 * with no known place has no name under it, and one that may have been cut says so instead.
 */
export function recordingPins(
  c: Contribution,
  way: readonly WayPoint[],
  stretches: readonly Stretch[],
  endName: (point: WayPoint) => string,
): RecordingPin[] {
  const isCut = isCutAtLimit(c);
  const along = way.flatMap((point): RecordingPin[] => {
    const { kind, at, seconds } = point;
    if (!at) return [];
    if (kind === 'flag') return [{ kind, at, words: '' }];
    if (kind === 'hinto') return [{ kind, at, words: minutes(seconds), seconds }];
    if (kind === 'end' && isCut) return [{ kind: 'cut', at, words: '' }];
    return [{ kind, at, words: endName(point) }];
  });
  const rides = stretches.filter((s) => s.line !== null);
  return [...along, ...(rides.length > 1 ? ridePins(rides) : [])];
}

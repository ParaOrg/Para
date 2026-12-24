import { haversine, lineLength, sliceLine, type LngLat } from '@/shared/utils/geo';

import { isCutAtLimit, type WayPoint } from './along-the-way';
import { minutes } from './contribution-format';
import type { RecordingPin } from './opened-data';
import type { Stretch } from './recording-stretches';
import type { Contribution } from '../data/contributions-read';

/** A ride's name, as its row and its line on the map both say it. */
export const rideName = (ride: number): string => `Ride ${ride}`;

/** Where along a ride its name may go, as shares of its length: the middle, else as near it as is clear. */
const NAME_SPOTS = [0.5, 0.4, 0.6, 0.3, 0.7, 0.2, 0.8] as const;
/** How far a name keeps from a pin, as a share of the recording's own size on the map. */
const NAME_CLEAR = 1 / 6;

const spotAlong = (line: readonly LngLat[], share: number): LngLat | undefined =>
  sliceLine(line, 0, lineLength(line) * share).at(-1);

/**
 * Each ride's name, on its line: at its middle, or moved along to where no pin covers it. With no
 * spot clear it takes the clearest, and gives way on the map where it still meets one.
 */
function ridePins(stretches: readonly Stretch[], c: Contribution, taken: readonly LngLat[]) {
  const clearM = c.box ? haversine([c.box[0], c.box[1]], [c.box[2], c.box[3]]) * NAME_CLEAR : 0;
  return stretches.flatMap(({ ride, piece, line }): RecordingPin[] => {
    if (!line) return [];
    const spots = NAME_SPOTS.flatMap((share) => {
      const at = spotAlong(line, share);
      return at ? [{ at, clear: Math.min(...taken.map((pin) => haversine(at, pin))) }] : [];
    });
    const spot =
      spots.find(({ clear }) => clear >= clearM) ?? spots.sort((a, b) => b.clear - a.clear)[0];
    return spot ? [{ kind: 'ride', at: spot.at, words: rideName(ride), piece }] : [];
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
  // A hinto gives way to a name on the map; the rest never do.
  const taken = along.filter(({ kind }) => kind !== 'hinto').map(({ at }) => at);
  return [...along, ...(rides.length > 1 ? ridePins(rides, c, taken) : [])];
}

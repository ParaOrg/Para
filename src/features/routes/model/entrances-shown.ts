import type { LngLat } from '@/shared/utils/geo';

import type { Direction } from './direction-schema';
import { entranceOf, type Entrance } from './entrance';
import { entranceLineOf } from './entrance-line';
import type { Hotspot } from './hotspots';
import { railBound } from './rail-codes';

/** An entrance, and where it is. */
export interface PlacedEntrance {
  entrance: Entrance;
  at: LngLat;
}

/**
 * The entrances to show, the map's signs and the cards' words alike: every station's with no trip
 * open; with a train's, its line's for the way it goes and for both; with the ferry's, or a train's
 * whose way cannot be read, all of its line's; with a jeep's or a bus's, none.
 */
export function entrancesShown(
  hotspots: readonly Pick<Hotspot, 'line' | 'entryPoints'>[],
  trip: Direction | null,
): PlacedEntrance[] {
  const line = trip && entranceLineOf(trip);
  if (trip && line === null) return [];
  const bound = trip && railBound(trip);
  return hotspots
    .filter((hotspot) => line === null || hotspot.line === line)
    .flatMap((hotspot) =>
      (hotspot.entryPoints ?? []).flatMap((entryPoint) => {
        const entrance = entranceOf(hotspot.line, entryPoint.bound);
        if (!entrance) return [];
        const isShown = bound === null || entrance.way === 'Both' || entrance.way === bound;
        return isShown ? [{ entrance, at: entryPoint.at }] : [];
      }),
    );
}

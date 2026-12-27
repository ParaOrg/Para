import type { Direction } from './direction-schema';
import { entranceLineOf } from './entrance-line';
import type { Hotspot } from './hotspots';
import { directionEndHotspots } from './routes';

/** What a trip's card holds of its rows and picks, by their hotspots' ids. */
export interface TripPicks {
  /** Its rows between its ends and past them, in its order. */
  rows: readonly { id: string }[];
  start?: string | null;
  /** Where the commuter boards, when the trip was opened from Routes near. */
  boardAt?: string | null;
  picked: string | null;
  endPicked: 'from' | 'to' | null;
}

/** The stations of a trip's line whose entrances are marked: where the ride starts and ends, and the rest. */
export interface TripStations {
  ends: Hotspot[];
  others: Hotspot[];
}

/**
 * The stations a trip's map shows entrances at, none for a jeep's or a bus's. `ends` are where the
 * ride starts and ends: the picks, or with no start picked where the commuter boards, or with
 * neither the trip's own Start, and its End. `others` are the rest of the line's, in the trip's order.
 */
export function tripStations(
  trip: Direction,
  hotspots: readonly Hotspot[],
  { rows, start, boardAt, picked, endPicked }: TripPicks,
): TripStations {
  const line = entranceLineOf(trip);
  const marked = hotspots.filter(
    (hotspot) => line !== null && hotspot.line === line && hotspot.entryPoints?.length,
  );
  const { fromHotspot, toHotspot } = directionEndHotspots(trip);
  const endId = endPicked === 'from' ? fromHotspot : (picked ?? toHotspot);
  const endIds = [...new Set([start ?? boardAt ?? fromHotspot, endId])];
  const places = new Map(rows.map(({ id }, index) => [id, index]));
  const placeOf = ({ id }: Hotspot) => places.get(id) ?? rows.length;
  return {
    ends: endIds.flatMap((id) => marked.filter((station) => station.id === id)),
    others: marked.filter(({ id }) => !endIds.includes(id)).sort((a, b) => placeOf(a) - placeOf(b)),
  };
}

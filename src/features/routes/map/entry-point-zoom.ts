import { STREET_DETAIL_ZOOM } from './street-detail-zoom';
import type { Direction } from '../model/direction-schema';
import { FERRY_LINES, isFerry, railLineOf } from '../model/routes';

/*
 * When the stations' entrances show, and their layer's names: apart from the layer, so the hook
 * that waits for them carries none of its code.
 */

/** With a train's or the ferry's trip open, from where the footbridges to them appear. */
const TRIP_ENTRANCES_ZOOM = 15;

/** The entrances' source and its layer, by name: the suites read them. */
export const ENTRY_POINTS = { source: 'entry-points', icon: 'entry-points-icon' } as const;

/** The line whose stations' entrances an open trip shows; null for a jeep's or a bus's. */
export function entranceLineOf(trip: Direction): string | null {
  return railLineOf(trip) ?? (isFerry(trip.route?.mode) ? FERRY_LINES[0] : null);
}

/** The zoom entrances show from, with `trip` open or none; null when the trip shows none. */
export function entrancesFromZoom(trip: Direction | null): number | null {
  if (!trip) return STREET_DETAIL_ZOOM;
  return entranceLineOf(trip) === null ? null : TRIP_ENTRANCES_ZOOM;
}

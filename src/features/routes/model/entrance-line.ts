import type { Direction } from './direction-schema';
import { FERRY_LINES, isFerry, railLineOf } from './routes';

/**
 * The line whose stations' entrances an open trip shows; null for a jeep's or a bus's. Apart from
 * the rest of the rule (entrances-shown.ts): the page opens with this much of it.
 */
export function entranceLineOf(trip: Direction): string | null {
  return railLineOf(trip) ?? (isFerry(trip.route?.mode) ? FERRY_LINES[0] : null);
}

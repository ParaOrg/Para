/*
 * How long the walk to a route opened from Routes near takes, in the words the map shows. Apart
 * from the walk itself (street-walk-around.ts), so the page carries this and fetches the street walk
 * only when a route opens from the list.
 */

/** A walking pace of about 4.8 km/h, in metres a minute: the pace a walk's time is told at. */
export const WALK_M_PER_MIN = 80;

/** Whole minutes to walk `metres` at WALK_M_PER_MIN, and never under one. */
export function walkMinutes(metres: number): number {
  return Math.max(1, Math.round(metres / WALK_M_PER_MIN));
}

/** The walk's time in words, as the map shows it: "4 min walk". */
export function walkTimeWords(minutes: number): string {
  return `${minutes} min walk`;
}

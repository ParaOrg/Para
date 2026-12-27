/** A walk's straight-line metres to the nearest 10 and never under 10, so "about" is honest. */
export function roundedWalkM(distanceM: number): number {
  return Math.max(10, Math.round(distanceM / 10) * 10);
}

/**
 * A walk in Go here with no way found along the streets, said as much as Para knows (go-here
 * ticket 05): the straight-line metres, to the nearest 10, and no more. It never says how long it
 * takes or which way to go. A sentence of its own on the trip card (frame 11), so it starts with a
 * capital.
 */
export function walkInWords(distanceM: number): string {
  return `About ${roundedWalkM(distanceM)} m in a straight line`;
}

/** A walking pace of about 4.8 km/h, in metres a minute: the pace a walk's time is told at. */
export const WALK_M_PER_MIN = 80;

/** Whole minutes to walk `metres` at WALK_M_PER_MIN, and never under one. */
export function walkMinutes(metres: number): number {
  return Math.max(1, Math.round(metres / WALK_M_PER_MIN));
}

/** A walk's time in words, as the map shows a route near's: "4 min walk". */
export function walkTimeWords(minutes: number): string {
  return `${minutes} min walk`;
}

/** A walk in Go here found along the streets, by its own length: "4 min walk · 320 m". */
export function streetWalkInWords(metres: number): string {
  return `${walkTimeWords(walkMinutes(metres))} · ${roundedWalkM(metres)} m`;
}

/** How far a place is from another: "850 m", then kilometres to one place, "2.1 km". */
export function distanceInWords(distanceM: number): string {
  const metres = roundedWalkM(distanceM);
  return metres < 1000 ? `${metres} m` : `${(distanceM / 1000).toFixed(1)} km`;
}

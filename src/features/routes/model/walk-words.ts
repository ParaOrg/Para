/** A walk's straight-line metres to the nearest 10 and never under 10, so "about" is honest. */
export function roundedWalkM(distanceM: number): number {
  return Math.max(10, Math.round(distanceM / 10) * 10);
}

/**
 * A walk in Go here, said as much as Para knows (go-here ticket 05): the straight-line metres,
 * to the nearest 10, and no more. It never says how long it takes or which way to go. A sentence
 * of its own on the trip card (frame 11), so it starts with a capital.
 */
export function walkInWords(distanceM: number): string {
  return `About ${roundedWalkM(distanceM)} m in a straight line`;
}

/** How far a place is from another: "850 m", then kilometres to one place, "2.1 km". */
export function distanceInWords(distanceM: number): string {
  const metres = roundedWalkM(distanceM);
  return metres < 1000 ? `${metres} m` : `${(distanceM / 1000).toFixed(1)} km`;
}

import { roundedWalkM } from './landmark-goal';

/**
 * A walk in Go here, said as much as Para knows (go-here ticket 05): the straight-line metres,
 * to the nearest 10, and no more. It never says how long it takes or which way to go.
 */
export function walkInWords(distanceM: number): string {
  return `about ${roundedWalkM(distanceM)} m in a straight line`;
}
